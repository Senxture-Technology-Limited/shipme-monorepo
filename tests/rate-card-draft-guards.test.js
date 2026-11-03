const assert = require("assert")
const fs = require("fs")
const path = require("path")
const RateCardCollectionDAO = require("../dist/src/api/dao/services/RateCardCollectionDAO").default
const collectionController = require("../dist/src/api/v0/controllers/rate-card-collection").default
const rateController = require("../dist/src/api/v0/controllers/rate-card").default
const rateCardSvc = require("../dist/src/api/svc/services/rate-card-svc").default

async function run() {
  testMigrationIsReplaySafeAndScoped()
  testRateCardTablesUseInnoDB()
  testGroupBackfillIsReplaySafe()
  await testAdminListReturnsGroupsIncludingDrafts()
  await testAdminListSearchMatchesGroupOrIncludedCollection()
  await testUnfilteredListsExcludeDraftRows()
  await testPricingIgnoresDraftAssignmentAndBlocksFallback()
  await testAssignRejectsDraftCollection()
  await testAssignmentLocksLiveMembership()
  await testGroupAssignmentCoversEveryMember()
  await testGroupUnassignmentRemovesEveryMember()
  await testMergeRejectsDraftCollection()
  await testUpdateRejectsDraftGroup()
  await testCreateOrUpdateRejectsGroupMismatch()
  console.log("rate-card draft visibility and mutation guard checks passed")
}

function testMigrationIsReplaySafeAndScoped() {
  const sql = fs.readFileSync(
    path.join(__dirname, "../migration/rate-card-production-drafts.20260801.sql"),
    "utf8",
  )
  assert.ok(sql.indexOf("information_schema.columns") < sql.indexOf("DELETE FROM rate_card_import_drafts"))
  assert.ok(!sql.includes("DELETE FROM rate_card_import_drafts;"))
  assert.match(sql, /DELETE FROM rate_card_import_drafts\s+WHERE draft_group_id IS NULL;/)
  assert.match(sql, /DELETE FROM rate_card_import_jobs\s+WHERE draft_group_id IS NULL/)
  assert.match(sql, /information_schema\.statistics/)
  assert.match(sql, /rate_card_import_jobs_draft_group_index \(draft_group_id\(191\)\)/)
  assert.match(sql, /rate_card_import_drafts_collection_id_unique \(collection_id\(191\)\)/)
  assert.match(sql, /rate_card_import_drafts_draft_group_index \(draft_group_id\(191\)\)/)
  const convertedTables = [
    "rate_card_groups",
    "rate_card_group_members",
    "rate_card_import_jobs",
    "rate_card_import_worksheets",
    "rate_card_import_drafts",
  ]
  convertedTables.forEach((tableName) => {
    assert.match(sql, new RegExp(`ALTER TABLE ${tableName} ENGINE=InnoDB ROW_FORMAT=DYNAMIC`))
  })
}

function testRateCardTablesUseInnoDB() {
  const groupSql = fs.readFileSync(
    path.join(__dirname, "../migration/rate-card-group.20260621.sql"),
    "utf8",
  )
  const reviewSql = fs.readFileSync(
    path.join(__dirname, "../migration/rate-card-import-review.20260730.sql"),
    "utf8",
  )
  assert.strictEqual(
    (groupSql.match(/ENGINE=InnoDB ROW_FORMAT=DYNAMIC/g) || []).length,
    2,
  )
  assert.strictEqual(
    (reviewSql.match(/ENGINE=InnoDB ROW_FORMAT=DYNAMIC/g) || []).length,
    2,
  )
}

