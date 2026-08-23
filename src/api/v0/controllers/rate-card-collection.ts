/**
 * rate-card-collection controller
 */

import RateCardCollectionDAO from "../../dao/services/RateCardCollectionDAO"
import { filterLiveRateCardCollections } from "../../svc/services/rate-card-live-visibility"

const BigNumber = require('bignumber.js')
const { v4: uuid } = require('uuid')

export default {
  listAssigned,
  listAll,
  listAssignableGroups,
  list,
  assign,
  unassign,
  merge,
  updateGroup,
  updateCollection,
}

async function listAssigned(ctx, next) {
  try {
    const { query } = ctx.request.body
    const assignmentList = await strapi.entityService.findMany("api::rate-card-assignment.rate-card-assignment", {
      filters: query,
      sort: { createdAt: 'desc' },
    })

    const collectionIdList = [...new Set(
      assignmentList.map(assignment => assignment.rate_card_collection_id),
    )]
    const memberList = collectionIdList.length > 0
      ? await strapi.db.query("api::dao.rate-card-group-member").findMany({
        where: { collection_id: { $in: collectionIdList } },
      })
      : []
    const groupByCollection = new Map(
      memberList.map((member) => [member.collection_id, member.group_id]),
    )
    const groupIdList = [...new Set(
      collectionIdList.map((collectionId) => groupByCollection.get(collectionId)).filter(Boolean),
    )] as string[]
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
        const initialMember = await trx("rate_card_group_members")
          .select("group_id", "collection_id")
          .where("collection_id", collectionId)
          .first()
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

      const existingAssignments = await trx("rate_card_assignments")
        .select("rate_card_collection_id")
        .where({
          source_type: sourceType,
          source_id: sourceId,
        })
        .whereIn("rate_card_collection_id", assignmentCollectionIds)
        .forUpdate()
      const assignedIds = new Set(
        existingAssignments.map((assignment) => assignment.rate_card_collection_id),
      )
      const missingIds = assignmentCollectionIds.filter((id) => !assignedIds.has(id))
      if (missingIds.length === 0) return

      const now = new Date()
      await trx("rate_card_assignments").insert(missingIds.map((id) => ({
        source_type: sourceType,
        source_id: sourceId,
        rate_card_collection_id: id,
        created_at: now,
        updated_at: now,
        published_at: now,
      })))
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

    const removedCount = await (strapi.db as any).connection.transaction(async (trx) => {
      let collectionIds = [collectionId]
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
        collectionIds = memberList.map((member) => member.collection_id)
        if (collectionIds.length === 0) throw new Error("invalid group_id")
      }

      return await trx("rate_card_assignments")
        .where({
          source_type: sourceType,
          source_id: sourceId,
        })
        .whereIn("rate_card_collection_id", collectionIds)
        .del()
    })
    if (removedCount === 0) {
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
    const collectionType = req.collection_type

    if (!name || name.length > 255) {
      ctx.badRequest("name must be between 1 and 255 characters")
      return
    }
    if (typeof req.public !== "boolean") {
      ctx.badRequest("public must be a boolean")
      return
    }
    if (!["total", "freight"].includes(collectionType)) {
      ctx.badRequest("collection_type must be total or freight")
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

    await (strapi.db as any).connection.transaction(async (trx) => {
      const collectionList = await trx("rate_card_collections")
        .select("collection_id", "vendor", "vendor_service", "delivery_type", "package_type")
        .whereIn("collection_id", collectionIds)
      if (collectionList.length !== collectionIds.length) {
        throw new Error("one or more collection_ids do not exist")
      }

      const previousMemberList = await trx("rate_card_group_members")
        .select("group_id", "collection_id")
        .whereIn("collection_id", collectionIds)
      const previousGroupIds = [...new Set(previousMemberList.map((member) => member.group_id).filter(Boolean))]
      if (previousGroupIds.length > 0) {
        const previousGroups = await trx("rate_card_groups")
          .select("group_id", "is_draft")
          .whereIn("group_id", previousGroupIds)
        if (previousGroups.some((group) => group.is_draft === true || Number(group.is_draft) === 1)) {
          throw new Error("draft rate card collections cannot be merged")
        }
      }
      assertUniqueServiceTables(collectionList)

      const assignmentList = await trx("rate_card_assignments")
        .select("source_type", "source_id", "rate_card_collection_id")
        .where("source_type", "customer")
        .whereIn("rate_card_collection_id", collectionIds)
      const customerIds = [...new Set(assignmentList.map((assignment) => assignment.source_id).filter(Boolean))]
      linkedCustomerCount = customerIds.length

      await trx("rate_card_groups").insert({
        group_id: groupId,
        name: name,
        public: req.public,
        is_draft: false,
        collection_type: collectionType,
        created_at: now,
        updated_at: now,
        published_at: now,
      })

      await trx("rate_card_group_members").whereIn("collection_id", collectionIds).del()
      await trx("rate_card_group_members").insert(collectionIds.map((collectionId) => ({
        group_id: groupId,
        collection_id: collectionId,
        created_at: now,
        updated_at: now,
        published_at: now,
      })))

      await trx("rate_card_collections")
        .whereIn("collection_id", collectionIds)
        .update({ public: req.public, collection_type: collectionType, updated_at: now })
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

      for (const previousGroupId of previousGroupIds) {
        const remainingMember = await trx("rate_card_group_members")
          .select("id")
          .where("group_id", previousGroupId)
          .first()
        if (!remainingMember) {
          await trx("rate_card_groups").where("group_id", previousGroupId).del()
        }
      }
    })

    ctx.body = {
      data: {
        group_id: groupId,
        name: name,
        public: req.public,
        collection_type: collectionType,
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

function assertUniqueServiceTables(collectionList) {
  const keySet = new Set()
  collectionList.forEach((collection) => {
    const key = serviceTableKey(collection)
    if (keySet.has(key)) {
      throw new Error("rate card group already has this vendor, service, delivery type, and package type")
    }
    keySet.add(key)
  })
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
    const collectionType = req.collection_type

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
    if (!["total", "freight"].includes(collectionType)) {
      ctx.badRequest("collection_type must be total or freight")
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
        .select("collection_id")
        .where("group_id", groupId)
      if (memberList.length <= 0) {
        throw new Error("rate card group has no service tables")
      }
      memberCount = memberList.length

      const now = new Date()
      await trx("rate_card_groups")
        .where("group_id", groupId)
        .update({ name: name, public: req.public, collection_type: collectionType, updated_at: now })
      await trx("rate_card_collections")
        .whereIn("collection_id", memberList.map((member) => member.collection_id))
        .update({ public: req.public, collection_type: collectionType, updated_at: now })
    })

    ctx.body = {
      data: {
        group_id: groupId,
        name: name,
        public: req.public,
        collection_type: collectionType,
        member_count: memberCount,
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

    let groupId = ""
    await (strapi.db as any).connection.transaction(async (trx) => {
      const member = await trx("rate_card_group_members")
        .select("group_id", "collection_id")
        .where("collection_id", collectionId)
        .first()
      if (!member) {
        throw new Error("invalid collection_id")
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

      await trx("rate_card_collections")
        .where("collection_id", collectionId)
        .update({ name: name, updated_at: new Date() })
    })

    ctx.body = {
      data: {
        collection_id: collectionId,
        group_id: groupId,
        name: name,
      },
    }
  } catch (err) {
    console.log(err)
    ctx.badRequest(err.message || err)
  }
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
