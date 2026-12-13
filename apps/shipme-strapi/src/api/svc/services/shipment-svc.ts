import BigNumber from "bignumber.js"
import { QuotationReq, ShipmentPackageReq } from "../../../models/requests"
import fuelChargeSvc from "./fuel-charge-svc"
import { ServiceQuotationVO, ServiceChargeVO, VendorRatingVO } from "../../../models/vo"
import vendorCountryZoneDao from "../../dao/services/vendor-country-zone-dao"
import { ERRORS, ORDER_STATUS, VENDOR } from "../../../helpers/constants"
import rateCardSvc from "./rate-card-svc"
import pssSvc from "./pss-svc"
import discountAssignmentDao from "../../dao/services/discount-assignment-dao"
import { RatingReq } from "../../../helpers/request"
import { getPartner } from "../../../partner/partner"
import moment from "moment"
import measureUnitSvc from "./measure-unit-svc"
import shipmentOrderSvc from "./shipment-order-svc"
import shipmentBatchOrderDao from "../../dao/services/shipment-batch-order-dao"
import { ShipmentBatchOrderDO } from "../../dao/services/models"
import shipmentOrderDao from "../../dao/services/shipment-order-dao"
import quotationPercentageSvc from "./quotation-percentage-svc"

export default {
  create,
  createInBatch,
  quoteAndSaveDraft,
  saveDraftOrder,

  quoteByRateCard,
  quoteByRateCardInBatch,
}

async function create(params: { req: any, user: any, isBatchCreate: boolean }): Promise<any> {
  const { req, user, isBatchCreate } = params
  const [userType, userId] = getUserTypeAndId(user)
  // TODO validate req
  delete req.id;
  req.user_id = userId;
  req.status = 'pending';
  req.vendor_service = `${req.vendor};${req.service}`;
  return await shipmentOrderSvc.create(req, userType, userId, isBatchCreate);
}

async function getEditableDraft(draftId, userId) {
  if (!draftId) return null
  const existingOrder = await shipmentOrderDao.get({
    filter: {
      id: draftId,
      user_id: userId,
    },
  })
  if (!existingOrder || ![ORDER_STATUS.DRAFT, ORDER_STATUS.PENDING_SUBMIT].includes(existingOrder.status)) {
    throw new Error(ERRORS.INVALID_REQUEST.message)
  }
  return existingOrder
}

async function saveDraftOrder(params: { draftId?: number, orderReq: any, user: any }): Promise<any> {
  const { draftId, orderReq, user } = params
  const userId = user.id.toString()
  const existingOrder = await getEditableDraft(draftId, userId)
  return await shipmentOrderSvc.saveDraft(orderReq, userId, existingOrder)
}

async function quoteAndSaveDraft(params: { draftId?: number, orderReq: any, user: any }): Promise<any> {
  const { draftId, orderReq, user } = params
  const userId = user.id.toString()
  const existingOrder = await getEditableDraft(draftId, userId)

  const order = await shipmentOrderSvc.saveDraft(orderReq, userId, existingOrder)
  const quotationReq = parseOrderToQuotationReq(orderReq)

  try {
    const quotation = await quoteByRateCard({ req: quotationReq, orderCreatedAt: order.createdAt })
    const displayErr = { ...(order.display_err || {}) }
    delete displayErr.quotation
    const updatedOrder = await shipmentOrderDao.updateById({
      id: order.id,
      data: {
        billing_weight: quotation.weight.billable,
        price_amt: quotation.price,
        price_ccy: quotation.unit.currency,
        display_err: displayErr,
      },
    })
    return { order: updatedOrder, quotation: quotation }
  } catch (err) {
    const message = getErrorMessage(err)
    const updatedOrder = await shipmentOrderDao.updateById({
      id: order.id,
      data: {
        billing_weight: null,
        price_amt: null,
        price_ccy: null,
        display_err: {
          ...(order.display_err || {}),
          quotation: message,
        },
      },
    })
    return {
      order: updatedOrder,
      quotation: {
        service: quotationReq.service,
        error: { message: message },
      },
    }
  }
}

