const assert = require("assert")
const collectionController = require("../dist/src/api/v0/controllers/rate-card-collection").default

async function run() {
  await testUpdateCollectionRenamesLiveTable()
  await testUpdateCollectionAllowsEmptyName()
  await testUpdateCollectionChangesType()
  await testUpdateCollectionRejectsDuplicateType()
  await testUpdateGroupChangesCurrencyOnAllTables()
  await testUpdateGroupRejectsInvalidCurrency()
  await testUpdateCollectionRejectsDraft()
  await testMergeRenamesServiceTables()
  await testMergeKeepsExistingNamesWhenOmitted()
  await testMergeRejectsUnknownCollectionName()
  console.log("rate-card service table name checks passed")
}

async function testUpdateCollectionRenamesLiveTable() {
  const state = liveState()
  global.strapi = transactionStrapi(state)
  const ctx = context({
    collection_id: "collection-1",
    name: "  UPS Export IP  ",
  })
  await collectionController.updateCollection(ctx)
  assert.ifError(ctx.error)
  assert.strictEqual(ctx.body.data.name, "UPS Export IP")
  assert.strictEqual(findById(state.rate_card_collections, "collection-1").name, "UPS Export IP")
}

async function testUpdateCollectionAllowsEmptyName() {
  const state = liveState()
  global.strapi = transactionStrapi(state)
  const ctx = context({
    collection_id: "collection-1",
    name: "   ",
  })
  await collectionController.updateCollection(ctx)
  assert.ifError(ctx.error)
  assert.strictEqual(ctx.body.data.name, "")
  assert.strictEqual(findById(state.rate_card_collections, "collection-1").name, "")
}

async function testUpdateCollectionChangesType() {
  const state = liveState()
  global.strapi = transactionStrapi(state)
  const ctx = context({
    collection_id: "collection-1",
    name: "UPS Export IP",
    collection_type: "total",
  })
  await collectionController.updateCollection(ctx)
  assert.ifError(ctx.error)
  assert.strictEqual(ctx.body.data.collection_type, "total")
  assert.strictEqual(findById(state.rate_card_collections, "collection-1").collection_type, "total")
}

async function testUpdateCollectionRejectsDuplicateType() {
  const state = liveState()
  state.rate_card_collections.push({
    collection_id: "collection-2",
    name: "UPS Export IP Total",
    vendor: "ups",
    vendor_service: "65",
    delivery_type: "export",
    package_type: null,
    collection_type: "total",
  })
  state.rate_card_group_members.push({ group_id: "live-group", collection_id: "collection-2" })
  global.strapi = transactionStrapi(state)
  const ctx = context({
    collection_id: "collection-1",
    name: "UPS Export IP",
    collection_type: "total",
  })
  await withoutConsoleLog(() => collectionController.updateCollection(ctx))
  assert.match(ctx.error, /already has this vendor, service, delivery type, and package type/)
  assert.strictEqual(findById(state.rate_card_collections, "collection-1").collection_type, "freight")
}

async function testUpdateGroupChangesCurrencyOnAllTables() {
  const state = liveState()
  state.rate_card_collections.push({ collection_id: "collection-2", name: "Other UPS" })
  state.rate_card_group_members.push({ group_id: "live-group", collection_id: "collection-2" })
  state.rate_cards.push({ id: 3, collection_id: "collection-2", price_ccy: "HKD" })
  global.strapi = transactionStrapi(state)
  const ctx = context({
    group_id: "live-group",
    name: "Live",
    public: true,
    collection_type: "freight",
    currency: "usd",
  })
  await collectionController.updateGroup(ctx)
  assert.ifError(ctx.error)
  assert.strictEqual(ctx.body.data.currency, "USD")
  assert.deepStrictEqual(state.rate_cards.map((rate) => rate.price_ccy), ["USD", "USD", "USD"])
}

async function testUpdateGroupRejectsInvalidCurrency() {
  const state = liveState()
  global.strapi = transactionStrapi(state)
  const ctx = context({
    group_id: "live-group",
    name: "Live",
    public: true,
    collection_type: "freight",
    currency: "US",
  })
  await withoutConsoleLog(() => collectionController.updateGroup(ctx))
  assert.match(ctx.error, /currency must be a three-letter code/)
  assert.deepStrictEqual(state.rate_cards.map((rate) => rate.price_ccy), ["HKD", "HKD"])
}