function testGroupBackfillIsReplaySafe() {
  const sql = fs.readFileSync(
    path.join(__dirname, "../migration/rate-card-group-backfill.20260802.sql"),
    "utf8",
  )
  assert.match(sql, /UPDATE rate_card_groups\s+SET is_draft = 0\s+WHERE is_draft IS NULL;/)
  assert.match(sql, /INSERT INTO rate_card_groups/)
  assert.match(sql, /INSERT INTO rate_card_group_members/)
  assert.match(sql, /NOT EXISTS \(\s+SELECT 1\s+FROM rate_card_group_members/)
  assert.ok(!sql.includes("DELETE FROM"))
}

async function testAdminListReturnsGroupsIncludingDrafts() {
  const tables = {
    collections: [
      { collection_id: "live-collection", createdAt: "2026-01-01", publishedAt: "2026-01-01" },
      { collection_id: "draft-collection", createdAt: "2026-01-02", publishedAt: null },
      { collection_id: "orphan-collection", createdAt: "2026-01-03", publishedAt: null },
    ],
    groups: [
      {
        group_id: "live-group",
        name: "Live",
        is_draft: false,
        collection_type: "freight",
        createdAt: "2026-01-01",
        publishedAt: "2026-01-01",
      },
      {
        group_id: "draft-group",
        name: "Draft",
        is_draft: true,
        collection_type: "freight",
        createdAt: "2026-01-02",
        publishedAt: null,
      },
      {
        group_id: "empty-draft-group",
        name: "Queued Draft",
        is_draft: true,
        collection_type: "total",
        createdAt: "2026-01-03",
        publishedAt: null,
      },
    ],
    members: [
      { group_id: "live-group", collection_id: "live-collection", publishedAt: "2026-01-01" },
      { group_id: "draft-group", collection_id: "draft-collection", publishedAt: null },
    ],
    jobs: [
      {
        job_id: "job-draft",
        draft_group_id: "draft-group",
        status: "reviewing",
        progress: 70,
        message: "Ready for review",
      },
      {
        job_id: "job-empty",
        draft_group_id: "empty-draft-group",
        status: "queued",
        progress: 0,
        message: "Queued",
      },
    ],
  }
  global.strapi = {
    db: {
      query(uid) {
        return {
          async findMany(options = {}) {
            if (uid === "api::dao.rate-card-collection") return clone(tables.collections)
            if (uid === "api::dao.rate-card-group-member") return clone(tables.members)
            if (uid === "api::dao.rate-card-group") return clone(tables.groups)
            if (uid === "api::rate-card-import-job.rate-card-import-job") return clone(tables.jobs)
            throw new Error(`unsupported uid ${uid}`)
          },
        }
      },
    },
  }
  const result = await RateCardCollectionDAO.list({
    query: {},
    pagination: { page: 1, size: 20 },
  })
  assert.strictEqual(result.list.length, 3)
  assert.ok(result.list.every((row) => row.rate_card_group_id))
  assert.ok(!result.list.some((row) => row.collection_id === "orphan-collection"))
  const draft = result.list.find((row) => row.rate_card_group_id === "draft-group")
  assert.strictEqual(draft.is_draft, true)
  assert.strictEqual(draft.rate_card_collection_list.length, 1)
  assert.strictEqual(draft.rate_card_import_job_id, "job-draft")
  assert.strictEqual(draft.rate_card_import_job_status, "reviewing")
  const emptyDraft = result.list.find((row) => row.rate_card_group_id === "empty-draft-group")
  assert.strictEqual(emptyDraft.rate_card_group_member_count, 0)
  assert.strictEqual(emptyDraft.rate_card_import_job_id, "job-empty")
}

async function testAdminListSearchMatchesGroupOrIncludedCollection() {
  const tables = {
    collections: [
      { collection_id: "alpha-collection", name: "Alpha Express", createdAt: "2026-01-01", publishedAt: "2026-01-01" },
      { collection_id: "beta-collection", name: "Beta Ground", createdAt: "2026-01-01", publishedAt: "2026-01-01" },
      { collection_id: "gamma-collection", name: "Gamma Saver", createdAt: "2026-01-02", publishedAt: "2026-01-02" },
    ],
    groups: [
      { group_id: "queue-group", name: "Queue West", is_draft: false, createdAt: "2026-01-03" },
      { group_id: "alpha-group", name: "Unrelated", is_draft: false, createdAt: "2026-01-02" },
      { group_id: "miss-group", name: "Other", is_draft: false, createdAt: "2026-01-01" },
    ],
    members: [
      { group_id: "queue-group", collection_id: "beta-collection" },
      { group_id: "alpha-group", collection_id: "alpha-collection" },
      { group_id: "alpha-group", collection_id: "beta-collection" },
      { group_id: "miss-group", collection_id: "gamma-collection" },
    ],
    jobs: [],
  }
  global.strapi = {
    db: {
      query(uid) {
        return {
          async findMany() {
            if (uid === "api::dao.rate-card-collection") return clone(tables.collections)
            if (uid === "api::dao.rate-card-group-member") return clone(tables.members)
            if (uid === "api::dao.rate-card-group") return clone(tables.groups)
            if (uid === "api::rate-card-import-job.rate-card-import-job") return clone(tables.jobs)
            throw new Error(`unsupported uid ${uid}`)
          },
        }
      },
    },
  }

  const byGroup = await RateCardCollectionDAO.list({
    query: { name: "QUEUE" },
    pagination: { page: 1, size: 20 },
  })
  assert.deepStrictEqual(byGroup.list.map((row) => row.rate_card_group_id), ["queue-group"])
  assert.strictEqual(byGroup.pagination.total, 1)
  assert.deepStrictEqual(
    byGroup.list[0].rate_card_collection_list.map((collection) => collection.collection_id),
    ["beta-collection"],
  )

  const byInclude = await RateCardCollectionDAO.list({
    query: { name: "alpha" },
    pagination: { page: 1, size: 20 },
  })
  assert.deepStrictEqual(byInclude.list.map((row) => row.rate_card_group_id), ["alpha-group"])
  assert.deepStrictEqual(
    byInclude.list[0].rate_card_collection_list.map((collection) => collection.collection_id).sort(),
    ["alpha-collection", "beta-collection"],
  )

  const miss = await RateCardCollectionDAO.list({
    query: { name: "nope" },
    pagination: { page: 1, size: 20 },
  })
  assert.strictEqual(miss.list.length, 0)
  assert.strictEqual(miss.pagination.total, 0)
}

async function testUnfilteredListsExcludeDraftRows() {
  const rows = visibilityRows()
  global.strapi = visibilityStrapi(rows)

  const listAllContext = context({ query: {} })
  await collectionController.listAll(listAllContext)
  assert.deepStrictEqual(
    listAllContext.body.data.map((collection) => collection.collection_id),
    ["live-collection"],
  )

  const assignedContext = context({ query: { source_id: "C1" } })
  await collectionController.listAssigned(assignedContext)
  assert.deepStrictEqual(
    assignedContext.body.data.map((group) => group.rate_card_group_id),
    ["live-group"],
  )

  const assignableContext = context({})
  await collectionController.listAssignableGroups(assignableContext)
  assert.deepStrictEqual(
    assignableContext.body.data.map((group) => group.rate_card_group_id),
    ["live-group"],
  )

  const rateContext = context({ query: {} })
  await rateController.listAll(rateContext)
  assert.deepStrictEqual(
    rateContext.body.map((rate) => rate.collection_id),
    ["live-collection"],
  )
}

async function testPricingIgnoresDraftAssignmentAndBlocksFallback() {
  const rows = visibilityRows()
  const mocked = visibilityStrapi(rows)
  mocked.query = () => ({
    async findMany() {
      return [
        { source_type: "customer", source_id: "C1", rate_card_collection_id: "missing-collection" },
        { source_type: "customer", source_id: "C1", rate_card_collection_id: "draft-collection" },
      ]
    },
  })
  global.strapi = mocked
  const collection = await rateCardSvc.matchRateCardCollectionByCustomer({
    customerNo: "C1",
    vendor: "ups",
    service: "65",
    isExport: true,
  })
  assert.strictEqual(collection, null)
}

async function testAssignRejectsDraftCollection() {
  const state = {
    rate_card_groups: [{
      group_id: "draft-group",
      is_draft: true,
      published_at: null,
    }],
    rate_card_group_members: [{
      group_id: "draft-group",
      collection_id: "draft-collection",
      published_at: null,
    }],
    rate_card_collections: [{
      collection_id: "draft-collection",
      published_at: null,
    }],
    rate_card_assignments: [],
  }
  global.strapi = transactionStrapi(state)
  const ctx = context({
    source_type: "customer",
    source_id: "C1",
    collection_id: "draft-collection",
  })
  await withoutConsoleLog(() => collectionController.assign(ctx))
  assert.match(ctx.error, /draft rate card collections cannot be assigned/)
  assert.strictEqual(state.rate_card_assignments.length, 0)
}

async function testAssignmentLocksLiveMembership() {
  const lockLog = []
  const state = {
    rate_card_groups: [{
      group_id: "live-group",
      is_draft: false,
      published_at: null,
    }],
    rate_card_group_members: [{
      group_id: "live-group",
      collection_id: "live-collection",
      published_at: null,
    }],
    rate_card_collections: [{
      collection_id: "live-collection",
      published_at: null,
    }],
    rate_card_assignments: [],
  }
  global.strapi = transactionStrapi(state, lockLog)
  const ctx = context({
    source_type: "customer",
    source_id: "C1",
    collection_id: "live-collection",
  })
  await collectionController.assign(ctx)
  assert.ifError(ctx.error)
  assert.deepStrictEqual(lockLog, [
    "rate_card_groups",
    "rate_card_group_members",
    "rate_card_collections",
    "rate_card_assignments",
  ])
  assert.strictEqual(state.rate_card_assignments.length, 1)
}

async function testGroupAssignmentCoversEveryMember() {
  const state = {
    rate_card_groups: [{ group_id: "live-group", is_draft: false }],
    rate_card_group_members: [
      { group_id: "live-group", collection_id: "collection-1" },
      { group_id: "live-group", collection_id: "collection-2" },
    ],
    rate_card_collections: [
      { collection_id: "collection-1" },
      { collection_id: "collection-2" },
    ],
    rate_card_assignments: [{
      source_type: "customer",
      source_id: "C1",
      rate_card_collection_id: "collection-1",
    }],
  }
  global.strapi = transactionStrapi(state)
  const ctx = context({
    source_type: "customer",
    source_id: "C1",
    group_id: "live-group",
  })
  await collectionController.assign(ctx)
  assert.ifError(ctx.error)
  assert.deepStrictEqual(
    state.rate_card_assignments.map((assignment) => assignment.rate_card_collection_id).sort(),
    ["collection-1", "collection-2"],
  )
  assert.deepStrictEqual(
    state.rate_card_group_assignments.map((assignment) => assignment.group_id),
    ["live-group"],
  )
}

async function testGroupUnassignmentRemovesEveryMember() {
  const state = {
    rate_card_groups: [{ group_id: "live-group", is_draft: false }],
    rate_card_group_members: [
      { group_id: "live-group", collection_id: "collection-1" },
      { group_id: "live-group", collection_id: "collection-2" },
    ],
    rate_card_assignments: [
      { source_type: "customer", source_id: "C1", rate_card_collection_id: "collection-1" },
      { source_type: "customer", source_id: "C1", rate_card_collection_id: "collection-2" },
      { source_type: "customer", source_id: "C2", rate_card_collection_id: "collection-1" },
    ],
    rate_card_group_assignments: [
      { source_type: "customer", source_id: "C1", group_id: "live-group" },
    ],
  }
  global.strapi = transactionStrapi(state)
  const ctx = context({
    source_type: "customer",
    source_id: "C1",
    group_id: "live-group",
  })
  await collectionController.unassign(ctx)
  assert.ifError(ctx.error)
  assert.deepStrictEqual(state.rate_card_assignments, [{
    source_type: "customer",
    source_id: "C2",
    rate_card_collection_id: "collection-1",
  }])
}

async function testMergeRejectsDraftCollection() {
  const state = {
    rate_card_collections: [
      { collection_id: "draft-collection" },
      { collection_id: "live-collection" },
    ],
    rate_card_group_members: [
      { group_id: "draft-group", collection_id: "draft-collection" },
      { group_id: "live-group", collection_id: "live-collection" },
    ],
    rate_card_groups: [
      { group_id: "draft-group", is_draft: true },
      { group_id: "live-group", is_draft: false },
    ],
  }
  global.strapi = transactionStrapi(state)
  const ctx = context({
    name: "Merged",
    public: false,
    collection_type: "freight",
    collection_ids: ["draft-collection", "live-collection"],
  })
  await withoutConsoleLog(() => collectionController.merge(ctx))
  assert.match(ctx.error, /draft rate card collections cannot be merged/)
}

async function testUpdateRejectsDraftGroup() {
  global.strapi = transactionStrapi({
    rate_card_groups: [{ group_id: "draft-group", is_draft: true }],
    rate_card_group_members: [],
  })
  const ctx = context({
    group_id: "draft-group",
    name: "Draft",
    public: false,
    collection_type: "freight",
  })
  await withoutConsoleLog(() => collectionController.updateGroup(ctx))
  assert.match(ctx.error, /draft rate card groups cannot be updated/)
}

async function testCreateOrUpdateRejectsGroupMismatch() {
  global.strapi = {
    db: {
      query(uid) {
        return {
          async findOne() {
            if (uid === "api::dao.rate-card-group-member") {
              return { group_id: "actual-group", collection_id: "collection-1" }
            }
            throw new Error("group lookup must not occur after mismatch")
          },
        }
      },
    },
  }
  const ctx = context({
    collection_id: "collection-1",
    group_id: "supplied-group",
    collection_type: "freight",
    vendor_service: "ups;65",
  })
  await rateController.createOrUpdate(ctx)
  assert.match(ctx.error, /must match the collection's actual rate card group/)
}

function visibilityRows() {
  return {
    assignments: [
      { source_type: "customer", source_id: "C1", rate_card_collection_id: "draft-collection" },
      { source_type: "customer", source_id: "C1", rate_card_collection_id: "live-collection" },
    ],
    groupAssignments: [
      { source_type: "customer", source_id: "C1", group_id: "draft-group" },
      { source_type: "customer", source_id: "C1", group_id: "live-group" },
    ],
    collections: [
      {
        collection_id: "live-collection",
        vendor: "ups",
        vendor_service: "65",
        delivery_type: "export",
        collection_type: "freight",
        package_type: null,
        public: true,
        publishedAt: null,
      },
      {
        collection_id: "draft-collection",
        vendor: "ups",
        vendor_service: "65",
        delivery_type: "export",
        collection_type: "freight",
        package_type: null,
        public: false,
        publishedAt: "2026-01-01",
      },
    ],
    groups: [
      { group_id: "live-group", is_draft: false, publishedAt: null },
      { group_id: "draft-group", is_draft: true, publishedAt: "2026-01-01" },
    ],
    members: [
      { group_id: "live-group", collection_id: "live-collection", publishedAt: null },
      { group_id: "draft-group", collection_id: "draft-collection", publishedAt: "2026-01-01" },
    ],
    rates: [
      { id: 1, collection_id: "live-collection", publishedAt: null },
      { id: 2, collection_id: "draft-collection", publishedAt: "2026-01-01" },
    ],
  }
}

function visibilityStrapi(rows) {
  const byUid = {
    "api::dao.rate-card-collection": rows.collections,
    "api::dao.rate-card-group": rows.groups,
    "api::dao.rate-card-group-member": rows.members,
    "api::dao.rate-card": rows.rates,
    "api::rate-card-group-assignment.rate-card-group-assignment": rows.groupAssignments || [],
  }
  return {
    entityService: {
      async findMany(uid) {
        if (uid === "api::rate-card-assignment.rate-card-assignment") return clone(rows.assignments)
        if (uid === "api::dao.rate-card-collection") return clone(rows.collections)
        if (uid === "api::dao.rate-card") return clone(rows.rates)
        throw new Error(`unsupported entity uid ${uid}`)
      },
    },
    db: {
      query(uid) {
        return {
          async findMany(options = {}) {
            return clone((byUid[uid] || []).filter((row) => matchesWhere(row, options.where || {})))
          },
        }
      },
    },
  }
}

function matchesWhere(row, where) {
  return Object.entries(where).every(([key, expected]) => {
    if (expected && Array.isArray(expected.$in)) return expected.$in.includes(row[key])
    if (expected && expected.$null === true) return row[key] == null
    return row[key] === expected
  })
}

function transactionStrapi(state, lockLog = []) {
  const connection = {
    async transaction(callback) {
      return await callback((table) => {
        if (!Array.isArray(state[table])) state[table] = []
        return query(state[table], table, lockLog)
      })
    },
  }
  return { db: { connection } }
}

function query(rows, table, lockLog) {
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
      lockLog.push(table)
      return api
    },
    async insert(values) {
      rows.push(...clone(Array.isArray(values) ? values : [values]))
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
