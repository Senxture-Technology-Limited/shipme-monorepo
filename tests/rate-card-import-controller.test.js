const assert = require("assert")
const FileSvc = require("../dist/src/api/svc/services/FileSvc").default
const replacement = require("../dist/src/api/svc/services/rate-card-import-replacement")
const controller = require("../dist/src/api/v0/controllers/rate-card-import").default

async function run() {
  const originalReplace = replacement.replaceRateCardGroup
  const originalGetFile = FileSvc.getFileById
  try {
    await testStartCreatesPrivateDraftGroup()
    await testStartRejectsMissingWorkbook()
    await testReplacementStartRejectsUnfinishedImport()
    await testDraftApiAndStatus()
    await testSubmitMergesAndIsIdempotent()
    await testDuplicateSubmitReturnsCreating()
    await testSubmitRejectsConflictingDrafts()
    await testRetryAndCancelCleanup()
    await testRestartWorksheet()
    console.log("rate-card import review controller checks passed")
  } finally {
    replacement.replaceRateCardGroup = originalReplace
    FileSvc.getFileById = originalGetFile
  }
}

async function testReplacementStartRejectsUnfinishedImport() {
  const harness = createHarness({
    rate_card_import_jobs: [{
      ...jobRow("existing-failed", "failed"),
      group_id: "target-group",
    }],
    rate_card_groups: [{
      group_id: "target-group",
      name: "Target",
      public: true,
      is_draft: false,
      collection_type: "freight",
      published_at: "2026-01-01",
    }],
    rate_card_group_members: [{
      group_id: "target-group",
      collection_id: "target-collection",
      published_at: "2026-01-01",
    }],
    rate_card_collections: [{
      collection_id: "target-collection",
      collection_type: "freight",
      published_at: "2026-01-01",
    }],
  })
  global.strapi = harness.strapi
  const startContext = context({
    upload_file_id: 1,
    group_id: "target-group",
    collection_type: "freight",
  })
  await controller.start(startContext)
  assert.match(startContext.error, /already has an unfinished import/)
  assert.strictEqual(harness.getState().rate_card_import_jobs.length, 1)
  assert.strictEqual(harness.getState().rate_card_groups.length, 1)
}

async function testStartCreatesPrivateDraftGroup() {
  FileSvc.getFileById = async () => ({
    name: "rates.xlsx",
    ext: ".xlsx",
    mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    size: 10,
  })
  const harness = createHarness({})
  global.strapi = harness.strapi
  const startContext = context({
    upload_file_id: 1,
    name: "New rate card",
    public: true,
    collection_type: "freight",
  })
  await controller.start(startContext)
  assert.ifError(startContext.error)
  const state = harness.getState()
  assert.strictEqual(state.rate_card_import_jobs.length, 1)
  assert.strictEqual(state.rate_card_groups.length, 1)
  assert.strictEqual(state.rate_card_groups[0].is_draft, true)
  assert.strictEqual(state.rate_card_groups[0].public, false)
  assert.strictEqual(state.rate_card_groups[0].published_at, null)
  assert.strictEqual(
    state.rate_card_import_jobs[0].draft_group_id,
    state.rate_card_groups[0].group_id,
  )
  assert.strictEqual(state.rate_card_collections.length, 0)
  assert.strictEqual(state.rate_card_assignments.length, 0)
}

async function testStartRejectsMissingWorkbook() {
  const harness = createHarness({})
  global.strapi = harness.strapi
  const startContext = context({
    name: "CSV-only rate card",
    public: false,
    collection_type: "freight",
  })
  await controller.start(startContext)
  assert.match(startContext.error, /upload_file_id must be a positive integer/)
  assert.strictEqual(harness.getState().rate_card_import_jobs.length, 0)
  assert.strictEqual(harness.getState().rate_card_groups.length, 0)
}

