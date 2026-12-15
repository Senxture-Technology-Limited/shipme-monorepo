/**
 * shipment-order service
 */

import moment from 'moment';
import { blockCredential, getPartner, getVendor } from '../../../partner/partner';
import { authFailureReason, isAuthFailure } from '../../../helpers/auth-error';
import { CLOSED_ORDER_STATUSES, ERRORS, FINALIZED_TRACKING_STATUS_CODE_LIST, ONGOING_TRACKING_STATUS_CODE_LIST, ORDER_STATUS, PARTNER, TND_PAY_BY, TRACKING_STATUS, TRANSPORTATION_PAY_BY, VENDOR } from '../../../helpers/constants';
import random from '../../../helpers/random';
import ShipmentOrderDAO from '../../dao/services/ShipmentOrderDAO';
import amount from '../../../helpers/amount';
import { RatingReq } from '../../../helpers/request';
import RatingSvc from './RatingSvc';
import BigNumber from 'bignumber.js';
import measureUnitSvc from './measure-unit-svc';
import rateCardSvc from './rate-card-svc';
import { v4 as uuid } from 'uuid';
import shipmentOrderDao from '../../dao/services/shipment-order-dao';
import fuelChargeSvc from './fuel-charge-svc';
import credentialDao from '../../dao/services/credential-dao';
import sendgrid from '../../sendgrid/services/sendgrid';
import customerDao from '../../dao/services/customer-dao';
import shipmentOrderDetailDao from '../../dao/services/shipment-order-detail-dao';
import quotationPercentageSvc from './quotation-percentage-svc';

/* To Deprecate */

export default {
  quoteFromRateCard,
  quoteOrderFromVendor,
  saveDraft,
  create,
  update,
  submitReview,
  softDelete,

  trackAndUpdateOrder,
  ensureShipmentDocuments,

  isExportOrder,
}

async function quoteFromRateCard(data, fuelChargeMeta, credentialRating = null) {
  let req = { ...data }
  // TODO validate req

  const shipper_country_a2 = req.shipper_country_a2.toUpperCase()
  const receiver_country_a2 = req.receiver_country_a2.toUpperCase()
  const [vendor, service] = req.vendor_service.split(";")

  // Match quoteByRateCard: use the greater of local and carrier billing weight.
  const billableWeight = resolveBillableWeight(calculateBillableWeight(req.packages), credentialRating?.billing)

  const isExport = shipper_country_a2 === "HK"
  const deliveryType = isExport ? 'export' : 'import';
  const countryAlpha2 = isExport ? receiver_country_a2 : shipper_country_a2

  // get zone of country
  const zone = await strapi.db.query('api::dao.vendor-country-zone').findOne({
    where: {
      vendor: vendor,
      delivery_type: deliveryType,
      country_alpha_2: countryAlpha2,
    },
    limit: 1
  });
  if (!zone) throw new Error("Unsupported Country Code: " + countryAlpha2)

  const packageType = req.additional?.package_type
  const rateCard = await rateCardSvc.matchRateCardByCustomer({
    customerNo: req.shipme_acct_no,
    vendor: vendor,
    service: service,
    zoneDO: zone,
    isExport: isExport,
    weight: billableWeight.toNumber(),
    packageType: packageType,
  });

  if (quotationPercentageSvc.isPercentageRateCard(rateCard)) {
    return await quoteByPercentage({ order: { ...req, vendor, service }, billableWeight, percentage: rateCard.price_amt, credentialRating })
  }

  // check if weight < than rate card minimum
  let base = new BigNumber(rateCard.price_amt)
  if (rateCard.weight_from < rateCard.weight_till || !rateCard.weight_till) {
    base = base.multipliedBy(billableWeight).decimalPlaces(2, BigNumber.ROUND_UP);
  }

  // get service rating async
  const ratingReq = await prepareRatingReqFromOrder({ ...req, vendor: vendor, service: service })
  const serviceRatingPromise = RatingSvc.quoteServiceRating(ratingReq.req)

  if (rateCard.collection_type === "total") {
    const serviceRating = await serviceRatingPromise;
    let serviceTotal = new BigNumber(0);
    (serviceRating || []).forEach((service) => {
      serviceTotal = serviceTotal.plus(new BigNumber(service?.amount))
    })
    const fuelChargePercentage = new BigNumber(fuelChargeMeta.percentage)
    const freight = base
      .dividedBy(new BigNumber(1).plus(fuelChargePercentage))
      .decimalPlaces(2, BigNumber.ROUND_UP)
    const fuelCharge = base.minus(freight)
      .plus(serviceTotal.multipliedBy(fuelChargePercentage))
      .decimalPlaces(2, BigNumber.ROUND_UP)
    const priceAmt = freight.plus(serviceTotal).plus(fuelCharge)

    return {
      billableWeight: billableWeight,
      billableWeightUnit: "KG",
      priceAmt: priceAmt.decimalPlaces(2, BigNumber.ROUND_UP),
      priceCcy: rateCard.price_ccy,
      breakdown: {
        base: freight.toNumber(),
        demandSurcharge: 0,
        serviceList: serviceRating,
        fuelCharge: fuelCharge.toNumber(),
      },
    }
  }

  // get pss and calculate demand surcharge (may contain discount)
  const pssList = await strapi.entityService.findMany("api::dao.vendor-country-pss", {
    filters: {
      country_alpha_2: countryAlpha2,
      vendor: vendor,
      service: service,
      delivery_type: deliveryType,
    },
    limit: 1
  })
  if (!pssList || pssList.length <= 0) throw ERRORS.ORDER_UNSUPPORTED_MISSING_PSS.message
  let demandSurcharge = (new BigNumber(pssList[0].pss)).multipliedBy(billableWeight).decimalPlaces(2, BigNumber.ROUND_UP);
  if (vendor == VENDOR.FEDEX && demandSurcharge.isLessThan(new BigNumber(7.8)) && !demandSurcharge.isLessThanOrEqualTo(0)) {
    demandSurcharge = new BigNumber(7.8)
  }

  // get pss discount
  const pssDiscountList = await strapi.db.query("api::dao.discount-assignment").findMany({
    where: {
      source_type: 'customer',
      source_id: req.shipme_acct_no,
      vendor: vendor,
      target_type: 'pss',
      target_id: { $in: [`zone;${zone.zone_code};${deliveryType}`, `country;${countryAlpha2};${deliveryType}`] }
    },
    orderBy: { target_id: 'asc' },
  })
  if (!!pssDiscountList && pssDiscountList.length > 0) {
    demandSurcharge = demandSurcharge.multipliedBy((new BigNumber(1)).minus(pssDiscountList[0].discount)).decimalPlaces(2, BigNumber.ROUND_UP)
  }

  // get service rating
  const serviceRating = await serviceRatingPromise

  // calculate prices
  let priceAmt = (new BigNumber(base)).plus(demandSurcharge);
  (serviceRating || []).forEach((service) => {
    const serviceAmt = new BigNumber(service?.amount)
    priceAmt = priceAmt.plus(serviceAmt)
  });
  let fuelChargePercentage = new BigNumber(fuelChargeMeta.percentage);
  let fuelCharge = priceAmt.multipliedBy(fuelChargePercentage).decimalPlaces(2, BigNumber.ROUND_UP);
  priceAmt = priceAmt.plus(fuelCharge);

  return {
    billableWeight: billableWeight,
    billableWeightUnit: "KG",
    priceAmt: priceAmt.decimalPlaces(2, BigNumber.ROUND_UP),
    priceCcy: rateCard.price_ccy,
    breakdown: {
      base: base.toNumber(),
      demandSurcharge: demandSurcharge.toNumber(),
      serviceList: serviceRating,
      fuelCharge: fuelCharge.toNumber(),
    },
  }
}

