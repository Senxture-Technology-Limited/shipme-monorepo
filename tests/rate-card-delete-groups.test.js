const assert = require("assert")
const collectionController = require("../dist/src/api/v0/controllers/rate-card-collection").default

async function run() {
  await testDeleteGroupsRemovesLiveData()
  await testDeleteGroupsCleansAddImportDraft()
  await testDeleteGroupsRejectsDraft()
  await testDeleteGroupsRejectsMissing()
  await testDeleteCollectionsRemovesOneTable()
  await testDeleteCollectionsDeletesLastTableAndGroup()
  await testDeleteCollectionsRejectsDraft()
  await testDeleteCollectionsRejectsMissing()
  await testAddCollectionInsertsLiveTable()
  await testAddCollectionCopiesAssignments()
  await testAddCollectionRejectsDuplicateIdentity()
  await testAddCollectionAllowsFreightTotalSameTable()
  await testAddCollectionRejectsMissingCollectionType()
  await testAddCollectionRejectsDraftGroup()
  await testAddCollectionRejectsMissingGroup()
  await testCreateGroupFromCsvInsertsLiveGroup()
  await testCreateGroupFromCsvRejectsMissingTables()
  console.log("rate-card delete groups checks passed")
}

async function testDeleteGroupsRemovesLiveData() {
  const state = {
    rate_card_groups: [
      { group_id: "group-1", is_draft: false },
      { group_id: "group-2", is_draft: false },
    ],
    rate_card_group_members: [
      { group_id: "group-1", collection_id: "collection-1" },
      { group_id: "group-2", collection_id: "collection-2" },
    ],
    rate_card_collections: [
      { collection_id: "collection-1" },
      { collection_id: "collection-2" },
    ],
    rate_cards: [
      { collection_id: "collection-1", price_amt: 1 },
      { collection_id: "collection-2", price_amt: 2 },
    ],
    rate_card_assignments: [
      { source_type: "customer", source_id: "C1", rate_card_collection_id: "collection-1" },
      { source_type: "customer", source_id: "C2", rate_card_collection_id: "collection-1" },
      { source_type: "customer", source_id: "C3", rate_card_collection_id: "collection-2" },
    ],
    rate_card_import_jobs: [],
    rate_card_import_worksheets: [],
    rate_card_import_drafts: [],
  }
  global.strapi = transactionStrapi(state)
  const ctx = context({ group_ids: ["group-1"] })
  await collectionController.deleteGroups(ctx)
  assert.ifError(ctx.error)
  assert.strictEqual(ctx.body.data.deleted_count, 1)
  assert.strictEqual(ctx.body.data.linked_customer_count, 2)
  assert.deepStrictEqual(state.rate_card_groups.map((row) => row.group_id), ["group-2"])
  assert.deepStrictEqual(state.rate_card_collections.map((row) => row.collection_id), ["collection-2"])
  assert.deepStrictEqual(state.rate_cards.map((row) => row.collection_id), ["collection-2"])
  assert.deepStrictEqual(
    state.rate_card_assignments.map((row) => row.rate_card_collection_id),
    ["collection-2"],
  )
}

async function testDeleteGroupsCleansAddImportDraft() {
  const state = {
    rate_card_groups: [
      { group_id: "group-1", is_draft: false },
      { group_id: "draft-group-1", is_draft: true },
    ],
    rate_card_group_members: [
      { group_id: "group-1", collection_id: "collection-1" },
      { group_id: "draft-group-1", collection_id: "draft-1" },
    ],
    rate_card_collections: [
      { collection_id: "collection-1" },
      { collection_id: "draft-1" },
    ],
    rate_cards: [
      { collection_id: "collection-1" },
      { collection_id: "draft-1" },
    ],
    rate_card_assignments: [],
    rate_card_import_jobs: [{
      job_id: "job-1",
      group_id: "group-1",
      draft_group_id: "draft-group-1",
      status: "reviewing",
    }],
    rate_card_import_worksheets: [{ job_id: "job-1", sheet_name: "UPS" }],
    rate_card_import_drafts: [{
      draft_id: "draft-map-1",
      job_id: "job-1",
      draft_group_id: "draft-group-1",
      collection_id: "draft-1",
    }],
  }
  global.strapi = transactionStrapi(state)
  const ctx = context({ group_ids: ["group-1"] })
  await collectionController.deleteGroups(ctx)
  assert.ifError(ctx.error)
  assert.strictEqual(state.rate_card_groups.length, 0)
  assert.strictEqual(state.rate_card_collections.length, 0)
  assert.strictEqual(state.rate_card_import_jobs.length, 0)
  assert.strictEqual(state.rate_card_import_worksheets.length, 0)
  assert.strictEqual(state.rate_card_import_drafts.length, 0)
}

