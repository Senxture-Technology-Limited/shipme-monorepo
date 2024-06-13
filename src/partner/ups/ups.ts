import axios from 'axios';
import moment from "moment";
import { countries } from 'countries-list';
import CredentialDAO from "../../api/dao/services/CredentialDAO"
import BigNumber from 'bignumber.js';

import upsBasicClient from "./basic.client";
import upsOAuthClient from "./oauth.client";

import { TND_PAY_BY, TRACKING_STATUS, UPS_TRACKING_STATUS } from '../../helpers/constants';
import { RatingReq } from "../../helpers/request";
import { Channel, CredentialRating, ShipmentOrderResult, TrackResult } from '../../helpers/model';
import { VENDOR, ERRORS, ResultError } from '../../helpers/constants';
import FileSvc from '../../api/svc/services/FileSvc';
import { VendorFuelSurchargeVO, TintVO } from '../../models/vo';

export const SERVICE_PACKAGE = new Map<string, string>([
  ["65", "02"], // 65 UPS Saver, 02 Package
  ["08", "02"], // 08 UPS Expedited, 02 Package
  ["07", "02"], // 07 UPS Express, 02 Package
  ["96", "30"], // 96 UPS Worldwide Express Freight, 30 Pallet
]);

export const SERVICE_LEVEL = new Map<string, string>([
  ["65", "28"],
  ["08", "05"],
  ["07", "01"],
  ["96", "29"],
]);

const SURCHARGE_CODE = new Map<string, string>([
  ["100", "ADDITIONAL HANDLING"],
  ["110", "COD"],
  ["120", "DELIVERY CONFIRMATION"],
  ["121", "SHIP DELIVERY CONFIRMATION"],
  ["190", "EXTENDED AREA"],
  ["199", "HAZ MAT"],
  ["200", "DRY ICE"],
  ["201", "ISC SEEDS"],
  ["202", "ISC PERISHABLES"],
  ["203", "ISC TOBACCO"],
  ["204", "ISC PLANTS"],
  ["205", "ISC ALCOHOLIC BEVERAGES"],
  ["206", "ISC BIOLOGICAL SUBSTANCES"],
  ["207", "ISC SPECIAL EXCEPTIONS"],
  ["220", "HOLD FOR PICKUP"],
  ["240", "ORIGIN CERTIFICATE"],
  ["250", "PRINT RETURN LABEL"],
  ["258", "EXPORT LICENSE VERIFICATION"],
  ["260", "PRINT N MAIL"],
  ["270", "RESIDENTIAL ADDRESS"],
  ["280", "RETURN SERVICE 1ATTEMPT"],
  ["290", "RETURN SERVICE 3ATTEMPT"],
  ["300", "SATURDAY DELIVERY"],
  ["310", "SATURDAY INTERNATIONAL PROCESSING FEE 350 ELECTRONIC RETURN LABEL"],
  ["374", "UPS PREPARED SED FORM"],
  ["375", "FUEL SURCHARGE"],
  ["376", "DELIVERY AREA"],
  ["377", "LARGE PACKAGE"],
  ["378", "SHIPPER PAYS DUTY TAX"],
  ["379", "SHIPPER PAYS DUTY TAX UNPAID"],
  ["380", "EXPRESS PLUS SURCHARGE"],
  ["400", "INSURANCE"],
  ["401", "SHIP ADDITIONAL HANDLING"],
  ["402", "SHIPPER RELEASE"],
  ["403", "CHECK TO SHIPPER"],
  ["405", "GERMAN PICKUP"],
  ["406", "GERMAN ROAD TAX"],
  ["407", "EXTENDED AREA PICKUP"],
  ["410", "RETURN OF DOCUMENT"],
  ["430", "PEAK/DEMAND SEASON"],
  ["431", "ADDITIONAL HANDLING SEASONAL SURCHARGE"],
  ["440", "SHIP LARGE PACKAGE"],
  ["441", "CARBON NEUTRAL"],
  ["444", "IMPORT CONTROL"],
  ["445", "COMMERCIAL INVOICE REMOVAL"],
  ["446", "IMPORT CONTROL ELECTRONIC LABEL"],
  ["447", "IMPORT CONTROL PRINT LABEL"],
  ["448", "IMPORT CONTROL PRINT AND MAIL LABEL"],
  ["449", "IMPORT CONTROL ONE PICK UP ATTEMPT LABEL"],
  ["450", "IMPORT CONTROL THREE PICK UP ATTEMPT LABEL"],
  ["452", "REFRIGERATION"],
  ["464", "EXCHANGE PRINT RETURN LABEL"],
  ["470", "COMMITTED DELIVERY WINDOW"],
  ["480", "SECURITY SURCHARGE"],
  ["492", "CUSTOMER TRANSACTION FEE"],
  ["500", "SHIPMENT COD"],
  ["510", "LIFT GATE FOR PICKUP"],
  ["511", "LIFT GATE FOR DELIVERY"],
  ["512", "DROP OFF AT UPS FACILITY"],
  ["515", "UPS PREMIUM CARE"],
  ["520", "OVERSIZE PALLET"],
  ["530", "FREIGHT DELIVERY SURCHARGE"],
  ["531", "FREIGHT PICKUP SURCHARGE"],
  ["540", "DIRECT TO RETAIL"],
  ["541", "NO ACCESS POINT"],
  ["542", "DELIVER TO ADDRESSEE ONLY"],
  ["543", "DIRECT TO RETAIL COD"],
  ["544", "RETAIL ACCESS POINT"],
  ["546", "ELECTRONIC PACKAGE RELEASE AUTHENTICATION"],
  ["547", "PAY AT STORE"],
  ["549", "INSIDE DELIVERY"],
  ["550", "ITEM DISPOSAL"],
  ["551", "UK BORDER FEE"],
  ["555", "UPS PREMIER SILVER"],
  ["556", "UPS PREMIER GOLD"],
  ["557", "UPS PREMIER PLATINUM"],
  ["558", "DDU OVERSIZE"],
])