async function quoteByPercentage({ order, billableWeight, percentage, credentialRating }) {
  const rating = credentialRating || await quoteOrderFromVendor(order, false)
  const ratingTotal = quotationPercentageSvc.getRatingTotal(rating)
  if (!ratingTotal) throw ERRORS.ORDER_UNSUPPORTED_NO_RATING.message
  const priceAmt = quotationPercentageSvc.applyPercentage(ratingTotal.amount, percentage)

  return {
    billableWeight: billableWeight,
    billableWeightUnit: "KG",
    priceAmt: priceAmt,
    priceCcy: ratingTotal.currency,
    quotationPercentage: percentage,
    breakdown: {
      base: priceAmt.toNumber(),
      demandSurcharge: 0,
      serviceList: [],
      fuelCharge: 0,
    },
  }
}

async function saveDraft(data, userId, existingOrder = null, status = ORDER_STATUS.DRAFT) {
  const toSave = { ...data }
  delete toSave.id
  delete toSave.createdAt
  delete toSave.updatedAt
  delete toSave.publishedAt

  toSave.user_id = userId
  if (toSave.vendor_service) {
    [toSave.vendor, toSave.service] = toSave.vendor_service.split(";")
  }
  const packages = Array.isArray(toSave.packages) ? toSave.packages : []
  toSave.packages = packages
  toSave.total_weight = packages.reduce((acc, pkg) => {
    const weight = pkg?.weight == null || pkg?.weight === "" ? null : new BigNumber(pkg.weight)
    const quantity = pkg?.quantity == null || pkg?.quantity === "" ? null : new BigNumber(pkg.quantity)
    if (!weight || !quantity || !weight.isFinite() || !quantity.isFinite()) return acc
    return acc.plus(weight.multipliedBy(quantity))
  }, new BigNumber(0))

  if (existingOrder) {
    toSave.order_id = existingOrder.order_id
    toSave.status = existingOrder.status
    return await strapi.entityService.update("api::dao.shipment-order", existingOrder.id, { data: toSave })
  }

  toSave.order_id = genAutoId()
  toSave.status = status
  await strapi.entityService.create("api::shipment-order-detail.shipment-order-detail", { data: { order_id: toSave.order_id } })
  return await strapi.entityService.create("api::dao.shipment-order", { data: toSave })
}

