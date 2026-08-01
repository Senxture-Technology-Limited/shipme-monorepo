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
  list,
  assign,
  unassign,
  merge,
  updateGroup,
}

async function listAssigned(ctx, next) {
  try {
    const { query } = ctx.request.body
    const assignmentList = await strapi.entityService.findMany("api::rate-card-assignment.rate-card-assignment", {
      filters: query,
      sort: { createdAt: 'desc' },
    })

    const collectionIdList = assignmentList.map(assignment => assignment.rate_card_collection_id)
    const collectionList = await strapi.db.query("api::dao.rate-card-collection").findMany({
      where: {
        collection_id: { $in: collectionIdList },
      },
    })

    const liveCollectionList = await filterLiveRateCardCollections(collectionList)
    const sortedCollectionList = liveCollectionList.sort((a, b) => {
      const aIndex = collectionIdList.indexOf(a.collection_id);
      const bIndex = collectionIdList.indexOf(b.collection_id);

      if (aIndex > bIndex) return 1;
      if (aIndex < bIndex) return -1;
      return 0;
    });

    ctx.body = {
      data: sortedCollectionList,
    };
  } catch (err) {
    console.log(err)
    ctx.badRequest(err);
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
    let { source_type: sourceType, source_id: sourceId, collection_id: collectionId } = ctx.request.body

    sourceType = sourceType?.trim()?.toLowerCase()
    sourceId = sourceId?.trim()
    collectionId = collectionId?.trim()

    // validate source type exists
    switch (sourceType) {
      case 'customer':
        break;
      default:
        ctx.badRequest("invalid source_type");
        return
    }

    // TODO validate customer exists
    await (strapi.db as any).connection.transaction(async (trx) => {
      const initialMember = await trx("rate_card_group_members")
        .select("group_id", "collection_id")
        .where("collection_id", collectionId)
        .first()
      if (!initialMember) throw new Error("invalid collection_id")

      const group = await trx("rate_card_groups")
        .where("group_id", initialMember.group_id)
        .forUpdate()
        .first()
      if (!group || group.is_draft === true || Number(group.is_draft) === 1) {
        throw new Error("draft rate card collections cannot be assigned")
      }
      const member = await trx("rate_card_group_members")
        .where({
          group_id: initialMember.group_id,
          collection_id: collectionId,
        })
        .forUpdate()
        .first()
      const collection = await trx("rate_card_collections")
        .where("collection_id", collectionId)
        .forUpdate()
        .first()
      if (!member || !collection) {
        throw new Error("invalid collection_id")
      }

      const now = new Date()
      await trx("rate_card_assignments").insert({
        source_type: sourceType,
        source_id: sourceId,
        rate_card_collection_id: collectionId,
        created_at: now,
        updated_at: now,
        published_at: now,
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
    let { source_type: sourceType, source_id: sourceId, collection_id: collectionId } = ctx.request.body

    // TODO validate params

    let assignmentList = await strapi.entityService.findMany("api::rate-card-assignment.rate-card-assignment", {
      filters: {
        source_type: sourceType,
        source_id: sourceId,
        rate_card_collection_id: collectionId,
      },
      limit: 1
    })
    if (!assignmentList || assignmentList.length <= 0) {
      ctx.badRequest("assignment not exists");
      return
    }

    await strapi.entityService.delete("api::rate-card-assignment.rate-card-assignment", assignmentList[0].id)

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

    const groupId = uuid()
    const now = new Date()
    let linkedCustomerCount = 0

    await (strapi.db as any).connection.transaction(async (trx) => {
      const collectionList = await trx("rate_card_collections")
        .select("collection_id")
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
