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
    const isMetric = await strapi.service('api::measure-unit.measure-unit').isMetric(req.shipper_country_a2)

    const dimensionDivider = new BigNumber(isMetric ? 5000 : 139)
    let billableWeight = new BigNumber(0)
    req.packages.forEach((pkg) => {
      let dimensionWeight = new BigNumber(pkg.height).multipliedBy(pkg.width).multipliedBy(pkg.length).dividedBy(dimensionDivider)
      billableWeight = billableWeight.plus(dimensionWeight.isGreaterThan(pkg.weight) ? dimensionWeight : new BigNumber(pkg.weight))
    })
    req.billable_weight = billableWeight

    // assign order price with user tier & rate card
    const shipper_country_a2 = req.shipper_country_a2.toUpperCase()
    const receiver_country_a2 = req.receiver_country_a2.toUpperCase()
    const { vendor, service } = req
    const kgRate = new BigNumber(isMetric ? 1 : 0.45359237)
    const rateCardWeight = billableWeight.multipliedBy(kgRate).integerValue(BigNumber.ROUND_UP).toNumber()
    const isExport = shipper_country_a2 === "HK"
    const countryAlpha2 = isExport ? receiver_country_a2 : shipper_country_a2

    let rateCardList = await strapi.entityService.findMany(
      "api::rate-card.rate-card",
      {
        filters: {
          vendor: vendor,
          vendor_service: service,
          user_tier: user.user_tier,
          delivery_type: isExport ? "export" : "import",
          weight_from: { $lte: rateCardWeight },
          weight_till: { $gte: rateCardWeight },
          to_code_type: "country_alpha_2",
          to_code: countryAlpha2,
        },
        limit: 1,
      },
    );
    if (rateCardList.length <= 0) {
      const zone = (await strapi.entityService.findMany(
        "api::vendor-country-zone.vendor-country-zone",
        {
          filters: {
            vendor: vendor,
            delivery_type: isExport ? "export" : "import",
            country_alpha_2: countryAlpha2,
          },
          limit: 1,
        },
      ))[0];
      if (!zone) throw new Error("Unsupported Country Code: " + countryAlpha2)

      rateCardList = await strapi.entityService.findMany(
        "api::rate-card.rate-card",
        {
          filters: {
            vendor: vendor,
            vendor_service: service,
            user_tier: user.user_tier,
            delivery_type: isExport ? "export" : "import",
            weight_till: { $gte: rateCardWeight },
            to_code_type: "zone",
            to_code: zone.zone_code,
          },
          sort: { weight_till: 'asc' },
          limit: 1,
        },
      );
    }

    const rateCard = rateCardList[0];
    if (!rateCard) throw new Error("Unsupported Order")

    const chargeWeight = rateCard.weight_from > rateCardWeight ? 1 : rateCardWeight
    req.price_amt = rateCard.price_amt * chargeWeight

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