async function create(data, userType, userId, isBatchCreate) {
  const order = await saveDraft(data, userId, null, ORDER_STATUS.PENDING_SUBMIT)
  return await update(order, {}, userType, userId, isBatchCreate)
}

async function isUserAutoApproveOrder(userId) {
  if (!userId) return false;
  const user = await strapi.entityService.findOne("plugin::users-permissions.user", userId)
  return !!user?.order_auto_approve
}

async function update(order, updateParams, userType, userId, isBatchCreate = false) {
  const updatedOrderParams = { ...order, ...updateParams }

  await strapi.entityService.update("api::dao.shipment-order", order.id, {
    data: { ...updateParams, status: order.status },
  })

  let credentialRating
  let quotation
  try {
    credentialRating = await quoteOrderFromVendor(updatedOrderParams, isBatchCreate)
    const params = {
      ...updatedOrderParams,
      vendor_service: updatedOrderParams.vendor + ";" + updatedOrderParams.service,
    }
    quotation = await quoteFromRateCard(params, credentialRating.fuel_charge, credentialRating)
  } catch (err) {
    console.error("quote shipment order", err)
    return await saveOrderError(order.id, "quotation", err)
  }

  const total = credentialRating?.rate?.total
  const quotationAmt = total?.negotiatedAmount || total?.amount
  const quotationCcy = total?.negotiatedCurrency || total?.currency
  const priceCcy = quotation.priceCcy || quotationCcy
  let data = {
    ...updateParams,
    credential_rating: credentialRating,
    billing_weight: quotation.billableWeight,
    price_amt: quotation.priceAmt,
    price_ccy: priceCcy,
    quotation_amt: quotationAmt,
    quotation_ccy: quotationCcy,
    quotation_percentage: quotation.quotationPercentage ?? null,
    revenue_in_price_ccy: quotationCcy == priceCcy ? quotation.priceAmt - quotationAmt : null,
    total_weight: updatedOrderParams.packages.reduce((acc, pkg) =>
      acc.plus(new BigNumber(pkg.weight).multipliedBy(pkg.quantity)), new BigNumber(0)
    ),
    status: ORDER_STATUS.PENDING,
    display_err: {},
  };

  let updated = await strapi.entityService.update("api::dao.shipment-order", order.id, { data: data })

  try {
    const isAutoApprove = await isUserAutoApproveOrder(order.user_id)
    if (isAutoApprove) {
      if (updated.revenue_in_price_ccy > 0) {
        updated = await submitReview({
          order: updated,
          reviewResult: "approved",
          reviewReason: "Auto Approve",
          priceCcy: "HKD",
          userType: "system",
          userId: "system"
        })
      }
    }
  } catch (err) {
    console.error("update auto approve order", err)
    updated = await saveOrderError(order.id, "order", err)
  }

  return updated;
}

async function submitReview({ order, reviewResult, reviewReason, priceCcy, userType, userId }) {
  if (reviewResult === 'approved') {
    order = await applyCheaperSpotQuote(order)
  }
  let credential = order?.credential_rating?.credential || {}
  const channel = order?.credential_rating?.channel
  if (reviewResult === 'approved') {
    const credentialId = order.credential_rating.credential.id
    credential = { ...credential, ...(await strapi.entityService.findOne("api::credential.credential", credentialId)) }
    if (credential?.blocked) throw new Error("Credential Is Blocked, Please Refresh Quotation")
  }

  // TODO validate latest quotation
  const data = {
    status: 'reviewed',
    review_result: reviewResult,
    review_reason: reviewReason,
    price_ccy: priceCcy,
  }
  let updated = await strapi.entityService.update("api::dao.shipment-order", order.id, {
    data: data,
  })

  if (reviewResult === 'approved') {
    try {
      await submitOrder({ credential: credential, channel: channel, order: order })
      updated = await strapi.entityService.findOne("api::dao.shipment-order", order.id)
    } catch (err) {
      if (!isCredentialAuthFailure(err)) {
        console.error("submit shipment order", err)
        updated = await saveOrderError(order.id, "order", err)
      } else {
        // first credential was blocked. Quote another one, submit once, then stop.
        const blockedCredentialId = credential?.id
        const retryOrder = {
          ...order,
          additional: { ...(order.additional || {}), credential_id: null },
        }
        try {
          const normalQuotation = await quoteOrderFromVendor(retryOrder, false, { excludeCredentialId: blockedCredentialId })
          if (!normalQuotation?.credential?.id || normalQuotation.credential.id == blockedCredentialId) throw err

          await shipmentOrderDao.updateById({ id: order.id, data: { credential_rating: normalQuotation } })
          const quotation = (await applyCheaperSpotQuote({ ...retryOrder, credential_rating: normalQuotation })).credential_rating
          if (quotation.credential?.id == blockedCredentialId) throw err
          const retryCredential = {
            ...quotation.credential,
            ...(await strapi.entityService.findOne("api::credential.credential", quotation.credential.id)),
          }
          if (retryCredential?.blocked) throw err

          await submitOrder({
            credential: retryCredential,
            channel: quotation.channel,
            order: { ...order, credential_rating: quotation },
          })
          updated = await strapi.entityService.findOne("api::dao.shipment-order", order.id)
        } catch (e2) {
          console.error("submit shipment order", e2)
          const failure = isCredentialAuthFailure(e2) ? new Error(ERRORS.CREDENTIAL_JUST_BLOCKED.message) : e2
          updated = await saveOrderError(order.id, "order", failure)
        }
      }
    }
  }

  return updated
}

