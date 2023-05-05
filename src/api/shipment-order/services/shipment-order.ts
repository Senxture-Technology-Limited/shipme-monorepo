/**
 * shipment-order service
 */

import moment from 'moment';
import { getVendor } from '../../../vendor/vendor';
const BigNumber = require('bignumber.js')

export default {
  quoteFromRateCard,
  create,
  update,
  submitReview,
}

async function quoteFromRateCard(data, userTier) {
  let req = { ...data }
  // TODO validate req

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
  })

  // assign order price according to user tier & rate card
  const shipper_country_a2 = req.shipper_country_a2.toUpperCase()
  const receiver_country_a2 = req.receiver_country_a2.toUpperCase()
  const [vendor, service] = req.vendor_service.split(";")

  billableWeight = billableWeight <= 20
    ? (Math.ceil(billableWeight.multipliedBy(2).toNumber()) / 2).toFixed(1)
    : billableWeight.integerValue(BigNumber.ROUND_UP).toNumber()

  const isExport = shipper_country_a2 === "HK"
  const countryAlpha2 = isExport ? receiver_country_a2 : shipper_country_a2

  const rateCard = await strapi.service("api::rate-card.rate-card").matchRateCard({
    vendor, service, isExport, userTier, countryAlpha2, rateCardWeight: billableWeight
  });
  if (!rateCard) throw new Error("Unsupported Order")

  // check if weight < than rate card min
  let priceAmt = rateCard.price_amt
  if (rateCard.weight_from < rateCard.weight_till) {
    priceAmt = BigNumber(rateCard.price_amt).multipliedBy(billableWeight).toNumber();
  }

  return { billableWeight: billableWeight, billableWeightUnit: "KG", priceAmt: priceAmt, priceCcy: rateCard.price_ccy };
}

async function create(data, userType, userId, userTier) {
  const orderService = await strapi.service('api::shipment-order.shipment-order');
  data.order_id = genAutoId();

  let quotation = await orderService.quoteFromRateCard(data, userTier);
  data.billing_weight = quotation.billableWeight;
  data.price_amt = quotation.priceAmt;

  data.total_weight = data.packages.reduce((acc, pkg) => acc.plus(new BigNumber(pkg.weight).multipliedBy(pkg.quantity)), new BigNumber(0))

  data.credential_rating = await quoteOrderFromVendor(data);
  // TODO: verify last & current quotation

  const total = data.credential_rating?.rate?.total
  data.quotation_amt = total?.negotiatedAmount || total?.amount
  data.quotation_ccy = total?.negotiatedCurrency || total?.currency

  // TODO wrap into transaction
  await strapi.entityService.create("api::shipment-order-detail.shipment-order-detail", { data: { order_id: data.order_id } })
  let order = await strapi.entityService.create("api::shipment-order.shipment-order", { data: data })
  await strapi.entityService.create("api::shipment-order-snapshot.shipment-order-snapshot", {
    data: {
      order_id: order.order_id,
      snapshot: order,
      update: data,
      operator_type: userType,
      operator_id: userId,
      description: 'Order Created',
    }
  })

  try {
    const isAutoApprove = await isUserAutoApproveOrder(order.user_id)
    if (isAutoApprove) {
      order = await submitReview({
        order,
        reviewResult: "approved",
        reviewReason: "User Tier Auto Approve",
        priceCcy: "HKD",
        userType: "system",
        userId: "system"
      })
    }
  } catch (err) {
    console.log(err)
  }

  return order;
}

async function isUserAutoApproveOrder(userId) {
  const user = await strapi.entityService.findOne("plugin::users-permissions.user", userId)
  if (user.order_auto_approve) return true

  const userTier = await strapi.entityService.findOne("api::user-tier.user-tier", user.user_tier)
  return userTier.order_auto_approve == true
}