const WEIGHT_UNITS = new Map<string, string>([
  ["KGS", "KG"],
  ["LBS", "LBS"],
])


export default () => ({
  quote,
  submitOrder,
  schedulePickup,
  track,
  fetchFuelSurchargeList,
  getServiceTint,

  listChannel,
  isSupported,
});

/**
 * rating service
 */

/**
 * 
 * @param credential 
 * @param data {
 *  service: string, // service code
 * 
 *  fromCountryCode: string, // from country code (alpha 2)
 *  fromPostalCode: string, // from postal code
 *  fromStateProvinceCode: string, // from state/province code
 *  fromCity: string, // from city
 * 
 *  toCountryCode: string, // to country code (alpha 2)
 *  toPostalCode: string, // to postal code
 *  toStateProvinceCode: string, // to state/province code
 *  toCity: string, // to city
 * 
 *  packages: [ { weight: number, length: number, width: number, height: number, quantity: integer } ]
 *  signatureType: string, // signature type
 *  declaredValue: string, // declared value
 *  dutyAndTaxPayer: string, // duty and tax payer
 * }
 * @returns 
 */
const quote = async ({ credential, req }: { credential: any, req: RatingReq }): Promise<CredentialRating[]> => {
  const client = getClientByCredential(credential)

  let packageCode = SERVICE_PACKAGE.has(req.service) ? SERVICE_PACKAGE.get(req.service) : "02"; // default 02 package
  let isHk = !["MM", "US", "LR"].includes(req?.from?.country_a2);

  const from = req.from
  const to = req.to
  let package_list = []
  req.package_list?.forEach(pkg => {
    if (!pkg.quantity || pkg.quantity <= 0) return
    const { quantity, ...clone } = pkg;
    package_list.push(...Array(pkg.quantity).fill(clone))
  })

  let reqBody = {
    "UPSSecurity": {
      "UsernameToken": {
        "Username": credential.username,
        "Password": credential.password,
      },
      "ServiceAccessToken": {
        "AccessLicenseNumber": credential.access_key,
      }
    },
    "RateRequest": {
      "Request": {
        "RequestOption": "Ratetimeintransit",
        "SubVersion": "1801"
      },
      "CustomerClassification": {
        "Code": "00"
      },
      "Shipment": {
        "Shipper": {
          "ShipperNumber": credential.account_no,
          "Address": {
            "CountryCode": "HK",
            "PostalCode": ""
          }
        },
        "ShipFrom": {
          "Address": {
            "CountryCode": from.country_a2,
            "PostalCode": from.postal_code,
            "StateProvinceCode": from.sp_code,
            "City": from.city,
          }
        },
        "ShipTo": {
          "Address": {
            "CountryCode": to.country_a2,
            "PostalCode": to.postal_code,
            "StateProvinceCode": to.sp_code,
            "City": to.city,
          }
        },
        "Package": package_list.map(pkg => ({
          "PackagingType": {
            "Code": `${packageCode}`
          },
          "Dimensions": {
            "UnitOfMeasurement": {
              "Code": `${isHk ? "CM" : "IN"}`,
            },
            "Length": `${pkg.length}`,
            "Width": `${pkg.width}`,
            "Height": `${pkg.height}`
          },
          "PackageWeight": {
            "UnitOfMeasurement": {
              "Code": `${isHk ? "KGS" : "LBS"}`,
            },
            "Weight": `${pkg.weight}`
          }
        })),
        "PaymentDetails": {
          "ShipmentCharge": [
            {
              "Type": "01",
              "BillShipper": {
                "AccountNumber": credential.account_no
              }
            },
          ]
        },
        "NumOfPieces": `${package_list.length}`,
        "Service": {
          "Code": `${req.service}`,
        },
        "ShipmentRatingOptions": {
          "NegotiatedRatesIndicator": {}
        },
        "ShipmentTotalWeight": {
          "Weight": `${package_list.reduce((accumulator, pkg) => {
            return accumulator + pkg.weight;
          }, 0)}`,
          "UnitOfMeasurement": {
            "Code": `${isHk ? "KGS" : "LBS"}`,
          }
        },
        "ShipmentServiceOptions": {},
      }
    }
  }
  if (!!req.from.is_residential) reqBody.RateRequest.Shipment.ShipFrom.Address["ResidentialAddressIndicator"] = "1"
  if (!!req.to.is_residential) reqBody.RateRequest.Shipment.ShipTo.Address["ResidentialAddressIndicator"] = "1"

  if (req.signature_type != "") {
    reqBody.RateRequest.Shipment.ShipmentServiceOptions["DeliveryConfirmation"] = {
      "DCISType": `${req.signature_type}`,
    }
  }

  if (req.declared_val > 0) {
    reqBody.RateRequest.Shipment.Package["PackageServiceOptions"] = {
      "DeclaredValue": {
        "CurrencyCode": "HKD",
        "MonetaryValue": `${req.declared_val}`,
      }
    }
  }

  if (req.tax_and_duty?.pay_by == "shipper") {
    reqBody.RateRequest.Shipment.PaymentDetails.ShipmentCharge.push(
      {
        "Type": "02",
        "BillShipper": {
          "AccountNumber": credential.account_no
        }
      }
    )
  }

  if (!!req.is_direct_delivery_only) {
    reqBody.RateRequest.Shipment.ShipmentServiceOptions["DirectDeliveryOnlyIndicator"] = "1"
  }

  try {
    const resp = await client.rating(credential, reqBody)
    let rate = resp.data.RateResponse.RatedShipment;

    let totalCharges = rate.TotalCharges;
    let baseCharges = rate.BaseServiceCharge;
    let negotiatedCharges = rate.NegotiatedRateCharges;
    let transportation = rate.TransportationCharges;
    let billingWeight = rate.BillingWeight.Weight;
    let billingWeightUnit = rate.BillingWeight.UnitOfMeasurement.Code

    let itemizedCharges = rate.ItemizedCharges;
    itemizedCharges = Array.isArray(itemizedCharges || []) ? (itemizedCharges || []) : [];

    let items = []
    itemizedCharges.forEach((charge) => {
      items.push({
        "code": charge.Code,
        "item": SURCHARGE_CODE.has(charge.Code) ? SURCHARGE_CODE.get(charge.Code) : charge.Code,
        "currency": charge.CurrencyCode,
        "amount": charge.MonetaryValue,
      })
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
          "currency": totalCharges.CurrencyCode,
          "amount": totalCharges.MonetaryValue,
          "negotiatedAmount": -1,
          "negotiatedCurrency": "",
        },
        "base": {
          "currency": baseCharges.CurrencyCode,
          "amount": baseCharges.MonetaryValue,
          "negotiatedAmount": -1,
          "negotiatedCurrency": "",
        },
        "transportation": {
          "currency": transportation.CurrencyCode,
          "amount": transportation.MonetaryValue,
        },
        "items": items,
      },
      "billing": {
        "weight": billingWeight,
        "weightUnit": WEIGHT_UNITS.has(billingWeightUnit) ? WEIGHT_UNITS.get(billingWeightUnit) : billingWeightUnit,
      },
      rateAmount: totalCharges.MonetaryValue,
      rateCurrency: totalCharges.CurrencyCode,
      now: new Date(),
    }

    if (!!req.flag?.is_tint_required) {
      result["tint"] = await getServiceTint(credential, req)
    }

    if (negotiatedCharges != null && negotiatedCharges != undefined) {
      result.rate.total.negotiatedAmount = negotiatedCharges.TotalCharge?.MonetaryValue
      result.rate.total.negotiatedCurrency = negotiatedCharges.TotalCharge?.CurrencyCode
      result.rate.base.negotiatedAmount = negotiatedCharges.BaseServiceCharge?.MonetaryValue
      result.rate.base.negotiatedCurrency = negotiatedCharges.BaseServiceCharge?.CurrencyCode
      result.rateAmount = result.rate.total.negotiatedAmount
      result.rateCurrency = result.rate.total.negotiatedCurrency
    }

    return [result];
  } catch (err) {
    if (err.response?.status === 400) {
      throw err.response.headers?.apierrormsg
    }
    throw err
  }
}

