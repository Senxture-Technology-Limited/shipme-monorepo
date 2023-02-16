/**
 * shipment-order service
 */

import moment from 'moment';
import { getVendor } from '../../../vendor/vendor';
const BigNumber = require('bignumber.js')

export default {
  create,
  update,
  submitReview,
}

async function create(data, userType, userId) {
  data.order_id = genAutoId();
  data.total_weight = data.packages.reduce((acc, pkg) => acc.plus(new BigNumber(pkg.weight).multipliedBy(pkg.quantity)), new BigNumber(0))

  data.credential_rating = await quoteOrder(data);
  data.billing_weight = data.credential_rating?.billing?.weight;

  const total = data.credential_rating?.rate?.total
  data.quotation_amt = total?.negotiatedAmount || total?.amount
  data.quotation_ccy = total?.negotiatedCurrency || total?.currency

  // TODO wrap into transaction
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

  return order;
}

async function update(order, updateParams, userType, userId) {
  const credentialRating = await quoteOrder(order)
  const total = credentialRating?.rate?.total
  let data = {
    credential_rating: credentialRating,
    billing_weight: credentialRating?.billing?.weight,
    quotation_amt: total?.negotiatedAmount || total?.amount,
    quotation_ccy: total?.negotiatedCurrency || total?.currency,
    // TODO updateParams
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

  return updated;
}

async function submitReview({ order, reviewResult, reviewReason, priceAmt, priceCcy, userType, userId }) {
  // TODO validate latest quotation
  const data = {
    status: 'reviewed',
    review_result: reviewResult,
    review_reason: reviewReason,
    price_amt: priceAmt,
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
    const credentialId = order.credential_rating.credential.id
    const credential = await strapi.entityService.findOne("api::credential.credential", credentialId)
    const result = await getVendor(order.vendor).createOrder(credential, order)
    await strapi.entityService.update("api::shipment-order.shipment-order", order.id, {
      data: {
        vendor_req: result['req'],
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

async function quoteOrder(order) {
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
    return prev?.rate?.total?.negotiatedAmount < curr?.rate?.total?.negotiatedAmount ? prev : curr;
  })
  const resp = await strapi.service("api::rating.rating").getFuelCharges()
  const fuelCharges = resp.FuelSurchargeResponse?.SurchargeHistory_en?.RevenueSurchargeHistory || []
  quotation.fuel_charge = fuelCharges.find(charge => moment(charge.Field1, 'YYYY/MM/DD').isBefore(new Date(), "day"))
  console.log(fuelCharges)
  console.log(quotation)
  return quotation
}