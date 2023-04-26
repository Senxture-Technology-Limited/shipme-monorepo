import moment from "moment";

const BigNumber = require('bignumber.js')

/**
 * shipment-order controller
 */

export default {
  getById,
  list,
  quote,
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
    ctx.badRequest(err);
  }
}

async function list(ctx, next) {
  try {
    let start = moment();
    let filters = {}
    if (ctx.state.user.role.type.toLowerCase() === 'admin') {
    } else {
      filters["user_id"] = ctx.state.user.id.toString()
    }
    console.log(moment().diff(start))

    const { status, review_result } = ctx.request.query;
    if (status) filters["status"] = status
    if (review_result) filters["review_result"] = review_result
    console.log(moment().diff(start))

    const data = await strapi.entityService.findMany("api::shipment-order.shipment-order", {
      filters: filters,
      sort: { createdAt: 'desc' },
    })
    console.log(moment().diff(start))

    const userIdList = [...new Set(data.map(order => order.user_id))]
    console.log(moment().diff(start))
    const userList = await strapi.entityService.findMany("plugin::users-permissions.user", {
      filters: { id: userIdList },
    });
    console.log(moment().diff(start))
    const userMap = userList.reduce((acc, user) => { acc[user.id] = user; return acc }, {})
    console.log(moment().diff(start))

    data.forEach(order => order.user = userMap[order.user_id])
    console.log(moment().diff(start))

    ctx.body = data;
  } catch (err) {
    console.log(err)
    ctx.badRequest(err);
  }
}

async function quote(ctx, next) {
  try {
    const user = ctx.state.user;
    const orderService = await strapi.service('api::shipment-order.shipment-order')
    ctx.body = await orderService.quoteFromRateCard(ctx.request.body, user.user_tier);
  } catch (err) {
    console.log(err)
    ctx.badRequest(err);
  }
}

async function create(ctx, next) {
  try {
    const [userType, userId] = getUserTypeAndId(ctx);
    const user = ctx.state.user;
    const orderService = await strapi.service('api::shipment-order.shipment-order')

    let req = { ...ctx.request.body }
    // TODO validate req
    req.user_id = userId
    req.status = 'pending'

    let quotation = await orderService.quoteFromRateCard(ctx.request.body, user.user_tier);
    req.billing_weight = quotation.billableWeight;
    req.price_amt = quotation.priceAmt;

    [req.vendor, req.service] = req.vendor_service.split(";")

    ctx.body = await orderService.create(req, userType, userId);
  } catch (err) {
    console.log(err)
    ctx.badRequest(err);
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
    ctx.badRequest(err);
  }
}

async function submitReview(ctx, next) {
  try {
    const { orderId, priceCcy, reviewResult, reviewReason } = ctx.request.body;
    if (!reviewResult) {
      ctx.badRequest("Invalid Review Result");
      return
    }

    const order = await findOrderById(ctx, orderId, {});
    if (!order) {
      ctx.badRequest("Order not found");
      return;
    }

    const [userType, userId] = getUserTypeAndId(ctx);
    const data = await strapi.service('api::shipment-order.shipment-order').submitReview({
      order, reviewResult, reviewReason, priceCcy, userType, userId
    });
    ctx.body = data;
  } catch (err) {
    ctx.badRequest(err?.message);
  }
}

/**
 * Internal methods
 */

function getUserTypeAndId(ctx) {
  return [ctx.state.user.role.name.toLowerCase(), ctx.state.user.id.toString()];
}

function isAdmin(ctx) {
  return ctx.state.user.role.name.toLowerCase() === 'admin';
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