async function softDelete(order) {
  if (CLOSED_ORDER_STATUSES.includes(order?.status)) throw new Error("Order is already cancelled")

  const waitingForPickup = order.tracking_status === TRACKING_STATUS.PENDING_PICKUP.code
  if (order.track_no && waitingForPickup) {
    const credentialId = order.credential_rating?.credential?.id
    if (!credentialId) throw new Error(ERRORS.CREDENTIAL_NOT_FOUND.message)
    const credential = await credentialDao.getById({ id: credentialId })
    if (!credential) throw new Error(ERRORS.CREDENTIAL_NOT_FOUND.message)
    if (credential.blocked) throw new Error(ERRORS.CREDENTIAL_JUST_BLOCKED.message)
    const partner = getPartner(credential.partner || order.credential_rating?.credential?.partner)
    await partner.voidShipment({ credential, order })
  }

  return await strapi.entityService.update("api::dao.shipment-order", order.id, {
    data: {
      status: ORDER_STATUS.CANCELLED,
      deleted_at: new Date().toISOString(),
      to_track_at: null,
    },
  })
}

/**
 * Internal Functions
 */

const FEDEX_ZONE_F_EXCLUDED_ACCOUNT_NO = "207105286"

function genAutoId() {
  return uuid();
}

async function saveOrderError(orderId, type, err) {
  const latest = await shipmentOrderDao.getById({ id: orderId })
  const displayErr = { ...(latest?.display_err || {}) }
  if (type !== "order" || !displayErr.order) {
    displayErr[type] = getErrorMessage(err)
  }
  return await strapi.entityService.update("api::dao.shipment-order", orderId, {
    data: {
      status: ORDER_STATUS.PENDING_SUBMIT,
      display_err: displayErr,
    },
  })
}

function getErrorMessage(err) {
  if (typeof err === "string") return err
  return err?.response?.headers?.apierrormsg
    || err?.response?.data?.detail
    || err?.response?.data?.message
    || err?.data?.detail
    || err?.data?.message
    || err?.message
    || "Please contact the administrator"
}

function isCredentialAuthFailure(e) {
  return isAuthFailure(e) || e?.message == ERRORS.CREDENTIAL_JUST_BLOCKED.message
}

// next public, unblocked credential for this vendor.
async function nextTrackingCredential(vendor, excludeId) {
  const credentialList = await strapi.entityService.findMany("api::credential.credential", {
    filters: {
      blocked: false,
      is_public: true,
      partner: vendor,
      ...(excludeId ? { id: { $ne: excludeId } } : {}),
    },
    limit: 1,
  })
  return credentialList?.[0]
}

async function quoteOrderFromVendor(order, isBatchCreate, options?: { excludeCredentialId?: number }) {
  const { credentialRatingList, transportationBillType } = await quoteCredentialRatingList(order, isBatchCreate, options)
  const quotation = lowestCredentialRating(credentialRatingList)

  return {
    ...quotation,
    fuel_charge: await fuelChargeSvc.getLatestFuelCharge({ vendor: order.vendor, justBefore: moment() }),
    transportation: { bill_type: resolveTransportationBillType(quotation, transportationBillType) },
  }
}