async function testUpdateCollectionRejectsDraft() {
  const state = liveState()
  state.rate_card_groups[0].is_draft = true
  global.strapi = transactionStrapi(state)
  const ctx = context({
    collection_id: "collection-1",
    name: "Draft name",
  })
  await withoutConsoleLog(() => collectionController.updateCollection(ctx))
  assert.match(ctx.error, /draft rate card groups and collections cannot be updated/)
  assert.strictEqual(findById(state.rate_card_collections, "collection-1").name, "Original UPS")
}

async function testMergeRenamesServiceTables() {
  const state = mergeState()
  global.strapi = transactionStrapi(state)
  const ctx = context({
    name: "Merged Card",
    public: false,
    collection_type: "freight",
    collection_ids: ["collection-1", "collection-2"],
    collection_names: [
      { collection_id: "collection-1", name: "  UPS Export  " },
      { collection_id: "collection-2", name: "FedEx Export" },
    ],
  })
  await collectionController.merge(ctx)
  assert.ifError(ctx.error)
  assert.strictEqual(findById(state.rate_card_collections, "collection-1").name, "UPS Export")
  assert.strictEqual(findById(state.rate_card_collections, "collection-2").name, "FedEx Export")
}

async function testMergeKeepsExistingNamesWhenOmitted() {
  const state = mergeState()
  global.strapi = transactionStrapi(state)
  const ctx = context({
    name: "Merged Card",
    public: false,
    collection_type: "freight",
    collection_ids: ["collection-1", "collection-2"],
  })
  await collectionController.merge(ctx)
  assert.ifError(ctx.error)
  assert.strictEqual(findById(state.rate_card_collections, "collection-1").name, "Original UPS")
  assert.strictEqual(findById(state.rate_card_collections, "collection-2").name, "Original FedEx")
}

async function testMergeRejectsUnknownCollectionName() {
  const state = mergeState()
  global.strapi = transactionStrapi(state)
  const ctx = context({
    name: "Merged Card",
    public: false,
    collection_type: "freight",
    collection_ids: ["collection-1", "collection-2"],
    collection_names: [
      { collection_id: "missing", name: "Nope" },
    ],
  })
  await collectionController.merge(ctx)
  assert.match(ctx.error, /collection_names contains unknown collection_id/)
  assert.strictEqual(findById(state.rate_card_collections, "collection-1").name, "Original UPS")
}

function liveState() {
  return {
    rate_card_collections: [
      {
        collection_id: "collection-1",
        name: "Original UPS",
        vendor: "ups",
        vendor_service: "65",
        delivery_type: "export",
        package_type: null,
        collection_type: "freight",
      },
    ],
    rate_card_group_members: [
      { group_id: "live-group", collection_id: "collection-1" },
    ],
    rate_card_groups: [
      { group_id: "live-group", is_draft: false },
    ],
    rate_cards: [
      { id: 1, collection_id: "collection-1", price_ccy: "HKD" },
      { id: 2, collection_id: "collection-1", price_ccy: "HKD" },
    ],
  }
}

function mergeState() {
  return {
    rate_card_collections: [
      {
        collection_id: "collection-1",
        name: "Original UPS",
        vendor: "ups",
        vendor_service: "65",
        delivery_type: "export",
        package_type: null,
      },
      {
        collection_id: "collection-2",
        name: "Original FedEx",
        vendor: "fedex",
        vendor_service: "FEDEX_INTERNATIONAL_PRIORITY",
        delivery_type: "export",
        package_type: null,
      },
    ],
    rate_card_group_members: [
      { group_id: "group-1", collection_id: "collection-1" },
      { group_id: "group-2", collection_id: "collection-2" },
    ],
    rate_card_groups: [
      { group_id: "group-1", is_draft: false },
      { group_id: "group-2", is_draft: false },
    ],
    rate_card_assignments: [],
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

function findById(rows, collectionId) {
  return rows.find((row) => row.collection_id === collectionId)
}

function clone(value) {
  if (value === undefined) return undefined
  return JSON.parse(JSON.stringify(value))
}

run().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
