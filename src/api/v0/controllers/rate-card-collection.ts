/**
 * rate-card-collection controller
 */

import RateCardCollectionDAO from "../../dao/services/RateCardCollectionDAO"
import { filterLiveRateCardCollections } from "../../svc/services/rate-card-live-visibility"
import {
  copyRateCardGroup,
  deleteGroupAssignment,
  deleteGroupAssignmentsForGroups,
  dropAssignmentsUnlessStillGranted,
  ensureCollectionAssignments,
  isLinkedMembership,
  isOwnedMembership,
  linkCollectionsIntoGroup,
  parseCollectionIdList,
  parseCollectionType,
  replaceRateCardGroup,
  sourceIdsAssignedToGroups,
  sourcePairsAssignedToGroup,
  transferGroupAssignmentsToGroup,
  uniqueStrings,
  unlinkCollectionFromGroup,
  upsertGroupAssignment,
} from "../../svc/services/rate-card-group-membership"
import {
  assertIncomingServiceTablesAreUnique,
  deleteCollectionRows,
  deleteTemporaryDraftGroup,
  insertGroupCollections,
} from "../../svc/services/rate-card-import-draft-store"
import { validateExtractedRateTable } from "../../svc/services/rate-card-import-parser"

const BigNumber = require('bignumber.js')
const { v4: uuid } = require('uuid')

export default {
  listAssigned,
  listAll,
  listAssignableGroups,
  list,
  listLinkable,
  assign,
  unassign,
  merge,
  updateGroup,
  updateCollection,
  createGroupFromCsv,
  addCollection,
  link,
  unlink,
  copyGroup,
  replaceGroup,
  deleteGroups,
  deleteCollections,
}

async function listAssigned(ctx, next) {
  try {
    const { query } = ctx.request.body
    const assignmentList = await strapi.db.query("api::rate-card-group-assignment.rate-card-group-assignment").findMany({
      where: query,
      orderBy: { createdAt: "desc" },
    })
    const groupIdList = uniqueStrings(assignmentList.map((assignment) => assignment.group_id))
    if (groupIdList.length === 0) {
      ctx.body = { data: [] }
      return
    }
    const groupList = await RateCardCollectionDAO.listGroups({ groupIds: groupIdList })
    const groupMap = new Map(groupList.map((group) => [group.rate_card_group_id, group]))

    ctx.body = {
      data: groupIdList.map((groupId) => groupMap.get(groupId)).filter(Boolean),
    };
  } catch (err) {
    console.log(err)
    ctx.badRequest(err);
  }
}

async function listAssignableGroups(ctx, next) {
  try {
    ctx.body = {
      data: await RateCardCollectionDAO.listGroups({}),
    }
  } catch (err) {
    console.log(err)
    ctx.badRequest(err)
  }
}


async function listAll(ctx, next) {
  try {
    const { query } = ctx.request.body
    const collectionList = await strapi.db.query("api::dao.rate-card-collection").findMany({
      where: query,
      orderBy: { createdAt: 'desc' },
    })
    ctx.body = {
      data: await filterLiveRateCardCollections(collectionList),
    };
  } catch (err) {
    console.log(err)
    ctx.badRequest(err);
  }
}

async function assign(ctx, next) {
  try {
    let {
      source_type: sourceType,
      source_id: sourceId,
      group_id: groupId,
      collection_id: collectionId,
    } = ctx.request.body

    sourceType = sourceType?.trim()?.toLowerCase()
    sourceId = sourceId?.trim()
    groupId = groupId?.trim()
    collectionId = collectionId?.trim()

    if (sourceType !== "customer") {
      ctx.badRequest("invalid source_type")
      return
    }
    if (!sourceId) {
      ctx.badRequest("source_id is required")
      return
    }
    if ((!groupId && !collectionId) || (groupId && collectionId)) {
      ctx.badRequest("provide exactly one of group_id or collection_id")
      return
    }

    // TODO validate customer exists
    await (strapi.db as any).connection.transaction(async (trx) => {
      let resolvedGroupId = groupId
      if (!resolvedGroupId) {
        const members = await trx("rate_card_group_members")
          .select("group_id", "collection_id", "membership")
          .where("collection_id", collectionId)
        const ownedMember = members.find((member) => isOwnedMembership(member.membership))
        const initialMember = ownedMember || members[0]
        if (!initialMember) throw new Error("invalid collection_id")
        resolvedGroupId = initialMember.group_id
      }
      const group = await trx("rate_card_groups")
        .where("group_id", resolvedGroupId)
        .forUpdate()
        .first()
      if (!group || group.is_draft === true || Number(group.is_draft) === 1) {
        throw new Error("draft rate card collections cannot be assigned")
      }
      const memberList = await trx("rate_card_group_members")
        .select("collection_id")
        .where("group_id", resolvedGroupId)
        .forUpdate()
      const groupCollectionIds = memberList.map((member) => member.collection_id)
      const assignmentCollectionIds = groupId ? groupCollectionIds : [collectionId]
      const collectionList = assignmentCollectionIds.length > 0
        ? await trx("rate_card_collections")
          .select("collection_id")
          .whereIn("collection_id", assignmentCollectionIds)
          .forUpdate()
        : []
      if (
        assignmentCollectionIds.length === 0
        || collectionList.length !== assignmentCollectionIds.length
      ) {
        throw new Error(groupId ? "invalid group_id" : "invalid collection_id")
      }

      if (groupId) {
        await upsertGroupAssignment(trx, {
          sourceType,
          sourceId,
          groupId,
        })
      }
      await ensureCollectionAssignments(trx, {
        sourceType,
        sourceId,
        collectionIds: assignmentCollectionIds,
      })
    })

    ctx.body = { data: true, };
  } catch (err) {
    console.log(err)
    ctx.badRequest(err);
  }
}

