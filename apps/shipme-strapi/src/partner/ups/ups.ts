import axios from 'axios';
import moment from "moment";
import { countries } from 'countries-list';
import BigNumber from 'bignumber.js';
import fs from 'fs';
import path from 'path';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import bwipjs from 'bwip-js';

import upsBasicClient from "./basic.client";
import upsOAuthClient from "./oauth.client";
import commercialInvoice from "./commercial.invoice";

import { isAuthFailure } from '../../helpers/auth-error';
import { ORDER_STATUS, PARTNER, PARTNER_VERSION, TND_PAY_BY, TRACKING_STATUS, TRANSPORTATION_PAY_BY, UPS_COPY, UPS_TRACKING_STATUS, UPS_UNIT } from '../../helpers/constants';
import { RatingReq } from "../../helpers/request";
import { Channel, CredentialRating, LocationResult, LocationReq, PickupResult, ShipmentOrderResult, TrackResult } from '../../helpers/model';
import { isSuccessStatus, PickupHttpResponse, sendPickupRequest } from '../pickup-request';
import { VENDOR, ERRORS, ResultError } from '../../helpers/constants';
import FileSvc from '../../api/svc/services/FileSvc';
import { VendorFuelSurchargeVO, TintVO } from '../../models/vo';
import { delay, splitStringAtSpace } from '../../helpers/utils';
import { ShipmentOrderDetailDO, ShipmentOrderDO } from '../../api/dao/services/models';
import credentialDao from "../../api/dao/services/CredentialDAO"
import shipmentOrderDetailDao from '../../api/dao/services/shipment-order-detail-dao';
import shipmentOrderDao from '../../api/dao/services/shipment-order-dao';
import uploader from '../../helpers/uploader';
import measureUnitSvc from '../../api/svc/services/measure-unit-svc';

export const PACKAGE_TYPE = {
  PACKAGE: "02",
  PALLET: "30",
  LETTER: "01",
}

// Pickup API ContainerCode values differ from Shipping API Packaging codes
export const PICKUP_CONTAINER_CODE = {
  PACKAGE: "01",
  LETTER: "02",
  PALLET: "03",
}

export const SERVICE_CODE = {
  UPS_SAVER: "65",
  UPS_EXPEDITED: "08",
  UPS_EXPRESS: "07",
  UPS_WORLDWIDE_EXPRESS_FREIGHT: "96",
}

export const SERVICE_LEVEL = new Map<string, string>([
  ["65", "28"],
  ["08", "05"],
  ["07", "01"],
  ["96", "29"],
]);

const GLOBAL_TAX_INFORMATION_VALUE = {
  BUSINESS: "01",
  CONSUMER: "02",
}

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
  ["432", "ADDITIONAL HANDLING SEASONAL SURCHARGE"],
  ["434", "SURGE FEE COMMERCIAL"],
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
  ["573", "INTERNATIONAL PROCESSING FEE"],
  ["558", "DDU OVERSIZE"],
])

const WEIGHT_UNITS = new Map<string, string>([
  ["KGS", "KG"],
  ["LBS", "LBS"],
])