async function createInBatch(params: { batchId: number, customerNo: string, remarks: string, orderReqList: any[], user: any }): Promise<any> {
  const { batchId, customerNo, remarks, orderReqList, user } = params
  let batchOrderDO: ShipmentBatchOrderDO = null;
  if (!batchId) {
    batchOrderDO = await shipmentBatchOrderDao.create({
      data: {
        user_id: user.id,
        customer_no: customerNo,
        remarks: remarks,
        meta: { shipment_order_id_list: [] },
      }
    });
  } else {
    batchOrderDO = await shipmentBatchOrderDao.getById({ id: batchId });
  }

  let resultPromiseList = []
  for (let req of orderReqList) {
    const externalId = req.external_id;
    resultPromiseList.push(
      create({ req: { ...req, batch_id: batchOrderDO.id }, user: user, isBatchCreate: true })
        .then((resp) => {
          if (resp.status != "reviewed") {
            return { external_id: externalId, error: resp.display_err?.order || resp.display_err?.quotation, id: resp.id };
          }
          return { external_id: externalId, order_id: resp.order_id, id: resp.id }
        }).catch((err) => {
          return { external_id: externalId, error: err }
        })
    );
  }
  const resultList = await Promise.all(resultPromiseList)
  const resultOrderIdList = resultList.reduce((l, r) => { if (!!r.id) l.push(r.id); return l; }, [])
  let shipmentOrderIdList = batchOrderDO.meta?.shipment_order_id_list || []
  shipmentOrderIdList = [...shipmentOrderIdList, ...resultOrderIdList];
  await shipmentBatchOrderDao.updateById({ id: batchOrderDO.id, data: { meta: { shipment_order_id_list: shipmentOrderIdList } } });
  return { id: batchOrderDO.id, list: resultList }
}