async function unassign(ctx, next) {
  try {
    let {
      source_type: sourceType,
      source_id: sourceId,
      group_id: groupId,
      collection_id: collectionId,
    } = ctx.request.body

    sourceType = sourceType?.trim()?.toLowerCase()
    sourceId = sourceId?.trim()
    groupId = groupId?.trim()
    collectionId = collectionId?.trim()

    if (sourceType !== "customer") {
      ctx.badRequest("invalid source_type")
      return
    }
    if (!sourceId) {
      ctx.badRequest("source_id is required")
      return
    }
    if ((!groupId && !collectionId) || (groupId && collectionId)) {
      ctx.badRequest("provide exactly one of group_id or collection_id")
      return
    }

    const hadAssignment = await (strapi.db as any).connection.transaction(async (trx) => {
      if (groupId) {
        const group = await trx("rate_card_groups")
          .where("group_id", groupId)
          .forUpdate()
          .first()
        if (!group) throw new Error("invalid group_id")
        const memberList = await trx("rate_card_group_members")
          .select("collection_id")
          .where("group_id", groupId)
          .forUpdate()
        const collectionIds = memberList.map((member) => member.collection_id)
        const deleted = await deleteGroupAssignment(trx, {
          sourceType,
          sourceId,
          groupId,
        })
        if (deleted === 0) return 0
        if (collectionIds.length > 0) {
          await dropAssignmentsUnlessStillGranted(trx, {
            sourceType,
            sourceIds: [sourceId],
            collectionIds,
            exceptGroupIds: [groupId],
          })
        }
        return 1
      }

      const existingAssignments = await trx("rate_card_assignments")
        .select("rate_card_collection_id")
        .where({
          source_type: sourceType,
          source_id: sourceId,
        })
        .whereIn("rate_card_collection_id", [collectionId])
        .forUpdate()
      if (existingAssignments.length === 0) return 0
      await trx("rate_card_assignments")
        .where({
          source_type: sourceType,
          source_id: sourceId,
        })
        .whereIn("rate_card_collection_id", [collectionId])
        .del()
      return existingAssignments.length
    })
    if (hadAssignment === 0) {
      ctx.badRequest("assignment not exists")
      return
    }

    ctx.body = { data: true, };
  } catch (err) {
    console.log(err)
    ctx.badRequest(err);
  }
}

async function list(ctx, next) {
  try {
    const { query, pagination } = ctx.request.body;
    const result = await RateCardCollectionDAO.list({ query: query, pagination: pagination });
    ctx.body = { data: result };
  } catch (err) {
    console.log(err)
    ctx.badRequest(err);
  }
}