async function submitOrder({ credential, order }) {
  const client = getClientByCredential(credential)

  let packageCode = SERVICE_PACKAGE.has(order.service) ? SERVICE_PACKAGE.get(order.service) : "02"; // default 02 package
  let isExport = order.shipper_country_a2 == "HK";

  const shipFromAddressLine = [order.shipper_addr, order.shipper_addr_2, order.shipper_street].filter(line => line);
  const shipToAddressLine = [order.receiver_addr, order.receiver_addr_2, order.receiver_street].filter(line => line);
  let shipper_phone_extension = order.shipper_phone_country_code || ""
  let receiver_phone_extension = order.receiver_phone_country_code || ""
  const credentialCompanyName = credential.display_name?.length > 35 ? credential.display_name.substring(0, 35) : credential.display_name
  if (!order.shipper_company_name || order.shipper_company_name == "") {
    if (isExport) order.shipper_company_name = credentialCompanyName
  }
  if (!order.receiver_company_name || order.receiver_company_name == "") {
    if (!isExport) order.receiver_company_name = credentialCompanyName
  }

  let shipFrom = {
    "Name": order.shipper_company_name,
    "AttentionName": order.shipper_name,
    "Phone": {
      "Number": shipper_phone_extension + order.shipper_phone_no
    },
    "Address": {
      "AddressLine": shipFromAddressLine,
      "City": order.shipper_city || order.shipper_country_a2,
      "StateProvinceCode": order.shipper_spcode,
      "PostalCode": order.shipper_postcode,
      "CountryCode": order.shipper_country_a2,
    },
    "EMailAddress": order.shipper_email,
  }
  if (!!order.shipper_is_residential) shipFrom.Address["ResidentialAddressIndicator"] = "1"

  let shipTo = {
    "Name": order.receiver_company_name,
    "AttentionName": order.receiver_name,
    "Phone": {
      "Number": receiver_phone_extension + order.receiver_phone_no
    },
    "Address": {
      "AddressLine": shipToAddressLine,
      "City": order.receiver_city,
      "StateProvinceCode": order.receiver_spcode,
      "PostalCode": order.receiver_postcode,
      "CountryCode": order.receiver_country_a2,
    },
    "EMailAddress": order.receiver_email,
  }
  if (!!order.receiver_is_residential) shipTo.Address["ResidentialAddressIndicator"] = "1"

  let shipper = { ...(isExport ? shipFrom : shipTo), "ShipperNumber": credential.account_no }

  let isHk = shipper.Address.CountryCode == "HK";
  let dimensionUnit = isHk ? "CM" : "IN";
  let weightUnit = isHk ? "KGS" : "LBS";

  let packages = []
  for (let pkg of order.packages) {
    for (let i = 0; i < pkg.quantity; i++) {
      packages.push({
        "Description": order.spec_good_desc,
        "Packaging": {
          "Code": `${packageCode}`,
        },
        "PackageWeight": {
          "UnitOfMeasurement": {
            "Code": `${weightUnit}`,
          },
          "Weight": `${pkg.weight}`,
        },
        "Dimensions": {
          "Length": `${pkg.length}`,
          "Width": `${pkg.width}`,
          "Height": `${pkg.height}`,
          "UnitOfMeasurement": {
            "Code": `${dimensionUnit}`,
          }
        },
        // "PackageServiceOptions": "" // TODO : declare amount
      })
    }
  }

  let req = {
    "ShipmentRequest": {
      "Shipment": {
        "ReferenceNumber": [
          {
            "Code": "01",
            "Value": (order.shipme_acct_no || "") + " - " + order.billing_weight,
          },
        ],
        "Description": order.spec_good_desc,
        "Shipper": shipper,
        "ShipFrom": shipFrom,
        "ShipTo": shipTo,
        "PaymentInformation": {
          "ShipmentCharge": [
            {
              "Type": "01",
              "BillShipper": {
                "AccountNumber": credential.account_no
              },
              "BillReceiver": null,
            }
          ]
        },
        "Service": { "Code": order.service },
        "Package": packages,
        "ItemizedChargesRequestedIndicator": "",
        "RatingMethodRequestedIndicator": "",
        "TaxInformationIndicator": "",
        "ShipmentRatingOptions": {
          "NegotiatedRatesIndicator": ""
        },
        "ShipmentServiceOptions": {},
      },
      "LabelSpecification": {
        "LabelImageFormat": {
          "Code": "PNG"
        },
      }
    }
  }

  if (!isExport) {
    req.ShipmentRequest.Shipment["ReturnService"] = {
      "Code": "9",
      "Description": "UPS Print Return Label (PRL)"
    }
  }

  if (order.shipper_ref_no) {
    req.ShipmentRequest.Shipment.ReferenceNumber.push({
      "Code": "02",
      "Value": order.shipper_ref_no,
    })
  }

  if (order.signature_type != "") {
    req.ShipmentRequest.Shipment.ShipmentServiceOptions["DeliveryConfirmation"] = {
      "DCISType": `${order.signature_type}`,
    }
  }

  if (order.declared_val_amt > 0) {
    req.ShipmentRequest.Shipment.Package["PackageServiceOptions"] = {
      "DeclaredValue": {
        "CurrencyCode": `${order.declared_val_ccy}`,
        "MonetaryValue": `${order.declared_val_amt}`,
      }
    }
  }

  if (!!order.is_direct_delivery_only) {
    req.ShipmentRequest.Shipment.ShipmentServiceOptions["DirectDeliveryOnlyIndicator"] = "1"
  }

  // Handle Tax & Duty
  const tnd_pay_by = order.tax_and_duty?.pay_by?.trim()
  let tnd_pay_by_acct = order.tax_and_duty?.pay_by_acct?.trim()
  let tnd_charge = {
    "Type": "02",
    "BillShipper": null,
    "BillReceiver": null,
    "BillThirdParty": null,
  }
  switch (tnd_pay_by) {
    case TND_PAY_BY.SHIPPER:
      tnd_charge.BillShipper = { "AccountNumber": credential.account_no }
      break;
    case TND_PAY_BY.CONSIGNEE:
      if (!!tnd_pay_by_acct && tnd_pay_by_acct != "") {
        tnd_charge.BillReceiver = {
          "AccountNumber": tnd_pay_by_acct,
          "Address": {
            "PostalCode": order.tax_and_duty?.consignee_postcode,
            "CountryCode": order.receiver_country_a2,
          }
        }
      } else {
        tnd_charge = null;
      }
      break;
    case TND_PAY_BY.THIRD_PARTY:
      tnd_charge.BillThirdParty = {
        "AccountNumber": tnd_pay_by_acct,
        "Address": {
          "PostalCode": order.tax_and_duty?.third_party_postcode,
          "CountryCode": order.tax_and_duty?.third_party_country_a2,
        }
      }
      break;
    default:
      tnd_charge = null;
      break;
  }
  if (!!tnd_charge) req.ShipmentRequest.Shipment.PaymentInformation.ShipmentCharge.push(tnd_charge)

  // Handle Commercial Invoice
  if (order.invoice?.type == "required") {
    let forms = req.ShipmentRequest.Shipment.ShipmentServiceOptions["InternationalForms"] || []
    forms.push({
      "FormType": "01",
      "InvoiceDate": moment(new Date()).format('YYYYMMDD'),
      "InvoiceNumber": order.invoice?.invoice_number,
      "ReasonForExport": order.invoice?.export_reason,
      "CurrencyCode": order.invoice?.ccy,
      "Product": order.invoice?.products?.map(product => {
        return {
          "Description": product.desc,
          "CommodityCode": product.hs_code,
          "Unit": {
            "Number": `${product.no_of_unit}`,
            "UnitOfMeasurement": {
              "Code": product.unit_measurement,
            },
            "Value": `${product.unit_value}`,
          },
          "OriginCountryCode": product.origin_country_a2,
        }
      }),
      "Contacts": {
        "SoldTo": {
          "Name": order.receiver_company_name,
          "AttentionName": order.receiver_name,
          "Phone": {
            "Number": order.receiver_phone_no
          },
          "Address": {
            "AddressLine": shipToAddressLine,
            "City": order.receiver_city,
            "StateProvinceCode": order.receiver_spcode,
            "PostalCode": order.receiver_postcode,
            "CountryCode": order.receiver_country_a2,
          }
        },
      },
    })

    req.ShipmentRequest.Shipment.ShipmentServiceOptions["InternationalForms"] = forms
  }

  const detail = (await strapi.entityService.findMany("api::shipment-order-detail.shipment-order-detail", { filters: { order_id: order.order_id }, limit: 1 }))[0] || {}
  await strapi.entityService.update("api::shipment-order-detail.shipment-order-detail", detail.id, {
    data: { vendor_req: req },
  })
  const trackNo = detail.vendor_resp?.ShipmentResponse?.ShipmentResults?.ShipmentIdentificationNumber
  await strapi.entityService.update("api::dao.shipment-order", order.id, {
    data: {
      track_no: trackNo,
      tracking_status: TRACKING_STATUS.PENDING_PICKUP.code,
      to_track_at: moment().add(TRACKING_STATUS.PENDING_PICKUP.track_after_mins, "minutes").valueOf(),
    }
  })

  await client.shipping(credential, req).then(async (resp) => {
    await strapi.entityService.update("api::shipment-order-detail.shipment-order-detail", detail.id, {
      data: { vendor_resp: resp.data },
    })

    await schedulePickup(credential, order.pickup, order, order.id, detail.id)
    await uploadCommercialInvoice(credential, order.invoice,
      detail.id, resp?.data?.ShipmentResponse?.ShipmentResults?.ShipmentIdentificationNumber,
      moment().format("YYYY-MM-DD-HH.mm.ss"),
      order.service == "96" ? "2" : "1",
    )
  }).catch(async (err) => {
    if (err.response?.status === 400) {
      await strapi.entityService.update("api::dao.shipment-order", order.id, {
        data: { status: "pending_submit" },
      })
      await strapi.entityService.update("api::shipment-order-detail.shipment-order-detail", detail.id, {
        data: { vendor_err: err.response.headers },
      })
      throw err.response.headers?.apierrormsg
    }
    throw err
  })
}