async function testDraftApiAndStatus() {
  const harness = createHarness({
    rate_card_import_jobs: [jobRow("job-draft", "reviewing")],
    rate_card_import_worksheets: [
      worksheetRow("job-draft", "w2", "Second", 1, "error"),
      worksheetRow("job-draft", "w1", "First", 0, "completed"),
    ],
    rate_card_import_drafts: [],
  })
  global.strapi = harness.strapi

  const statusContext = context({ job_id: "job-draft" })
  await controller.status(statusContext)
  assert.deepStrictEqual(
    statusContext.body.data.worksheets.map((worksheet) => worksheet.sheet_name),
    ["First", "Second"],
  )

  const saveContext = context({
    job_id: "job-draft",
    table: canonicalTable("Manual", 0.5, 100),
  })
  await controller.draftSave(saveContext)
  assert.ifError(saveContext.error)
  assert.strictEqual(saveContext.body.data.source, "manual")
  assert.strictEqual(saveContext.body.data.source_sheet, null)

  const listContext = context({ job_id: "job-draft" })
  await controller.draftList(listContext)
  assert.strictEqual(listContext.body.data.length, 1)
  assert.deepStrictEqual(listContext.body.data[0].table, normalizedTable(canonicalTable("Manual", 0.5, 100)))
  assert.ok(harness.getState().rate_card_collections.every((row) => row.published_at === null))
  assert.ok(harness.getState().rate_card_group_members.every((row) => row.published_at === null))
  assert.ok(harness.getState().rate_cards.every((row) => row.published_at === null))

  const editContext = context({
    job_id: "job-draft",
    draft_id: saveContext.body.data.draft_id,
    table: canonicalTable("Manual", 1, 250),
  })
  await controller.draftSave(editContext)
  assert.ifError(editContext.error)
  assert.deepStrictEqual(editContext.body.data.table, normalizedTable(canonicalTable("Manual", 1, 250)))
  assert.strictEqual(harness.getState().rate_cards.length, 1)

  const namedContext = context({
    job_id: "job-draft",
    draft_id: saveContext.body.data.draft_id,
    table: { ...canonicalTable("Manual", 1, 250), name: "  UPS Export IP  " },
  })
  await controller.draftSave(namedContext)
  assert.ifError(namedContext.error)
  assert.strictEqual(namedContext.body.data.table.name, "UPS Export IP")
  assert.strictEqual(harness.getState().rate_card_collections[0].name, "UPS Export IP")

  const deleteContext = context({
    job_id: "job-draft",
    draft_id: saveContext.body.data.draft_id,
  })
  await controller.draftDelete(deleteContext)
  assert.ifError(deleteContext.error)
  assert.strictEqual(harness.getState().rate_card_import_drafts.length, 0)
  assert.strictEqual(harness.getState().rate_card_collections.length, 0)
  assert.strictEqual(harness.getState().rate_card_group_members.length, 0)
  assert.strictEqual(harness.getState().rate_cards.length, 0)
}

async function testSubmitMergesAndIsIdempotent() {
  const drafts = [
    storedDraft("job-submit", "draft-ai", "ai", "AI Sheet", 0, canonicalTable("AI Sheet", 0.5, 100)),
    storedDraft("job-submit", "draft-manual", "manual", null, 1, canonicalTable("Manual", 1, 200)),
  ]
  const state = {
    rate_card_import_jobs: [jobRow("job-submit", "reviewing")],
    rate_card_import_worksheets: [],
    ...draftStorageState(drafts),
  }
  const harness = createHarness(state)
  global.strapi = harness.strapi
  let replacementCalls = 0
  replacement.replaceRateCardGroup = async ({ jobId, tables }) => {
    replacementCalls += 1
    assert.strictEqual(jobId, "job-submit")
    assert.strictEqual(tables.length, 1)
    assert.strictEqual(tables[0].rates.length, 2)
    harness.updateJob(jobId, {
      status: "completed",
      progress: 100,
      result_summary: JSON.stringify({ collection_count: 1, rate_count: 2 }),
    })
  }

  const submitContext = context({ job_id: "job-submit" })
  await controller.submit(submitContext)
  assert.ifError(submitContext.error)
  assert.strictEqual(submitContext.body.data.status, "completed")
  assert.strictEqual(harness.getState().rate_card_import_drafts.length, 2)

  const repeatedContext = context({ job_id: "job-submit" })
  await controller.submit(repeatedContext)
  assert.ifError(repeatedContext.error)
  assert.strictEqual(repeatedContext.body.data.status, "completed")
  assert.strictEqual(replacementCalls, 1)
}

