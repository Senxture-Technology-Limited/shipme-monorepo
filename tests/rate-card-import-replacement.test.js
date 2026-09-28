const assert = require("assert")
const {
  replaceRateCardGroup,
} = require("../dist/src/api/svc/services/rate-card-import-replacement")

const initialState = {
  rate_card_import_jobs: [{
    id: 1,
    job_id: "job-1",
    group_id: "group-1",
    draft_group_id: "draft-group-1",
    collection_type: "freight",
    create_new: false,
    target_public: true,
    status: "creating",
    result_summary: null,
  }],
  rate_card_groups: [{
    group_id: "group-1",
    name: "Imported rates",
    public: true,
    is_draft: false,
    collection_type: null,
    published_at: "2026-01-01",
  }, {
    group_id: "draft-group-1",
    name: "Imported rates",
    public: false,
    is_draft: true,
    collection_type: "freight",
    published_at: null,
  }],
  rate_card_group_members: [
    { group_id: "group-1", collection_id: "old-1" },
    { group_id: "group-1", collection_id: "old-2" },
    { group_id: "draft-group-1", collection_id: "draft-1", published_at: null },
  ],
  rate_card_collections: [
    { collection_id: "old-1", collection_type: "total" },
    { collection_id: "old-2", collection_type: null },
    {
      collection_id: "draft-1",
      vendor: "ups",
      vendor_service: "65",
      delivery_type: "export",
      collection_type: "freight",
      package_type: null,
      public: false,
      published_at: null,
    },
  ],
  rate_card_assignments: [
    { source_type: "customer", source_id: "C1", rate_card_collection_id: "old-1" },
    { source_type: "customer", source_id: "C1", rate_card_collection_id: "old-2" },
    { source_type: "customer", source_id: "C2", rate_card_collection_id: "old-2" },
    { source_type: "other", source_id: "ignored", rate_card_collection_id: "old-1" },
  ],
  rate_cards: [
    { collection_id: "old-1", price_amt: 1 },
    { collection_id: "old-2", price_amt: 2 },
    { collection_id: "draft-1", price_amt: 100, published_at: null },
  ],
  rate_card_import_drafts: [{
    draft_id: "draft-map-1",
    job_id: "job-1",
    draft_group_id: "draft-group-1",
    collection_id: "draft-1",
    source: "ai",
    source_sheet: "UPS",
    position: 0,
  }],
  rate_card_import_worksheets: [{ job_id: "job-1", sheet_name: "UPS" }],
}

const tables = [
  {
    vendor: "ups",
    service: "65",
    delivery_type: "export",
    package_type: null,
    currency: "HKD",
    weight_unit: "KGS",
    rates: [{
      weight_from: 0.5,
      weight_till: 0.5,
      price_amt: 100,
      weight_unit: "KGS",
      price_ccy: "HKD",
      to_code: "1",
      to_code_type: "zone",
      source_sheet: "UPS",
      source_cell: "B5",
    }],
    name: "Custom UPS",
  },
  {
    vendor: "fedex",
    service: "FEDEX_INTERNATIONAL_PRIORITY",
    delivery_type: "export",
    package_type: "FEDEX_ENVELOPE",
    currency: "HKD",
    weight_unit: "KGS",
    rates: [{
      weight_from: 0.5,
      weight_till: 0.5,
      price_amt: 200,
      weight_unit: "KGS",
      price_ccy: "HKD",
      to_code: "1",
      to_code_type: "zone",
      source_sheet: "FedEx",
      source_cell: "B5",
    }],
    name: "Custom FedEx",
  },
]

