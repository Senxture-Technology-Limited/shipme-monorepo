import moment from "moment";
import { TRACKING_STATUS, VENDOR } from "../../helpers/constants";
import { CredentialRating, ShipmentOrderResult } from "../../helpers/model";
import { RatingReq } from "../../helpers/request";
import { getPartner } from "../partner";
import { SERVICE_PACKAGE } from "../ups/ups";
import omsClient from "./oms.client";
import oisClient from "./ois.client";
const BigNumber = require('bignumber.js')

// TODO: OMG
// 1. get channel & quote id map by quote
// 2. get best rate channel (should check credential quote id instead), do i need quote id actually????
// 3. submit order by the best (should by credential quote id, and get channel name)

export default () => ({
  quote,
  submitOrder,
  schedulePickup,

  listChannel,
  isSupported,
});

const _oisClient = oisClient();
const _omsClient = omsClient();

/* Public Methods */

async function quote({ credential, req }: { credential: any, req: RatingReq }): Promise<CredentialRating[]> {
  switch (credential?.partner_version) {
    case "v1":
      return await _omsClient.rating({ credential: credential || {}, req: req })
  }

  throw Error("Invalid KLD credential")
}

async function submitOrder({ credential, channel = null, order }) {
  const client = _oisClient

  let shipper_phone_extension = order.shipper_phone_country_code || ""
  let receiver_phone_extension = order.receiver_phone_country_code || ""

  const shipFromAddress = [order.shipper_addr, order.shipper_addr_2, order.shipper_street].filter(line => line).join(", ")
  const shipToAddress = [order.receiver_addr, order.receiver_addr_2, order.receiver_street].filter(line => line).join(", ")

  let packageCode = SERVICE_PACKAGE.has(order.service) ? SERVICE_PACKAGE.get(order.service) : "02"; // default 02 package
  switch (packageCode) {
    case "02":
      packageCode = "PAK"
      break
    case "30":
      packageCode = "WPX"
      break
  }
  if (order.is_document) packageCode = "DOC"

  let packageList = []
  let quantity = new BigNumber(0)
  let weight = new BigNumber(0)
  order?.packages?.forEach((pkg) => {
    for (let i = 0; i < pkg.quantity; i++) {
      packageList.push({
        "weight": pkg.weight,
        "length": pkg.length,
        "width": pkg.width,
        "height": pkg.height,
      })
      quantity = quantity.plus(1)
      weight = weight.plus(pkg.weight)
    }
  })

  let customList = []
  order.invoice?.type == "required" && order.invoice?.products?.forEach((product) => {
    customList.push({
      "cargoNameCn": product.desc,
      "cargoNameEn": product.desc,
      "declareQty": product.no_of_unit,
      "customsCode": product.hs_code,
      "unitPrice": product.unit_value,
      "currency": "HKD", // TODO: OMG TBC
      "weight": product.weight,
      "unit": product.unit_measurement,
      "pcs": product.no_of_unit,
      "roughWeight": product.weight,
      "countryOrigin": product.origin_country_a2,
      "purpose": order.invoice?.export_reason,
    })
  })

  const req = {
    cargoName: order.spec_good_desc,
    cargoNameEn: order.spec_good_desc,
    customs: customList,
    declareType: 1, // TODO: TBC, but currently kld only support export
    declareValue: order.declared_val, // TODO: OMG
    destNo: order.receiver_country_a2,
    goodsType: "普货", // TODO: TBC
    exportReason: order.invoice?.export_reason, // TODO: TBC
    packageType: packageCode,
    payType: "PP", // TODO: OMG
    receiverAddr: shipToAddress,
    receiverCity: order.receiver_city,
    receiverCompanyName: order.receiver_company_name,
    receiverCountry: order.receiver_country_a2,
    receiverEmail: order.receiver_email,
    receiverName: order.receiver_name,
    receiverPostcode: order.receiver_postcode,
    receiverProvince: order.receiver_spcode,
    receiverTel: receiver_phone_extension + order.receiver_phone_no,
    refNo: order.order_id,
    remark: "", // TODO: TBC
    senderAddr: shipFromAddress,
    senderCity: order.shipper_city || order.shipper_country_a2,
    senderCompanyName: credential.channel?.companyName,
    senderCountry: order.shipper_country_a2,
    senderEmail: order.shipper_email,
    senderName: order.shipper_name,
    senderPostcode: order.shipper_postcode,
    senderProvince: order.shipper_spcode,
    senderTel: shipper_phone_extension + order.shipper_phone_no,
    transNo: "", // TODO: TBC
    transType: credential.channel?.transType,
    universalCompile: "", // TODO: TBC
    waybillNo: "", // TODO: TBC
    pcs: quantity.toNumber(),
    weight: weight.toNumber(),
    orderSingInfoVOs: packageList,
  }

  const detail = (await strapi.entityService.findMany("api::shipment-order-detail.shipment-order-detail", { filters: { order_id: order.order_id }, limit: 1 }))[0] || {}
  await strapi.entityService.update("api::shipment-order-detail.shipment-order-detail", detail.id, {
    data: { vendor_req: req },
  })

  await client.shipping({ credential: credential, channel: channel, order: req }).then(async (resp) => {
    // TODO: OMG
    // if (resp.result_code != 0) {
    //   await strapi.entityService.update("api::shipment-order.shipment-order", order.id, {
    //     data: { status: "pending_submit" },
    //   })

    //   await strapi.entityService.update("api::shipment-order-detail.shipment-order-detail", detail.id, {
    //     data: { vendor_err: resp },
    //   })

    //   throw resp?.message
    // } else {
    //   await strapi.entityService.update("api::shipment-order.shipment-order", order.id, {
    //     data: {
    //       track_no: resp?.body?.transNo,
    //       tracking_status: TRACKING_STATUS.PENDING_PICKUP.code,
    //       to_track_at: moment().add(TRACKING_STATUS.PENDING_PICKUP.track_after_mins, "minutes").valueOf(),
    //     },
    //   })
    // }

    // await strapi.entityService.update("api::shipment-order-detail.shipment-order-detail", detail.id, {
    //   data: { vendor_resp: resp },
    // })

    // await schedulePickup(credential, order.pickup, order, order.id, detail.id)
  })
}

async function schedulePickup(credential, pickup, order, orderId, detailId) {
  if (!credential) {
    const credentialList = await strapi.entityService.findMany("api::credential.credential", {
      filters: { is_public: true, partner: order.vendor },
      limit: 1,
    })
    credential = credentialList[0]
  }
  return getPartner(order.vendor).schedulePickup(credential, pickup, order, orderId, detailId)
}

function listChannel({ credential }): Promise<string[]> {
  return _omsClient.listChannel({ credential: credential })
}

function isSupported({ vendor, from_country_a2, invoice_type }): boolean {
  if (![VENDOR.UPS].includes(vendor)) return false // only support UPS
  if (from_country_a2 != 'HK') return false // only support export
  if (invoice_type == "self_upload") return false // not yet support self upload
  // TODO: OMG not support 3rd party ups account ???
  return true
}