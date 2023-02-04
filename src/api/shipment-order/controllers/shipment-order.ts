const BigNumber = require('bignumber.js')

/**
 * shipment-order controller
 */

export default {
  getById,
  list,
  create,
  update,
  submitReview,
};

async function getById(ctx, next) {
  try {
    const { id } = ctx.params;

    const order = await findOrderById(ctx, id, {})
    if (order && order.user_id) {
      const user = await strapi.entityService.findOne("plugin::users-permissions.user", order.user_id);
      order.user = user
    }

    ctx.body = order;
  } catch (err) {
    console.log(err)
    ctx.badRequest("Post report controller error", { moreDetails: err });
  }
}

async function list(ctx, next) {
  try {
    let filters = {}
    if (ctx.state.user.role.type === 'admin') {
    } else {
      filters["user_id"] = ctx.state.user.id.toString()
    }

    const data = await strapi.entityService.findMany("api::shipment-order.shipment-order", {
      filters: filters,
      sort: { createdAt: 'desc' },
    })

    const userIdSet = new Set(data.map(order => order.user_id))
    const userList = await strapi.entityService.findMany("plugin::users-permissions.user", {
      filters: { id: [...userIdSet] },
    });
    const userMap = userList.reduce((acc, user) => { acc[user.id] = user; return acc }, {})

    data.forEach(order => order.user = userMap[order.user_id])

    ctx.body = data;
  } catch (err) {
    console.log(err)
    ctx.badRequest("Post report controller error", { moreDetails: err });
  }
}

async function create(ctx, next) {
  try {
    const [userType, userId] = getUserTypeAndId(ctx);

    let req = { ...ctx.request.body }
    // TODO validate req
    req.user_id = userId
    req.status = 'submitted'
    const data = await strapi.service('api::shipment-order.shipment-order').create(req, userType, userId)
    ctx.body = data;
  } catch (err) {
    console.log(err)
    ctx.badRequest("Post report controller error", { moreDetails: err });
  }
}

async function update(ctx, next) {
  try {
    let { orderId, updateParams } = ctx.request.body
    // TODO validate updateParams

    const order = await findOrderById(ctx, orderId, {})
    if (!order) {
      ctx.badRequest("Order not found");
      return
    } else if (order.status === 'reviewed') {
      ctx.badRequest("Order is reviewed");
      return
    }

    const [userType, userId] = getUserTypeAndId(ctx);
    const data = await strapi.service('api::shipment-order.shipment-order').update(
      order, updateParams, userType, userId
    )
    ctx.body = data;
  } catch (err) {
    console.log(err)
    ctx.badRequest("Post report controller error", { moreDetails: err });
  }
}

async function submitReview(ctx, next) {
  const { orderId, priceAmt, priceCcy, reviewResult, reviewReason } = ctx.request.body;
  if (!reviewResult) {
    ctx.badRequest("Invalid Review Result");
    return
  }

  if (reviewResult === 'approved') {
    if (!priceAmt || priceAmt <= 0) {
      ctx.badRequest("Invalid Price Amount");
      return
    } else if (!priceCcy) {
      ctx.badRequest("Invalid Price Currency");
      return
    }
  }

  const order = await findOrderById(ctx, orderId, {});
  if (!order) {
    ctx.badRequest("Order not found");
    return;
  }

  const [userType, userId] = getUserTypeAndId(ctx);
  const data = await strapi.service('api::shipment-order.shipment-order').submitReview({
    order, reviewResult, reviewReason, priceAmt, priceCcy, userType, userId
  });
  ctx.body = data;
}

/**
 * Internal methods
 */

function getUserTypeAndId(ctx) {
  return [ctx.state.user.role.type, ctx.state.user.id.toString()];
}

function isAdmin(ctx) {
  return ctx.state.user.role.type === 'admin';
}

async function findOrderById(ctx, orderId, filters) {
  if (isAdmin(ctx)) {
  } else {
    filters["user_id"] = ctx.state.user.id.toString()
  }
  return await strapi.entityService.findOne("api::shipment-order.shipment-order", orderId, {
    filters: filters,
  });
}