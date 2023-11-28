
/**
 * shipment-order controller
 */

import moment from "moment";
import { getPartner } from "../../../partner/partner";

export default {
  get,
  list,
  quote,
  create,
  update,
  submitReview,
};

async function get(ctx, next) {
  try {
    const { id } = ctx.request.query;

    let order = await findOrderById(ctx, id, {})
    if (order) {
      if (order.user_id) {
        const user = await strapi.entityService.findOne("plugin::users-permissions.user", order.user_id);
        order.user = user
      }

      let detail = (await strapi.entityService.findMany("api::shipment-order-detail.shipment-order-detail", {
        filters: { order_id: order.order_id },
        limit: 1,
      }))[0] || {};

      const partner = order.credential_rating?.credential?.partner || order.vendor;
      [order, detail] = await getPartner(partner).trackAndUpdateOrder({ credential: null, order, detail });

      order = { ...detail, ...order }
    }

    ctx.body = order;
  } catch (err) {
    console.error("get shipment order", err)
    ctx.badRequest(err);
  }
}

async function list(ctx, next) {
  try {
    let filters = {}
    if (ctx.state.user.role.type.toLowerCase() === 'admin') {
    } else {
      filters["user_id"] = ctx.state.user.id.toString()
    }

    const { status, review_result, from_date, till_date, is_detail_required } = ctx.request.query;
    if (status) filters["status"] = status
    if (review_result) filters["review_result"] = review_result
    if (from_date) filters["createdAt"] = { ...(filters["createdAt"] || {}), "$gte": from_date }
    if (till_date) filters["createdAt"] = { ...(filters["createdAt"] || {}), "$lte": till_date }

    const data = await strapi.entityService.findMany("api::shipment-order.shipment-order", {
      filters: filters,
      sort: { createdAt: 'desc' },
    })

    const userIdList = [...new Set(data.map(order => order.user_id))]
    const userList = await strapi.entityService.findMany("plugin::users-permissions.user", {
      filters: { id: userIdList },
    });
    const userMap = userList.reduce((acc, user) => { acc[user.id] = user; return acc }, {})

    let orderDetailMap = {}
    if (is_detail_required) {
      const orderIdList = [...new Set(data.map(order => order.order_id))]
      const orderDetailList = await strapi.entityService.findMany("api::shipment-order-detail.shipment-order-detail", {
        filters: { order_id: orderIdList },
      });
      orderDetailMap = orderDetailList.reduce((m, detail) => { m[detail.order_id] = detail; return m }, {})
    }

    data.forEach(order => {
      order.user = userMap[order.user_id]
      order.detail = orderDetailMap[order.order_id]
    })

    ctx.body = data;
  } catch (err) {
    console.error("list shipment order", err)
    ctx.badRequest(err);
  }
}

async function quote(ctx, next) {
  try {
    const user = ctx.state.user;
    const orderService = await strapi.service('api::shipment-order.shipment-order')
    const fuel_charge = await orderService.getLatestFuelCharge(new Date());

    const req = ctx.request.body
    let quotation = await orderService.quoteFromRateCard(req, fuel_charge, user.user_tier);
    quotation.req = req

    ctx.body = quotation
  } catch (err) {
    console.error("quote shipment order", err)
    ctx.badRequest(err);
  }
}

async function create(ctx, next) {
  try {
    const [userType, userId] = getUserTypeAndId(ctx);
    const user = ctx.state.user;
    const orderService = await strapi.service('api::shipment-order.shipment-order')

    let req = { ...ctx.request.body };
    // TODO validate req
    req.user_id = userId;
    req.status = 'pending';
    [req.vendor, req.service] = req.vendor_service.split(";");

    ctx.body = await orderService.create(req, userType, userId, user.user_tier);
  } catch (err) {
    console.error("create shipment order", err)
    ctx.badRequest(err);
  }
}

async function update(ctx, next) {
  try {
    const [userType, userId] = getUserTypeAndId(ctx);
    const user = ctx.state.user;

    let { orderId, updateParams } = ctx.request.body
    let params = { ...updateParams };
    if (params.vendor_service) [params.vendor, params.service] = params.vendor_service.split(";");

    const order = await findOrderById(ctx, orderId, {})
    if (!order) {
      ctx.badRequest("Order not found");
      return
    } else if (userType === "user" && order.status !== 'pending_submit') {
      ctx.badRequest("Order is not pending submit");
      return
    } else if (userType === "admin" && order.status !== 'pending') {
      ctx.badRequest("Order is not pending");
      return
    }

    const data = await strapi.service('api::shipment-order.shipment-order').update(
      order, params, userType, userId, user.user_tier,
    )

    ctx.body = data;
  } catch (err) {
    console.error("update shipment order", err)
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