async function testDeleteGroupsRejectsDraft() {
  const state = {
    rate_card_groups: [{ group_id: "draft-group", is_draft: true }],
    rate_card_group_members: [],
    rate_card_collections: [],
    rate_cards: [],
    rate_card_assignments: [],
    rate_card_import_jobs: [],
    rate_card_import_worksheets: [],
    rate_card_import_drafts: [],
  }
  global.strapi = transactionStrapi(state)
  const ctx = context({ group_ids: ["draft-group"] })
  await withoutConsoleLog(() => collectionController.deleteGroups(ctx))
  assert.match(ctx.error, /draft rate card groups cannot be deleted/)
  assert.strictEqual(state.rate_card_groups.length, 1)
}

async function testDeleteGroupsRejectsMissing() {
  const state = {
    rate_card_groups: [{ group_id: "group-1", is_draft: false }],
    rate_card_group_members: [],
    rate_card_collections: [],
    rate_cards: [],
    rate_card_assignments: [],
    rate_card_import_jobs: [],
    rate_card_import_worksheets: [],
    rate_card_import_drafts: [],
  }
  global.strapi = transactionStrapi(state)
  const ctx = context({ group_ids: ["group-1", "missing"] })
  await withoutConsoleLog(() => collectionController.deleteGroups(ctx))
  assert.match(ctx.error, /one or more rate card groups do not exist/)
  assert.strictEqual(state.rate_card_groups.length, 1)
}

async function testDeleteCollectionsRemovesOneTable() {
  const state = {
    rate_card_groups: [
      { group_id: "group-1", is_draft: false },
      { group_id: "group-2", is_draft: false },
    ],
    rate_card_group_members: [
      { group_id: "group-1", collection_id: "collection-1" },
      { group_id: "group-1", collection_id: "collection-2" },
      { group_id: "group-2", collection_id: "collection-3" },
    ],
    rate_card_collections: [
      { collection_id: "collection-1" },
      { collection_id: "collection-2" },
      { collection_id: "collection-3" },
    ],
    rate_cards: [
      { collection_id: "collection-1", price_amt: 1 },
      { collection_id: "collection-2", price_amt: 2 },
      { collection_id: "collection-3", price_amt: 3 },
    ],
    rate_card_assignments: [
      { source_type: "customer", source_id: "C1", rate_card_collection_id: "collection-1" },
      { source_type: "customer", source_id: "C1", rate_card_collection_id: "collection-2" },
      { source_type: "customer", source_id: "C2", rate_card_collection_id: "collection-3" },
    ],
    rate_card_import_jobs: [],
    rate_card_import_worksheets: [],
    rate_card_import_drafts: [],
  }
  global.strapi = transactionStrapi(state)
  const ctx = context({ collection_id: "collection-1" })
  await collectionController.deleteCollections(ctx)
  assert.ifError(ctx.error)
  assert.strictEqual(ctx.body.data.deleted_count, 1)
  assert.strictEqual(ctx.body.data.group_deleted, false)
  assert.strictEqual(ctx.body.data.group_id, "group-1")
  assert.strictEqual(ctx.body.data.linked_customer_count, 1)
  assert.deepStrictEqual(state.rate_card_groups.map((row) => row.group_id), ["group-1", "group-2"])
  assert.deepStrictEqual(state.rate_card_collections.map((row) => row.collection_id), ["collection-2", "collection-3"])
  assert.deepStrictEqual(state.rate_cards.map((row) => row.collection_id), ["collection-2", "collection-3"])
  assert.deepStrictEqual(
    state.rate_card_assignments.map((row) => row.rate_card_collection_id),
    ["collection-2", "collection-3"],
  )
}