// orderCreatedAt picks the PSS version; it defaults to now for quotes without an order.
async function quoteByRateCard(params: { req: QuotationReq, fuelChargeDO?: any, orderCreatedAt?: Date | string }): Promise<ServiceQuotationVO> {
  const { req } = params;
  const vendor = req.service.vendor;
  const fuelChargeDO = params.fuelChargeDO || await fuelChargeSvc.getLatestFuelCharge({ vendor: vendor, justBefore: moment() })

  const fromCountryA2 = req.from.country_a2.toUpperCase()
  const toCountryA2 = req.to.country_a2.toUpperCase()

  const isExport = fromCountryA2 === "HK"
  const deliveryType = isExport ? 'export' : 'import';
  const countryAlpha2 = isExport ? toCountryA2 : fromCountryA2

  // find zone of country
  const zoneDO = await vendorCountryZoneDao.get({
    filter: { vendor: req.service.vendor, delivery_type: deliveryType, country_alpha_2: countryAlpha2 },
  })
  if (!zoneDO) throw ERRORS.ORDER_UNSUPPORTED_COUNTRY.message

  // calculate billable weight
  const weight = calculateWeight(req.package_list)
  const vendorRating = req.flag?.is_service_required ? await quoteVendorRating(req) : null
  const parsedApiWeight = parseBigNumber(vendorRating?.billable_weight)
  const apiWeight = parsedApiWeight ? roundWeight(parsedApiWeight) : null
  const billableWeight = apiWeight && apiWeight.isGreaterThan(weight.billable) ? apiWeight : weight.billable
  const rateCardDO = await rateCardSvc.matchRateCardByCustomer({
    customerNo: req.customer_no,
    vendor: req.service.vendor,
    service: req.service.service,
    zoneDO: zoneDO,
    isExport: isExport,
    weight: billableWeight.toNumber(),
    packageType: req.package_type,
  });

  if (quotationPercentageSvc.isPercentageRateCard(rateCardDO)) {
    return await quoteByPercentage({ req, percentage: rateCardDO.price_amt, weight, billableWeight, zoneDO, deliveryType, vendorRating, collectionType: rateCardDO.collection_type })
  }

  let pss = new BigNumber(0)
  let serviceChargeList: ServiceChargeVO[] = []
  if (rateCardDO.collection_type !== "total") {
    // get pss and calculate demand surcharge (may contain discount)
    const vendorCountryPssDO = await pssSvc.getCountryPss({
      vendor: req.service.vendor,
      service: req.service.service,
      deliveryType: deliveryType,
      countryAlpha2: countryAlpha2,
      at: params.orderCreatedAt,
    })
    if (!vendorCountryPssDO) throw ERRORS.ORDER_UNSUPPORTED_MISSING_PSS.message
    pss = new BigNumber(vendorCountryPssDO.pss).multipliedBy(billableWeight).decimalPlaces(2, BigNumber.ROUND_UP);
    if (vendor == VENDOR.FEDEX && pss.isLessThan(new BigNumber(7.8)) && !pss.isLessThanOrEqualTo(0)) {
      pss = new BigNumber(7.8)
    }

    // get pss discount
    const discountAssignmentDO = await discountAssignmentDao.get({
      filter: {
        source_type: 'customer',
        source_id: req.customer_no,
        vendor: req.service.vendor,
        target_type: 'pss',
        target_id: { $in: [`zone;${zoneDO.zone_code};${deliveryType}`, `country;${countryAlpha2};${deliveryType}`] }
      }
    })
    if (!!discountAssignmentDO) {
      pss = pss.multipliedBy(new BigNumber(1).minus(discountAssignmentDO.discount)).decimalPlaces(2, BigNumber.ROUND_UP)
    }
  }

  // get service rating
  let isUpsReturnLabelFeeMissing = vendor == VENDOR.UPS && req.from.country_a2 == "US"
  serviceChargeList = (vendorRating?.service_list || []).map(serviceCharge => {
    if (vendor == VENDOR.FEDEX) {
      if (serviceCharge["code"] == "ANCILLARY_FEE") { serviceCharge["price"] = 20.6 } // US Inbound Processing Fee
    }
    if (vendor == VENDOR.UPS && serviceCharge["code"] == "250") {
      isUpsReturnLabelFeeMissing = false
    }
    return serviceCharge
  })

  if (!!isUpsReturnLabelFeeMissing) {
    const quantity = new BigNumber(req.package_list.reduce((sum, pkg) => sum + pkg.quantity, 0))
    const price = quantity.times(new BigNumber(8)).toNumber()
    serviceChargeList.push({ code: "250", name: "PRINT RETURN LABEL", currency: "HKD", price: price })
  }

  // calculate prices
  const price = calculatePrice({
    billableWeight: billableWeight,
    rateCardDO: rateCardDO,
    pss: pss,
    serviceChargeList: serviceChargeList,
    fuelChargeDO: fuelChargeDO,
  })

  return {
    service: req.service,
    weight: {
      billable: billableWeight.toNumber(),
      actual: weight.actual.toNumber(),
      dimension: weight.dimension.toNumber(),
    },
    price: price.total.decimalPlaces(2, BigNumber.ROUND_UP).toNumber(),
    breakdown: {
      base: price.base.toNumber(),
      pss: pss.toNumber(),
      fuel: price.fuelCharge.toNumber(),
      service_list: serviceChargeList,
    },
    unit: {
      weight: "KG",
      currency: price.ccy,
    },
    additional: {
      tax_and_duty: req.tax_and_duty,
      from_country_a2: fromCountryA2,
      to_country_a2: toCountryA2,
      zone: zoneDO.zone_code,
      delivery_type: deliveryType,
      collection_type: rateCardDO.collection_type,
    },
    tint: vendorRating?.tint,
  }
}