async function testSubmitRejectsConflictingDrafts() {
  const first = canonicalTable("AI Sheet", 0.5, 100)
  const conflicting = canonicalTable("Manual", 0.5, 101)
  const drafts = [
    storedDraft("job-conflict", "draft-ai", "ai", "AI Sheet", 0, first),
    storedDraft("job-conflict", "draft-manual", "manual", null, 1, conflicting),
  ]
  const harness = createHarness({
    rate_card_import_jobs: [jobRow("job-conflict", "reviewing")],
    rate_card_import_worksheets: [],
    ...draftStorageState(drafts),
  })
  global.strapi = harness.strapi
  let replacementCalls = 0
  replacement.replaceRateCardGroup = async () => {
    replacementCalls += 1
  }

  const submitContext = context({ job_id: "job-conflict" })
  await controller.submit(submitContext)
  assert.match(submitContext.error, /duplicated\. Remove one duplicate card/)
  assert.strictEqual(replacementCalls, 0)
  assert.strictEqual(harness.getState().rate_card_import_jobs[0].status, "reviewing")
  assert.match(harness.getState().rate_card_import_jobs[0].error, /duplicated\. Remove one duplicate card/)
}

async function testDuplicateSubmitReturnsCreating() {
  const harness = createHarness({
    rate_card_import_jobs: [jobRow("job-creating", "creating")],
  })
  global.strapi = harness.strapi
  const submitContext = context({ job_id: "job-creating" })
  await controller.submit(submitContext)
  assert.ifError(submitContext.error)
  assert.strictEqual(submitContext.body.data.status, "creating")
}

async function testRetryAndCancelCleanup() {
  const retryJob = {
    ...jobRow("job-retry", "failed"),
    group_id: "draft-job-retry",
    create_new: true,
  }
  const retryDrafts = [
    storedDraft("job-retry", "retry-ai", "ai", "AI Sheet", 0, canonicalTable("AI Sheet", 0.5, 100)),
    storedDraft("job-retry", "retry-manual", "manual", null, 1, canonicalTable("Manual", 1, 200)),
  ]
  const retryHarness = createHarness({
    rate_card_import_jobs: [retryJob],
    rate_card_import_worksheets: [worksheetRow("job-retry", "worksheet-retry", "AI Sheet", 0, "error")],
    rate_card_groups: [{
      group_id: "draft-job-retry",
      public: false,
      is_draft: true,
      collection_type: "freight",
    }],
    ...draftStorageState(retryDrafts),
  })
  global.strapi = retryHarness.strapi
  const retryContext = context({ job_id: "job-retry" })
  await controller.retry(retryContext)
  assert.ifError(retryContext.error)
  const retried = retryHarness.getState()
  assert.strictEqual(retried.rate_card_import_jobs[0].status, "queued")
  assert.strictEqual(retried.rate_card_import_worksheets.length, 0)
  assert.deepStrictEqual(
    retried.rate_card_import_drafts.map((draft) => draft.source),
    ["manual"],
  )
  assert.strictEqual(retried.rate_card_collections.length, 1)

  const cancelDraft = storedDraft(
    "job-cancel",
    "cancel-manual",
    "manual",
    null,
    0,
    canonicalTable("Manual", 0.5, 100),
  )
  const cancelHarness = createHarness({
    rate_card_import_jobs: [{
      ...jobRow("job-cancel", "reviewing"),
      group_id: "draft-job-cancel",
      create_new: true,
    }],
    rate_card_import_worksheets: [worksheetRow("job-cancel", "worksheet-cancel", "Manual", 0, "completed")],
    rate_card_groups: [{
      group_id: "draft-job-cancel",
      public: false,
      is_draft: true,
      collection_type: "freight",
    }],
    ...draftStorageState([cancelDraft]),
  })
  global.strapi = cancelHarness.strapi
  const cancelContext = context({ job_id: "job-cancel" })
  await controller.cancel(cancelContext)
  assert.ifError(cancelContext.error)
  const cancelled = cancelHarness.getState()
  assert.strictEqual(cancelled.rate_card_import_jobs[0].status, "cancelled")
  assert.strictEqual(cancelled.rate_card_groups.length, 0)
  assert.strictEqual(cancelled.rate_card_import_drafts.length, 0)
  assert.strictEqual(cancelled.rate_card_import_worksheets.length, 0)
  assert.strictEqual(cancelled.rate_card_collections.length, 0)
  assert.strictEqual(cancelled.rate_cards.length, 0)
}