async function track({ credential, trackNo }): Promise<[TrackResult, ResultError]> {
  if (!credential || credential.partner != VENDOR.UPS) credential = await CredentialDAO.getCredentialByVendor(VENDOR.UPS)
  const client = getClientByCredential(credential)

  try {
    const resp = await client.track(credential, trackNo)
    const shipmentList = resp.data?.trackResponse?.shipment || []
    if (!shipmentList || shipmentList.length <= 0) {
      // handle invalid response from ups
      console.error("UPS response missing shipment", resp.data)
      return [null, { ...ERRORS.VENDOR_INVALID_RESP, meta: resp.data }]
    }

    // Handle UPS warnings
    const shipment = shipmentList[0]
    if (!!shipment.warnings && shipment.warnings.length > 0) {
      if (shipment.warnings[0].code == "TW0001") {
        // Tracking Information Not Found (may be invalid track number, or tracking is too far ago)
        return [null, { ...ERRORS.TRACKING_NOT_FOUND, meta: resp.data }]
      }
      console.error("UPS response shipment warnings", resp.data)
      return [null, { ...ERRORS.VENDOR_INVALID_RESP, meta: resp.data }]
    }

    if (!shipment?.package || shipment.package.length <= 0) {
      console.error("UPS response shipment missing package", resp.data)
      return [null, { ...ERRORS.VENDOR_INVALID_RESP, meta: resp.data }]
    }
    const tracking = shipment.package[0]
    const activityList = tracking.activity || []

    const latestStatus = tracking.activity[0].status
    const upsStatus = latestStatus?.type
    let status = TRACKING_STATUS.PROCESSING.code
    switch (upsStatus) {
      case UPS_TRACKING_STATUS.DELIVERED:
      case UPS_TRACKING_STATUS.DELIVERED_DESTINATION_CFS:
        status = TRACKING_STATUS.DELIVERED.code
        break
      case UPS_TRACKING_STATUS.RETURNED:
      case UPS_TRACKING_STATUS.BILLING_INFO_VOIDED:
        status = TRACKING_STATUS.RETURNED.code
        break
      case UPS_TRACKING_STATUS.BILLING_INFO_RECEIVED:
        status = TRACKING_STATUS.PENDING_PICKUP.code
        break
    }

    return [{
      trackNo: trackNo,
      status: status,
      description: latestStatus?.description,
      activityList: activityList.map(activity => {
        const dateTime = moment(activity.date + activity.time, "YYYYMMDDHHmmss");
        const address = activity.location?.address || {}
        const vendorStatus = activity.status || {}
        return {
          unixMillis: dateTime.valueOf(),
          description: vendorStatus.description,
          vendorStatus: vendorStatus,
          address: {
            city: address.city,
            spCode: address.stateProvince,
            countryA2: address.countryCode,
          },
        }
      }),
      packageCount: tracking.packageCount,
      raw: resp.data,
    }, null]
  } catch (err) {
    if (err.response?.status === 400) {
      // TODO: check if need to update order detail
      throw err.response.headers?.apierrormsg
    }
    throw err
  }
}

