
/**
 * shipment-order controller
 */

import moment from "moment";
import { CLOSED_ORDER_STATUSES, ORDER_STATUS, VENDOR } from "../../../helpers/constants";
import fuelChargeSvc from "../../svc/services/fuel-charge-svc";
import ShipmentOrderSvc from "../../svc/services/shipment-order-svc";
import pickupSvc from "../../svc/services/pickup-svc";

export default {
  get,
  list,
  quote,
  create,
  update,
  submitReview,
  remove,
  cancelPickup,
  reschedulePickup,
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

      if (!CLOSED_ORDER_STATUSES.includes(order.status)) {
        [order, detail] = await ShipmentOrderSvc.trackAndUpdateOrder({ credential: null, order, detail });
      }

      order = { ...detail, ...order }
      if (!CLOSED_ORDER_STATUSES.includes(order.status)) {
        order = await ShipmentOrderSvc.ensureShipmentDocuments({ order, detail })
      }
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
    filters["status"] = { $notIn: CLOSED_ORDER_STATUSES }
    if (status) filters["status"] = status
    if (review_result) filters["review_result"] = review_result
    if (from_date) filters["createdAt"] = { ...(filters["createdAt"] || {}), "$gte": from_date }
    if (till_date) filters["createdAt"] = { ...(filters["createdAt"] || {}), "$lte": till_date }

    const data = await strapi.entityService.findMany("api::dao.shipment-order", {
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
    const fuel_charge = await fuelChargeSvc.getLatestFuelCharge({ vendor: VENDOR.UPS, justBefore: moment()});

    const req = ctx.request.body
    ctx.body = await ShipmentOrderSvc.quoteFromRateCard(req, fuel_charge);
  } catch (err) {
    console.error("quote shipment order", err)
    console.error(err.response?.data)
    ctx.badRequest(err);
  }
}

async function create(ctx, next) {
  try {
    const [userType, userId] = getUserTypeAndId(ctx);
    const user = ctx.state.user;

    let req = { ...ctx.request.body };
    // TODO validate req
    req.user_id = userId;
    req.status = 'pending';
    [req.vendor, req.service] = req.vendor_service.split(";");

    ctx.body = await ShipmentOrderSvc.create(req, userType, userId, false);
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
    } else if (userType === "user" && ![ORDER_STATUS.DRAFT, ORDER_STATUS.PENDING_SUBMIT].includes(order.status)) {
      ctx.badRequest("Order is not pending submit");
      return
    } else if (userType === "admin" && order.status !== 'pending') {
      ctx.badRequest("Order is not pending");
      return
    }

    const data = await ShipmentOrderSvc.update(order, params, userType, userId)

    ctx.body = data;
  } catch (err) {
    console.error("update shipment order", err)
    ctx.badRequest(err);
  }
}

async function remove(ctx, next) {
  try {
    const { orderId } = ctx.request.body;
    const order = await findOrderById(ctx, orderId, {});
    if (!order) {
      ctx.badRequest("Order not found");
      return;
    }
    const [, userId] = getUserTypeAndId(ctx);
    ctx.body = await ShipmentOrderSvc.softDelete(order, userId);
  } catch (err) {
    console.error("delete shipment order", err)
    ctx.badRequest(err?.message || err);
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
    const data = await ShipmentOrderSvc.submitReview({
      order, reviewResult, reviewReason, priceCcy, userType, userId
    });
    ctx.body = data;
  } catch (err) {
    ctx.badRequest(err?.message);
  }
}

async function cancelPickup(ctx, next) {
  try {
    if (!isAdmin(ctx)) return ctx.forbidden("Admin only");
    const { orderId, reason } = ctx.request.body;
    const order = await findOrderById(ctx, orderId, {});
    if (!order) return ctx.badRequest("Order not found");

    const [, userId] = getUserTypeAndId(ctx);
    ctx.body = { pickup_booking: await pickupSvc.cancelPickup({ order, userId, reason }) };
  } catch (err) {
    console.error("cancel pickup", err)
    ctx.badRequest(err?.message || `${err}`);
  }
}

async function reschedulePickup(ctx, next) {
  try {
    if (!isAdmin(ctx)) return ctx.forbidden("Admin only");
    const { orderId, pickupDate, readyTime, closeTime } = ctx.request.body;
    const order = await findOrderById(ctx, orderId, {});
    if (!order) return ctx.badRequest("Order not found");

    const [, userId] = getUserTypeAndId(ctx);
    ctx.body = { pickup_booking: await pickupSvc.reschedulePickup({ order, userId, pickupDate, readyTime, closeTime }) };
  } catch (err) {
    console.error("reschedule pickup", err)
    ctx.badRequest(err?.message || `${err}`);
  }
}

/**
 * Internal methods
 */

function getUserTypeAndId(ctx): [string, string] {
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
  return await strapi.entityService.findOne("api::dao.shipment-order", orderId, {
    filters: filters,
  });
}