async function testRestartWorksheet() {
  const harness = createHarness({
    rate_card_import_jobs: [jobRow("job-restart-sheet", "reviewing")],
    rate_card_import_worksheets: [
      worksheetRow("job-restart-sheet", "w-done", "Done Sheet", 0, "completed"),
      worksheetRow("job-restart-sheet", "w-stuck", "(Export)DHL Express", 1, "analyzing"),
      worksheetRow("job-restart-sheet", "w-error", "Broken Sheet", 2, "error"),
    ],
    rate_card_import_drafts: [],
  })
  global.strapi = harness.strapi

  const completedContext = context({ job_id: "job-restart-sheet", worksheet_id: "w-done" })
  await controller.restartWorksheet(completedContext)
  assert.match(completedContext.error, /cannot be restarted from status completed/)

  const restartContext = context({ job_id: "job-restart-sheet", worksheet_id: "w-stuck" })
  await controller.restartWorksheet(restartContext)
  assert.ifError(restartContext.error)
  let state = harness.getState()
  const restarted = state.rate_card_import_worksheets.find((row) => row.worksheet_id === "w-stuck")
  assert.strictEqual(restarted.status, "queued")
  assert.strictEqual(restarted.error, null)
  assert.strictEqual(restarted.rate_card_count, 0)
  assert.strictEqual(state.rate_card_import_jobs[0].status, "queued")
  assert.strictEqual(state.rate_card_import_jobs[0].attempts, 0)
  assert.match(state.rate_card_import_jobs[0].message, /DHL Express/)

  const errorContext = context({ job_id: "job-restart-sheet", worksheet_id: "w-error" })
  await controller.restartWorksheet(errorContext)
  assert.ifError(errorContext.error)
  state = harness.getState()
  assert.strictEqual(
    state.rate_card_import_worksheets.find((row) => row.worksheet_id === "w-error").status,
    "queued",
  )

  harness.updateJob("job-restart-sheet", { status: "cancelled" })
  const cancelledContext = context({ job_id: "job-restart-sheet", worksheet_id: "w-error" })
  await controller.restartWorksheet(cancelledContext)
  assert.match(cancelledContext.error, /cannot be restarted from job status cancelled/)
}

function context(body) {
  const ctx = {
    request: { body },
    body: null,
    error: null,
    badRequest(message) {
      ctx.error = String(message)
    },
    notFound(message) {
      ctx.error = String(message)
    },
  }
  return ctx
}

function canonicalTable(sourceSheet, weight, price) {
  return {
    vendor: "ups",
    service: "65",
    delivery_type: "export",
    package_type: null,
    currency: "HKD",
    weight_unit: "KGS",
    rates: [{
      weight_from: weight,
      weight_till: weight,
      price_amt: price,
      weight_unit: "KGS",
      price_ccy: "HKD",
      to_code: "1",
      to_code_type: "zone",
      source_sheet: sourceSheet,
      source_cell: "B2",
    }],
  }
}