/* Internal Methods */

const getClientByCredential = (credential) => {
  switch (credential?.partner_version) {
    case 'v2_oauth':
      return upsOAuthClient
    default:
      return upsBasicClient
  }
}

const getServiceTint = async (credential, req: RatingReq): Promise<TintVO> => {
  const client = getClientByCredential(credential)
  let weight = new BigNumber(0)
  let packageCount = new BigNumber(0)
  req.package_list.forEach(pkg => {
    weight = weight.plus(new BigNumber(pkg.weight).times(pkg.quantity))
    packageCount = packageCount.plus(pkg.quantity)
  })

  const fromCity = req.from.country_a2 == "HK" ? "Kowloon Bay" : req.from.city
  const toCity = req.to.country_a2 == "HK" ? "Kowloon Bay" : req.to.city

  const reqBody = {
    "originCountryCode": req.from.country_a2,
    "originStateProvince": req.from.sp_code,
    "originCityName": fromCity,
    "originPostalCode": req.from.postal_code,
    "destinationCountryCode": req.to.country_a2,
    "destinationStateProvince": req.to.sp_code,
    "destinationCityName": toCity,
    "destinationPostalCode": req.to.postal_code,
    "weight": weight.toNumber(),
    "weightUnitOfMeasure": "KGS",
    "shipmentContentsValue": "10.5", // TODO: OMG
    "shipmentContentsCurrencyCode": "HKD",
    "billType": "03",
    "shipDate": moment().utcOffset("+08:00").format("YYYY-MM-DD"),
    "residentialIndicator": req.to.is_residential ? "01" : "02",
    "avvFlag": true,
    "numberOfPackages": packageCount.toNumber()
  }
  const resp = await client.tint(credential, reqBody);
  let tint = null
  for (const service of (resp?.data?.emsResponse?.services || [])) {
    if (service.serviceLevel == SERVICE_LEVEL.get(req.service)) {
      if (tint?.deliveryDate >= service.deliveryDate) continue
      tint = {
        daysFrom: service.businessTransitDays,
        daysTo: service.totalTransitDays,
        date: service.deliveryDate,
      }
    }
  }

  return tint
}