async function quoteByPercentage(params: {
  req: QuotationReq,
  percentage: number,
  weight: { billable: BigNumber, actual: BigNumber, dimension: BigNumber },
  billableWeight: BigNumber,
  zoneDO: any,
  deliveryType: string,
  vendorRating: VendorRatingVO,
  collectionType?: "total" | "freight",
}): Promise<ServiceQuotationVO> {
  const { req, percentage, weight, billableWeight, zoneDO, deliveryType, vendorRating, collectionType } = params

  const credentialRating = await shipmentOrderSvc.quoteOrderFromVendor(parseQuotationReqToOrder(req), false)
  console.log('percentage rating', {
    account_no: credentialRating?.credential?.account_no,
    negotiatedAmount: credentialRating?.rate?.total?.negotiatedAmount,
    listAmount: credentialRating?.rate?.total?.amount,
    percentage,
  })
  const ratingTotal = quotationPercentageSvc.getRatingTotal(credentialRating)
  if (!ratingTotal) throw ERRORS.ORDER_UNSUPPORTED_NO_RATING.message
  const price = quotationPercentageSvc.applyPercentage(ratingTotal.amount, percentage).toNumber()

  return {
    service: req.service,
    weight: {
      billable: billableWeight.toNumber(),
      actual: weight.actual.toNumber(),
      dimension: weight.dimension.toNumber(),
    },
    price: price,
    // We put 0 in pss and fuel because the carrier's price (negotiatedAmount) already includes fuel and surcharges. 
    breakdown: {
      base: price,
      pss: 0,
      fuel: 0,
      service_list: [],
    },
    unit: {
      weight: "KG",
      currency: ratingTotal.currency,
    },
    additional: {
      tax_and_duty: req.tax_and_duty,
      from_country_a2: req.from.country_a2.toUpperCase(),
      to_country_a2: req.to.country_a2.toUpperCase(),
      zone: zoneDO.zone_code,
      delivery_type: deliveryType,
      collection_type: collectionType,
    },
    tint: vendorRating?.tint,
  }
}

async function quoteByRateCardInBatch(params: { reqList: QuotationReq[] }): Promise<ServiceQuotationVO[]> {
  const { reqList } = params
  const now = moment()
  let fuelChargeDOMap = {}
  let resultPromiseList = []
  for (let req of reqList) {
    let fuelChargeDO = fuelChargeDOMap[req.service.vendor]
    if (!fuelChargeDOMap[req.service.vendor]) {
      fuelChargeDO = await fuelChargeSvc.getLatestFuelCharge({ vendor: req.service.vendor, justBefore: now })
      fuelChargeDOMap[req.service.vendor] = fuelChargeDO
    }
    resultPromiseList.push(quoteByRateCard({ req, fuelChargeDO }).catch(e => {
      console.error("quote by rate card batch:", e)
      return { service: req.service, error: { message: e.message || e } }
    }))
  }
  const resultList = await Promise.all(resultPromiseList)
  return resultList
}

/* Internal */

function getUserTypeAndId(user) {
  return [user.role.name.toLowerCase(), user.id.toString()];
}

