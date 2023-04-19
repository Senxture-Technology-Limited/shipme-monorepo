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

    const { status, review_result } = ctx.request.query;
    if (status) filters["status"] = status
    if (review_result) filters["review_result"] = review_result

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
    ctx.badRequest(err);
  }
}

async function create(ctx, next) {
  try {
    const [userType, userId] = getUserTypeAndId(ctx);
    const user = ctx.state.user;

    let req = { ...ctx.request.body }
    // TODO validate req
    req.user_id = userId
    req.status = 'pending'

    // calculate billable weight
    const measureUnitService = await strapi.service('api::measure-unit.measure-unit')
    const isMetric = await measureUnitService.isMetric(req.shipper_country_a2)
    const dimensionDivider = 5000

    let billableWeight = new BigNumber(0)
    req.packages.forEach((pkg) => {
      let dimensionWeight = new BigNumber(pkg.height).multipliedBy(pkg.width).multipliedBy(pkg.length).dividedBy(dimensionDivider)
      let pkgWeight = new BigNumber(pkg.weight)
      if (!isMetric) {
        dimensionWeight = dimensionWeight.multipliedBy(2.54).multipliedBy(2.54).multipliedBy(2.54)
        pkgWeight = pkgWeight.multipliedBy(0.45359237)
      }

      let pkgBillableWeight = dimensionWeight.isGreaterThan(pkgWeight) ? dimensionWeight : pkgWeight
      pkgBillableWeight = pkgBillableWeight.multipliedBy(pkg.quantity)

      billableWeight = billableWeight.plus(pkgBillableWeight)
      console.log("isMetric, dimensionWeight, pkgWeight", isMetric, dimensionWeight, pkgWeight, billableWeight)
    })

    // assign order price according to user tier & rate card
    const shipper_country_a2 = req.shipper_country_a2.toUpperCase()
    const receiver_country_a2 = req.receiver_country_a2.toUpperCase()
    const { vendor, service } = req

    const chargeWeight = billableWeight <= 20
      ? (Math.ceil(billableWeight.multipliedBy(2).toNumber()) / 2).toFixed(1)
      : billableWeight.integerValue(BigNumber.ROUND_UP).toNumber()
    console.log(billableWeight, (Math.ceil(billableWeight.multipliedBy(2).toNumber()) / 2))
    req.billable_weight = chargeWeight

    const isExport = shipper_country_a2 === "HK"
    const countryAlpha2 = isExport ? receiver_country_a2 : shipper_country_a2

    console.log(vendor, service, isExport, user.user_tier, countryAlpha2, chargeWeight)
    const rateCard = await strapi.service("api::rate-card.rate-card").matchRateCard({
      vendor, service, isExport, userTier: user.user_tier, countryAlpha2, rateCardWeight: chargeWeight
    });
    if (!rateCard) throw new Error("Unsupported Order")

    // check if weight < than rate card min
    req.price_amt = BigNumber(rateCard.price_amt).multipliedBy(chargeWeight).toNumber();
    console.log(rateCard.price_amt, billableWeight, chargeWeight, req.price_amt)

    const data = await strapi.service('api::shipment-order.shipment-order').create(req, userType, userId)
    ctx.body = data;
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
  const { orderId, priceAmt, priceCcy, reviewResult, reviewReason } = ctx.request.body;
  if (!reviewResult) {
    ctx.badRequest("Invalid Review Result");
    return
  }

  if (reviewResult === 'approved') {
    if (!priceAmt || priceAmt <= 0) {
      ctx.badRequest("Invalid Price Amount");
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