async function schedulePickup(credential, pickup, order, orderId, orderDetailId) {
  if (!credential || !pickup || !pickup?.is_needed) return
  const client = getClientByCredential(credential)

  let pickupCity = pickup.shipper_city || pickup.shipper_country_a2
  if (pickup.shipper_country_a2 == "HK") {
    pickupCity = pickup.shipper_country_a2
    pickup.shipper_spcode = null
  }

  let pickupCountry = countries[pickupCity.toUpperCase().trim()]
  pickupCity = pickupCountry ? pickupCountry.name : pickupCity
  const credentialCompanyName = credential.display_name?.length > 35 ? credential.display_name.substring(0, 35) : credential.display_name

  let req = {
    "PickupCreationRequest": {
      "RatePickupIndicator": "N",
      "Shipper": {
        "Account": {
          "AccountNumber": credential?.account_no,
          "AccountCountryCode": "HK"
        }
      },
      "PickupDateInfo": {
        "ReadyTime": pickup.ready_time,
        "CloseTime": pickup.close_time,
        "PickupDate": pickup.pickup_date,
      },
      "PickupAddress": {
        "CompanyName": cutString(pickup.company_name?.length > 0 ? pickup.company_name : credentialCompanyName, 27),
        "ContactName": cutString(order.shipper_name, 22),
        "AddressLine": cutString(pickup.address_line, 73),
        "City": pickupCity,
        "StateProvince": pickup.shipper_spcode || pickup.shipper_country_a2,
        "PostalCode": pickup.shipper_postcode,
        "CountryCode": pickup.shipper_country_a2,
        "ResidentialIndicator": pickup.is_residential ? "Y" : "N",
        "PickupPoint": pickup.pickup_point,
        "Phone": {
          "Number": pickup.phone_no,
          "Extension": pickup.phone_country_code
        }
      },
      "AlternateAddressIndicator": "Y",
      "PickupPiece": (pickup.pieces || []).map(piece => {
        return {
          "ServiceCode": piece.vendor_service.padStart(3, '0'),
          "Quantity": `${piece.quantity}`,
          "DestinationCountryCode": piece.receiver_country_a2,
          "ContainerCode": SERVICE_PACKAGE.has(piece.vendor_service) ? SERVICE_PACKAGE.get(piece.vendor_service) : "02",
        }
      }),
      "TotalWeight": {
        "Weight": `${pickup.total_weight}`,
        "UnitOfMeasurement": pickup.weight_unit,
      },
      "OverweightIndicator": pickup.is_overweight ? "Y" : "N",
      "PaymentMethod": "01",
      "SpecialInstruction": pickup.instructions,
    }
  }

  await strapi.entityService.update("api::shipment-order-detail.shipment-order-detail", orderDetailId, {
    data: { pickup_req: req },
  })

  await client.pickup(credential, req).then(async (resp) => {
    await strapi.entityService.update("api::shipment-order-detail.shipment-order-detail", orderDetailId, {
      data: { pickup_resp: resp.data },
    })
  }).catch(async (err) => {
    if (err.response?.status === 400) {
      await strapi.entityService.update("api::shipment-order-detail.shipment-order-detail", orderDetailId, {
        data: {
          pickup_err: {
            headers: err.response.headers,
            data: err.response.data,
          }
        },
      })
      throw err.response.headers?.apierrormsg
    }
    throw err
  })
}