// Spot Quote is only used when placing an order. The customer price is never re-calculated here,
// only the credential, our cost and revenue change when a spot quote is cheaper than the stored rating.
async function applyCheaperSpotQuote(order) {
  const storedRating = order?.credential_rating
  const storedTotal = storedRating?.rate?.total
  console.log("[spot quote] approval check", { order_id: order?.order_id, vendor: order?.vendor, stored_credential_id: storedRating?.credential?.id, stored_amount: storedTotal?.negotiatedAmount })
  if (order?.vendor != VENDOR.FEDEX || !storedTotal?.negotiatedAmount) return order

  let spotRatingList = []
  let transportationBillType
  try {
    const result = await quoteCredentialRatingList(order, !!order.batch_id, { includeSpotQuote: true })
    spotRatingList = result.credentialRatingList.filter((credentialRating) => !!credentialRating?.spot_quote?.quote_id)
    transportationBillType = result.transportationBillType
  } catch (err) {
    console.error("spot quote shipment order", order.order_id, err)
    return order
  }
  if (spotRatingList.length <= 0) {
    console.log("[spot quote] no usable spot quote", { order_id: order.order_id })
    return order
  }

  const spotRating = lowestCredentialRating(spotRatingList)
  const spotTotal = spotRating.rate.total
  const isCheaper = amount.compare({
    a: { amount: storedTotal.negotiatedAmount, currency: storedTotal.negotiatedCurrency },
    b: { amount: spotTotal.negotiatedAmount, currency: spotTotal.negotiatedCurrency },
    decimalPlaces: 2,
  }) == amount.RESULT.GREATER
  console.log("[spot quote] result", { order_id: order.order_id, spot_credential_id: spotRating.credential?.id, spot_amount: spotTotal.negotiatedAmount, quote_id: spotRating.spot_quote?.quote_id, is_cheaper: isCheaper })
  if (!isCheaper) return order

  const credentialRating = {
    ...spotRating,
    fuel_charge: storedRating.fuel_charge,
    transportation: { bill_type: resolveTransportationBillType(spotRating, transportationBillType) },
  }
  const quotationAmt = spotTotal.negotiatedAmount
  const quotationCcy = spotTotal.negotiatedCurrency
  const data = {
    credential_rating: credentialRating,
    quotation_amt: quotationAmt,
    quotation_ccy: quotationCcy,
    revenue_in_price_ccy: quotationCcy == order.price_ccy ? new BigNumber(order.price_amt).minus(quotationAmt).toNumber() : null,
  }
  await strapi.entityService.update("api::dao.shipment-order", order.id, { data: data })
  return { ...order, ...data }
}

async function quoteCredentialRatingList(order, isBatchCreate, options?: { excludeCredentialId?: number, includeSpotQuote?: boolean }) {
  const req = await prepareRatingReqFromOrder(order)
  const specificCredentialId = order.additional?.credential_id
  const includeSpotQuote = !!options?.includeSpotQuote

  const isTndPayByConsignee = order.tax_and_duty?.pay_by == TND_PAY_BY.CONSIGNEE && !order.tax_and_duty?.pay_by_acct
  let isThirdParty = !!isTndPayByConsignee
  let isFreightCollect = !isTndPayByConsignee
  const filterCredential = (credentialRating) => {
    const billableWeight = calculateBillableWeight(order.packages)
    const credential = credentialRating.credential
    const transportationBill = credential?.details?.transportation_bill
    if (transportationBill?.type != "freight_collect" && transportationBill?.type != "third_party") return false
    if (transportationBill?.country_a2 != req?.req?.to?.country_a2) return false
    if (transportationBill?.weight_to && transportationBill?.weight_to < billableWeight) return false
    if (transportationBill?.weight_from && transportationBill?.weight_from > billableWeight) return false
    return true
  }

  let credentialRatingList = await RatingSvc.quote({ ...req, isBatchCreate: isBatchCreate, isThirdParty: isThirdParty, isFreightCollect: isFreightCollect, specificCredentialId: specificCredentialId, includeSpotQuote: includeSpotQuote })
  credentialRatingList = credentialRatingList.filter(filterCredential)
  if (options?.excludeCredentialId) {
    credentialRatingList = credentialRatingList.filter((credentialRating) => credentialRating?.credential?.id != options.excludeCredentialId)
  }
  let transportationBillType = isFreightCollect ? TRANSPORTATION_PAY_BY.FREIGHT_COLLECT : TRANSPORTATION_PAY_BY.THIRD_PARTY

  const isCredentialRatingMissing = (list) => !list || list.length <= 0
  if (isCredentialRatingMissing(credentialRatingList) && isFreightCollect) {
    // try third party if freight collect is missing
    credentialRatingList = await RatingSvc.quote({ ...req, isBatchCreate: isBatchCreate, isFreightCollect: false, isThirdParty: true, specificCredentialId: specificCredentialId, includeSpotQuote: includeSpotQuote })
    credentialRatingList = credentialRatingList.filter(filterCredential)
    if (options?.excludeCredentialId) {
      credentialRatingList = credentialRatingList.filter((credentialRating) => credentialRating?.credential?.id != options.excludeCredentialId)
    }
    transportationBillType = TRANSPORTATION_PAY_BY.THIRD_PARTY
  }

  if (isCredentialRatingMissing(credentialRatingList)) {
    // try prepaid if freight collect, third party is missing
    credentialRatingList = await RatingSvc.quote({ ...req, isBatchCreate: isBatchCreate, isFreightCollect: false, isThirdParty: false, specificCredentialId: specificCredentialId, includeSpotQuote: includeSpotQuote })
    if (options?.excludeCredentialId) {
      credentialRatingList = credentialRatingList.filter((credentialRating) => credentialRating?.credential?.id != options.excludeCredentialId)
    }
    transportationBillType = TRANSPORTATION_PAY_BY.SHIPPER
  }

  if (isCredentialRatingMissing(credentialRatingList)) { throw ERRORS.ORDER_UNSUPPORTED_NO_RATING.message }

  credentialRatingList = credentialRatingList.filter((credentialRating) => {
    const details = credentialRating.credential.details
    const dailyLimit = details?.daily_limit
  if (!dailyLimit || !dailyLimit.billable_weight || dailyLimit.billable_weight <= 0) return true // n

    const dailyUsage = credentialRating.credential.cache?.daily_usage || {}
    if (!dailyUsage || !dailyUsage.billable_weight || !dailyUsage.date) return true
    if (!!dailyLimit.billable_weight && dailyLimit.billable_weight > dailyUsage.billable_weight) return true // limit not exceeded
    if (dailyUsage.date != moment().format("YYYY-MM-DD")) return true // used date is not today

    return false
  })

  if (!specificCredentialId && order.vendor == VENDOR.FEDEX) {
    const isExport = order.shipper_country_a2 == "HK"
    const deliveryType = isExport ? "export" : "import"
    const countryAlpha2 = (isExport ? order.receiver_country_a2 : order.shipper_country_a2).toUpperCase()
    const zone = await strapi.db.query("api::dao.vendor-country-zone").findOne({
      where: {
        vendor: VENDOR.FEDEX,
        delivery_type: deliveryType,
        country_alpha_2: countryAlpha2,
      },
      limit: 1,
    })

    if (zone?.zone_code?.trim() == "F" && countryAlpha2 != "AE") {
      credentialRatingList = credentialRatingList.filter((credentialRating) => {
        return credentialRating.credential.account_no != FEDEX_ZONE_F_EXCLUDED_ACCOUNT_NO
      })
    }
  }

  if (isCredentialRatingMissing(credentialRatingList)) { throw ERRORS.ORDER_UNSUPPORTED_NO_RATING.message }

  return { credentialRatingList, transportationBillType }
}

