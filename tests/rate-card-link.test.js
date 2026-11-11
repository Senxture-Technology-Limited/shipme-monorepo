const assert = require("assert")
const collectionController = require("../dist/src/api/v0/controllers/rate-card-collection").default

async function run() {
  await testLinkInsertsLinkedMemberAndCopiesAssignments()
  await testLinkAllowsCrossCollectionType()
  await testLinkAllowsFreightTotalSameTable()
  await testLinkRejectsDuplicateIdentity()
  await testAssignGroupIncludesLinkedCollections()
  await testUnassignLinkedGroupDoesNotLeaveOwnerGroups()
  await testUnassignGroupKeepsCollectionGrantedByOtherGroup()
  await testUnlinkRemovesMemberAndAssignmentUnlessStillGranted()
  await testDeleteOwnedCollectionBreaksInboundLinks()
  await testUpdateGroupSkipsLinkedCollections()
  await testDeleteGroupUnlinksWithoutDestroyingLinkedTables()
  await testCreateGroupFromCsvWithLinksOnly()
  await testListAssignedReturnsAssignedGroupsOnly()
  await testCopyGroupCopiesOwnedRatesAndLinks()
  await testReplaceGroupRequiresFullCoverageAndTransfersOwnerCustomers()
  console.log("rate-card link checks passed")
}

async function testLinkInsertsLinkedMemberAndCopiesAssignments() {
  const state = linkedFixture()
  global.strapi = transactionStrapi(state)
  const ctx = context({ group_id: "group-c", collection_ids: ["collection-3", "collection-4"] })
  await collectionController.link(ctx)
  assert.ifError(ctx.error)
  assert.strictEqual(ctx.body.data.linked_count, 2)
  assert.strictEqual(ctx.body.data.linked_customer_count, 1)
  const linkedMembers = state.rate_card_group_members.filter((row) => row.group_id === "group-c" && row.membership === "linked")
  assert.deepStrictEqual(linkedMembers.map((row) => row.collection_id).sort(), ["collection-3", "collection-4"])
  const customerC = state.rate_card_assignments.filter((row) => row.source_id === "CUST-C")
  assert.deepStrictEqual(
    customerC.map((row) => row.rate_card_collection_id).sort(),
    ["collection-3", "collection-4", "collection-7", "collection-8"],
  )
}

async function testLinkAllowsCrossCollectionType() {
  const state = linkedFixture()
  state.rate_card_collections.find((row) => row.collection_id === "collection-4").collection_type = "total"
  global.strapi = transactionStrapi(state)
  const ctx = context({ group_id: "group-c", collection_ids: ["collection-4"] })
  await collectionController.link(ctx)
  assert.ifError(ctx.error)
  assert.strictEqual(ctx.body.data.linked_count, 1)
  assert.ok(state.rate_card_group_members.some((row) => (
    row.group_id === "group-c" && row.collection_id === "collection-4" && row.membership === "linked"
  )))
}

async function testLinkAllowsFreightTotalSameTable() {
  const state = linkedFixture()
  const collection4 = state.rate_card_collections.find((row) => row.collection_id === "collection-4")
  collection4.vendor = "ups"
  collection4.vendor_service = "65"
  collection4.delivery_type = "export"
  collection4.package_type = null
  collection4.collection_type = "total"
  global.strapi = transactionStrapi(state)
  const ctx = context({ group_id: "group-c", collection_ids: ["collection-4"] })
  await collectionController.link(ctx)
  assert.ifError(ctx.error)
  assert.strictEqual(ctx.body.data.linked_count, 1)
  assert.ok(state.rate_card_group_members.some((row) => (
    row.group_id === "group-c" && row.collection_id === "collection-4" && row.membership === "linked"
  )))
}

async function testLinkRejectsDuplicateIdentity() {
  const state = linkedFixture()
  state.rate_card_collections.find((row) => row.collection_id === "collection-3").vendor = "ups"
  state.rate_card_collections.find((row) => row.collection_id === "collection-3").vendor_service = "65"
  global.strapi = transactionStrapi(state)
  const ctx = context({ group_id: "group-c", collection_ids: ["collection-3"] })
  await withoutConsoleLog(() => collectionController.link(ctx))
  assert.match(ctx.error, /already has this vendor, service, delivery type, and package type/)
}