async function testDeleteCollectionsDeletesLastTableAndGroup() {
  const state = {
    rate_card_groups: [
      { group_id: "group-1", is_draft: false },
      { group_id: "draft-group-1", is_draft: true },
    ],
    rate_card_group_members: [
      { group_id: "group-1", collection_id: "collection-1" },
      { group_id: "draft-group-1", collection_id: "draft-1" },
    ],
    rate_card_collections: [
      { collection_id: "collection-1" },
      { collection_id: "draft-1" },
    ],
    rate_cards: [
      { collection_id: "collection-1" },
      { collection_id: "draft-1" },
    ],
    rate_card_assignments: [
      { source_type: "customer", source_id: "C1", rate_card_collection_id: "collection-1" },
    ],
    rate_card_import_jobs: [{
      job_id: "job-1",
      group_id: "group-1",
      draft_group_id: "draft-group-1",
      status: "reviewing",
    }],
    rate_card_import_worksheets: [{ job_id: "job-1", sheet_name: "UPS" }],
    rate_card_import_drafts: [{
      draft_id: "draft-map-1",
      job_id: "job-1",
      draft_group_id: "draft-group-1",
      collection_id: "draft-1",
    }],
  }
  global.strapi = transactionStrapi(state)
  const ctx = context({ collection_id: "collection-1" })
  await collectionController.deleteCollections(ctx)
  assert.ifError(ctx.error)
  assert.strictEqual(ctx.body.data.deleted_count, 1)
  assert.strictEqual(ctx.body.data.group_deleted, true)
  assert.strictEqual(ctx.body.data.linked_customer_count, 1)
  assert.strictEqual(state.rate_card_groups.length, 0)
  assert.strictEqual(state.rate_card_collections.length, 0)
  assert.strictEqual(state.rate_card_assignments.length, 0)
  assert.strictEqual(state.rate_card_import_jobs.length, 0)
  assert.strictEqual(state.rate_card_import_worksheets.length, 0)
  assert.strictEqual(state.rate_card_import_drafts.length, 0)
}

async function testDeleteCollectionsRejectsDraft() {
  const state = {
    rate_card_groups: [{ group_id: "draft-group", is_draft: true }],
    rate_card_group_members: [
      { group_id: "draft-group", collection_id: "draft-1" },
    ],
    rate_card_collections: [{ collection_id: "draft-1" }],
    rate_cards: [],
    rate_card_assignments: [],
    rate_card_import_jobs: [],
    rate_card_import_worksheets: [],
    rate_card_import_drafts: [],
  }
  global.strapi = transactionStrapi(state)
  const ctx = context({ collection_id: "draft-1" })
  await withoutConsoleLog(() => collectionController.deleteCollections(ctx))
  assert.match(ctx.error, /draft rate card groups cannot be deleted/)
  assert.strictEqual(state.rate_card_groups.length, 1)
  assert.strictEqual(state.rate_card_collections.length, 1)
}

async function testDeleteCollectionsRejectsMissing() {
  const state = {
    rate_card_groups: [{ group_id: "group-1", is_draft: false }],
    rate_card_group_members: [
      { group_id: "group-1", collection_id: "collection-1" },
    ],
    rate_card_collections: [{ collection_id: "collection-1" }],
    rate_cards: [],
    rate_card_assignments: [],
    rate_card_import_jobs: [],
    rate_card_import_worksheets: [],
    rate_card_import_drafts: [],
  }
  global.strapi = transactionStrapi(state)
  const ctx = context({ collection_id: "missing" })
  await withoutConsoleLog(() => collectionController.deleteCollections(ctx))
  assert.match(ctx.error, /invalid collection_id/)
  assert.strictEqual(state.rate_card_collections.length, 1)
}

async function testAddCollectionInsertsLiveTable() {
  const state = liveGroupState()
  global.strapi = transactionStrapi(state)
  const ctx = context({
    group_id: "group-1",
    collection_type: "freight",
    table: { ...canonicalTable(), name: "CSV UPS Saver" },
  })
  await collectionController.addCollection(ctx)
  assert.ifError(ctx.error)
  assert.strictEqual(state.rate_card_collections.length, 2)
  assert.strictEqual(state.rate_card_group_members.length, 2)
  assert.strictEqual(state.rate_cards.length, 1)
  assert.strictEqual(ctx.body.data.group_id, "group-1")
  assert.ok(ctx.body.data.collection_id)
  assert.strictEqual(ctx.body.data.rate_count, 1)
  const added = state.rate_card_collections.find((row) => row.collection_id === ctx.body.data.collection_id)
  assert.strictEqual(added.vendor, "ups")
  assert.strictEqual(added.vendor_service, "65")
  assert.strictEqual(added.delivery_type, "export")
  assert.strictEqual(added.collection_type, "freight")
  assert.strictEqual(added.name, "CSV UPS Saver")
  assert.ok(added.published_at)
}