export default () => ({
  quote,
  submitOrder,
  voidShipment,
  uploadShipmentDocuments,
  schedulePickup,
  bookPickup,
  cancelPickup,
  track,
  fetchFuelSurchargeList,
  getServiceTint,

  handleCredential,

  listChannel,
  listLocation,
  isSupported,

  draftUpsCopy,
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

  let packageCode = getPackageType(req)

  const from = req.from
  const to = req.to

  let package_list = []
  req.package_list?.forEach(pkg => {
    if (!pkg.quantity || pkg.quantity <= 0) return
    package_list.push(...Array(pkg.quantity).fill({ weight: pkg.weight, length: pkg.length, width: pkg.width, height: pkg.height }))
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
              "Code": `${UPS_UNIT.CM}`,
            },
            "Length": `${pkg.length}`,
            "Width": `${pkg.width}`,
            "Height": `${pkg.height}`
          },
          "PackageWeight": {
            "UnitOfMeasurement": {
              "Code": `${UPS_UNIT.KG}`,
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
            "Code": `${UPS_UNIT.KG}`,
          }
        },
        "ShipmentServiceOptions": {},
      }
    }
  }
  if (!!req.from.is_residential) reqBody.RateRequest.Shipment.ShipFrom.Address["ResidentialAddressIndicator"] = "1"
  if (!!req.to.is_residential) reqBody.RateRequest.Shipment.ShipTo.Address["ResidentialAddressIndicator"] = "1"

  if (req.from.country_a2 != "HK") {
    reqBody.RateRequest.Shipment.ShipmentServiceOptions["ReturnService"] = { "Code": "9" }
  }

  if (["1", "2"].includes(req.signature_type)) {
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
    let itemMap = {}
    itemizedCharges.forEach((charge) => {
      itemMap[charge.Code] = true
      items.push({
        "code": charge.Code,
        "item": SURCHARGE_CODE.has(charge.Code) ? SURCHARGE_CODE.get(charge.Code) : charge.Code,
        "currency": charge.CurrencyCode,
        "amount": charge.MonetaryValue,
      })
    })
    if (req.to.country_a2 == "US") {
      const code = "573"
      if (!itemMap[code]) {
        items.push({
          "code": code,
          "item": SURCHARGE_CODE.get(code),
          "currency": "HKD",
          "amount": 20,
        })
      }
    }

    let result = {
      "credential": credential,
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
      try {
        result["tint"] = await getServiceTint(credential, req)
      } catch (e) {
        console.error("UPS TINT Error", e.response?.status, JSON.stringify(e.response?.data))
      }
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

async function voidShipment({ credential, order }) {
  const shipmentId = order?.track_no
  if (!shipmentId) throw new Error("Missing shipment id")
  try {
    const resp = await upsOAuthClient.voidShipment(credential, shipmentId)
    if (resp?.status && resp.status >= 300) throw new Error("UPS cancellation failed")
    return resp?.data
  } catch (err) {
    if (isAuthFailure(err)) throw err
    const message = err?.response?.headers?.apierrormsg
      || err?.response?.data?.response?.errors?.[0]?.message
      || err?.message
    throw new Error(message || "UPS cancellation failed")
  }
}

async function submitOrder({ credential, order }): Promise<ShipmentOrderResult> {
  const client = getClientByCredential(credential)

  let packageCode = getPackageType(order)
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

  // TODO: OMG set credential address (depends on isExport)
  let credentialAddress = credential.details?.address
  const isCredentialAddressShouldBeUsed = !!isExport && !!credentialAddress?.is_filled

  if (isCredentialAddressShouldBeUsed) { // only use credential address when export && credential address exists
    const meta = {
      "Name": credential.display_name,
      "Address": {
        "AddressLine": [credentialAddress.line_1, credentialAddress.line_2, credentialAddress.line_3].filter(line => line),
        "City": credentialAddress.city,
        "StateProvinceCode": credentialAddress.sp_code,
        "PostalCode": credentialAddress.postal_code,
        "CountryCode": credentialAddress.country_a2,
      },
    }

    if (isExport) {
      shipFrom = { ...shipFrom, ...meta }
    } else {
      shipTo = { ...shipTo, ...meta }
    }
  }

  let shipper = { ...(isExport ? shipFrom : shipTo), "ShipperNumber": credential.account_no }
  const isMetric = await measureUnitSvc.isMetric(order.shipper_country_a2)
  const globalTaxInformation = getGlobalTaxInformation(order.tax_and_duty?.business_indicator)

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
            "Code": `${UPS_UNIT.KG}`,
          },
          "Weight": `${pkg.weight}`,
        },
        "Dimensions": {
          "Length": `${pkg.length}`,
          "Width": `${pkg.width}`,
          "Height": `${pkg.height}`,
          "UnitOfMeasurement": {
            "Code": `${UPS_UNIT.CM}`,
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
        ...(globalTaxInformation ? { "GlobalTaxInformation": globalTaxInformation } : {}),
        "Shipper": shipper,
        "ShipFrom": shipFrom,
        "ShipTo": shipTo,
        "PaymentInformation": {
          "ShipmentCharge": []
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

  if (order.shipper_country_a2 != "HK") {
    req.ShipmentRequest.Shipment["ReturnService"] = { "Code": "9" }
  }

  if (["1", "2"].includes(order.signature_type)) {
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

  // Handle Transportation Charge
  const transportationCharge = {
    "Type": "01",
    "BillShipper": null,
    "BillReceiver": null,
    "BillThirdParty": null,
  }

  const transporationBillType = order.credential_rating?.transportation?.bill_type
  let transportationBill = credential.details?.transportation_bill || {}
  if (transporationBillType != transportationBill?.type || !isTransportationBillSupported(transportationBill, order)) {
    transportationBill = { type: TRANSPORTATION_PAY_BY.SHIPPER }
  }
  switch (transportationBill?.type) {
    case TRANSPORTATION_PAY_BY.THIRD_PARTY:
      transportationCharge.BillThirdParty = {
        "AccountNumber": credential.details?.transportation_bill?.account,
        "Address": {
          "CountryCode": transportationBill?.country_a2,
          "PostalCode": transportationBill?.postal_code,
        },
      }
      break;
    case TRANSPORTATION_PAY_BY.FREIGHT_COLLECT:
      transportationCharge.BillReceiver = {
        "AccountNumber": credential.details?.transportation_bill?.account,
        "Address": {
          "CountryCode": transportationBill?.country_a2,
          "PostalCode": transportationBill?.postal_code,
        },
      }
      break;
    default:
      // prepay by shipper
      transportationCharge.BillShipper = { "AccountNumber": credential.account_no }
      break;
  }
  req.ShipmentRequest.Shipment.PaymentInformation.ShipmentCharge.push(transportationCharge)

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
      if (!tnd_pay_by_acct || tnd_pay_by_acct == "") {
        tnd_charge = null;
        break;
      }

      if (transporationBillType == TRANSPORTATION_PAY_BY.SHIPPER) {
        tnd_charge.BillReceiver = {
          "AccountNumber": tnd_pay_by_acct,
          "Address": {
            "PostalCode": order.tax_and_duty?.consignee_postcode,
            "CountryCode": order.receiver_country_a2,
          }
        }
        break;
      }

      tnd_charge.BillThirdParty = {
        "AccountNumber": tnd_pay_by_acct,
        "Address": {
          "PostalCode": order.tax_and_duty?.consignee_postcode,
          "CountryCode": order.receiver_country_a2,
        }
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
  let forms = req.ShipmentRequest.Shipment.ShipmentServiceOptions["InternationalForms"] || []
  let invoiceDetails = {}
  if (isCredentialAddressShouldBeUsed && order.invoice?.type == "required") {
    // use credential address if export && credential address exists
    const file = await generateCommercialInvoice(order)
    await shipmentOrderDao.updateById({ id: order.id, data: { invoice: { ...order?.invoice || {}, upload_file_id: file.id } } })
    const { req, resp, documentId, err } = await uploadCommercialInvoice(credential, { upload_file_id: file.id })
    invoiceDetails = {
      invoice_req: req,
      invoice_resp: resp,
      invoice_err: err,
    }
    if (!err && documentId?.length >= 1) {
      forms.push({ "FormType": isExport ? "07" : "05", "UserCreatedForm": { "DocumentID": documentId[0] } })
    }
  } else if (order.invoice?.type == "required") {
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
  } else if (order.invoice?.type == "self_upload") {
    const { req, resp, documentId, err } = await uploadCommercialInvoice(credential, order.invoice)
    invoiceDetails = {
      invoice_req: req,
      invoice_resp: resp,
      invoice_err: err,
    }
    if (!err && documentId?.length >= 1) {
      forms.push({ "FormType": isExport ? "07" : "05", "UserCreatedForm": { "DocumentID": documentId[0] } })
    }
  } else {
    invoiceDetails = {
      invoice_req: null,
      invoice_resp: null,
      invoice_err: null,
    }
  }

  req.ShipmentRequest.Shipment.ShipmentServiceOptions["InternationalForms"] = forms

  let data = { vendor_req: req }
  if (["required", "self_upload"].includes(order.invoice?.type)) {
    data = { ...data, ...invoiceDetails }
  }

  let detail = await shipmentOrderDetailDao.update({ filter: { order_id: order.order_id }, data: data })
  try {
    const resp = await client.shipping(credential, req)
    detail = await shipmentOrderDetailDao.updateById({ id: detail.id, data: { vendor_resp: resp.data } })
    const trackNo = resp.data?.ShipmentResponse?.ShipmentResults?.ShipmentIdentificationNumber
    await shipmentOrderDao.updateById({
      id: order.id,
      data: {
        track_no: trackNo,
        tracking_status: TRACKING_STATUS.PENDING_PICKUP.code,
        to_track_at: moment().add(TRACKING_STATUS.PENDING_PICKUP.track_after_mins, "minutes").valueOf(),
      }
    })
    // the shipment already exists here, so a failed pickup is recorded on the order instead of failing it
    let pickup: PickupResult = null
    let pickupError: string = null
    try {
      pickup = await schedulePickup(credential, order.pickup, order, order.id, detail.id)
    } catch (e) {
      if (isAuthFailure(e)) throw e
      console.error("Failed to schedule pickup", e)
      pickupError = e?.message || `${e}`
    }

    const orderDO = await shipmentOrderDao.get({ filter: { id: order.id } })
    const documentList = await uploadShipmentDocuments({ order: orderDO, detail })

    await shipmentOrderDao.updateById({ id: orderDO.id, data: { document_list: documentList, additional: { ...order.additional, is_credential_address_used: isCredentialAddressShouldBeUsed } } })

    return {
      orderId: order.order_id,
      trackNo: trackNo,
      prn: pickup?.prn,
      pickup: pickup,
      pickupError: pickupError,

      documentList: documentList,
    }
  } catch (err) {
    if (err.response?.status === 400) {
      const vendorErr = err.response.headers
      await strapi.entityService.update("api::dao.shipment-order", order.id, {
        data: {
          status: ORDER_STATUS.PENDING_SUBMIT,
          display_err: { order: vendorErr?.apierrormsg || vendorErr?.body?.message || vendorErr?.message },
        },
      })
      detail = await shipmentOrderDetailDao.updateById({ id: detail.id, data: { vendor_err: vendorErr } })
      throw err.response.headers?.apierrormsg
    }
    throw err
  }
}

async function track({ credential, trackNo }): Promise<[TrackResult, ResultError]> {
  if (!credential || credential.partner != VENDOR.UPS) credential = await credentialDao.getCredentialByVendor(VENDOR.UPS)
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
        const dateTime = moment.tz(activity.date + activity.time, "YYYYMMDDHHmmss", "Asia/Hong_Kong");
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

export function getPackageType(order) {
  // if (order?.additional?.is_document) return PACKAGE_TYPE.LETTER
  if (order?.service == SERVICE_CODE.UPS_WORLDWIDE_EXPRESS_FREIGHT) return PACKAGE_TYPE.PALLET
  return PACKAGE_TYPE.PACKAGE
}

export function getPickupContainerCode(order) {
  if (order?.service == SERVICE_CODE.UPS_WORLDWIDE_EXPRESS_FREIGHT) return PICKUP_CONTAINER_CODE.PALLET
  return PICKUP_CONTAINER_CODE.PACKAGE
}

function getGlobalTaxInformation(businessIndicator) {
  if (businessIndicator == "b2b") {
    return {
      "ShipmentTypeValue": GLOBAL_TAX_INFORMATION_VALUE.BUSINESS,
      "ConsigneeTypeValue": GLOBAL_TAX_INFORMATION_VALUE.BUSINESS,
    }
  }

  if (businessIndicator == "b2c") {
    return {
      "ShipmentTypeValue": GLOBAL_TAX_INFORMATION_VALUE.BUSINESS,
      "ConsigneeTypeValue": GLOBAL_TAX_INFORMATION_VALUE.CONSUMER,
    }
  }

  return null
}


/* Internal Methods */

const isTransportationBillSupported = (transportationBill, order) => {
  if (transportationBill?.country_a2 != order.receiver_country_a2) return false
  if (!!transportationBill?.weight_till && transportationBill?.weight_till < order.billing_weight) return false
  if (!!transportationBill?.weight_from && transportationBill?.weight_from > order.billing_weight) return false
  return true
}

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

async function schedulePickup(credential, pickup, order, orderId, orderDetailId): Promise<PickupResult> {
  if (!credential || !pickup || !pickup?.is_needed) return
  const pickupCredentialId = credential.details?.pickup?.credential_id
  let pickupCredential = !!pickupCredentialId ? await credentialDao.getById({ id: pickupCredentialId }) : null
  if (!pickupCredential || !!pickupCredential.blocked) pickupCredential = credential  
  credential = pickupCredential

  return createPickup(credential, pickup, order, orderDetailId)
}

async function bookPickup({ credential, order }): Promise<PickupResult> {
  const detail = await shipmentOrderDetailDao.get({ filter: { order_id: order.order_id } })
  return createPickup(credential, order.pickup, order, detail?.id)
}

async function cancelPickup({ credential, order, booking }): Promise<void> {
  if (credential?.partner_version != PARTNER_VERSION.UPS.V2_OAUTH) throw new Error("Cancelling a UPS pickup needs a UPS OAuth credential")
  if (!booking?.prn) throw new Error("UPS pickup request number (PRN) is missing, cannot cancel")

  const resp = await sendPickupRequest({
    partner: PARTNER.UPS,
    partnerVersion: credential.partner_version,
    method: "DELETE",
    url: upsOAuthClient.cancelPickupUrl(),
    body: { Prn: booking.prn },
    orderId: order.order_id,
    send: () => upsOAuthClient.cancelPickup(credential, booking.prn),
  })
  if (!isSuccessStatus(resp.status)) throw new Error(getUpsPickupErrorMessage(resp))
}

function getUpsPickupErrorMessage(resp: PickupHttpResponse) {
  const message = resp?.headers?.apierrormsg
    || (resp?.data?.response?.errors || []).map((e: any) => e?.message || e?.code).filter(Boolean).join(", ")
  return message || `UPS pickup request failed (HTTP ${resp?.status})`
}

async function createPickup(credential, pickup, order, orderDetailId): Promise<PickupResult> {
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
          "ContainerCode": getPickupContainerCode(order)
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

  const resp = await sendPickupRequest({
    partner: PARTNER.UPS,
    partnerVersion: credential.partner_version,
    method: "POST",
    url: client.pickupUrl(),
    body: req,
    orderId: order.order_id,
    send: () => client.pickup(credential, req),
  })

  const prn = resp.data?.PickupCreationResponse?.PRN
  if (!isSuccessStatus(resp.status) || !prn) {
    await strapi.entityService.update("api::shipment-order-detail.shipment-order-detail", orderDetailId, {
      data: { pickup_err: { headers: resp.headers, data: resp.data } },
    })
    throw new Error(getUpsPickupErrorMessage(resp))
  }

  await strapi.entityService.update("api::shipment-order-detail.shipment-order-detail", orderDetailId, {
    data: { pickup_resp: resp.data, pickup_err: null },
  })
  return { prn: prn }
}

function cutString(str, length) {
  if (str.length > length) {
    return str.slice(0, length)
  }
  return str
}

async function uploadCommercialInvoice(credential, invoice) {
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
        "TransactionReference": {},
      },
      "UserCreatedForm": {
        "UserCreatedFormFileName": "CommercialInvoice.pdf",
        "UserCreatedFormFileFormat": "pdf",
        "UserCreatedFormDocumentType": "002", // commercial invoice
        "UserCreatedFormFile": fileB64,
      }
    }
  }

  const saveReq = { ...req, UploadRequest: { ...req.UploadRequest, UserCreatedForm: { ...req.UploadRequest.UserCreatedForm, UserCreatedFormFile: `{{sanitized, file id: ${invoice.upload_file_id}}}` } } }
  try {
    const resp = await client.uploadPaperlessDocument(credential, req)
    const documentId = resp.data?.UploadResponse?.FormsHistoryDocumentID?.DocumentID
    return {
      req: saveReq,
      resp: resp.data,
      documentId: Array.isArray(documentId) ? documentId : [documentId],
    }
  } catch (err) {
    if (err.response?.status === 400) {
      err = {
        headers: err.response.headers,
        data: err.response.data,
      }
    }

    return {
      req: saveReq,
      err: err,
    }
  }
}

async function fetchFuelSurchargeList(): Promise<VendorFuelSurchargeVO[]> {
  const result = await axios.get("https://assets.ups.com/adobe/assets/urn:aaid:aem:81ede7e7-aec9-4289-9c7e-4b82c36ac8a7/original/as/hk.json").then(resp => resp.data)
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

function handleCredential(params: { credential: any }): Promise<void> {
  return;
}

async function listChannel({ credential }): Promise<Channel[]> {
  return [];
}

async function listLocation({ location }: { location: LocationReq }): Promise<LocationResult[]> {
  throw new Error("UPS list location not yet supported");
}

function isSupported(req: RatingReq): boolean {
  return req.vendor == 'ups'
}

async function uploadShipmentDocuments({ order, detail }: { order: any, detail?: ShipmentOrderDetailDO }) {
  if (!detail?.vendor_resp) {
    detail = await shipmentOrderDetailDao.get({ filter: { order_id: order.order_id } })
  }
  const existing = order?.document_list || []
  const result = detail?.vendor_resp?.ShipmentResponse?.ShipmentResults
  if (!result) return existing

  const needLabel = !hasUploadedFile(existing, 'label') && upsPackagesHaveLabel(result)
  const needInvoice = !hasUploadedFile(existing, 'invoice') && !!result?.Form?.Image?.GraphicImage
  const needCopy = !hasUploadedFile(existing, 'copy')
  if (!needLabel && !needInvoice && !needCopy) return existing

  const kept = existing.filter((document) => {
    if (needLabel && document?.type === 'label') return false
    if (needInvoice && document?.type === 'invoice') return false
    if (needCopy && document?.type === 'copy') return false
    return true
  })
  const labelList = needLabel ? await draftUpsAwbLabelList({ order, details: detail }) : []
  const invoiceList = needInvoice ? await draftUpsInvoice({ order, details: detail }) : []
  const copyList = needCopy ? [await draftUpsCopy({ order, details: detail })] : []
  return [...kept, ...labelList, ...invoiceList, ...copyList]
}

function upsPackagesHaveLabel(result) {
  let packages = result?.PackageResults || []
  packages = Array.isArray(packages) ? packages : [packages]
  return packages.some((pkg) => !!pkg?.ShippingLabel?.GraphicImage)
}

function hasUploadedFile(documentList, type) {
  return (documentList || []).some((document) => document?.type === type && document?.file?.id)
}

async function draftUpsInvoice(params: { order: ShipmentOrderDO, details: ShipmentOrderDetailDO }) {
  const { order, details } = params;
  const result = details?.vendor_resp?.ShipmentResponse?.ShipmentResults

  const base64 = result?.Form?.Image?.GraphicImage
  if (!!base64) {
    const uploadedFile = await uploader.uploadBase64Txt(base64)
    return [{ type: 'invoice', format: 'pdf', file: uploadedFile }]
  }

  return []
}

async function draftUpsAwbLabelList(params: { order: ShipmentOrderDO, details: ShipmentOrderDetailDO }) {
  const { order, details } = params;
  const result = details?.vendor_resp?.ShipmentResponse?.ShipmentResults

  let packages = result?.PackageResults || []
  packages = Array.isArray(packages) ? packages : [packages];

  let documentList = []
  for (let i = 0; i < packages.length; i++) {
    const result = packages[i];
    const awbImageBase64 = result?.ShippingLabel?.GraphicImage
    if (!!awbImageBase64) {
      const uploadedFile = await uploader.uploadBase64Txt(awbImageBase64)
      documentList.push({ type: 'label', format: 'png', file: uploadedFile })
    }
  }

  return documentList
}

async function draftUpsCopy(params: { order: ShipmentOrderDO, details: ShipmentOrderDetailDO }) {
  const { order, details } = params;

  const service = UPS_COPY.services[order.service] || {}
  const billingWeight = order?.billing_weight

  const shipment = details?.vendor_req?.ShipmentRequest?.Shipment
  const shipperNumber = shipment?.Shipper?.ShipperNumber

  const shipFrom = shipment?.ShipFrom
  const fromAddress = shipFrom?.Address
  const fromAddressLine = fromAddress?.AddressLine
  const isFromHk = fromAddress.CountryCode.toUpperCase() == "HK"

  const fromCountry = isFromHk ? "HONG KONG SAR, CHINA" : countries[fromAddress.CountryCode]?.name

  const shipTo = shipment?.ShipTo
  const toAddress = shipTo?.Address
  const toAddressLine = toAddress?.AddressLine
  const isToHk = toAddress.CountryCode === "HK"
  const toCountry = isToHk ? "HONG KONG SAR, CHINA" : countries[toAddress.CountryCode]?.name
  const toTop = (3 - toAddressLine.length) * 10

  const results = details?.vendor_resp?.ShipmentResponse?.ShipmentResults
  const pkgResults = Array.isArray(results.PackageResults) ? results.PackageResults : [results.PackageResults]

  var isTrackingNumberMatch = false
  const trackingNumberList = pkgResults.map((pkg, i) => {
    if (pkg.TrackingNumber == results.ShipmentIdentificationNumber) {
      isTrackingNumberMatch = true
      return null
    }
    const index = isTrackingNumberMatch ? i : i + 1
    return `${index}.${pkg.TrackingNumber}`
  }).join(" ")

  const barcode = await generateBarcode(results.ShipmentIdentificationNumber);
  const collectionDate = moment(new Date()).format('DD/MMM/YYYY').toUpperCase()

  /* Write PDF */

  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([400, 600]);
  const { width, height } = page.getSize();
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const lineHeight = 7;

  // Draw the image on the entire page
  const imagePath = path.resolve('./public/pdf-bg.png');
  const imageBytes = fs.readFileSync(imagePath);
  const image = await pdfDoc.embedPng(new Uint8Array(imageBytes));
  page.drawImage(image, { x: 10, y: 10, width: width - 25, height: height - 25 });

  // shipment
  page.drawText(service?.display?.toUpperCase(), { x: 155, y: height - 55, size: 6, font: fontBold });
  page.drawText(service?.symbol?.toUpperCase(), { x: 240, y: height - 57, size: 9, font: fontBold });

  // ship from
  if (isFromHk) page.drawText(shipperNumber, { x: 77, y: height - 54, size: 6 });
  page.drawText(shipFrom.AttentionName, { x: 40, y: height - 73, size: 6 });
  page.drawText(shipFrom.Name, { x: 17, y: height - 82.5, size: 6 });
  page.drawText(shipFrom.Phone.Number, { x: 37.5, y: height - 92, size: 6 });
  if (fromAddressLine.length >= 1) page.drawText(fromAddressLine[0], { x: 17, y: height - 101.5, size: 6 });
  if (fromAddressLine.length >= 2) page.drawText(fromAddressLine[1], { x: 17, y: height - 101.5 - lineHeight, size: 6 });
  if (fromAddressLine.length >= 3) page.drawText(fromAddressLine[2], { x: 17, y: height - 101.5 - lineHeight * 2, size: 6 });
  const fromPostalCodeOrCity = fromAddress.PostalCode?.replaceAll("0", "") ? fromAddress.PostalCode : fromAddress.City
  page.drawText(fromPostalCodeOrCity, { x: 17, y: height - 101.5 - fromAddressLine.length * lineHeight, size: 6 });
  page.drawText(fromCountry, { x: 17, y: height - 101.5 - (fromAddressLine.length + 1) * lineHeight, size: 6, font: fontBold });
  page.drawText(fromAddress.CountryCode, { x: 17, y: height - 101.5 - (fromAddressLine.length + 2) * lineHeight, size: 6, font: fontBold });

  // ship to
  if (!isFromHk) page.drawText(shipperNumber, { x: 77, y: height - 161.5, size: 6 });
  page.drawText(shipTo.AttentionName, { x: 40, y: height - 180.5, size: 6 });
  page.drawText(shipTo.Name, { x: 17, y: height - 190, size: 6 });
  page.drawText(shipTo.Phone.Number, { x: 37.5, y: height - 199.5, size: 6 });
  if (toAddressLine.length >= 1) page.drawText(toAddressLine[0], { x: 17, y: height - 209, size: 6 });
  if (toAddressLine.length >= 2) page.drawText(toAddressLine[1], { x: 17, y: height - 209 - lineHeight, size: 6 });
  if (toAddressLine.length >= 3) page.drawText(toAddressLine[2], { x: 17, y: height - 209 - lineHeight * 2, size: 6 });
  const toPostalCodeOrCity = toAddress.PostalCode?.replaceAll("0", "") ? toAddress.PostalCode : toAddress.City
  page.drawText(toPostalCodeOrCity, { x: 17, y: height - 209 - toAddressLine.length * lineHeight, size: 6 });
  page.drawText(toCountry, { x: 17, y: height - 209 - (toAddressLine.length + 1) * lineHeight, size: 6, font: fontBold });
  page.drawText(toAddress.CountryCode, { x: 17, y: height - 209 - (toAddressLine.length + 2) * lineHeight, size: 6, font: fontBold });

  // shipment info
  page.drawText(`${shipment.Package.length}`, { x: 205, y: height - 82.5, size: 6 });
  page.drawText("0", { x: 205, y: height - 93, size: 6 });
  const actualWeight = shipment.Package.reduce((sum, pkg) => { return BigNumber.sum(sum, pkg.PackageWeight.Weight) }, new BigNumber(0)).toFixed(1)
  page.drawText(`${actualWeight}`, { x: 203, y: height - 103, size: 6 });
  page.drawText(billingWeight.toFixed(1), { x: 203, y: height - 113, size: 6 });

  splitStringAtSpace(shipment.Description, 40).forEach((line, i) => { page.drawText(line, { x: 156, y: height - 143 - i * lineHeight, size: 6 }) });
  page.drawText("No", { x: 187, y: height - 200, size: 6 });
  page.drawText(`${(order.shipme_acct_no || "") + " - " + order.billing_weight}`, { x: 189, y: height - 209, size: 6 });
  page.drawText(`${order.shipper_ref_no}`, { x: 189, y: height - 223, size: 6 });

  // tracking
  page.drawText(`${pkgResults[0].TrackingNumber}`, { x: 265, y: height - 59, size: 6 });
  page.drawText(`${results.ShipmentIdentificationNumber}`, { x: 265, y: height - 83, size: 6 });

  // special instruction
  const specialInstructionList = ["[X] Package"]
  const signatureType = shipment?.ShipmentServiceOptions?.DeliveryConfirmation?.DCISType
  if (signatureType && signatureType == "1") specialInstructionList.push("[X] Signature Required");
  if (signatureType && signatureType == "2") specialInstructionList.push("[X] Adult Signature Required");
  if (!!order?.is_direct_delivery_only) specialInstructionList.push("[X] Direct Delivery Only");
  specialInstructionList.forEach((instruction, i) => { page.drawText(instruction, { x: 264, y: height - 105 - i * lineHeight, size: 6 }) });

  // payment of charges
  const charges = shipment?.PaymentInformation?.ShipmentCharge || []
  let dutyAndTaxPaidByType = "Receiver"
  let dutyAndTaxPaidBy = ""
  let transportationPaidByType = "Shipper"
  let transportationPaidBy = shipperNumber
  for (let charge of charges) {
    if (charge.Type == "02") {
      if (charge.BillReceiver) {
        dutyAndTaxPaidByType = "Receiver"
        dutyAndTaxPaidBy = charge.BillReceiver.AccountNumber
      } else if (charge.BillThirdParty) {
        dutyAndTaxPaidByType = "Third Party"
        dutyAndTaxPaidBy = charge.BillThirdParty.AccountNumber
      } else {
        dutyAndTaxPaidByType = "Shipper"
        dutyAndTaxPaidBy = shipperNumber
      }
    } else if (charge.Type == "01") {
      if (charge.BillReceiver) {
        transportationPaidByType = "Receiver"
        transportationPaidBy = charge.BillReceiver.AccountNumber
      } else if (charge.BillThirdParty) {
        transportationPaidByType = "Third Party"
        transportationPaidBy = charge.BillThirdParty?.AccountNumber
      }
    }
  }
  page.drawText(`[X] Bill Transportation to ${transportationPaidByType} ${transportationPaidBy}`, { x: 264, y: height - 220, size: 5 })
  page.drawText(`[X] Bill Duty and Tax to ${dutyAndTaxPaidByType} ${dutyAndTaxPaidBy}`, { x: 264, y: height - 220 - lineHeight, size: 5 })

  // bottom
  splitStringAtSpace(trackingNumberList, 75).forEach((line, i) => {
    page.drawText(line, { x: 17, y: height - 397 - lineHeight * i, size: 6 })
  })
  page.drawText(collectionDate, { x: 57, y: height - 587, size: 6 })

  const barcodeImage = await pdfDoc.embedPng(new Uint8Array(barcode));
  const barcodeImageWidth = barcodeImage.width;
  const barcodeImageHeight = barcodeImage.height;
  page.drawImage(barcodeImage, { x: 260, y: height - barcodeImageHeight - 350, width: barcodeImageWidth * 0.6, height: barcodeImageHeight * 0.6 });
  page.drawText(results.ShipmentIdentificationNumber, { x: 290, y: height - barcodeImageHeight - 356, size: 6 })

  // Save PDF
  const pdfBytes = await pdfDoc.save();
  const pdfBase64 = Buffer.from(pdfBytes).toString('base64');

  const uploadedFile = await uploader.uploadBase64Txt(pdfBase64)
  return {
    type: 'copy',
    format: 'pdf',
    file: uploadedFile,
  }
}

async function generateBarcode(text): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    bwipjs.toBuffer({
      bcid: 'code128',       // 條形碼類型
      text: text,            // 條形碼內容
      scale: 0.5,              // 縮放比例
      height: 20,            // 條形碼高度
      includetext: false,     // 不包含文本
      textxalign: 'center',  // 文本水平對齊
    }, (err, png) => {
      if (err) {
        reject(err);
      } else {
        resolve(png);
      }
    });
  });
};

async function generateCommercialInvoice(order) {
  return commercialInvoice.generateCommercialInvoice(order)
}
