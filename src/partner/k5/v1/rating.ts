import measureUnitSvc from "../../../api/svc/services/measure-unit-svc";
import { CredentialRating } from "../../../helpers/model";
import { RatingReq } from "../../../helpers/request";
import { K5V1BaseClient } from "./base";
import BigNumber from "bignumber.js";

export class K5V1RatingClient {
  protected baseClient: K5V1BaseClient;

  constructor(params: { baseClient: K5V1BaseClient }) {
    this.baseClient = params.baseClient;
  }

  async rate(params: { credential: any, req: RatingReq }): Promise<CredentialRating[]> {
    const { credential, req } = params;
    const isMetric = await measureUnitSvc.isMetric(req.from.country_a2)
    const dimensionDivider = 5000

    // calculate weight and replace package weight by dimension weight if dimension weight is larger
    let weight = (req.package_list || []).reduce((sum, pkg) => {
      const pkgWeight = isMetric ? new BigNumber(pkg.weight) : measureUnitSvc.kgToPound(new BigNumber(pkg.weight))
      const pkgLength = isMetric ? new BigNumber(pkg.length) : measureUnitSvc.cmToInch(new BigNumber(pkg.length))
      const pkgWidth = isMetric ? new BigNumber(pkg.width) : measureUnitSvc.cmToInch(new BigNumber(pkg.width))
      const pkgHeight = isMetric ? new BigNumber(pkg.height) : measureUnitSvc.cmToInch(new BigNumber(pkg.height))
      const dimensionWeight = pkgHeight.multipliedBy(pkgWidth).multipliedBy(pkgLength).dividedBy(dimensionDivider)

      let total = dimensionWeight.isGreaterThan(pkgWeight) ? dimensionWeight : pkgWeight
      total = total.multipliedBy(pkg.quantity)
      return sum.plus(total)
    }, new BigNumber(0))
    const is_metric = await measureUnitSvc.isMetric(req?.from?.country_a2)
    if (!is_metric) {
      weight = measureUnitSvc.poundToKg(weight)
    }

    // quote rate
    const resp = await this.baseClient.post({
      credential: this.baseClient._getCredential(credential),
      reqBody: {
        Data: {
          "CountryCode": req.to?.country_a2,
          "Weight": weight.toNumber(),
          "GoodsType": "WPX",
          "PostCode": req.to?.postal_code,
        }
      },
      path: "/PostInterfaceService?method=searchPrice",
      shouldSave: false,
    })
    if (resp?.status != 200) {
      console.error("k5 rating", resp?.status, resp?.data)
      return []
    }
    const result = resp?.data || {}
    if (result?.statusCode != "success") {
      console.error("k5 rating", resp?.data)
      throw new Error(result?.message)
    }
    const list = result.returnDatas || []
    if (!Array.isArray(list)) {
      console.error("k5 rating invalid list", resp?.data)
      throw new Error("unexpected k5 response")
    }

    let channel_list = []
    credential?.details?.channel_list?.forEach((channel) => {
      if (channel.from_country_a2 != req?.from?.country_a2) return
      if (channel.vendor_service != `${req?.vendor};${req?.service}`) return
      channel_list.push(channel.channel)
    })

    return list.filter((rate) => {
      return channel_list.includes(rate.channelCode)
    }).map((rate) => {
      const base = new BigNumber(rate.feeAmt)
      const total = base.times(new BigNumber(rate.fuel))

      let items = []
      if (total.isGreaterThan(base)) items.push({
        code: null,
        item: "FUEL CHARGE",
        currency: rate.ccyCode,
        amount: total.minus(base).toNumber(),
      })

      return {
        credential: {
          id: credential.id,
          partner: credential.partner,
          partner_version: credential.partner_version,
          display_name: credential.display_name,
          account_no: credential.account_no,
        },
        channel: {
          code: rate.channelCode,
          displayName: rate.channelName,
          companyName: rate.priceName,
        },
        rate: {
          total: {
            currency: rate.ccyCode,
            amount: total.toNumber(),
            negotiatedAmount: total.toNumber(),
            negotiatedCurrency: rate.ccyCode,
          },
          base: {
            currency: rate.ccyCode,
            amount: base.toNumber(),
            negotiatedAmount: base.toNumber(),
            negotiatedCurrency: rate.ccyCode,
          },
          items: items,
        },
        billing: {
          weight: rate.weight,
          weightUnit: "KG",
        },
        rateAmount: total,
        rateCurrency: rate.ccyCode,
        now: new Date(),
      }
    })
  }
}