function lowestCredentialRating(credentialRatingList) {
  return credentialRatingList.reduce((prev, curr) => {
    const result = amount.compare({
      a: { amount: prev?.rate?.total?.negotiatedAmount, currency: prev?.rate?.total?.negotiatedCurrency },
      b: { amount: curr?.rate?.total?.negotiatedAmount, currency: curr?.rate?.total?.negotiatedCurrency },
      decimalPlaces: 2,
    })
    if (result == amount.RESULT.EQUAL) {
      return credentialPriority(curr.credential) < credentialPriority(prev.credential) ? curr : prev;
    }
    return result == amount.RESULT.GREATER ? curr : prev;
  })
}

function resolveTransportationBillType(credentialRating, transportationBillType) {
  const selectedTransportationBillType = credentialRating?.credential?.details?.transportation_bill?.type
  if ([TRANSPORTATION_PAY_BY.FREIGHT_COLLECT, TRANSPORTATION_PAY_BY.THIRD_PARTY].includes(selectedTransportationBillType)) {
    return selectedTransportationBillType
  }
  return transportationBillType
}

// 1 is the highest priority; credentials without a priority rank last.
function credentialPriority(credential) {
  const priority = credential?.priority
  return Number.isInteger(priority) && priority > 0 ? priority : Number.MAX_SAFE_INTEGER
}

async function submitOrder({ credential, channel, order }) {
  let o = { ...order }
  if (o.shipper_postcode.toUpperCase().includes('N/A')) o.shipper_postcode = null
  if (o.receiver_postcode.toUpperCase().includes('N/A')) o.receiver_postcode = null

  const shipmentOrderResult = await getPartner(credential.partner).submitOrder({ credential: credential, channel: channel, order: o })
  ShipmentOrderDAO.updateById({
    id: order.id, params: {
      track_no: shipmentOrderResult?.trackNo,
      prn: shipmentOrderResult?.prn,
      document_list: shipmentOrderResult?.documentList,
    }
  })

  const cache = credential?.cache
  const today = moment().format("YYYY-MM-DD")
  const dailyUsageDate = cache?.daily_usage?.date
  const dailyUsage = dailyUsageDate == today ? { ...cache?.daily_usage } : {}
  credentialDao.updateById({
    id: order.credential_rating?.credential?.id, data: {
      cache: {
        ...cache,
        daily_usage: {
          ...dailyUsage,
          billable_weight: (dailyUsage?.billable_weight || 0) + order.billing_weight,
          date: moment().format("YYYY-MM-DD"),
        }
      },
    }
  })
}

async function prepareRatingReqFromOrder(order): Promise<{ req: RatingReq, isNegotiatedRateRequired: boolean }> {
  return {
    req: {
      shipme_acct_no: order.shipme_acct_no,
      order_id: order.order_id,
      vendor: order.vendor,
      service: order.service,
      from: {
        country_a2: order.shipper_country_a2,
        postal_code: order.shipper_postcode,
        sp_code: order.shipper_spcode,
        city: order.shipper_city,
        is_residential: order.shipper_is_residential,
      },
      to: {
        country_a2: order.receiver_country_a2,
        postal_code: order.receiver_postcode,
        sp_code: order.receiver_spcode,
        city: order.receiver_city,
        is_residential: order.receiver_is_residential,
      },
      package_list: order.packages,
      signature_type: order.signature_type,
      declared_val: order.declared_val_amt,
      tax_and_duty: order.tax_and_duty,
      is_direct_delivery_only: order.is_direct_delivery_only,
      invoice: {
        type: order.invoice?.type,
      },
      package_type: order.additional?.package_type,
      additional: {
        lithium_cells: order.additional?.lithium_cells,
        pi966: order.additional?.pi966,
        pi967: order.additional?.pi967,
      },
    },
    isNegotiatedRateRequired: true
  }
}

