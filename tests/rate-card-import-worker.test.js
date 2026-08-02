const assert = require("assert")
const XLSX = require("xlsx")
const FileSvc = require("../dist/src/api/svc/services/FileSvc").default
const poeClient = require("../dist/src/api/svc/services/poe-rate-card-client")
const {
  processRateCardImportJob,
} = require("../dist/src/api/svc/services/rate-card-import-worker")

async function run() {
  const originalDownload = FileSvc.downloadFileB64ById
  const originalClassify = poeClient.classifyRateCardSheets
  const originalAnalyze = poeClient.createRateCardsFromWorksheet
  try {
    await testPerWorksheetPersistence()
    await testResumeSkipsCompletedWorksheet()
    await testCancellation()
    await testRestartedWorksheetSurvivesHungWorker()
    console.log("rate-card import incremental worker checks passed")
  } finally {
    FileSvc.downloadFileB64ById = originalDownload
    poeClient.classifyRateCardSheets = originalClassify
    poeClient.createRateCardsFromWorksheet = originalAnalyze
  }
}

async function testPerWorksheetPersistence() {
  const sheetNames = ["Multi Card", "Broken", "Single Card", "No Rates", "Extra One", "Extra Two"]
  FileSvc.downloadFileB64ById = async () => workbookBase64(sheetNames)
  poeClient.classifyRateCardSheets = async () => classifiedWorksheets(sheetNames).map((worksheet) => (
    worksheet.sheet_name === "Multi Card"
      ? { ...worksheet, vendor: "ups", service: "65", direction: "export" }
      : worksheet
  ))

  let active = 0
  let maxActive = 0
  const receivedIdentities = {}
  poeClient.createRateCardsFromWorksheet = async ({ sheetName, identity }) => {
    receivedIdentities[sheetName] = identity
    active += 1
    maxActive = Math.max(maxActive, active)
    await new Promise((resolve) => setTimeout(resolve, 5))
    active -= 1
    if (sheetName === "Broken") throw new Error("worksheet could not be transcribed")
    if (sheetName === "No Rates") return []
    if (sheetName === "Multi Card") {
      return [
        canonicalTable(sheetName, "ups", "65", "export", null, 100),
        canonicalTable(
          sheetName,
          "fedex",
          "FEDEX_INTERNATIONAL_PRIORITY",
          "export",
          "FEDEX_ENVELOPE",
          200,
        ),
      ]
    }
    return [canonicalTable(sheetName, "ups", "65", "import", null, 300)]
  }

  const harness = createHarness({
    rate_card_import_jobs: [jobRow("job-fresh")],
    rate_card_import_worksheets: [],
    rate_card_import_drafts: [],
  })
  await processRateCardImportJob(jobRow("job-fresh"), harness.strapi)
  const state = harness.getState()
  const worksheets = state.rate_card_import_worksheets

  assert.strictEqual(maxActive, 5)
  assert.strictEqual(state.rate_card_import_jobs[0].status, "reviewing")
  assert.deepStrictEqual(worksheets.map((row) => row.sheet_name), sheetNames)
  assert.deepStrictEqual(receivedIdentities["Multi Card"], {
    vendor: "ups",
    service: "65",
    direction: "export",
  })
  assert.strictEqual(worksheets.find((row) => row.sheet_name === "Multi Card").vendor, "ups")
  assert.strictEqual(worksheets.find((row) => row.sheet_name === "Multi Card").service, "65")
  assert.strictEqual(worksheets.find((row) => row.sheet_name === "Multi Card").rate_card_count, 2)
  assert.strictEqual(worksheets.find((row) => row.sheet_name === "Broken").status, "error")
  assert.match(worksheets.find((row) => row.sheet_name === "Broken").error, /could not be transcribed/)
  assert.strictEqual(worksheets.find((row) => row.sheet_name === "No Rates").status, "completed")
  assert.strictEqual(state.rate_card_import_drafts.length, 5)
  assert.strictEqual(
    state.rate_card_import_drafts.filter((row) => row.source_sheet === "Multi Card").length,
    2,
  )
  assert.strictEqual(state.rate_card_collections.length, 5)
  assert.ok(state.rate_card_collections.every((row) => row.public === false))
  assert.ok(state.rate_card_collections.every((row) => row.published_at === null))
  assert.ok(state.rate_card_group_members.every((row) => row.published_at === null))
  assert.ok(state.rate_cards.every((row) => row.published_at === null))
  assert.strictEqual(state.rate_card_assignments.length, 0)
  assert.strictEqual(state.rate_cards.length, 5)
}