async function testAddCollectionCopiesAssignments() {
  const state = liveGroupState({
    rate_card_group_assignments: [
      { source_type: "customer", source_id: "C1", group_id: "group-1" },
      { source_type: "customer", source_id: "C2", group_id: "group-1" },
    ],
    rate_card_assignments: [
      { source_type: "customer", source_id: "C1", rate_card_collection_id: "collection-1" },
      { source_type: "customer", source_id: "C2", rate_card_collection_id: "collection-1" },
    ],
  })
  global.strapi = transactionStrapi(state)
  const ctx = context({
    group_id: "group-1",
    collection_type: "freight",
    table: canonicalTable(),
  })
  await collectionController.addCollection(ctx)
  assert.ifError(ctx.error)
  const addedId = ctx.body.data.collection_id
  assert.strictEqual(ctx.body.data.linked_customer_count, 2)
  assert.deepStrictEqual(
    state.rate_card_assignments
      .filter((row) => row.rate_card_collection_id === addedId)
      .map((row) => row.source_id)
      .sort(),
    ["C1", "C2"],
  )
}

async function testAddCollectionRejectsDuplicateIdentity() {
  const state = liveGroupState({
    rate_card_collections: [{
      collection_id: "collection-1",
      vendor: "ups",
      vendor_service: "65",
      delivery_type: "export",
      package_type: null,
      collection_type: "freight",
    }],
  })
  global.strapi = transactionStrapi(state)
  const ctx = context({
    group_id: "group-1",
    collection_type: "freight",
    table: canonicalTable(),
  })
  await withoutConsoleLog(() => collectionController.addCollection(ctx))
  assert.match(ctx.error, /already has this vendor, service, delivery type, and package type/)
  assert.strictEqual(state.rate_card_collections.length, 1)
  assert.strictEqual(state.rate_cards.length, 0)
}

async function testAddCollectionAllowsFreightTotalSameTable() {
  const state = liveGroupState({
    rate_card_collections: [{
      collection_id: "collection-1",
      vendor: "ups",
      vendor_service: "65",
      delivery_type: "export",
      package_type: null,
      collection_type: "freight",
    }],
  })
  global.strapi = transactionStrapi(state)
  const ctx = context({
    group_id: "group-1",
    collection_type: "total",
    table: canonicalTable(),
  })
  await collectionController.addCollection(ctx)
  assert.ifError(ctx.error)
  assert.strictEqual(state.rate_card_collections.length, 2)
  assert.ok(state.rate_card_collections.some((row) => row.collection_type === "total"))
}

async function testAddCollectionRejectsMissingCollectionType() {
  const state = liveGroupState()
  global.strapi = transactionStrapi(state)
  const ctx = context({
    group_id: "group-1",
    table: canonicalTable(),
  })
  await withoutConsoleLog(() => collectionController.addCollection(ctx))
  assert.match(ctx.error, /collection_type must be total or freight/)
  assert.strictEqual(state.rate_card_collections.length, 1)
}

async function testAddCollectionRejectsDraftGroup() {
  const state = liveGroupState({
    rate_card_groups: [{
      group_id: "group-1",
      name: "Draft",
      public: false,
      is_draft: true,
      collection_type: "freight",
    }],
  })
  global.strapi = transactionStrapi(state)
  const ctx = context({
    group_id: "group-1",
    collection_type: "freight",
    table: canonicalTable(),
  })
  await withoutConsoleLog(() => collectionController.addCollection(ctx))
  assert.match(ctx.error, /draft rate card groups cannot be updated/)
  assert.strictEqual(state.rate_card_collections.length, 1)
}

async function testAddCollectionRejectsMissingGroup() {
  const state = liveGroupState()
  global.strapi = transactionStrapi(state)
  const ctx = context({
    group_id: "missing",
    collection_type: "freight",
    table: canonicalTable(),
  })
  await withoutConsoleLog(() => collectionController.addCollection(ctx))
  assert.match(ctx.error, /rate card group does not exist/)
  assert.strictEqual(state.rate_card_collections.length, 1)
}