async function run() {
  const successHarness = createHarness(initialState)
  const summary = await replaceRateCardGroup(
    { jobId: "job-1", tables },
    successHarness.strapi,
  )
  const state = successHarness.getState()
  const addedCollections = state.rate_card_collections.filter((row) => !["old-1", "old-2"].includes(row.collection_id))
  const addedCollectionIds = addedCollections.map((row) => row.collection_id)

  assert.strictEqual(summary.collection_count, 2)
  assert.strictEqual(summary.rate_count, 2)
  assert.strictEqual(summary.linked_customer_count, 2)
  assert.strictEqual(state.rate_card_groups[0].public, true)
  assert.strictEqual(state.rate_card_groups[0].collection_type, null)
  assert.strictEqual(state.rate_card_groups.length, 1)
  assert.strictEqual(state.rate_card_import_jobs[0].status, "completed")
  assert.strictEqual(state.rate_cards.length, 4)
  assert.strictEqual(state.rate_card_group_members.length, 4)
  assert.strictEqual(state.rate_card_collections.length, 4)
  assert.ok(state.rate_card_collections.some((row) => row.collection_id === "old-1"))
  assert.ok(state.rate_card_collections.some((row) => row.collection_id === "old-2"))
  assert.ok(addedCollections.every((row) => row.public === true))
  assert.ok(addedCollections.every((row) => row.collection_type === "freight"))
  assert.deepStrictEqual(
    [...new Set(state.rate_card_assignments.map((row) => row.source_id))].sort(),
    ["C1", "C2", "ignored"],
  )
  assert.strictEqual(state.rate_card_assignments.length, 10)
  assert.strictEqual(
    state.rate_card_assignments.filter((row) => row.source_type === "other").length,
    3,
  )
  assert.ok(state.rate_card_assignments.some((row) => row.rate_card_collection_id === "old-1"))
  assert.ok(state.rate_card_assignments.some((row) => row.rate_card_collection_id === "old-2"))
  assert.ok(addedCollectionIds.every((collectionId) => (
    state.rate_card_assignments.some((row) => row.rate_card_collection_id === collectionId)
  )))
  assert.ok(addedCollections.every((row) => row.published_at))
  assert.deepStrictEqual(
    Object.fromEntries(addedCollections.map((row) => [row.vendor, row.name])),
    { ups: "Custom UPS", fedex: "Custom FedEx" },
  )
  assert.ok(state.rate_card_group_members.filter((row) => addedCollectionIds.includes(row.collection_id)).every((row) => row.published_at))
  assert.ok(state.rate_cards.filter((row) => addedCollectionIds.includes(row.collection_id)).every((row) => row.published_at))
  assert.strictEqual(state.rate_card_import_drafts.length, 0)
  assert.strictEqual(state.rate_card_import_worksheets.length, 0)

  const createState = {
    rate_card_import_jobs: [{
      id: 2,
      job_id: "job-2",
      group_id: "group-2",
      draft_group_id: "group-2",
      collection_type: "total",
      create_new: true,
      target_name: "New AI rate card",
      target_public: true,
      status: "creating",
      result_summary: null,
    }],
    rate_card_groups: [{
      group_id: "group-2",
      name: "New AI rate card",
      public: false,
      is_draft: true,
      collection_type: "total",
      published_at: null,
    }],
    rate_card_group_members: [{ group_id: "group-2", collection_id: "draft-2", published_at: null }],
    rate_card_collections: [{
      collection_id: "draft-2",
      vendor: "ups",
      vendor_service: "65",
      delivery_type: "export",
      collection_type: "total",
      package_type: null,
      public: false,
      published_at: null,
    }],
    rate_card_assignments: [],
    rate_cards: [{ collection_id: "draft-2", price_amt: 100, published_at: null }],
    rate_card_import_drafts: [{
      draft_id: "draft-map-2",
      job_id: "job-2",
      draft_group_id: "group-2",
      collection_id: "draft-2",
      source: "ai",
      source_sheet: "UPS",
      position: 0,
    }],
    rate_card_import_worksheets: [{ job_id: "job-2", sheet_name: "UPS" }],
  }
  const newGroupHarness = createHarness(createState)
  const createSummary = await replaceRateCardGroup(
    { jobId: "job-2", tables },
    newGroupHarness.strapi,
  )
  const createdState = newGroupHarness.getState()
  assert.strictEqual(createSummary.group_id, "group-2")
  assert.strictEqual(createdState.rate_card_groups.length, 1)
  assert.strictEqual(createdState.rate_card_groups[0].name, "New AI rate card")
  assert.strictEqual(createdState.rate_card_groups[0].collection_type, "total")
  assert.strictEqual(createdState.rate_card_groups[0].public, true)
  assert.strictEqual(createdState.rate_card_groups[0].is_draft, false)
  assert.ok(createdState.rate_card_groups[0].published_at)
  assert.ok(createdState.rate_card_collections.every((row) => row.collection_type === "total"))
  assert.ok(createdState.rate_card_collections.every((row) => row.public === true))
  assert.ok(createdState.rate_card_collections.every((row) => row.published_at))
  assert.deepStrictEqual(
    Object.fromEntries(createdState.rate_card_collections.map((row) => [row.vendor, row.name])),
    { ups: "Custom UPS", fedex: "Custom FedEx" },
  )
  assert.ok(createdState.rate_card_group_members.every((row) => row.published_at))
  assert.ok(createdState.rate_cards.every((row) => row.published_at))
  assert.strictEqual(createdState.rate_card_assignments.length, 0)
  assert.strictEqual(createdState.rate_card_import_drafts.length, 0)
  assert.strictEqual(createdState.rate_card_import_worksheets.length, 0)

  const assignedDraftState = clone(initialState)
  assignedDraftState.rate_card_assignments.push({
    source_type: "customer",
    source_id: "C3",
    rate_card_collection_id: "draft-1",
  })
  const assignedDraftHarness = createHarness(assignedDraftState)
  await assert.rejects(
    () => replaceRateCardGroup({ jobId: "job-1", tables }, assignedDraftHarness.strapi),
    /draft collections must not have assignments/,
  )
  assert.deepStrictEqual(assignedDraftHarness.getState(), assignedDraftState)

  const rollbackHarness = createHarness(initialState, "rate_cards")
  await assert.rejects(
    () => replaceRateCardGroup({ jobId: "job-1", tables }, rollbackHarness.strapi),
    /forced rate_cards insert failure/,
  )
  assert.deepStrictEqual(rollbackHarness.getState(), initialState)

  const createRollbackHarness = createHarness(createState, "rate_cards")
  await assert.rejects(
    () => replaceRateCardGroup({ jobId: "job-2", tables }, createRollbackHarness.strapi),
    /forced rate_cards insert failure/,
  )
  assert.deepStrictEqual(createRollbackHarness.getState(), createState)

  const duplicateHarness = createHarness(createState)
  await assert.rejects(
    () => replaceRateCardGroup({
      jobId: "job-2",
      tables: [tables[0], { ...tables[0], rates: clone(tables[0].rates) }],
    }, duplicateHarness.strapi),
    /already has this vendor, service, delivery type, and package type/,
  )
  assert.deepStrictEqual(duplicateHarness.getState(), createState)

  const existingDuplicateState = clone(initialState)
  existingDuplicateState.rate_card_collections[0] = {
    collection_id: "old-1",
    vendor: "ups",
    vendor_service: "65",
    delivery_type: "export",
    package_type: null,
  }
  const existingDuplicateHarness = createHarness(existingDuplicateState)
  await assert.rejects(
    () => replaceRateCardGroup({ jobId: "job-1", tables }, existingDuplicateHarness.strapi),
    /already has this vendor, service, delivery type, and package type/,
  )
  assert.deepStrictEqual(existingDuplicateHarness.getState(), existingDuplicateState)

  const typeClashState = clone(initialState)
  typeClashState.rate_card_collections[0] = {
    collection_id: "old-1",
    vendor: "ups",
    vendor_service: "65",
    delivery_type: "export",
    package_type: null,
    collection_type: "total",
  }
  const typeClashHarness = createHarness(typeClashState)
  const typeClashSummary = await replaceRateCardGroup({ jobId: "job-1", tables }, typeClashHarness.strapi)
  const typeClashResult = typeClashHarness.getState()
  assert.strictEqual(typeClashSummary.collection_count, 2)
  assert.ok(typeClashResult.rate_card_collections.some((row) => row.collection_id === "old-1" && row.collection_type === "total"))
  assert.ok(typeClashResult.rate_card_collections.some((row) => row.vendor === "ups" && row.collection_type === "freight"))

  console.log("rate-card import replacement transaction checks passed")
}

function createHarness(source, failInsertTable = null) {
  let state = clone(source)

  const trx = (table) => {
    const predicates = []
    const query = {
      select() {
        return query
      },
      where(key, value) {
        predicates.push((row) => row[key] === value)
        return query
      },
      whereIn(key, values) {
        predicates.push((row) => values.includes(row[key]))
        return query
      },
      forUpdate() {
        return query
      },
      async first() {
        return matchingRows()[0]
      },
      async insert(rows) {
        if (table === failInsertTable) throw new Error(`forced ${table} insert failure`)
        state[table].push(...clone(Array.isArray(rows) ? rows : [rows]))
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
        return Promise.resolve(clone(matchingRows())).then(resolve, reject)
      },
    }

    function matchingRows() {
      return state[table].filter((row) => predicates.every((predicate) => predicate(row)))
    }

    return query
  }

  return {
    strapi: {
      db: {
        connection: {
          async transaction(callback) {
            const before = clone(state)
            try {
              return await callback(trx)
            } catch (error) {
              state = before
              throw error
            }
          },
        },
      },
    },
    getState: () => clone(state),
  }
}

function clone(value) {
  return JSON.parse(JSON.stringify(value))
}

run().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