async function merge(ctx, next) {
  try {
    const req = ctx.request.body || {}
    const name = typeof req.name === "string" ? req.name.trim() : ""
    const collectionIdList = req.collection_ids

    if (!name || name.length > 255) {
      ctx.badRequest("name must be between 1 and 255 characters")
      return
    }
    if (typeof req.public !== "boolean") {
      ctx.badRequest("public must be a boolean")
      return
    }
    if (!Array.isArray(collectionIdList) || collectionIdList.some((id) => typeof id !== "string" || !id.trim())) {
      ctx.badRequest("collection_ids must be an array of non-empty strings")
      return
    }

    const collectionIds = [...new Set(collectionIdList.map((id) => id.trim()))]
    if (collectionIds.length < 2) {
      ctx.badRequest("at least two distinct collection_ids are required")
      return
    }
    const nameByCollectionId = parseCollectionNames(req.collection_names)
    for (const collectionId of nameByCollectionId.keys()) {
      if (!collectionIds.includes(collectionId)) {
        ctx.badRequest("collection_names contains unknown collection_id")
        return
      }
    }

    const groupId = uuid()
    const now = new Date()
    let linkedCustomerCount = 0
    let groupCollectionType = "freight"

    await (strapi.db as any).connection.transaction(async (trx) => {
      const collectionList = await trx("rate_card_collections")
        .select("collection_id", "vendor", "vendor_service", "delivery_type", "package_type", "collection_type")
        .whereIn("collection_id", collectionIds)
      if (collectionList.length !== collectionIds.length) {
        throw new Error("one or more collection_ids do not exist")
      }

      const previousMemberList = await trx("rate_card_group_members")
        .select("group_id", "collection_id", "membership")
        .whereIn("collection_id", collectionIds)
      const ownedMembers = previousMemberList.filter((member) => isOwnedMembership(member.membership))
      const previousGroupIds = uniqueStrings(ownedMembers.map((member) => member.group_id))
      if (previousGroupIds.length > 0) {
        const previousGroups = await trx("rate_card_groups")
          .select("group_id", "is_draft")
          .whereIn("group_id", previousGroupIds)
        if (previousGroups.some((group) => group.is_draft === true || Number(group.is_draft) === 1)) {
          throw new Error("draft rate card collections cannot be merged")
        }
      }
      assertIncomingServiceTablesAreUnique(
        [],
        collectionList.map((collection) => ({
          vendor: collection.vendor,
          service: collection.vendor_service,
          delivery_type: collection.delivery_type,
          package_type: collection.package_type,
          collection_type: collection.collection_type,
        })),
      )

      const assignmentList = await trx("rate_card_assignments")
        .select("source_type", "source_id", "rate_card_collection_id")
        .where("source_type", "customer")
        .whereIn("rate_card_collection_id", collectionIds)
      const customerIds = [...new Set(assignmentList.map((assignment) => assignment.source_id).filter(Boolean))]
      linkedCustomerCount = customerIds.length

      const collectionTypes = uniqueStrings(collectionList.map((collection) => collection.collection_type))
        .filter((type) => type === "total" || type === "freight")
      groupCollectionType = collectionTypes.length === 1 ? collectionTypes[0] : "freight"

      await trx("rate_card_groups").insert({
        group_id: groupId,
        name: name,
        public: req.public,
        is_draft: false,
        collection_type: groupCollectionType,
        created_at: now,
        updated_at: now,
        published_at: now,
      })

      for (const member of ownedMembers) {
        await trx("rate_card_group_members")
          .where({
            group_id: member.group_id,
            collection_id: member.collection_id,
          })
          .del()
      }
      await trx("rate_card_group_members").insert(collectionIds.map((collectionId) => ({
        group_id: groupId,
        collection_id: collectionId,
        membership: "owned",
        created_at: now,
        updated_at: now,
        published_at: now,
      })))

      await trx("rate_card_collections")
        .whereIn("collection_id", collectionIds)
        .update({ public: req.public, updated_at: now })
      for (const [collectionId, collectionName] of nameByCollectionId.entries()) {
        await trx("rate_card_collections")
          .where("collection_id", collectionId)
          .update({ name: collectionName, updated_at: now })
      }

      const existingAssignmentKeySet = new Set(assignmentList.map((assignment) => (
        `${assignment.source_id};${assignment.rate_card_collection_id}`
      )))
      const newAssignmentList = []
      customerIds.forEach((customerId) => {
        collectionIds.forEach((collectionId) => {
          const key = `${customerId};${collectionId}`
          if (existingAssignmentKeySet.has(key)) return
          newAssignmentList.push({
            source_type: "customer",
            source_id: customerId,
            rate_card_collection_id: collectionId,
            created_at: now,
            updated_at: now,
            published_at: now,
          })
        })
      })
      if (newAssignmentList.length > 0) {
        await trx("rate_card_assignments").insert(newAssignmentList)
      }

      await transferGroupAssignmentsToGroup(trx, previousGroupIds, groupId)

      for (const previousGroupId of previousGroupIds) {
        const remainingMember = await trx("rate_card_group_members")
          .select("id")
          .where("group_id", previousGroupId)
          .first()
        if (!remainingMember) {
          await deleteGroupAssignmentsForGroups(trx, [previousGroupId])
          await trx("rate_card_groups").where("group_id", previousGroupId).del()
        }
      }
    })

    ctx.body = {
      data: {
        group_id: groupId,
        name: name,
        public: req.public,
        collection_type: groupCollectionType,
        member_count: collectionIds.length,
        linked_customer_count: linkedCustomerCount,
        collection_ids: collectionIds,
      },
    }
  } catch (err) {
    console.log(err)
    ctx.badRequest(err.message || err)
  }
}

function serviceTableKey(table) {
  return [
    table.vendor,
    table.vendor_service,
    table.delivery_type,
    table.package_type || "",
  ].map((value) => `${value || ""}`.trim().toLowerCase()).join("\u0000")
}