async function testResumeSkipsCompletedWorksheet() {
  const sheetNames = ["Already Done", "Interrupted"]
  FileSvc.downloadFileB64ById = async () => workbookBase64(sheetNames)
  let classificationCalls = 0
  poeClient.classifyRateCardSheets = async () => {
    classificationCalls += 1
    return classifiedWorksheets(sheetNames)
  }
  const analyzedSheets = []
  poeClient.createRateCardsFromWorksheet = async ({ sheetName, identity }) => {
    analyzedSheets.push({ sheetName, identity })
    return [canonicalTable(sheetName, "ups", "65", "import", null, 150)]
  }

  const completedTable = canonicalTable("Already Done", "ups", "65", "export", null, 100)
  const harness = createHarness({
    rate_card_import_jobs: [jobRow("job-resume")],
    rate_card_import_worksheets: [
      worksheetRow("job-resume", "worksheet-1", "Already Done", 0, "completed", 1),
      {
        ...worksheetRow("job-resume", "worksheet-2", "Interrupted", 1, "analyzing", 0),
        vendor: "ups",
        service: "65",
        direction: "import",
      },
    ],
    rate_card_import_drafts: [{
      id: 1,
      draft_id: "draft-existing",
      job_id: "job-resume",
      draft_group_id: "draft-job-resume",
      collection_id: "existing-collection",
      source: "ai",
      source_sheet: "Already Done",
      position: 0,
    }, {
      id: 2,
      draft_id: "draft-interrupted-old",
      job_id: "job-resume",
      draft_group_id: "draft-job-resume",
      collection_id: "interrupted-old-collection",
      source: "ai",
      source_sheet: "Interrupted",
      position: 1000,
    }],
    rate_card_group_members: [
      {
        group_id: "draft-job-resume",
        collection_id: "existing-collection",
      },
      {
        group_id: "draft-job-resume",
        collection_id: "interrupted-old-collection",
      },
    ],
    rate_card_collections: [{
      collection_id: "existing-collection",
      vendor: completedTable.vendor,
      vendor_service: completedTable.service,
      delivery_type: completedTable.delivery_type,
      package_type: completedTable.package_type,
      collection_type: "freight",
      public: false,
    }, {
      collection_id: "interrupted-old-collection",
      vendor: "ups",
      vendor_service: "65",
      delivery_type: "import",
      package_type: null,
      collection_type: "freight",
      public: false,
    }],
    rate_cards: completedTable.rates.map((rate, id) => ({
      id: id + 1,
      collection_id: "existing-collection",
      vendor: completedTable.vendor,
      vendor_service: completedTable.service,
      delivery_type: completedTable.delivery_type,
      ...rate,
    })).concat([{
      id: 2,
      collection_id: "interrupted-old-collection",
      vendor: "ups",
      vendor_service: "65",
      delivery_type: "import",
      ...completedTable.rates[0],
    }]),
  })
  await processRateCardImportJob(jobRow("job-resume"), harness.strapi)
  const state = harness.getState()

  assert.strictEqual(classificationCalls, 0)
  assert.deepStrictEqual(analyzedSheets, [{
    sheetName: "Interrupted",
    identity: { vendor: "ups", service: "65", direction: "import" },
  }])
  assert.ok(state.rate_card_import_drafts.some((row) => row.draft_id === "draft-existing"))
  assert.ok(!state.rate_card_import_drafts.some((row) => row.draft_id === "draft-interrupted-old"))
  assert.ok(!state.rate_card_collections.some((row) => row.collection_id === "interrupted-old-collection"))
  assert.strictEqual(state.rate_card_import_drafts.length, 2)
  assert.strictEqual(state.rate_card_import_jobs[0].status, "reviewing")
}

async function testCancellation() {
  let downloads = 0
  FileSvc.downloadFileB64ById = async () => {
    downloads += 1
    return ""
  }
  const harness = createHarness({
    rate_card_import_jobs: [{ ...jobRow("cancelled-job"), status: "cancelled" }],
    rate_card_import_worksheets: [],
    rate_card_import_drafts: [],
  })
  await processRateCardImportJob(jobRow("cancelled-job"), harness.strapi)
  assert.strictEqual(downloads, 0)
}

async function testRestartedWorksheetSurvivesHungWorker() {
  const sheetNames = ["Stuck"]
  FileSvc.downloadFileB64ById = async () => workbookBase64(sheetNames)
  poeClient.classifyRateCardSheets = async () => classifiedWorksheets(sheetNames)
  const harness = createHarness({
    rate_card_import_jobs: [jobRow("job-restart")],
    rate_card_import_worksheets: [],
    rate_card_import_drafts: [],
  })
  poeClient.createRateCardsFromWorksheet = async () => {
    // Simulate the worksheet restart endpoint while the old request is hung.
    await harness.strapi.db.connection("rate_card_import_worksheets")
      .where({ job_id: "job-restart", sheet_name: "Stuck" })
      .update({ status: "queued", error: null, rate_card_count: 0 })
    await harness.strapi.db.connection("rate_card_import_jobs")
      .where({ job_id: "job-restart" })
      .update({ status: "queued", attempts: 0, locked_at: null })
    throw new Error("Poe request cancelled")
  }
  await processRateCardImportJob(jobRow("job-restart"), harness.strapi)
  const state = harness.getState()
  assert.strictEqual(state.rate_card_import_worksheets[0].status, "queued")
  assert.strictEqual(state.rate_card_import_jobs[0].status, "queued")
}

