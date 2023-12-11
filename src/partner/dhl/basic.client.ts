import axios from 'axios';
import moment from 'moment';

import { RatingReq } from "../../helpers/request";
import { SIGNATURE_TYPE } from '../../helpers/constants';
import { CredentialRating } from '../../helpers/model';

const WEIGHT_UNITS = new Map<string, string>([
  ["metric", "KG"],
  ["imperial", "LBS"],
])

export default {
  async rating({ credential, req }: { credential: any, req: RatingReq }): Promise<CredentialRating> {
    const path = "/rates?strictValidation=false";
    const measureUnitService = await strapi.service('api::measure-unit.measure-unit')
    const isMetric = await measureUnitService.isMetric(req?.from?.country_a2)

    let valueAddedServices = []

    switch (req?.signature_type) {
      case SIGNATURE_TYPE.REQUIRED:
        valueAddedServices.push({ "serviceCode": "SA", "localServiceCode": "SA", })
        break;
      case SIGNATURE_TYPE.ADULT_REQUIRED:
        valueAddedServices.push({ "serviceCode": "SD", "localServiceCode": "SD", })
        break;
    }

    if (req?.duty_tax_payer == "shipper") {
      valueAddedServices.push({ "serviceCode": "DD", "localServiceCode": "DD" })
    }

    let monetaryAmount = [];
    if (req?.declared_val > 0) {
      monetaryAmount.push({ "typeCode": "declaredValue", "value": req.declared_val, "currency": "HKD" })
      valueAddedServices.push({ "serviceCode": "WO", "localServiceCode": "WO" })
    }

    let reqBody = {
      "customerDetails": {
        "shipperDetails": {
          "postalCode": req?.from?.postal_code,
          "cityName": req?.from?.city ? req?.from?.city : req?.from?.country_a2,
          "countryCode": req?.from?.country_a2,
        },
        "receiverDetails": {
          "postalCode": req?.to?.postal_code,
          "cityName": req?.to?.city ? req?.to?.city : req?.to?.country_a2,
          "countryCode": req?.to?.country_a2,
        }
      },
      "accounts": [{ "typeCode": "shipper", "number": credential.account_no }],
      "productsAndServices": [
        {
          "productCode": req.service,
          "localProductCode": req.service,
          "valueAddedServices": [...valueAddedServices],
        }
      ],
      "payerCountryCode": "HK",
      "plannedShippingDateAndTime": moment().utc().format('YYYY-MM-DDTHH:mm:ss[Z]'),
      "unitOfMeasurement": isMetric ? "metric" : "imperial",
      "isCustomsDeclarable": true, // TODO: TBC
      "getAdditionalInformation": [{ "typeCode": "allValueAddedServices", "isRequested": true }], // TODO: TBC
      "productTypeCode": "all", // TODO: TBC
      "packages": req.package_list.flatMap(pkg =>
        Array.from({ length: pkg.quantity }, () => ({
          "typeCode": "3BX", // TODO: OMG (package type)
          "weight": pkg.weight,
          "dimensions": {
            "length": pkg.length,
            "width": pkg.width,
            "height": pkg.height
          }
        }))
      ),
      "monetaryAmount": monetaryAmount,
    }

    try {
      const resp = await post({ credential: credential, path: path, reqBody: reqBody })

      let products = resp.data.products;
      if (!products) {
        return null
      }

      let rate = products[0];
      let totalCharges = rate.totalPrice.find(price => price.currencyType == "BILLC");
      let breakdown = rate.detailedPriceBreakdown.find(breakdown => breakdown.currencyType == "BILLC").breakdown;
      let billingWeight = Math.max(rate.weight.provided, rate.weight.volumetric)
      let billingWeightUnit = rate.weight.unitOfMeasurement

      let itemizedCharges = rate.ItemizedCharges;
      itemizedCharges = itemizedCharges ? itemizedCharges : [];

      let items = []
      breakdown.forEach((charge) => {
        if (charge.price) {
          items.push({
            "code": charge.serviceCode,
            "item": charge.name,
            "currency": totalCharges.priceCurrency,
            "amount": charge.price,
          })
        }
      })


      let result = {
        "credential": {
          "id": credential.id,
          "partner": credential.partner,
          "partner_version": credential.partner_version,
          "display_name": credential.display_name,
          "account_no": credential.account_no,

          "channel": null,
        },

        "rate": {
          "total": {
            "currency": "",
            "amount": -1,
            "negotiatedAmount": totalCharges.price,
            "negotiatedCurrency": totalCharges.priceCurrency,
          },
          "items": items,
        },
        "billing": {
          "weight": billingWeight,
          "weightUnit": WEIGHT_UNITS.has(billingWeightUnit) ? WEIGHT_UNITS.get(billingWeightUnit) : billingWeightUnit,
        },
        rateAmount: totalCharges.MonetaryValue,
        rateCurrency: totalCharges.CurrencyCode,
        'now': new Date(),
      }

      return result;
    } catch (e) {
      if (e?.response?.status === 400) {
        throw e?.response?.data?.detail?.split(": ").slice(1).join(": ")
      }
      throw e
    }
  }
}

/* Methods */

async function get({ credential, path }) {
  const url = await getUrl(path);
  const config = { headers: await getHeaders(credential) }
  return axios.get(url, config)
}

async function post({ credential, path, reqBody }) {
  const url = await getUrl(path);
  const config = { headers: await getHeaders(credential) }
  return axios.post(url, reqBody, config)
}

/* Internal */

async function getUrl(path: string): Promise<string> {
  return strapi.config.get('url.dhl.base', '') + path;
}

async function getHeaders(credential) {
  // set content-type header and data as json in args parameter
  let basicAuth = Buffer.from(credential.username + ":" + credential.password).toString("base64");
  return {
    "Content-Type": "application/json",
    "Authorization": "Basic " + basicAuth,
  }
}