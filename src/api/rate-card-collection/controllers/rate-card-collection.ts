/**
 * rate-card-collection controller
 */

const BigNumber = require('bignumber.js')

export default {
  list,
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