async function ensureShipmentDocuments({ order, detail }) {
  const partnerId = order?.credential_rating?.credential?.partner || order?.vendor
  const partner = getPartner(partnerId)
  if (!partner?.uploadShipmentDocuments) return order
  try {
    const documentList = await partner.uploadShipmentDocuments({ order, detail })
    if (!documentList || sameDocuments(order.document_list, documentList)) return order
    await ShipmentOrderDAO.updateById({ id: order.id, params: { document_list: documentList } })
    return { ...order, document_list: documentList }
  } catch (e) {
    console.error("ensure shipment documents", order?.order_id, e)
    return order
  }
}

function sameDocuments(left, right) {
  const signature = (list) => (list || []).map((document) => `${document?.type}:${document?.format}:${document?.file?.id || ''}:${document?.url || ''}`).join('|')
  return signature(left) === signature(right)
}

async function trackAndUpdateOrder({ credential, order, detail }) {
  // tracking status is finalized
  if (!!order.tracking_status && FINALIZED_TRACKING_STATUS_CODE_LIST.includes(order.tracking_status)) {
    await strapi.entityService.update("api::dao.shipment-order", order.id, { data: { to_track_at: null } })
    order.to_track_at = null
    return [order, detail]
  }

  // TODO: remove the detail later, handle 
  let deprecatedTrackNo = detail.vendor_resp?.ShipmentResponse?.ShipmentResults?.ShipmentIdentificationNumber
  if (order?.credential_rating?.credential?.partner == PARTNER.KLD) {
    deprecatedTrackNo = detail.vendor_resp?.body?.transNo
  }
  const currentTrackNo = order.track_no
  const trackNo = currentTrackNo || deprecatedTrackNo
  if (!trackNo) { // no track no to track
    await strapi.entityService.update("api::dao.shipment-order", order.id, { data: { to_track_at: null } })
    return [order, detail]
  }

  if (!currentTrackNo) {
    await strapi.entityService.update("api::dao.shipment-order", order.id, { data: { track_no: deprecatedTrackNo } })
  }

  if (!credential) {
    const credentialId = order.credential_rating.credential.id
    if (!credentialId || !trackNo) return [order, detail]

    credential = await credentialDao.getById({ id: credentialId })
  }
  if (credential.blocked) {
    // replace a blocked credential with another public one of the same vendor.
    credential = await nextTrackingCredential(order.vendor, credential.id)
    if (!credential) return [order, detail]
  }
  let trackResult
  let err
  try {
    [trackResult, err] = await getVendor(order.vendor).track({ credential, trackNo })
  } catch (e) {
    // block this credential and retry once. Stop if the second one also fails auth.
    if (!isAuthFailure(e)) throw e
    await blockCredential(credential, authFailureReason(e))
    const nextCredential = await nextTrackingCredential(order.vendor, credential.id)
    if (!nextCredential) throw e
    try {
      [trackResult, err] = await getVendor(order.vendor).track({ credential: nextCredential, trackNo })
    } catch (e2) {
      if (isAuthFailure(e2)) {
        await blockCredential(nextCredential, authFailureReason(e2))
      }
      throw e2
    }
  }
  if (!!err) {
    await strapi.entityService.update("api::shipment-order-detail.shipment-order-detail", detail.id, {
      data: {
        tracking_warning: {
          message: err?.message,
          raw: err.meta,
        }
      }
    })
    detail.tracking_warning = err.meta
    if (err.code != ERRORS.TRACKING_NOT_FOUND.code) {
      return [order, detail]
    }
  } else {
    await strapi.entityService.update("api::shipment-order-detail.shipment-order-detail", detail.id, { data: { tracking: trackResult } })
    detail.tracking = trackResult
  }

  // prepare to update order
  let toUpdate = {
    tracking_status: trackResult?.status,
    tracking_latest_desc: trackResult?.description,
  }
  const originalTrackingStatus = order.tracking_status
  order.tracking_status = toUpdate["tracking_status"]
  order.tracking_latest_desc = toUpdate["tracking_latest_desc"]
  if (err?.code == ERRORS.TRACKING_NOT_FOUND.code || toUpdate.tracking_status == TRACKING_STATUS.ERROR.code) {
    toUpdate.tracking_status = TRACKING_STATUS.ERROR.code
    const trackCount = order.track_count || 0
    if (trackCount >= 3) {
      toUpdate["to_track_at"] = null
    } else {
      toUpdate["to_track_at"] = moment().add(15 * Math.pow(8, trackCount) + random.int(1, 5), 'minutes').valueOf()
      toUpdate["track_count"] = trackCount + 1
    }
  } else if (!ONGOING_TRACKING_STATUS_CODE_LIST.includes(toUpdate.tracking_status)) {
    // tracking not exists / already finalized, no need to automatically track
    toUpdate["to_track_at"] = null
  } else if (toUpdate.tracking_status == TRACKING_STATUS.PENDING_PICKUP.code) {
    // tracking pending pickup
    const now = moment()
    const orderCreatedAt = moment(order.createdAt)
    const hours = now.diff(orderCreatedAt, "hours")
    if (hours > (24 * 2)) {
      toUpdate["to_track_at"] = null
    } else {
      toUpdate["to_track_at"] = moment().add(15 + random.int(1, 5), 'minutes').valueOf()
    }
  } else {
    // processing
    toUpdate["to_track_at"] = moment().add(60 + random.int(1, 15), 'minutes').valueOf()
  }
  order.to_track_at = toUpdate["to_track_at"]

  await strapi.entityService.update("api::dao.shipment-order", order.id, { data: toUpdate })

  // send notification
  try {
    if (toUpdate.tracking_status != originalTrackingStatus) {
      switch (toUpdate.tracking_status) {
        case TRACKING_STATUS.DELIVERED.code:
          // get details of order
          const details = await shipmentOrderDetailDao.get({ filter: { order_id: order.order_id } })
          order = { ...details, ...order }
          let to = order.shipper_email
          let name = order.shipper_company_name

          if (!to) {
            const customer = await customerDao.get({ filter: { acct_no: order.shipme_acct_no } })
            const contactList = JSON.parse(customer.contact_json_list_str)
            const contact = contactList.length > 0 ? contactList[0] : null
            to = contact?.email
            name = contact?.name || name
          }

          await sendgrid.sendShipmentDeliveredEmail({ to: to, name: name, order: order })
          break;
        case TRACKING_STATUS.PROCESSING.code:
          if (!isExportOrder(order)) { // send email for import order pickup
            // get details of order
            const details = await shipmentOrderDetailDao.get({ filter: { order_id: order.order_id } })
            order = { ...details, ...order }
            let to = order.receiver_email
            let name = order.receiver_company_name

            if (!to) {
              const customer = await customerDao.get({ filter: { acct_no: order.shipme_acct_no } })
              const contactList = JSON.parse(customer.contact_json_list_str)
              const contact = contactList.length > 0 ? contactList[0] : null
              to = contact?.email
              name = contact?.name || name
            }

            await sendgrid.sendShipmentImportPickupEmail({ to: to, name: name, order: order })
          }
          break;
      }
    }
  } catch (e) {
    console.error("error when notification, but avoid to break the process", e)
  }


  return [order, detail]
}