async function testAssignGroupIncludesLinkedCollections() {
  const state = linkedFixture()
  state.rate_card_group_members.push(
    { group_id: "group-c", collection_id: "collection-3", membership: "linked" },
    { group_id: "group-c", collection_id: "collection-4", membership: "linked" },
  )
  global.strapi = transactionStrapi(state)
  const ctx = context({
    source_type: "customer",
    source_id: "CUST-NEW",
    group_id: "group-c",
  })
  await collectionController.assign(ctx)
  assert.ifError(ctx.error)
  assert.deepStrictEqual(
    state.rate_card_assignments
      .filter((row) => row.source_id === "CUST-NEW")
      .map((row) => row.rate_card_collection_id)
      .sort(),
    ["collection-3", "collection-4", "collection-7", "collection-8"],
  )
  assert.deepStrictEqual(
    state.rate_card_group_assignments
      .filter((row) => row.source_id === "CUST-NEW")
      .map((row) => row.group_id)
      .sort(),
    ["group-c"],
  )
}

async function testUnassignLinkedGroupDoesNotLeaveOwnerGroups() {
  const state = linkedFixture()
  state.rate_card_group_members.push(
    { group_id: "group-c", collection_id: "collection-3", membership: "linked" },
    { group_id: "group-c", collection_id: "collection-4", membership: "linked" },
  )
  global.strapi = transactionStrapi(state)
  await collectionController.assign(context({
    source_type: "customer",
    source_id: "CUST-NEW",
    group_id: "group-c",
  }))
  const ctx = context({
    source_type: "customer",
    source_id: "CUST-NEW",
    group_id: "group-c",
  })
  await collectionController.unassign(ctx)
  assert.ifError(ctx.error)
  assert.deepStrictEqual(
    state.rate_card_group_assignments.filter((row) => row.source_id === "CUST-NEW"),
    [],
  )
  assert.deepStrictEqual(
    state.rate_card_assignments.filter((row) => row.source_id === "CUST-NEW"),
    [],
  )
}

async function testUnassignGroupKeepsCollectionGrantedByOtherGroup() {
  const state = linkedFixture()
  state.rate_card_group_members.push(
    { group_id: "group-c", collection_id: "collection-4", membership: "linked" },
  )
  state.rate_card_assignments.push(
    { source_type: "customer", source_id: "CUST-BOTH", rate_card_collection_id: "collection-4" },
    { source_type: "customer", source_id: "CUST-BOTH", rate_card_collection_id: "collection-5" },
    { source_type: "customer", source_id: "CUST-BOTH", rate_card_collection_id: "collection-6" },
    { source_type: "customer", source_id: "CUST-BOTH", rate_card_collection_id: "collection-7" },
    { source_type: "customer", source_id: "CUST-BOTH", rate_card_collection_id: "collection-8" },
  )
  state.rate_card_group_assignments.push(
    { source_type: "customer", source_id: "CUST-BOTH", group_id: "group-b" },
    { source_type: "customer", source_id: "CUST-BOTH", group_id: "group-c" },
  )
  global.strapi = transactionStrapi(state)
  const ctx = context({
    source_type: "customer",
    source_id: "CUST-BOTH",
    group_id: "group-c",
  })
  await collectionController.unassign(ctx)
  assert.ifError(ctx.error)
  const remaining = state.rate_card_assignments
    .filter((row) => row.source_id === "CUST-BOTH")
    .map((row) => row.rate_card_collection_id)
    .sort()
  assert.deepStrictEqual(remaining, ["collection-4", "collection-5", "collection-6"])
  assert.deepStrictEqual(
    state.rate_card_group_assignments
      .filter((row) => row.source_id === "CUST-BOTH")
      .map((row) => row.group_id)
      .sort(),
    ["group-b"],
  )
}

async function testUnlinkRemovesMemberAndAssignmentUnlessStillGranted() {
  const state = linkedFixture()
  state.rate_card_group_members.push(
    { group_id: "group-c", collection_id: "collection-4", membership: "linked" },
  )
  state.rate_card_assignments.push(
    { source_type: "customer", source_id: "CUST-C", rate_card_collection_id: "collection-4" },
    { source_type: "customer", source_id: "CUST-BOTH", rate_card_collection_id: "collection-4" },
    { source_type: "customer", source_id: "CUST-BOTH", rate_card_collection_id: "collection-5" },
    { source_type: "customer", source_id: "CUST-BOTH", rate_card_collection_id: "collection-6" },
    { source_type: "customer", source_id: "CUST-BOTH", rate_card_collection_id: "collection-7" },
    { source_type: "customer", source_id: "CUST-BOTH", rate_card_collection_id: "collection-8" },
  )
  state.rate_card_group_assignments.push(
    { source_type: "customer", source_id: "CUST-BOTH", group_id: "group-b" },
    { source_type: "customer", source_id: "CUST-BOTH", group_id: "group-c" },
  )
  global.strapi = transactionStrapi(state)
  const ctx = context({ group_id: "group-c", collection_id: "collection-4" })
  await collectionController.unlink(ctx)
  assert.ifError(ctx.error)
  assert.strictEqual(
    state.rate_card_group_members.some((row) => row.group_id === "group-c" && row.collection_id === "collection-4"),
    false,
  )
  assert.strictEqual(
    state.rate_card_assignments.some((row) => row.source_id === "CUST-C" && row.rate_card_collection_id === "collection-4"),
    false,
  )
  assert.strictEqual(
    state.rate_card_assignments.some((row) => row.source_id === "CUST-BOTH" && row.rate_card_collection_id === "collection-4"),
    true,
  )
  assert.strictEqual(state.rate_card_collections.some((row) => row.collection_id === "collection-4"), true)
}

