/**
 * rate-card-collection controller
 */

const BigNumber = require('bignumber.js')

export default {
  listAssigned,
  listAll,
  list,
  assign,
  unassign,
}

async function listAssigned(ctx, next) {
  try {
    const { query } = ctx.request.body
    const assignmentList = await strapi.entityService.findMany("api::rate-card-assignment.rate-card-assignment", {
      filters: query,
      sort: { createdAt: 'desc' },
    })

    const collectionIdList = assignmentList.map(assignment => assignment.rate_card_collection_id)
    const collectionList = await strapi.db.query("api::rate-card-collection.rate-card-collection").findMany({
      where: {
        collection_id: { $in: collectionIdList },
      },
    })

    const sortedCollectionList = collectionList.sort((a, b) => {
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
    const collectionList = await strapi.entityService.findMany("api::rate-card-collection.rate-card-collection", {
      where: query,
      orderBy: { createdAt: 'desc' },
    })
    ctx.body = {
      data: collectionList,
    };
  } catch (err) {
    console.log(err)
    ctx.badRequest(err);
  }
}

async function assign(ctx, next) {
  try {
    let { source_type: sourceType, source_id: sourceId, collection_id: collectionId } = ctx.request.body

    // validate source type exists
    sourceType = sourceType?.toLowerCase()
    switch (sourceType) {
      case 'customer':
        break;
      default:
        ctx.badRequest("invalid source_type");
        return
    }

    // validate collection exists
    const collectionList = await strapi.entityService.findMany("api::rate-card-collection.rate-card-collection", {
      filters: { collection_id: collectionId }
    })
    if (!collectionList || collectionList.length <= 0) {
      ctx.badRequest("invalid collection_id");
      return
    }

    // TODO validate customer exists

    await strapi.entityService.create("api::rate-card-assignment.rate-card-assignment", {
      data: {
        source_type: sourceType,
        source_id: sourceId,
        rate_card_collection_id: collectionId,
      }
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
    const { query, pagination } = ctx.request.body
    const [collectionList, total] = await strapi.db.query("api::rate-card-collection.rate-card-collection").findWithCount({
      where: query,
      orderBy: { createdAt: 'desc' },
      limit: pagination.size,
      offset: new BigNumber(pagination.page).minus(1).times(pagination.size).toNumber(),
    })
    ctx.body = {
      data: {
        pagination: {
          page: pagination.page,
          size: pagination.size,
          total: total,
        },
        list: collectionList,
      }
    };
  } catch (err) {
    console.log(err)
    ctx.badRequest(err);
  }
}