async function updateGroup(ctx, next) {
  try {
    const req = ctx.request.body || {}
    const groupId = typeof req.group_id === "string" ? req.group_id.trim() : ""
    const name = typeof req.name === "string" ? req.name.trim() : ""

    if (!groupId) {
      ctx.badRequest("group_id is required")
      return
    }
    if (!name || name.length > 255) {
      ctx.badRequest("name must be between 1 and 255 characters")
      return
    }
    if (typeof req.public !== "boolean") {
      ctx.badRequest("public must be a boolean")
      return
    }
    const currency = typeof req.currency === "string" ? req.currency.trim().toUpperCase() : ""
    if (req.currency != null && !/^[A-Z]{3}$/.test(currency)) {
      ctx.badRequest("currency must be a three-letter code")
      return
    }

    let memberCount = 0
    await (strapi.db as any).connection.transaction(async (trx) => {
      const group = await trx("rate_card_groups")
        .select("group_id", "is_draft")
        .where("group_id", groupId)
        .first()
      if (!group) {
        throw new Error("rate card group does not exist")
      }
      if (group.is_draft === true || Number(group.is_draft) === 1) {
        throw new Error("draft rate card groups cannot be updated")
      }

      const memberList = await trx("rate_card_group_members")
        .select("collection_id", "membership")
        .where("group_id", groupId)
      if (memberList.length <= 0) {
        throw new Error("rate card group has no service tables")
      }
      memberCount = memberList.length
      const ownedCollectionIds = memberList
        .filter((member) => isOwnedMembership(member.membership))
        .map((member) => member.collection_id)
        .filter(Boolean)

      const now = new Date()
      await trx("rate_card_groups")
        .where("group_id", groupId)
        .update({ name: name, public: req.public, updated_at: now })
      if (ownedCollectionIds.length > 0) {
        await trx("rate_card_collections")
          .whereIn("collection_id", ownedCollectionIds)
          .update({ public: req.public, updated_at: now })
        if (req.currency != null) {
          await trx("rate_cards")
            .whereIn("collection_id", ownedCollectionIds)
            .update({ price_ccy: currency, updated_at: now })
        }
      }
    })

    ctx.body = {
      data: {
        group_id: groupId,
        name: name,
        public: req.public,
        member_count: memberCount,
        ...(req.currency != null ? { currency } : {}),
      },
    }
  } catch (err) {
    console.log(err)
    ctx.badRequest(err.message || err)
  }
}

async function updateCollection(ctx, next) {
  try {
    const req = ctx.request.body || {}
    const collectionId = typeof req.collection_id === "string" ? req.collection_id.trim() : ""
    if (!collectionId) {
      ctx.badRequest("collection_id is required")
      return
    }
    if (typeof req.name !== "string") {
      ctx.badRequest("name must be a string")
      return
    }
    const name = req.name.trim()
    if (name.length > 255) {
      ctx.badRequest("name must be at most 255 characters")
      return
    }
    let collectionType: "total" | "freight" | undefined
    try {
      collectionType = parseCollectionType(req.collection_type, false)
    } catch (err) {
      ctx.badRequest(err.message || err)
      return
    }

    let groupId = ""
    await (strapi.db as any).connection.transaction(async (trx) => {
      const members = await trx("rate_card_group_members")
        .select("group_id", "collection_id", "membership")
        .where("collection_id", collectionId)
      const member = members.find((item) => isOwnedMembership(item.membership)) || members[0]
      if (!member) {
        throw new Error("invalid collection_id")
      }
      if (isLinkedMembership(member.membership)) {
        throw new Error("cannot update a linked service table")
      }
      groupId = member.group_id

      const group = await trx("rate_card_groups")
        .where("group_id", groupId)
        .forUpdate()
        .first()
      if (!group) {
        throw new Error("rate card group does not exist")
      }
      if (group.is_draft === true || Number(group.is_draft) === 1) {
        throw new Error("draft rate card groups and collections cannot be updated")
      }

      const collection = await trx("rate_card_collections")
        .where("collection_id", collectionId)
        .forUpdate()
        .first()
      if (!collection) {
        throw new Error("invalid collection_id")
      }

      if (collectionType && collectionType !== collection.collection_type) {
        const siblings = await trx("rate_card_group_members")
          .select("collection_id")
          .where("group_id", groupId)
        const siblingIds = siblings
          .map((item) => item.collection_id)
          .filter((id) => id && id !== collectionId)
        const siblingCollections = siblingIds.length > 0
          ? await trx("rate_card_collections")
            .select("collection_id", "vendor", "vendor_service", "delivery_type", "package_type", "collection_type")
            .whereIn("collection_id", siblingIds)
          : []
        assertIncomingServiceTablesAreUnique(
          siblingCollections,
          [{
            vendor: collection.vendor,
            service: collection.vendor_service,
            delivery_type: collection.delivery_type,
            package_type: collection.package_type,
            collection_type: collectionType,
          }],
        )
      }

      const updates: Record<string, unknown> = { name: name, updated_at: new Date() }
      if (collectionType) updates.collection_type = collectionType
      await trx("rate_card_collections")
        .where("collection_id", collectionId)
        .update(updates)
    })

    ctx.body = {
      data: {
        collection_id: collectionId,
        group_id: groupId,
        name: name,
        ...(collectionType ? { collection_type: collectionType } : {}),
      },
    }
  } catch (err) {
    console.log(err)
    ctx.badRequest(err.message || err)
  }
}