async function testDeleteOwnedCollectionBreaksInboundLinks() {
  const state = linkedFixture()
  state.rate_card_group_members.push(
    { group_id: "group-c", collection_id: "collection-4", membership: "linked" },
  )
  global.strapi = transactionStrapi(state)
  const ctx = context({ collection_id: "collection-4" })
  await collectionController.deleteCollections(ctx)
  assert.ifError(ctx.error)
  assert.strictEqual(ctx.body.data.broken_link_count, 1)
  assert.strictEqual(state.rate_card_collections.some((row) => row.collection_id === "collection-4"), false)
  assert.strictEqual(
    state.rate_card_group_members.some((row) => row.collection_id === "collection-4"),
    false,
  )
}

async function testUpdateGroupSkipsLinkedCollections() {
  const state = linkedFixture()
  state.rate_card_group_members.push(
    { group_id: "group-c", collection_id: "collection-4", membership: "linked" },
  )
  state.rate_cards.push(
    { collection_id: "collection-4", price_ccy: "HKD" },
    { collection_id: "collection-7", price_ccy: "HKD" },
  )
  global.strapi = transactionStrapi(state)
  const ctx = context({
    group_id: "group-c",
    name: "Group C Updated",
    public: true,
    currency: "USD",
  })
  await collectionController.updateGroup(ctx)
  assert.ifError(ctx.error)
  assert.strictEqual(state.rate_card_groups.find((row) => row.group_id === "group-c").collection_type, "freight")
  assert.strictEqual(state.rate_card_collections.find((row) => row.collection_id === "collection-7").collection_type, "freight")
  assert.strictEqual(state.rate_card_collections.find((row) => row.collection_id === "collection-7").public, true)
  assert.strictEqual(state.rate_cards.find((row) => row.collection_id === "collection-7").price_ccy, "USD")
  assert.strictEqual(state.rate_card_collections.find((row) => row.collection_id === "collection-4").collection_type, "freight")
  assert.strictEqual(state.rate_card_collections.find((row) => row.collection_id === "collection-4").public, false)
  assert.strictEqual(state.rate_cards.find((row) => row.collection_id === "collection-4").price_ccy, "HKD")
}

async function testDeleteGroupUnlinksWithoutDestroyingLinkedTables() {
  const state = linkedFixture()
  state.rate_card_group_members.push(
    { group_id: "group-c", collection_id: "collection-4", membership: "linked" },
  )
  global.strapi = transactionStrapi(state)
  const ctx = context({ group_ids: ["group-c"] })
  await collectionController.deleteGroups(ctx)
  assert.ifError(ctx.error)
  assert.strictEqual(ctx.body.data.broken_link_count, 0)
  assert.strictEqual(state.rate_card_groups.some((row) => row.group_id === "group-c"), false)
  assert.strictEqual(state.rate_card_collections.some((row) => row.collection_id === "collection-7"), false)
  assert.strictEqual(state.rate_card_collections.some((row) => row.collection_id === "collection-4"), true)
  assert.strictEqual(
    state.rate_card_group_members.some((row) => row.group_id === "group-b" && row.collection_id === "collection-4"),
    true,
  )
}

async function testCreateGroupFromCsvWithLinksOnly() {
  const state = linkedFixture()
  global.strapi = transactionStrapi(state)
  const ctx = context({
    name: "Group D",
    public: false,
    tables: [],
    link_collection_ids: ["collection-3", "collection-4"],
  })
  await collectionController.createGroupFromCsv(ctx)
  assert.ifError(ctx.error)
  const createdGroupId = ctx.body.data.group_id
  const linked = state.rate_card_group_members.filter((row) => row.group_id === createdGroupId)
  assert.strictEqual(linked.length, 2)
  assert.ok(linked.every((row) => row.membership === "linked"))
}