async function testCreateGroupFromCsvInsertsLiveGroup() {
  const state = liveGroupState({
    rate_card_groups: [],
    rate_card_group_members: [],
    rate_card_collections: [],
  })
  global.strapi = transactionStrapi(state)
  const ctx = context({
    name: "CSV Group",
    public: true,
    collection_type: "total",
    tables: [{ ...canonicalTable(), name: "CSV UPS Saver" }],
  })
  await collectionController.createGroupFromCsv(ctx)
  assert.ifError(ctx.error)
  assert.strictEqual(state.rate_card_groups.length, 1)
  assert.strictEqual(state.rate_card_group_members.length, 1)
  assert.strictEqual(state.rate_card_collections.length, 1)
  assert.strictEqual(state.rate_cards.length, 1)
  assert.strictEqual(state.rate_card_import_jobs.length, 0)
  assert.strictEqual(state.rate_card_groups[0].name, "CSV Group")
  assert.strictEqual(state.rate_card_groups[0].collection_type, "total")
  assert.strictEqual(state.rate_card_groups[0].public, true)
  assert.strictEqual(state.rate_card_groups[0].is_draft, false)
  assert.strictEqual(state.rate_card_collections[0].name, "CSV UPS Saver")
  assert.strictEqual(state.rate_card_collections[0].collection_type, "total")
  assert.strictEqual(ctx.body.data.group_id, state.rate_card_groups[0].group_id)
  assert.strictEqual(ctx.body.data.collection_ids[0], state.rate_card_collections[0].collection_id)
  assert.strictEqual(ctx.body.data.rate_count, 1)
}

async function testCreateGroupFromCsvRejectsMissingTables() {
  const state = liveGroupState({
    rate_card_groups: [],
    rate_card_group_members: [],
    rate_card_collections: [],
  })
  global.strapi = transactionStrapi(state)
  const ctx = context({
    name: "CSV Group",
    public: false,
    collection_type: "freight",
    tables: [],
  })
  await withoutConsoleLog(() => collectionController.createGroupFromCsv(ctx))
  assert.match(ctx.error, /at least one CSV rate card or linked service table is required/)
  assert.strictEqual(state.rate_card_groups.length, 0)
}

function liveGroupState(overrides = {}) {
  return {
    rate_card_groups: [{
      group_id: "group-1",
      name: "Live",
      public: true,
      is_draft: false,
      collection_type: "freight",
    }],
    rate_card_group_members: [
      { group_id: "group-1", collection_id: "collection-1" },
    ],
    rate_card_collections: [{
      collection_id: "collection-1",
      vendor: "dhl",
      vendor_service: "P",
      delivery_type: "export",
      package_type: null,
    }],
    rate_cards: [],
    rate_card_assignments: [],
    rate_card_group_assignments: [],
    rate_card_import_jobs: [],
    rate_card_import_worksheets: [],
    rate_card_import_drafts: [],
    ...overrides,
  }
}

function canonicalTable() {
  return {
    vendor: "ups",
    service: "65",
    delivery_type: "export",
    package_type: null,
    currency: "HKD",
    weight_unit: "KGS",
    rates: [{
      weight_from: 1,
      weight_till: 1,
      price_amt: 100,
      weight_unit: "KGS",
      price_ccy: "HKD",
      to_code: "1",
      to_code_type: "zone",
      source_sheet: "csv",
      source_cell: "B2",
    }],
  }
}

function transactionStrapi(state) {
  const connection = {
    async transaction(callback) {
      return await callback((table) => {
        if (!Array.isArray(state[table])) state[table] = []
        return query(state[table])
      })
    },
  }
  return { db: { connection } }
}

function query(rows) {
  const predicates = []
  const api = {
    select() {
      return api
    },
    where(key, value) {
      if (typeof key === "object") {
        Object.entries(key).forEach(([field, expected]) => {
          predicates.push((row) => row[field] === expected)
        })
      } else {
        predicates.push((row) => row[key] === value)
      }
      return api
    },
    whereIn(key, values) {
      predicates.push((row) => values.includes(row[key]))
      return api
    },
    forUpdate() {
      return api
    },
    async insert(values) {
      rows.push(...clone(Array.isArray(values) ? values : [values]))
    },
    async update(values) {
      const payload = clone(values)
      matching().forEach((row) => Object.assign(row, payload))
      return matching().length
    },
    async del() {
      const matchedRows = new Set(matching())
      let removedCount = 0
      for (let index = rows.length - 1; index >= 0; index -= 1) {
        if (!matchedRows.has(rows[index])) continue
        rows.splice(index, 1)
        removedCount += 1
      }
      return removedCount
    },
    async first() {
      return clone(matching()[0])
    },
    then(resolve, reject) {
      return Promise.resolve(clone(matching())).then(resolve, reject)
    },
  }
  function matching() {
    return rows.filter((row) => predicates.every((predicate) => predicate(row)))
  }
  return api
}

function context(body) {
  const ctx = {
    request: { body },
    error: null,
    body: null,
    badRequest(message) {
      ctx.error = String(message)
    },
  }
  return ctx
}

async function withoutConsoleLog(callback) {
  const original = console.log
  console.log = () => {}
  try {
    return await callback()
  } finally {
    console.log = original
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