async function createGroupFromCsv(ctx) {
  try {
    const req = ctx.request.body || {}
    const name = typeof req.name === "string" ? req.name.trim() : ""
    if (!name || name.length > 255) {
      ctx.badRequest("name must be between 1 and 255 characters")
      return
    }
    if (typeof req.public !== "boolean") {
      ctx.badRequest("public must be a boolean")
      return
    }
    let ownedCollectionType: "total" | "freight" | undefined
    try {
      ownedCollectionType = parseCollectionType(req.collection_type, false)
    } catch (err) {
      ctx.badRequest(err.message || err)
      return
    }
    let linkCollectionIds = []
    try {
      linkCollectionIds = parseCollectionIdList(req.link_collection_ids, "link_collection_ids")
    } catch (err) {
      ctx.badRequest(err.message || err)
      return
    }
    const tableList = Array.isArray(req.tables) ? req.tables : []
    if (tableList.length < 1 && linkCollectionIds.length < 1) {
      ctx.badRequest("at least one CSV rate card or linked service table is required")
      return
    }
    const tables = tableList.map((table) => validateExtractedRateTable(table))
    if (tables.length > 0 && !ownedCollectionType) {
      ctx.badRequest("collection_type must be total or freight")
      return
    }
    const groupId = uuid()
    let collectionIds = []
    let rateCount = 0

    await (strapi.db as any).connection.transaction(async (trx) => {
      const now = new Date()
      await trx("rate_card_groups").insert({
        group_id: groupId,
        name,
        public: req.public,
        is_draft: false,
        collection_type: ownedCollectionType || "freight",
        created_at: now,
        updated_at: now,
        published_at: now,
      })
      if (tables.length > 0) {
        const inserted = await insertGroupCollections(trx, {
          groupId,
          groupName: name,
          collectionType: ownedCollectionType as "total" | "freight",
          public: req.public,
          published: true,
          tables,
        })
        collectionIds = inserted.collectionIds
        rateCount = inserted.rateCount
      }
      if (linkCollectionIds.length > 0) {
        await linkCollectionsIntoGroup(trx, {
          groupId,
          collectionIds: linkCollectionIds,
        })
        collectionIds = [...collectionIds, ...linkCollectionIds]
      }
    })

    ctx.body = {
      data: {
        group_id: groupId,
        name,
        public: req.public,
        collection_type: ownedCollectionType || null,
        collection_ids: collectionIds,
        member_count: collectionIds.length,
        rate_count: rateCount,
      },
    }
  } catch (err) {
    console.log(err)
    ctx.badRequest(err.message || err)
  }
}

async function addCollection(ctx) {
  try {
    const req = ctx.request.body || {}
    const groupId = typeof req.group_id === "string" ? req.group_id.trim() : ""
    if (!groupId) {
      ctx.badRequest("group_id is required")
      return
    }
    const table = validateExtractedRateTable(req.table)
    let collectionType: "total" | "freight"
    try {
      collectionType = parseCollectionType(req.collection_type)
    } catch (err) {
      ctx.badRequest(err.message || err)
      return
    }

    let collectionId = ""
    let rateCount = 0
    let linkedCustomerCount = 0
    await (strapi.db as any).connection.transaction(async (trx) => {
      const group = await trx("rate_card_groups")
        .where("group_id", groupId)
        .forUpdate()
        .first()
      if (!group) {
        throw new Error("rate card group does not exist")
      }
      if (group.is_draft === true || Number(group.is_draft) === 1) {
        throw new Error("draft rate card groups cannot be updated")
      }

      const members = await trx("rate_card_group_members")
        .select("collection_id")
        .where("group_id", groupId)
        .forUpdate()
      const existingCollectionIds = members.map((member) => member.collection_id).filter(Boolean)
      const existingCollections = existingCollectionIds.length > 0
        ? await trx("rate_card_collections")
          .select("collection_id", "vendor", "vendor_service", "delivery_type", "package_type", "collection_type")
          .whereIn("collection_id", existingCollectionIds)
        : []
      if (existingCollections.length !== existingCollectionIds.length) {
        throw new Error("rate card group has missing service tables")
      }
      assertIncomingServiceTablesAreUnique(existingCollections, [{ ...table, collection_type: collectionType }])

      const assignmentPairs = await sourcePairsAssignedToGroup(trx, groupId)
      linkedCustomerCount = [...new Set(
        assignmentPairs
          .filter((assignment) => assignment.source_type === "customer")
          .map((assignment) => assignment.source_id),
      )].length

      const now = new Date()
      const inserted = await insertGroupCollections(trx, {
        groupId: group.group_id,
        groupName: group.name || "",
        collectionType,
        public: group.public === true || Number(group.public) === 1,
        published: true,
        tables: [table],
      })
      collectionId = inserted.collectionIds[0]
      rateCount = inserted.rateCount
      const newAssignments = assignmentPairs.map((assignment) => ({
        source_type: assignment.source_type,
        source_id: assignment.source_id,
        rate_card_collection_id: collectionId,
        created_at: now,
        updated_at: now,
        published_at: now,
      }))
      if (newAssignments.length > 0) {
        await trx("rate_card_assignments").insert(newAssignments)
      }
      await trx("rate_card_groups")
        .where("group_id", groupId)
        .update({
          updated_at: now,
        })
    })

    ctx.body = {
      data: {
        group_id: groupId,
        collection_id: collectionId,
        rate_count: rateCount,
        linked_customer_count: linkedCustomerCount,
      },
    }
  } catch (err) {
    console.log(err)
    ctx.badRequest(err.message || err)
  }
}