async function testCopyGroupCopiesOwnedRatesAndLinks() {
  const state = linkedFixture()
  state.rate_card_group_members.push(
    { group_id: "group-c", collection_id: "collection-3", membership: "linked" },
  )
  state.rate_cards.push({
    id: 1,
    collection_id: "collection-7",
    vendor: "ups",
    vendor_service: "65",
    delivery_type: "export",
    weight_from: 0,
    weight_till: 1,
    price_amt: 10,
    weight_unit: "KG",
    price_ccy: "HKD",
    to_code: "US",
    to_code_type: "country",
  })
  global.strapi = transactionStrapi(state)
  const ctx = context({ group_id: "group-c" })
  await collectionController.copyGroup(ctx)
  assert.ifError(ctx.error)
  assert.ok(ctx.body.data.group_id)
  assert.strictEqual(ctx.body.data.name, "Copy of Group C")
  assert.strictEqual(ctx.body.data.owned_count, 2)
  assert.strictEqual(ctx.body.data.linked_count, 1)

  const copiedGroupId = ctx.body.data.group_id
  const copiedMembers = state.rate_card_group_members.filter((row) => row.group_id === copiedGroupId)
  assert.strictEqual(copiedMembers.length, 3)
  assert.strictEqual(copiedMembers.filter((row) => row.membership === "linked").length, 1)
  assert.ok(copiedMembers.some((row) => row.collection_id === "collection-3" && row.membership === "linked"))
  const copiedOwnedIds = copiedMembers
    .filter((row) => row.membership === "owned")
    .map((row) => row.collection_id)
  assert.strictEqual(copiedOwnedIds.length, 2)
  assert.ok(copiedOwnedIds.every((id) => id !== "collection-7" && id !== "collection-8"))
  assert.ok(state.rate_cards.some((row) => copiedOwnedIds.includes(row.collection_id) && row.price_amt === 10))
  assert.strictEqual(
    state.rate_card_group_assignments.filter((row) => row.group_id === copiedGroupId).length,
    0,
  )
}

async function testReplaceGroupRequiresFullCoverageAndTransfersOwnerCustomers() {
  const state = linkedFixture()
  state.rate_card_groups.push(liveGroup("group-d", "Group D"))
  state.rate_card_collections.push(
    collection("collection-d3", "dhl", "P"),
    collection("collection-d4", "fedex", "IP"),
  )
  state.rate_card_group_members.push(
    owned("group-d", "collection-d3"),
    owned("group-d", "collection-d4"),
    { group_id: "group-c", collection_id: "collection-3", membership: "linked" },
  )
  state.rate_card_group_assignments.push(
    { source_type: "customer", source_id: "CUST-OWN", group_id: "group-a" },
  )
  state.rate_card_assignments.push(
    { source_type: "customer", source_id: "CUST-OWN", rate_card_collection_id: "collection-3" },
    { source_type: "customer", source_id: "CUST-C", rate_card_collection_id: "collection-3" },
  )
  global.strapi = transactionStrapi(state)

  const rejectCtx = context({
    from_group_id: "group-b",
    to_group_id: "group-d",
  })
  await withoutConsoleLog(() => collectionController.replaceGroup(rejectCtx))
  assert.match(rejectCtx.error, /missing rate cards|at least as many owned rate cards/)

  const previewCtx = context({
    from_group_id: "group-a",
    to_group_id: "group-d",
    dry_run: true,
  })
  await collectionController.replaceGroup(previewCtx)
  assert.ifError(previewCtx.error)
  assert.strictEqual(previewCtx.body.data.owner_group.customer_count, 1)
  assert.strictEqual(previewCtx.body.data.replaced_group_count, 1)
  assert.strictEqual(previewCtx.body.data.linked_customer_count, 2)
  assert.strictEqual(previewCtx.body.data.mapping.length, 1)
  assert.strictEqual(previewCtx.body.data.mapping[0].to_collection_id, "collection-d3")
  assert.ok(state.rate_card_assignments.some((row) => (
    row.source_id === "CUST-OWN" && row.rate_card_collection_id === "collection-3"
  )))

  const ctx = context({
    from_group_id: "group-a",
    to_group_id: "group-d",
  })
  await collectionController.replaceGroup(ctx)
  assert.ifError(ctx.error)
  assert.ok(state.rate_card_group_members.some((row) => (
    row.group_id === "group-a" && row.collection_id === "collection-3" && row.membership === "owned"
  )))
  assert.ok(!state.rate_card_group_members.some((row) => (
    row.group_id === "group-c" && row.collection_id === "collection-3"
  )))
  assert.ok(state.rate_card_group_members.some((row) => (
    row.group_id === "group-c" && row.collection_id === "collection-d3" && row.membership === "linked"
  )))
  assert.deepStrictEqual(
    state.rate_card_group_assignments
      .filter((row) => row.source_id === "CUST-OWN")
      .map((row) => row.group_id),
    ["group-d"],
  )
  assert.deepStrictEqual(
    state.rate_card_assignments
      .filter((row) => row.source_id === "CUST-OWN")
      .map((row) => row.rate_card_collection_id)
      .sort(),
    ["collection-d3", "collection-d4"],
  )
  assert.deepStrictEqual(
    state.rate_card_assignments
      .filter((row) => row.source_id === "CUST-C")
      .map((row) => row.rate_card_collection_id)
      .sort(),
    ["collection-7", "collection-8", "collection-d3"],
  )
}