async function update(order, updateParams, userType, userId, userTier) {
  const orderService = await strapi.service('api::shipment-order.shipment-order');

  let quotation = await orderService.quoteFromRateCard(updateParams, userTier);
  updateParams.billing_weight = quotation.billableWeight;
  updateParams.price_amt = quotation.priceAmt;

  const credentialRating = await quoteOrderFromVendor(order)
  const total = credentialRating?.rate?.total
  let data = {
    ...updateParams,
    credential_rating: credentialRating,
    quotation_amt: total?.negotiatedAmount || total?.amount,
    quotation_ccy: total?.negotiatedCurrency || total?.currency,
    total_weight: updateParams.packages.reduce((acc, pkg) =>
      acc.plus(new BigNumber(pkg.weight).multipliedBy(pkg.quantity)), new BigNumber(0)
    ),
    status: 'pending',
  };

  let updated = await strapi.entityService.update("api::shipment-order.shipment-order", order.id, { data: data })
  await strapi.entityService.create("api::shipment-order-snapshot.shipment-order-snapshot", {
    data: {
      order_id: order.order_id,
      snapshot: updated,
      update: data,
      operator_type: userType,
      operator_id: userId,
      description: 'Order Updated',
    }
  })

  try {
    const isAutoApprove = await isUserAutoApproveOrder(order.user_id)
    if (isAutoApprove) {
      order = await submitReview({
        order,
        reviewResult: "approved",
        reviewReason: "User Tier Auto Approve",
        priceCcy: "HKD",
        userType: "system",
        userId: "system"
      })
    }
  } catch (err) {
    console.log(err)
  }

  return updated;
}

async function submitReview({ order, reviewResult, reviewReason, priceCcy, userType, userId }) {
  let credential;

  if (reviewResult === 'approved') {
    const credentialId = order.credential_rating.credential.id
    credential = await strapi.entityService.findOne("api::credential.credential", credentialId)
    if (credential?.blocked) throw new Error("Credential Is Blocked, Please Refresh Quotation")
  }

  // TODO validate latest quotation
  const data = {
    status: 'reviewed',
    review_result: reviewResult,
    review_reason: reviewReason,
    price_ccy: priceCcy,
  }
  let updated = await strapi.entityService.update("api::shipment-order.shipment-order", order.id, {
    data: data,
  })
  await strapi.entityService.create("api::shipment-order-snapshot.shipment-order-snapshot", {
    data: {
      order_id: order.order_id,
      snapshot: updated,
      update: data,
      operator_type: userType,
      operator_id: userId,
      description: 'Submit Review',
    }
  })

  if (reviewResult === 'approved') {
    const result = await getVendor(order.vendor).createOrder(credential, order)
    const detail = (await strapi.entityService.findMany("api::shipment-order-detail.shipment-order-detail", { filters: { order_id: order.order_id }, limit: 1 }))[0] || {}
    await strapi.entityService.update("api::shipment-order-detail.shipment-order-detail", detail.id, {
      data: {
        vendor_resp: result['resp'],
      }
    })
  }

  return updated
}

/**
 * Internal Functions
 */

function genAutoId() {
  // (YYMMDDHHmmss + 3位 random) => 32 進制 => UPPER CASE
  const idPrefix = parseInt(moment().format('YYMMDDHHmmss')).toString(32).toUpperCase()
  const salt = Math.floor(Math.random() * 2).toString()
  return idPrefix + salt;
}

async function quoteOrderFromVendor(order) {
  const credentialRatingList = await strapi.service("api::rating.rating").quote({
    vendor: order.vendor,
    service: order.service,
    fromCountryCode: order.shipper_country_a2,
    fromPostalCode: order.shipper_postcode,
    fromStateProvinceCode: order.shipper_spcode,
    fromCity: order.shipper_city,
    toCountryCode: order.receiver_country_a2,
    toPostalCode: order.receiver_postcode,
    toStateProvinceCode: order.receiver_spcode,
    toCity: order.receiver_city,
    packages: order.packages,
    signatureType: order.signature_type,
    declaredValue: order.declared_val_amt,
    dutyAndTaxPayer: order.tnd_pay_by,
  })

  if (!credentialRatingList || credentialRatingList.length <= 0) {
    throw new Error('No rating found') // TODO review throw error
  }

  let quotation = await credentialRatingList.reduce((prev, curr) => {
    return new BigNumber(prev?.rate?.total?.negotiatedAmount).isGreaterThan(new BigNumber(curr?.rate?.total?.negotiatedAmount)) ? curr : prev;
  })
  const resp = await strapi.service("api::rating.rating").getFuelCharges()
  const fuelCharges = resp.FuelSurchargeResponse?.SurchargeHistory_en?.RevenueSurchargeHistory || []
  quotation.fuel_charge = fuelCharges.find(charge => moment(charge.Field1, 'YYYY/MM/DD').isBefore(new Date(), "day"))
  return quotation
}