function canonicalTable(sheetName, vendor, service, deliveryType, packageType, price) {
  return {
    vendor,
    service,
    delivery_type: deliveryType,
    package_type: packageType,
    currency: "HKD",
    weight_unit: "KGS",
    rates: [{
      weight_from: 0.5,
      weight_till: 0.5,
      price_amt: price,
      weight_unit: "KGS",
      price_ccy: "HKD",
      to_code: "1",
      to_code_type: "zone",
      source_sheet: sheetName,
      source_cell: "B2",
    }],
  }
}

function workbookBase64(sheetNames) {
  const workbook = XLSX.utils.book_new()
  sheetNames.forEach((sheetName) => {
    XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet([["Weight", "Zone 1"]]), sheetName)
  })
  return XLSX.write(workbook, { type: "base64", bookType: "xlsx" })
}

function classifiedWorksheets(sheetNames) {
  return sheetNames.map((sheetName) => ({
    sheet_name: sheetName,
    vendor: null,
    service: null,
    direction: null,
  }))
}

function jobRow(jobId) {
  return {
    id: 1,
    job_id: jobId,
    draft_group_id: `draft-${jobId}`,
    collection_type: "freight",
    status: "parsing",
    upload_file_id: 1,
    attempts: 1,
    max_attempts: 3,
  }
}

function worksheetRow(jobId, worksheetId, sheetName, position, status, rateCardCount) {
  return {
    worksheet_id: worksheetId,
    job_id: jobId,
    sheet_name: sheetName,
    position,
    status,
    error: null,
    rate_card_count: rateCardCount,
  }
}

function createHarness(source) {
  let state = clone({
    rate_card_import_jobs: [],
    rate_card_import_worksheets: [],
    rate_card_import_drafts: [],
    rate_card_groups: [],
    rate_card_group_members: [],
    rate_card_collections: [],
    rate_card_assignments: [],
    rate_cards: [],
    ...source,
  })

  const connection = (table) => createQuery(table)
  connection.transaction = async (callback) => {
    const before = clone(state)
    try {
      return await callback((table) => createQuery(table))
    } catch (error) {
      state = before
      throw error
    }
  }

  function createQuery(table) {
    const predicates = []
    const orders = []
    const query = {
      select() {
        return query
      },
      where(key, value) {
        if (typeof key === "object") {
          Object.entries(key).forEach(([field, expected]) => {
            predicates.push((row) => row[field] === expected)
          })
        } else {
          predicates.push((row) => row[key] === value)
        }
        return query
      },
      whereIn(key, values) {
        predicates.push((row) => values.includes(row[key]))
        return query
      },
      whereNot(key, value) {
        predicates.push((row) => row[key] !== value)
        return query
      },
      orderBy(key, direction = "asc") {
        orders.push({ key, direction })
        return query
      },
      forUpdate() {
        return query
      },
      async first() {
        return clone(sortedRows()[0])
      },
      async insert(rows) {
        const additions = clone(Array.isArray(rows) ? rows : [rows])
        additions.forEach((row) => {
          if (!row.id) {
            row.id = Math.max(0, ...state[table].map((current) => Number(current.id) || 0)) + 1
          }
          state[table].push(row)
        })
      },
      async update(values) {
        const rows = matchingRows()
        rows.forEach((row) => Object.assign(row, clone(values)))
        return rows.length
      },
      async del() {
        const rows = state[table]
        const retained = rows.filter((row) => !predicates.every((predicate) => predicate(row)))
        const deleted = rows.length - retained.length
        state[table] = retained
        return deleted
      },
      then(resolve, reject) {
        return Promise.resolve(clone(sortedRows())).then(resolve, reject)
      },
    }

    function matchingRows() {
      return state[table].filter((row) => predicates.every((predicate) => predicate(row)))
    }

    function sortedRows() {
      return [...matchingRows()].sort((left, right) => {
        for (const order of orders) {
          const comparison = (left[order.key] ?? 0) < (right[order.key] ?? 0)
            ? -1
            : (left[order.key] ?? 0) > (right[order.key] ?? 0) ? 1 : 0
          if (comparison !== 0) return order.direction === "desc" ? -comparison : comparison
        }
        return 0
      })
    }

    return query
  }

  return {
    strapi: { db: { connection } },
    getState: () => clone(state),
  }
}

function clone(value) {
  if (value === undefined) return undefined
  return JSON.parse(JSON.stringify(value))
}

run().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