function cutString(str, length) {
  if (str.length > length) {
    return str.slice(0, length)
  }
  return str
}

async function uploadCommercialInvoice(credential, invoice, orderDetailId, transactionId, shipmentDateTime, shipmentType) {
  if (!credential || !invoice || invoice.type != "self_upload" || !invoice.upload_file_id) return
  const client = getClientByCredential(credential)

  let fileB64 = await FileSvc.downloadFileB64ById(invoice.upload_file_id)
  let req = {
    "UPSSecurity": {
      "UsernameToken": {
        "Username": credential.username,
        "Password": credential.password,
      },
      "ServiceAccessToken": {
        "AccessLicenseNumber": credential.access_key,
      }
    },
    "UploadRequest": {
      "ShipperNumber": credential.account_no,
      "Request": {
        "TransactionReference": transactionId,
      },
      "UserCreatedForm": {
        "UserCreatedFormFileName": "CommercialInvoice.pdf",
        "UserCreatedFormFileFormat": "pdf",
        "UserCreatedFormDocumentType": "002", // commercial invoice
        "UserCreatedFormFile": fileB64,
      }
    }
  }

  await strapi.entityService.update("api::shipment-order-detail.shipment-order-detail", orderDetailId, {
    data: { invoice_req: { ...req, UploadRequest: { ...req.UploadRequest, UserCreatedForm: { ...req.UploadRequest.UserCreatedForm, UserCreatedFormFile: `{{sanitized, file id: ${invoice.upload_file_id}}}` } } } },
  })

  await client.uploadPaperlessDocument(credential, req).then(async (resp) => {
    if (resp.data?.Fault) {
      await strapi.entityService.update("api::shipment-order-detail.shipment-order-detail", orderDetailId, {
        data: {
          invoice_err: {
            headers: resp.headers,
            data: resp.data,
          }
        },
      })
    } else {
      await strapi.entityService.update("api::shipment-order-detail.shipment-order-detail", orderDetailId, {
        data: { invoice_resp: resp.data },
      })

      let documentId = resp.data?.UploadResponse?.FormsHistoryDocumentID?.DocumentID
      linkUploaded(credential, orderDetailId, transactionId, documentId, shipmentDateTime, shipmentType)
    }
  }).catch(async (err) => {
    if (err.response?.status === 400) {
      await strapi.entityService.update("api::shipment-order-detail.shipment-order-detail", orderDetailId, {
        data: {
          invoice_err: {
            headers: err.response.headers,
            data: err.response.data,
          }
        },
      })
      throw err.response.headers?.apierrormsg
    }
    throw err
  })
}