async function listLinkable(ctx) {
  try {
    const req = ctx.request.body || {}
    const groupId = typeof req.group_id === "string" ? req.group_id.trim() : ""
    const excludeIds = new Set()
    const existingByKey = new Map()

    if (groupId) {
      const group = await strapi.db.query("api::dao.rate-card-group").findOne({
        where: { group_id: groupId },
      })
      if (!group || group.is_draft === true || Number(group.is_draft) === 1) {
        ctx.badRequest("rate card group does not exist")
        return
      }
      const members = await strapi.db.query("api::dao.rate-card-group-member").findMany({
        where: { group_id: groupId },
      })
      const existingIds = members.map((member) => member.collection_id).filter(Boolean)
      existingIds.forEach((id) => excludeIds.add(id))
      if (existingIds.length > 0) {
        const existing = await strapi.db.query("api::dao.rate-card-collection").findMany({
          where: { collection_id: { $in: existingIds } },
        })
        existing.forEach((collection) => existingByKey.set(serviceTableKey(collection), collection))
      }
    }

    const groups = await strapi.db.query("api::dao.rate-card-group").findMany({
      where: { is_draft: false },
    })
    const liveGroupIds = new Set(groups.map((group) => group.group_id))
    const groupNameById = new Map(groups.map((group) => [group.group_id, group.name]))
    const members = await strapi.db.query("api::dao.rate-card-group-member").findMany({})
    const ownedByCollection = new Map()
    members.forEach((member) => {
      if (!isOwnedMembership(member.membership)) return
      if (!liveGroupIds.has(member.group_id)) return
      ownedByCollection.set(member.collection_id, member.group_id)
    })
    const candidateIds = [...ownedByCollection.keys()]
    if (candidateIds.length === 0) {
      ctx.body = { data: [] }
      return
    }
    const collections = await strapi.db.query("api::dao.rate-card-collection").findMany({
      where: { collection_id: { $in: candidateIds } },
    })
    ctx.body = {
      data: collections
        .filter((collection) => {
          const ownerGroupId = ownedByCollection.get(collection.collection_id)
          if (groupId && ownerGroupId === groupId) return false
          return true
        })
        .map((collection) => {
          const alreadyLinked = excludeIds.has(collection.collection_id)
          const matched = existingByKey.get(serviceTableKey(collection))
          const existingType = `${matched?.collection_type || ""}`.trim()
          const incomingType = `${collection.collection_type || ""}`.trim()
          const coexists = !!matched && !!existingType && !!incomingType && existingType !== incomingType
          const duplicateIdentity = !alreadyLinked && !!matched && !coexists
          return {
            ...collection,
            owner_group_id: ownedByCollection.get(collection.collection_id),
            owner_group_name: groupNameById.get(ownedByCollection.get(collection.collection_id)) || "",
            linkable: !alreadyLinked && !duplicateIdentity,
            blocked_reason: alreadyLinked
              ? "already_linked"
              : duplicateIdentity
                ? "duplicate_identity"
                : null,
          }
        }),
    }
  } catch (err) {
    console.log(err)
    ctx.badRequest(err.message || err)
  }
}

async function link(ctx) {
  try {
    const req = ctx.request.body || {}
    const groupId = typeof req.group_id === "string" ? req.group_id.trim() : ""
    if (!groupId) {
      ctx.badRequest("group_id is required")
      return
    }
    let collectionIds = []
    try {
      collectionIds = parseCollectionIdList(req.collection_ids)
    } catch (err) {
      ctx.badRequest(err.message || err)
      return
    }
    if (collectionIds.length < 1) {
      ctx.badRequest("at least one collection_id is required")
      return
    }

    const result = await (strapi.db as any).connection.transaction(async (trx) => {
      return await linkCollectionsIntoGroup(trx, { groupId, collectionIds })
    })
    ctx.body = {
      data: {
        group_id: groupId,
        collection_ids: collectionIds,
        linked_count: result.linked_count,
        linked_customer_count: result.linked_customer_count,
      },
    }
  } catch (err) {
    console.log(err)
    ctx.badRequest(err.message || err)
  }
}

async function unlink(ctx) {
  try {
    const req = ctx.request.body || {}
    const groupId = typeof req.group_id === "string" ? req.group_id.trim() : ""
    const collectionId = typeof req.collection_id === "string" ? req.collection_id.trim() : ""
    if (!groupId) {
      ctx.badRequest("group_id is required")
      return
    }
    if (!collectionId) {
      ctx.badRequest("collection_id is required")
      return
    }

    const result = await (strapi.db as any).connection.transaction(async (trx) => {
      return await unlinkCollectionFromGroup(trx, { groupId, collectionId })
    })
    ctx.body = {
      data: {
        group_id: groupId,
        collection_id: collectionId,
        group_deleted: result.group_deleted,
        unassigned_customer_count: result.unassigned_customer_count,
      },
    }
  } catch (err) {
    console.log(err)
    ctx.badRequest(err.message || err)
  }
}

