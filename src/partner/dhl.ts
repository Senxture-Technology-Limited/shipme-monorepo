import axios from 'axios';
import { CredentialRating } from '../helpers/model';

const WEIGHT_UNITS = new Map<string, string>([
  ["metric", "KG"],
  ["imperial", "LBS"],
])

export default () => ({
  quote,
  submitOrder,
  trackOrder,
  trackAndUpdateOrder,
  schedulePickup,

  isSupported,
});

/**
 * rating service
 */

async function quote({ credential, req }): Promise<CredentialRating> {
  throw Error("DHL quote not yet supported")

  // let url = strapi.config.get('url.dhl.base', '') + "/rates?strictValidation=false";

  // // set content-type header and data as json in args parameter
  // let bearerToken = Buffer.from(credential.username + ":" + credential.password).toString("base64");
  // let config = {
  //   headers: {
  //     "Content-Type": "application/json",
  //     "Authorization": "Basic " + bearerToken,
  //   }
  // }

  // let isHk = !["MM", "US", "LR"].includes(req?.from?.country_a2);

  // let valueAddedServices = []
  // switch (data.signatureType) {
  //   case "1":
  //     valueAddedServices.push(
  //       {
  //         "serviceCode": "SA",
  //         "localServiceCode": "SA",
  //       }
  //     )
  //     break;
  //   case "2":
  //     valueAddedServices.push(
  //       {
  //         "serviceCode": "SD",
  //         "localServiceCode": "SD",
  //       }
  //     )
  //     break;
  // }

  // if (data.dutyAndTaxPayer == "shipper") {
  //   valueAddedServices.push(
  //     {
  //       "serviceCode": "DD",
  //       "localServiceCode": "DD",
  //     }
  //   )
  // }

  // let monetaryAmount = [];
  // if (data.declaredValue > 0) {
  //   monetaryAmount.push(
  //     {
  //       "typeCode": "declaredValue",
  //       "value": data.declaredValue,
  //       "currency": "HKD"
  //     }
  //   )

  //   valueAddedServices.push(
  //     {
  //       "serviceCode": "WO",
  //       "localServiceCode": "WO",
  //     }
  //   )
  // }

  // let reqBody = {
  //   "customerDetails": {
  //     "shipperDetails": {
  //       "postalCode": data.fromPostalCode,
  //       "cityName": data.fromCity ? data.fromCity : data.fromCountryCode,
  //       "countryCode": data.fromCountryCode,
  //     },
  //     "receiverDetails": {
  //       "postalCode": data.toPostalCode,
  //       "cityName": data.toCity ? data.toCity : data.toCountryCode,
  //       "countryCode": data.toCountryCode,
  //     }
  //   },
  //   "accounts": [
  //     {
  //       "typeCode": "shipper",
  //       "number": credential.account_no,
  //     },
  //   ],
  //   "productsAndServices": [
  //     {
  //       "productCode": "P",
  //       "localProductCode": "P",
  //       "valueAddedServices": [
  //         ...valueAddedServices
  //       ]
  //     }
  //   ],
  //   "payerCountryCode": "HK",
  //   "plannedShippingDateAndTime": "2022-12-20T13:00:00GMT+00:00", // TODO (dhl)
  //   "unitOfMeasurement": isHk ? "metric" : "imperial",
  //   "isCustomsDeclarable": true,
  //   "getAdditionalInformation": [
  //     {
  //       "typeCode": "allValueAddedServices",
  //       "isRequested": true
  //     }
  //   ],
  //   "productTypeCode": "all", // TODO (dhl)
  //   "packages": data.packages.map(pkg => (
  //     {
  //       "typeCode": "3BX", // TODO (package type)
  //       "weight": pkg.weight,
  //       "dimensions": {
  //         "length": pkg.length,
  //         "width": pkg.width,
  //         "height": pkg.height
  //       }
  //     }
  //   )),
  //   "monetaryAmount": monetaryAmount,
  // }

  // return axios.post(url, reqBody, config).then(resp => {
  //   let products = resp.data.products;
  //   if (!products) {
  //     return {}
  //   }

  //   let rate = products[0];
  //   let totalCharges = rate.totalPrice.find(price => price.currencyType == "BILLC");
  //   let breakdown = rate.detailedPriceBreakdown.find(breakdown => breakdown.currencyType == "BILLC").breakdown;
  //   let billingWeight = Math.max(rate.weight.provided, rate.weight.volumetric)
  //   let billingWeightUnit = rate.weight.unitOfMeasurement

  //   let itemizedCharges = rate.ItemizedCharges;
  //   itemizedCharges = itemizedCharges ? itemizedCharges : [];

  //   let items = []
  //   breakdown.forEach((charge) => {
  //     if (charge.price) {
  //       items.push({
  //         "code": charge.serviceCode,
  //         "item": charge.name,
  //         "currency": totalCharges.priceCurrency,
  //         "amount": charge.price,
  //       })
  //     }
  //   })

  //   let result = {
  //     "credential": {
  //       "id": credential.id,
  //       "vendor": credential.vendor,
  //       "display_name": credential.display_name,
  //       "username": credential.username,
  //     },
  //     "rate": {
  //       "total": {
  //         "currency": "",
  //         "amount": -1,
  //         "negotiatedAmount": totalCharges.price,
  //         "negotiatedCurrency": totalCharges.priceCurrency,
  //       },
  //       "items": items,
  //     },
  //     "billing": {
  //       "weight": billingWeight,
  //       "weightUnit": WEIGHT_UNITS.has(billingWeightUnit) ? WEIGHT_UNITS.get(billingWeightUnit) : billingWeightUnit,
  //     }
  //   }

  //   return result;
  // }).catch(err => {
  //   if (err.response?.status === 400) {
  //     throw err?.response?.data?.detail?.split(": ").slice(1).join(": ")
  //   }
  //   throw err
  // });
}

async function submitOrder(credential, order) {
  throw Error("DHL submit order not yet supported")
}

async function trackOrder(credential, trackID) {
  throw Error("DHL track order not yet supported")
}

async function trackAndUpdateOrder({ credential, order, detail }) {
  throw Error("DHL track & update order not yet supported")
}

async function schedulePickup(credential, pickup, order, orderId, orderDetailId) {
  throw Error("DHL track & update order not yet supported")
}

function isSupported({ vendor }): boolean {
  return vendor == 'dhl'
}