function calculateBillableWeight(packages) {
  const dimensionDivider = 5000
  let billableWeight = new BigNumber(0)
  packages.forEach((pkg) => {
    let dimensionWeight = new BigNumber(pkg.height).multipliedBy(pkg.width).multipliedBy(pkg.length).dividedBy(dimensionDivider)
    let pkgWeight = new BigNumber(pkg.weight)

    let pkgBillableWeight = dimensionWeight.isGreaterThan(pkgWeight) ? dimensionWeight : pkgWeight
    pkgBillableWeight = roundBillableWeight(pkgBillableWeight)
    pkgBillableWeight = pkgBillableWeight.multipliedBy(pkg.quantity)

    billableWeight = billableWeight.plus(pkgBillableWeight)
  })

  return roundBillableWeight(billableWeight)
}

function roundBillableWeight(weight: BigNumber) {
  if (weight.isLessThanOrEqualTo(20)) {
    return new BigNumber((Math.ceil(weight.multipliedBy(2).toNumber()) / 2).toFixed(1))
  }
  return weight.integerValue(BigNumber.ROUND_UP)
}

function parseCarrierBillingWeightKg(carrierBilling): BigNumber | null {
  if (!carrierBilling) return null
  const raw = new BigNumber(carrierBilling.weight)
  if (!raw.isFinite() || raw.isLessThanOrEqualTo(0)) return null

  const unit = `${carrierBilling.weightUnit || ""}`.trim().toUpperCase()
  if (unit === "LBS" || unit === "LB" || unit === "P") {
    return measureUnitSvc.poundToKg(raw)
  }
  return raw
}

function resolveBillableWeight(localWeight: BigNumber, carrierBilling): BigNumber {
  const carrierWeightKg = parseCarrierBillingWeightKg(carrierBilling)
  if (!carrierWeightKg) return localWeight
  const carrierWeight = roundBillableWeight(carrierWeightKg)
  return carrierWeight.isGreaterThan(localWeight) ? carrierWeight : localWeight
}

function isExportOrder(order) {
  return order.shipper_country_a2 == "HK"
}