async function copyGroup(ctx) {
  try {
    const req = ctx.request.body || {}
    const groupId = typeof req.group_id === "string" ? req.group_id.trim() : ""
    if (!groupId) {
      ctx.badRequest("group_id is required")
      return
    }
    if (req.name != null && typeof req.name !== "string") {
      ctx.badRequest("name must be a string")
      return
    }

    const result = await (strapi.db as any).connection.transaction(async (trx) => {
      return await copyRateCardGroup(trx, {
        groupId,
        name: typeof req.name === "string" ? req.name : undefined,
      })
    })
    ctx.body = { data: result }
  } catch (err) {
    console.log(err)
    ctx.badRequest(err.message || err)
  }
}

async function replaceGroup(ctx) {
  try {
    const req = ctx.request.body || {}
    const fromGroupId = typeof req.from_group_id === "string" ? req.from_group_id.trim() : ""
    const toGroupId = typeof req.to_group_id === "string" ? req.to_group_id.trim() : ""
    if (!fromGroupId) {
      ctx.badRequest("from_group_id is required")
      return
    }
    if (!toGroupId) {
      ctx.badRequest("to_group_id is required")
      return
    }
    if (req.dry_run != null && typeof req.dry_run !== "boolean") {
      ctx.badRequest("dry_run must be a boolean")
      return
    }

    const result = await (strapi.db as any).connection.transaction(async (trx) => {
      return await replaceRateCardGroup(trx, {
        fromGroupId,
        toGroupId,
        dryRun: req.dry_run === true,
      })
    })
    ctx.body = { data: result }
  } catch (err) {
    console.log(err)
    ctx.badRequest(err.message || err)
  }
}

async function deleteGroups(ctx) {
  try {
    const req = ctx.request.body || {}
    const groupIdList = req.group_ids
    if (!Array.isArray(groupIdList) || groupIdList.some((id) => typeof id !== "string" || !id.trim())) {
      ctx.badRequest("group_ids must be an array of non-empty strings")
      return
    }
    const groupIds = [...new Set(groupIdList.map((id) => id.trim()))]
    if (groupIds.length < 1) {
      ctx.badRequest("at least one group_id is required")
      return
    }

    let linkedCustomerCount = 0
    let brokenLinkCount = 0
    await (strapi.db as any).connection.transaction(async (trx) => {
      const result = await deleteLiveGroups(trx, groupIds)
      linkedCustomerCount = result.linkedCustomerCount
      brokenLinkCount = result.brokenLinkCount
    })

    ctx.body = {
      data: {
        deleted_count: groupIds.length,
        linked_customer_count: linkedCustomerCount,
        broken_link_count: brokenLinkCount,
        group_ids: groupIds,
      },
    }
  } catch (err) {
    console.log(err)
    ctx.badRequest(err.message || err)
  }
}

async function deleteCollections(ctx) {
  try {
    const req = ctx.request.body || {}
    const collectionId = typeof req.collection_id === "string" ? req.collection_id.trim() : ""
    if (!collectionId) {
      ctx.badRequest("collection_id is required")
      return
    }

    let groupId = typeof req.group_id === "string" ? req.group_id.trim() : ""
    let groupDeleted = false
    let linkedCustomerCount = 0
    let brokenLinkCount = 0
    await (strapi.db as any).connection.transaction(async (trx) => {
      const members = await trx("rate_card_group_members")
        .select("group_id", "collection_id", "membership")
        .where("collection_id", collectionId)
      const ownedMember = members.find((item) => isOwnedMembership(item.membership))
      const scopedMember = groupId
        ? members.find((item) => item.group_id === groupId)
        : ownedMember || members[0]
      if (!scopedMember) {
        throw new Error("invalid collection_id")
      }
      if (isLinkedMembership(scopedMember.membership)) {
        throw new Error("cannot delete a linked service table")
      }
      if (!ownedMember) {
        throw new Error("invalid collection_id")
      }
      groupId = ownedMember.group_id

      const group = await trx("rate_card_groups")
        .where("group_id", groupId)
        .forUpdate()
        .first()
      if (!group) {
        throw new Error("rate card group does not exist")
      }
      if (group.is_draft === true || Number(group.is_draft) === 1) {
        throw new Error("draft rate card groups cannot be deleted")
      }

      const memberList = await trx("rate_card_group_members")
        .select("collection_id", "membership")
        .where("group_id", groupId)
      const remainingCollectionIds = memberList
        .map((item) => `${item.collection_id || ""}`.trim())
        .filter((id) => !!id && id !== collectionId)

      if (remainingCollectionIds.length < 1) {
        const result = await deleteLiveGroups(trx, [groupId])
        linkedCustomerCount = result.linkedCustomerCount
        brokenLinkCount = result.brokenLinkCount
        groupDeleted = true
        return
      }

      const inboundLinks = members.filter((item) => isLinkedMembership(item.membership))
      brokenLinkCount = inboundLinks.length
      const assignmentList = await trx("rate_card_assignments")
        .select("source_type", "source_id")
        .where("source_type", "customer")
        .whereIn("rate_card_collection_id", [collectionId])
      linkedCustomerCount = [...new Set(
        assignmentList.map((assignment) => assignment.source_id).filter(Boolean),
      )].length
      await deleteCollectionRows(trx, [collectionId])
    })

    ctx.body = {
      data: {
        deleted_count: 1,
        collection_id: collectionId,
        group_id: groupId,
        group_deleted: groupDeleted,
        linked_customer_count: linkedCustomerCount,
        broken_link_count: brokenLinkCount,
      },
    }
  } catch (err) {
    console.log(err)
    ctx.badRequest(err.message || err)
  }
}

