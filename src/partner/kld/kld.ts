import { VENDOR } from "../../helpers/constants";
import { CredentialRating } from "../../helpers/model";
import { RatingReq } from "../../helpers/request";
import omsClient from "./oms.client";
const BigNumber = require('bignumber.js')

export default () => ({
  async quote({ credential, req }: { credential: any, req: RatingReq }): Promise<CredentialRating> {
    switch (credential?.partner_version) {
      case "oms_v1":
        const resp = await omsClient.rating({
          credential: credential.details || {},
          req: req,
        })
        if (!Array.isArray(resp)) {
          // TODO: handle error
        }

        let channel_list = []
        credential?.details?.channel_list?.forEach((channel) => {
          console.log("WHY", channel, channel.from_country_a2, req?.from?.country_a2, channel.vendor_service, `${req?.vendor};${req?.service}`)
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

          return {
            credential: {
              id: credential.id,
              partner: credential.partner,
              partner_version: credential.partner_version,
              display_name: credential.display_name,
              account_no: credential.account_no,

              channel: rate.transType,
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
            now: new Date(),
          }
        })
    }

    throw Error("Invalid KLD credential")
  },
  async submitOrder(credential, order) {
    throw Error("KLD OMS submit order not yet supported")
  },
  async trackOrder(credential, trackID) {
    throw Error("KLD OMS track order not yet supported")
  },
  async trackAndUpdateOrder(credential, order) {
    throw Error("KLD OMS track & update order not yet supported")
  },

  isVendorSupported(vendor: string): boolean {
    return [VENDOR.UPS].includes(vendor)
  },
});