function normalizedTable(table) {
  const normalized = clone(table)
  normalized.rates.forEach((rate) => {
    delete rate.source_sheet
    delete rate.source_cell
  })
  return normalized
}

function jobRow(jobId, status) {
  return {
    id: 1,
    job_id: jobId,
    group_id: "group-1",
    draft_group_id: `draft-${jobId}`,
    create_new: false,
    target_public: false,
    collection_type: "freight",
    status,
    progress: status === "reviewing" ? 70 : 0,
    attempts: 1,
    max_attempts: 3,
  }
}

function worksheetRow(jobId, worksheetId, sheetName, position, status) {
  return {
    worksheet_id: worksheetId,
    job_id: jobId,
    sheet_name: sheetName,
    position,
    status,
    error: status === "error" ? "failed" : null,
    rate_card_count: status === "completed" ? 1 : 0,
  }
}

function storedDraft(jobId, draftId, source, sourceSheet, position, table) {
  const collectionId = `collection-${draftId}`
  return {
    mapping: {
      draft_id: draftId,
      job_id: jobId,
      draft_group_id: `draft-${jobId}`,
      collection_id: collectionId,
      source,
      source_sheet: sourceSheet,
      position,
    },
    member: {
      group_id: `draft-${jobId}`,
      collection_id: collectionId,
      published_at: null,
    },
    collection: {
      collection_id: collectionId,
      vendor: table.vendor,
      vendor_service: table.service,
      delivery_type: table.delivery_type,
      package_type: table.package_type,
      collection_type: "freight",
      public: false,
      published_at: null,
    },
    rates: table.rates.map((rate) => ({
      collection_id: collectionId,
      vendor: table.vendor,
      vendor_service: table.service,
      delivery_type: table.delivery_type,
      published_at: null,
      ...rate,
    })),
  }
}

function draftStorageState(drafts) {
  let nextRateId = 1
  return {
    rate_card_import_drafts: drafts.map((draft) => draft.mapping),
    rate_card_group_members: drafts.map((draft) => draft.member),
    rate_card_collections: drafts.map((draft) => draft.collection),
    rate_cards: drafts.flatMap((draft) => draft.rates.map((rate) => ({
      id: nextRateId++,
      ...rate,
    }))),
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
          row.id = row.id || Math.max(0, ...state[table].map((item) => Number(item.id) || 0)) + 1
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
          const leftValue = left[order.key] ?? 0
          const rightValue = right[order.key] ?? 0
          const comparison = leftValue < rightValue ? -1 : leftValue > rightValue ? 1 : 0
          if (comparison !== 0) return order.direction === "desc" ? -comparison : comparison
        }
        return 0
      })
    }

    return query
  }

  const strapi = {
    db: {
      connection,
      query(uid) {
        const tableByUid = {
          "api::dao.rate-card-group": "rate_card_groups",
          "api::dao.rate-card-group-member": "rate_card_group_members",
          "api::dao.rate-card-collection": "rate_card_collections",
        }
        const table = tableByUid[uid]
        if (!table) throw new Error(`unsupported query uid ${uid}`)
        return {
          async findOne(options) {
            const entries = Object.entries(options.where || {})
            return clone(state[table].find((row) => (
              entries.every(([key, value]) => row[key] === value)
            )) || null)
          },
          async findMany(options = {}) {
            const entries = Object.entries(options.where || {})
            return clone(state[table].filter((row) => entries.every(([key, value]) => {
              if (value && Array.isArray(value.$in)) return value.$in.includes(row[key])
              return row[key] === value
            })))
          },
        }
      },
    },
    entityService: {
      async findMany(uid, options) {
        assert.strictEqual(uid, "api::rate-card-import-job.rate-card-import-job")
        const jobId = options.filters.job_id
        return clone(state.rate_card_import_jobs.filter((job) => job.job_id === jobId))
      },
    },
  }
  return {
    strapi,
    getState: () => clone(state),
    updateJob(jobId, values) {
      Object.assign(state.rate_card_import_jobs.find((job) => job.job_id === jobId), clone(values))
    },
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