async function deleteLiveGroups(trx, groupIds) {
  const groups = await trx("rate_card_groups")
    .select("group_id", "is_draft")
    .whereIn("group_id", groupIds)
    .forUpdate()
  if (groups.length !== groupIds.length) {
    throw new Error("one or more rate card groups do not exist")
  }
  if (groups.some((group) => group.is_draft === true || Number(group.is_draft) === 1)) {
    throw new Error("draft rate card groups cannot be deleted")
  }

  const jobs = await trx("rate_card_import_jobs")
    .select("job_id", "group_id", "draft_group_id")
    .whereIn("group_id", groupIds)
  const jobIds = jobs.map((job) => job.job_id).filter(Boolean)
  for (const job of jobs) {
    if (job.draft_group_id && job.draft_group_id !== job.group_id) {
      await deleteTemporaryDraftGroup(trx, job.draft_group_id, job.job_id)
    }
  }
  if (jobIds.length > 0) {
    await trx("rate_card_import_worksheets").whereIn("job_id", jobIds).del()
    await trx("rate_card_import_drafts").whereIn("job_id", jobIds).del()
    await trx("rate_card_import_jobs").whereIn("job_id", jobIds).del()
  }

  const memberList = await trx("rate_card_group_members")
    .select("group_id", "collection_id", "membership")
    .whereIn("group_id", groupIds)
  const ownedCollectionIds = [...new Set(
    memberList
      .filter((member) => isOwnedMembership(member.membership))
      .map((member) => `${member.collection_id || ""}`.trim())
      .filter((id) => !!id),
  )]
  const inboundMembers = ownedCollectionIds.length > 0
    ? await trx("rate_card_group_members")
      .select("group_id", "collection_id", "membership")
      .whereIn("collection_id", ownedCollectionIds)
    : []
  const deletedGroupSet = new Set(groupIds)
  const brokenLinkCount = inboundMembers.filter((member) => (
    isLinkedMembership(member.membership) && !deletedGroupSet.has(member.group_id)
  )).length

  for (const groupId of groupIds) {
    const groupMembers = memberList.filter((member) => member.group_id === groupId)
    const linkedIds = groupMembers
      .filter((member) => isLinkedMembership(member.membership))
      .map((member) => member.collection_id)
      .filter(Boolean)
    if (linkedIds.length === 0) continue
    const customerIds = await sourceIdsAssignedToGroups(trx, "customer", [groupId])
    await dropAssignmentsUnlessStillGranted(trx, {
      sourceType: "customer",
      sourceIds: customerIds,
      collectionIds: linkedIds,
      exceptGroupIds: groupIds,
    })
  }

  const assignmentList = ownedCollectionIds.length > 0
    ? await trx("rate_card_assignments")
      .select("source_type", "source_id")
      .where("source_type", "customer")
      .whereIn("rate_card_collection_id", ownedCollectionIds)
    : []
  const linkedCustomerCount = [...new Set(
    assignmentList.map((assignment) => assignment.source_id).filter(Boolean),
  )].length

  await deleteCollectionRows(trx, ownedCollectionIds as string[])
  await deleteGroupAssignmentsForGroups(trx, groupIds)
  await trx("rate_card_group_members").whereIn("group_id", groupIds).del()
  await trx("rate_card_groups").whereIn("group_id", groupIds).del()
  return { linkedCustomerCount, brokenLinkCount }
}

function parseCollectionNames(collectionNames) {
  if (collectionNames == null) return new Map()
  if (!Array.isArray(collectionNames)) {
    throw new Error("collection_names must be an array")
  }

  const nameByCollectionId = new Map()
  collectionNames.forEach((item) => {
    const collectionId = typeof item?.collection_id === "string" ? item.collection_id.trim() : ""
    if (!collectionId) {
      throw new Error("collection_names[].collection_id is required")
    }
    if (typeof item?.name !== "string") {
      throw new Error("collection_names[].name must be a string")
    }
    const name = item.name.trim()
    if (name.length > 255) {
      throw new Error("collection_names[].name must be at most 255 characters")
    }
    if (nameByCollectionId.has(collectionId)) {
      throw new Error("collection_names contains duplicate collection_id")
    }
    nameByCollectionId.set(collectionId, name)
  })
  return nameByCollectionId
}