function testListAssignedReturnsAssignedGroupsOnly() {
  const state = linkedFixture()
  state.rate_card_group_members.push(
    { group_id: "group-c", collection_id: "collection-3", membership: "linked" },
    { group_id: "group-c", collection_id: "collection-4", membership: "linked" },
  )
  state.rate_card_assignments.push(
    { source_type: "customer", source_id: "CUST-C", rate_card_collection_id: "collection-3" },
    { source_type: "customer", source_id: "CUST-C", rate_card_collection_id: "collection-4" },
  )
  global.strapi = listAssignedStrapi(state)
  const ctx = context({ query: { source_type: "customer", source_id: "CUST-C" } })
  return collectionController.listAssigned(ctx).then(() => {
    assert.ifError(ctx.error)
    assert.deepStrictEqual(
      ctx.body.data.map((group) => group.rate_card_group_id),
      ["group-c"],
    )
  })
}

function linkedFixture() {
  return {
    rate_card_groups: [
      liveGroup("group-a", "Group A"),
      liveGroup("group-b", "Group B"),
      liveGroup("group-c", "Group C"),
    ],
    rate_card_group_members: [
      owned("group-a", "collection-3"),
      owned("group-b", "collection-4"),
      owned("group-b", "collection-5"),
      owned("group-b", "collection-6"),
      owned("group-c", "collection-7"),
      owned("group-c", "collection-8"),
    ],
    rate_card_collections: [
      collection("collection-3", "dhl", "P"),
      collection("collection-4", "fedex", "IP"),
      collection("collection-5", "fedex", "IE"),
      collection("collection-6", "ups", "07"),
      collection("collection-7", "ups", "65"),
      collection("collection-8", "ups", "08"),
    ],
    rate_cards: [],
    rate_card_assignments: [
      { source_type: "customer", source_id: "CUST-C", rate_card_collection_id: "collection-7" },
      { source_type: "customer", source_id: "CUST-C", rate_card_collection_id: "collection-8" },
    ],
    rate_card_group_assignments: [
      { source_type: "customer", source_id: "CUST-C", group_id: "group-c" },
    ],
    rate_card_import_jobs: [],
    rate_card_import_worksheets: [],
    rate_card_import_drafts: [],
  }
}

function liveGroup(groupId, name) {
  return {
    group_id: groupId,
    name,
    public: false,
    is_draft: false,
    collection_type: "freight",
  }
}

function owned(groupId, collectionId) {
  return { group_id: groupId, collection_id: collectionId, membership: "owned" }
}

function collection(collectionId, vendor, vendorService) {
  return {
    collection_id: collectionId,
    name: collectionId,
    vendor,
    vendor_service: vendorService,
    delivery_type: "export",
    package_type: null,
    collection_type: "freight",
    public: false,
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

function listAssignedStrapi(state) {
  const byUid = {
    "api::rate-card-group-assignment.rate-card-group-assignment": () => state.rate_card_group_assignments,
    "api::dao.rate-card-group": () => state.rate_card_groups,
    "api::dao.rate-card-group-member": () => state.rate_card_group_members,
    "api::dao.rate-card-collection": () => state.rate_card_collections,
  }
  return {
    db: {
      query(uid) {
        return {
          async findMany(options = {}) {
            const rows = byUid[uid] ? byUid[uid]() : []
            return clone(rows.filter((row) => matchesWhere(row, options.where || {})))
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
    orderBy() {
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
