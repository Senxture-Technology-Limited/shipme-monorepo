import { VENDOR } from "../../helpers/constants";
import { CredentialRating } from "../../helpers/model";
import { RatingReq } from "../../helpers/request";
import { getPartner } from "../partner";
import { SERVICE_PACKAGE } from "../ups/ups";
import omsClient from "./oms.client";
const BigNumber = require('bignumber.js')

export default () => ({
  async quote({ credential, req }: { credential: any, req: RatingReq }): Promise<CredentialRating> {
    switch (credential?.partner_version) {
      case "oms_v1":
        const result = await omsClient.rating({
          credential: credential || {},
          req: req,
        })
        if (result.result_code != 0) throw new Error(result?.message)

        const resp = result.body
        if (!Array.isArray(resp)) {
          // TODO: handle error
        }
        let channel_list = []
        credential?.details?.channel_list?.forEach((channel) => {
          if (channel.from_country_a2 != req?.from?.country_a2) return
          if (channel.vendor_service != `${req?.vendor};${req?.service}`) return
          channel_list.push(channel.channel)
        })

        return resp.filter((rate) => {
          return channel_list.includes(rate.transType)
        }).map((rate) => {
          const total = new BigNumber(rate.totalCharge)
          const transportation = new BigNumber(rate.transportCharge)
          const base = total.minus(transportation)

          let items = []
          if (!!rate.fuelCharge && rate.fuelCharge > 0) items.push({
            code: null,
            item: "FUEL CHARGE",
            currency: rate.currency,
            amount: rate.fuelCharge,
          })
          if (!!rate.extraCharge && rate.extraCharge > 0) items.push({
            code: null,
            item: "EXTRA CHARGE",
            currency: rate.currency,
            amount: rate.extraCharge,
          })

          const exportRate = credential?.details?.rmb_to_hkd || 1.09

          return {
            credential: {
              id: credential.id,
              partner: credential.partner,
              partner_version: credential.partner_version,
              display_name: credential.display_name,
              account_no: credential.account_no,

              channel: rate,
            },
            rate: {
              total: {
                currency: rate.currency,
                amount: total,
                negotiatedAmount: total,
                negotiatedCurrency: rate.currency,
              },
              base: {
                currency: rate.currency,
                amount: base,
                negotiatedAmount: base,
                negotiatedCurrency: rate.currency,
              },
              transportation: {
                currency: rate.currency,
                amount: rate.transportCharge,
              },
              items: items,
            },
            billing: {
              weight: rate.weight,
              weightUnit: "KG",
            },
            rateAmount: total.multipliedBy(exportRate),
            rateCurrency: 'HKD', // TODO: consider import case
            now: new Date(),
          }
        })
    }

    throw Error("Invalid KLD credential")
  },
  async submitOrder(credential, order) {
    const client = omsClient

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
    order.invoice?.products?.forEach((product) => {
      console.log("OMG product", product)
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
        // "texture": product.texture, // TODO: OMG TBC
        // "sku": product.sku, // TODO: OMG TBC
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
      packageType: packageCode, // TODO: OMG damn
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

    await client.shipping({ credential, req }).then(async (resp) => {
      if (resp.result_code != 0) {
        await strapi.entityService.update("api::shipment-order.shipment-order", order.id, {
          data: { status: "pending_submit" },
        })

        await strapi.entityService.update("api::shipment-order-detail.shipment-order-detail", detail.id, {
          data: { vendor_err: resp },
        })

        throw resp?.message
      }

      await strapi.entityService.update("api::shipment-order-detail.shipment-order-detail", detail.id, {
        data: { vendor_resp: resp },
      })

      await this.schedulePickup(credential, order.pickup, order, order.id, detail.id)
    })
  },
  async trackOrder(credential, trackId) {
    throw Error("KLD track order not yet supported")
  },
  async trackAndUpdateOrder({ credential, order, detail }) {
    if (!credential) {
      const credentialList = await strapi.entityService.findMany("api::credential.credential", {
        filters: { is_public: true, partner: order.vendor },
        limit: 1,
      })
      credential = credentialList[0]
    }
    return getPartner(order.vendor).trackAndUpdateOrder({ credential: credential, order, detail })
  },
  async schedulePickup(credential, pickup, order, orderId, detailId) {
    if (!credential) {
      const credentialList = await strapi.entityService.findMany("api::credential.credential", {
        filters: { is_public: true, partner: order.vendor },
        limit: 1,
      })
      credential = credentialList[0]
    }
    return getPartner(order.vendor).schedulePickup(credential, pickup, order, orderId, detailId)
  },

  isSupported({ vendor, from_country_a2, invoice_type }): boolean {
    if (![VENDOR.UPS].includes(vendor)) return false // only support UPS
    if (from_country_a2 != 'HK') return false // only support export
    if (invoice_type == "self_upload") return false // not yet support self upload
    // TODO: OMG not support 3rd party ups account ???
    return true
  },
});