async function linkUploaded(credential, orderDetailId, transactionId, documentId, shipmentDateTime, shipmentType) {
  const client = getClientByCredential(credential)

  let req = {
    "UPSSecurity": {
      "UsernameToken": {
        "Username": credential.username,
        "Password": credential.password
      },
      "ServiceAccessToken": {
        "AccessLicenseNumber": credential.access_key
      }
    },
    "PushToImageRepositoryRequest": {
      "Request": {
        "TransactionReference": {
          "CustomerContext": transactionId
        }
      },
      "ShipperNumber": credential.account_no,
      "FormsHistoryDocumentID": {
        "DocumentID": documentId,
      },
      "ShipmentIdentifier": transactionId,
      "ShipmentDateAndTime": shipmentDateTime, // "2016-01-18-11.01.07"
      "ShipmentType": shipmentType, // "1",
      "TrackingNumber": transactionId
    }
  }

  await strapi.entityService.update("api::shipment-order-detail.shipment-order-detail", orderDetailId, {
    data: { invoice_linkage_req: req },
  })

  await client.paperlessPushImage(credential, req).then(async (resp) => {
    if (resp.data?.Fault) {
      await strapi.entityService.update("api::shipment-order-detail.shipment-order-detail", orderDetailId, {
        data: {
          invoice_linkage_err: {
            headers: resp.headers,
            data: resp.data,
          }
        },
      })
    } else {
      await strapi.entityService.update("api::shipment-order-detail.shipment-order-detail", orderDetailId, {
        data: { invoice_linkage_resp: resp.data },
      })
    }
  }).catch(async (err) => {
    if (err.response?.status === 400) {
      await strapi.entityService.update("api::shipment-order-detail.shipment-order-detail", orderDetailId, {
        data: {
          invoice_linkage_err: {
            headers: err.response.headers,
            data: err.response.data,
          }
        },
      })
      throw err.response.headers?.apierrormsg
    }
    throw err
  })
}

async function fetchFuelSurchargeList(): Promise<VendorFuelSurchargeVO[]> {
  const result = await axios.get("https://www.ups.com/assets/resources/fuel-surcharge/hk.json").then(resp => resp.data)
  let surchargeList: VendorFuelSurchargeVO[] = [];

  for (const surcharge of result["FuelSurchargeResponse"]["SurchargeHistory_en"]["RevenueSurchargeHistory"]) {
    const date = Number(surcharge["Field1"].replaceAll("/", ""));
    const percentage = (new BigNumber(surcharge["Field2"].replaceAll("%", ""))).dividedBy(new BigNumber(100)).toNumber();

    surchargeList.push({
      vendor: VENDOR.UPS,
      date: date,
      percentage: percentage,
      country_alpha_2: "HK"
    })
  }

  return surchargeList;
}

async function listChannel({ credential }): Promise<Channel[]> {
  return [];
}

function isSupported(req: RatingReq): boolean {
  return req.vendor == 'ups'
}