function parseOrderToQuotationReq(req): QuotationReq {
  const [vendor, service] = req.vendor_service.split(";")
  return {
    customer_no: req.shipme_acct_no,
    from: {
      country_a2: req.shipper_country_a2,
      postal_code: req.shipper_postcode,
      sp_code: req.shipper_spcode,
      city: req.shipper_city,
      is_residential: req.shipper_is_residential,
    },
    to: {
      country_a2: req.receiver_country_a2,
      postal_code: req.receiver_postcode,
      sp_code: req.receiver_spcode,
      city: req.receiver_city,
      is_residential: req.receiver_is_residential,
    },
    service: { vendor: vendor, service: service },
    package_list: req.packages,
    package_type: vendor === VENDOR.FEDEX ? (req.additional?.package_type || "YOUR_PACKAGING") : undefined,
    tax_and_duty: {
      type: req.tax_and_duty?.pay_by,
    },
    additional: {
      lithium_cells: req.additional?.lithium_cells,
      pi966: req.additional?.pi966,
      pi967: req.additional?.pi967,
      is_direct_delivery_only: req.is_direct_delivery_only,
      signature_type: req.signature_type,
      declared_val: req.declared_val_amt,
    },
    flag: {
      is_tint_required: false,
      is_service_required: true,
    },
  }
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

async function quoteVendorRating(req: QuotationReq): Promise<VendorRatingVO> {
  const ratingReq = await parseQuotationReqToRatingReq(req)

  let filters = { blocked: false, is_without_discount: true, partner: req.service.vendor }
  if (req.service.vendor == "ups") filters["partner_version"] = { "$ne": "v1_basic" };
  let credentialList = await strapi.entityService.findMany(
    "api::credential.credential",
    { filters: filters, limit: 1 },
  );
  if (!credentialList || credentialList.length <= 0) {
    throw new Error(ERRORS.MISSING_CREDENTIAL_WITHOUT_DISCOUNT.message)
  }

  const credential = credentialList[0]
  if (!credential.partner) throw new Error(ERRORS.CREDENTIAL_MISSING_PARTNER.message)

  const partner = await getPartner(credential.partner)
  let rateList = await partner.quote({ credential, req: ratingReq })
  rateList = Array.isArray(rateList) ? rateList : [rateList]
  if (rateList.length <= 0) {
    throw new Error(ERRORS.ORDER_UNSUPPORTED_NO_RATING.message)
  }
  const rate = rateList[0]

  let serviceChargeList = []
  rate?.rate?.items?.forEach((item) => {
    if (["fuel surcharge", "peak/demand season", "demand surcharge", "surge fee commercial"].includes(item?.item?.toLowerCase())) return
    if (credential.partner == "dhl" && ["EXPRESS WORLDWIDE"].includes(item?.item)) return
    if (item?.item == "NO ACCESS POINT") item.item = "DIRECT DELIVERY ONLY"
    serviceChargeList.push({ code: item?.code, name: item?.item, currency: item?.currency, price: item?.amount })
  })

  return {
    service_list: serviceChargeList,
    tint: rate?.tint,
    billable_weight: rate?.billing?.weight,
  }
}

async function parseQuotationReqToRatingReq(req: QuotationReq): Promise<RatingReq> {
  return {
    shipme_acct_no: req.customer_no,
    from: req.from,
    to: req.to,
    package_list: req.package_list,
    vendor: req.service.vendor,
    service: req.service.service,
    signature_type: req.additional?.signature_type,
    declared_val: req.additional?.declared_val,
    tax_and_duty: { pay_by: req.tax_and_duty?.type },
    is_direct_delivery_only: req.additional?.is_direct_delivery_only,
    package_type: req.package_type,
    invoice: { type: "" },
    additional: {
      lithium_cells: req.additional?.lithium_cells,
      pi966: req.additional?.pi966,
      pi967: req.additional?.pi967,
    },
    flag: {
      is_tint_required: req.flag?.is_tint_required,
      is_service_required: req.flag?.is_service_required,
    },
  }
}

function parseQuotationReqToOrder(req: QuotationReq) {
  return {
    shipme_acct_no: req.customer_no,
    vendor: req.service.vendor,
    service: req.service.service,
    shipper_country_a2: req.from.country_a2,
    shipper_postcode: req.from.postal_code,
    shipper_spcode: req.from.sp_code,
    shipper_city: req.from.city,
    shipper_is_residential: req.from.is_residential,
    receiver_country_a2: req.to.country_a2,
    receiver_postcode: req.to.postal_code,
    receiver_spcode: req.to.sp_code,
    receiver_city: req.to.city,
    receiver_is_residential: req.to.is_residential,
    packages: req.package_list,
    signature_type: req.additional?.signature_type,
    declared_val_amt: req.additional?.declared_val,
    tax_and_duty: { pay_by: req.tax_and_duty?.type },
    is_direct_delivery_only: req.additional?.is_direct_delivery_only,
    invoice: { type: "" },
    additional: {
      package_type: req.package_type,
      lithium_cells: req.additional?.lithium_cells,
      pi966: req.additional?.pi966,
      pi967: req.additional?.pi967,
    },
  }
}

// TODO: consider different vendor may have different dimension calculation
function calculateWeight(packageList: ShipmentPackageReq[]): { billable: BigNumber, actual: BigNumber, dimension: BigNumber } {
  const dimensionDivider = 5000
  let totalBillableWeight = new BigNumber(0)
  let totalActualWeight = new BigNumber(0)
  let totalDimensionWeight = new BigNumber(0)
  packageList.forEach((pkg) => {
    const dimensionWeight = new BigNumber(pkg.height).multipliedBy(pkg.width).multipliedBy(pkg.length).dividedBy(dimensionDivider)
    const actualWeight = new BigNumber(pkg.weight)
    const billableWeight = roundWeight(dimensionWeight.isGreaterThan(actualWeight) ? dimensionWeight : actualWeight)
    totalBillableWeight = billableWeight.multipliedBy(pkg.quantity).plus(totalBillableWeight)
    totalActualWeight = actualWeight.multipliedBy(pkg.quantity).plus(totalActualWeight)
    totalDimensionWeight = dimensionWeight.multipliedBy(pkg.quantity).plus(totalDimensionWeight)
  })

  return {
    billable: roundWeight(totalBillableWeight),
    actual: totalActualWeight,
    dimension: totalDimensionWeight,
  }
}

// Carrier billing weight from the quote response, in KG.
// Negotiated charge amounts are ignored.
function parseBigNumber(weight?: number): BigNumber | null {
  if (weight === undefined || weight === null) return null
  const value = new BigNumber(weight)
  if (!value.isFinite() || value.isLessThanOrEqualTo(0)) return null
  return value
}

function roundWeight(weight: BigNumber): BigNumber {
  if (weight.isLessThanOrEqualTo(20)) return new BigNumber((Math.ceil(weight.multipliedBy(2).toNumber()) / 2).toFixed(1))
  return weight.integerValue(BigNumber.ROUND_UP)
}

function calculatePrice(params: {
  billableWeight: BigNumber, rateCardDO: any, pss: BigNumber, serviceChargeList: ServiceChargeVO[], fuelChargeDO: any
}): { base: BigNumber, total: BigNumber, fuelCharge: BigNumber, ccy: string } {
  const { billableWeight, rateCardDO, pss, serviceChargeList, fuelChargeDO } = params;

  // if rate card is not range of weight, use exact price amount
  let base = new BigNumber(rateCardDO.price_amt)
  if (rateCardDO.weight_from < rateCardDO.weight_till) {
    base = base.multipliedBy(billableWeight).decimalPlaces(2, BigNumber.ROUND_UP);
  }

  if (rateCardDO.collection_type === "total") {
    let serviceTotal = new BigNumber(0);
    (serviceChargeList || []).forEach((service) => {
      serviceTotal = serviceTotal.plus(new BigNumber(service?.price))
    })
    const fuelChargePercentage = new BigNumber(fuelChargeDO.percentage)
    const freight = base
      .dividedBy(new BigNumber(1).plus(fuelChargePercentage))
      .decimalPlaces(2, BigNumber.ROUND_UP)
    const fuelCharge = base.minus(freight)
      .plus(serviceTotal.multipliedBy(fuelChargePercentage))
      .decimalPlaces(2, BigNumber.ROUND_UP)

    return {
      base: freight,
      total: freight.plus(serviceTotal).plus(fuelCharge),
      fuelCharge: fuelCharge,
      ccy: rateCardDO.price_ccy,
    }
  }

  let total = new BigNumber(base).plus(pss);
  (serviceChargeList || []).forEach((service) => {
    const serviceAmt = new BigNumber(service?.price)
    total = total.plus(serviceAmt)
  });
  let fuelChargePercentage = new BigNumber(fuelChargeDO.percentage);
  let fuelCharge = total.multipliedBy(fuelChargePercentage).decimalPlaces(2, BigNumber.ROUND_UP);
  total = total.plus(fuelCharge);

  return {
    base: base,
    total: total,
    fuelCharge: fuelCharge,
    ccy: rateCardDO.price_ccy,
  }
}