import axios from 'axios';
import moment from 'moment';
import { countries } from 'countries-list';

import { RatingReq } from "../../helpers/request";
import { DHL_SERVICE_CODE, PARTNER, PARTNER_VERSION, ResultError, SIGNATURE_TYPE, SOURCE_TYPE, VENDOR, ERRORS } from '../../helpers/constants';
import { CredentialRating, ShipmentOrderResult, TrackResult } from '../../helpers/model';
import PartnerRequestResponseDAO from '../../api/dao/services/PartnerRequestResponseDAO';
import uploader from '../../helpers/uploader';

const WEIGHT_UNITS = new Map<string, string>([
  ["metric", "KG"],
  ["imperial", "LBS"],
])

export default {
  async rating({ credential, req }: { credential: any, req: RatingReq }): Promise<CredentialRating> {
    const url = strapi.config.get('url.dhl.rating.v1_basic', '')
    const measureUnitService = await strapi.service('api::measure-unit.measure-unit')
    const isMetric = await measureUnitService.isMetric(req?.from?.country_a2)

    let valueAddedServices = []

    const signatureServiceCode = getSignatureServiceCode(req?.signature_type)
    if (!!signatureServiceCode) valueAddedServices.push({ serviceCode: signatureServiceCode })

    if (req?.duty_tax_payer == "shipper") {
      valueAddedServices.push({ serviceCode: DHL_SERVICE_CODE.DUTY_AND_TAX_PAID_BY_SHIPPER })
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
          "valueAddedServices": valueAddedServices,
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
      const resp = await post({ credential: credential, url: url, reqBody: reqBody })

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
  },
  async submitOrder({ credential, order }: { credential: any, order: any }): Promise<ShipmentOrderResult> {
    const url = strapi.config.get('url.dhl.base', '') + '/shipments'

    const measureUnitService = await strapi.service('api::measure-unit.measure-unit')
    const isMetric = await measureUnitService.isMetric(order?.shipper_country_a2)

    let shipper_phone_extension = order.shipper_phone_country_code || ""
    let receiver_phone_extension = order.receiver_phone_country_code || ""

    // Handle Address
    let shipperAddress = {
      cityName: order.shipper_city || order.shipper_country_a2,
      countryCode: order.shipper_country_a2,
      postalCode: !!order.shipper_postcode ? order.shipper_postcode : "0000",
    }
    const shipperAddressList = [order.shipper_addr, order.shipper_addr_2, order.shipper_street]
    shipperAddressList.filter(line => !!line).forEach((line, i) => {
      if (i == 0) shipperAddress["addressLine1"] = line
      if (i == 1) shipperAddress["addressLine2"] = line
      if (i == 2) shipperAddress["addressLine3"] = line
    });
    let shipperContact = { companyName: order.shipper_company_name, fullName: order.shipper_name }
    if (!!order.shipper_email) shipperContact["email"] = order.shipper_email
    if (!!order.shipper_phone_no) {
      const phone = `${shipper_phone_extension}${order.shipper_phone_no}`
      shipperContact["phone"] = phone
      shipperContact["mobilePhone"] = phone
    }

    let receiverAddress = {
      cityName: order.receiver_city || order.receiver_country_a2,
      countryCode: order.receiver_country_a2,
      postalCode: !!order.receiver_postcode ? order.receiver_postcode : "0000",
    }
    const receiverAddressList = [order.receiver_addr, order.receiver_addr_2, order.receiver_street]
    receiverAddressList.filter(line => !!line).forEach((line, i) => {
      if (i == 0) receiverAddress["addressLine1"] = line
      if (i == 1) receiverAddress["addressLine2"] = line
      if (i == 2) receiverAddress["addressLine3"] = line
    })
    let receiverContact = { companyName: order.receiver_company_name, fullName: order.receiver_name }
    if (!!order.receiver_email) receiverContact["email"] = order.receiver_email
    if (!!order.receiver_phone_no) {
      const phone = `${receiver_phone_extension}${order.receiver_phone_no}`
      receiverContact["phone"] = phone
      receiverContact["mobilePhone"] = phone
    }

    // Handle packages
    let packageList = []
    for (let pkg of order.packages) {
      for (let i = 0; i < pkg.quantity; i++) {
        packageList.push({ "weight": pkg.weight, "dimensions": { "length": pkg.length, "width": pkg.width, "height": pkg.height } })
      }
    }

    // Handle value added services
    let valueAddedServiceList = []

    // TODO: OMG confirm if shipper is residential
    if (!!order.receiver_is_residential) valueAddedServiceList.push({ serviceCode: DHL_SERVICE_CODE.RESIDENTIAL_DELIVERY })

    const signatureServiceCode = getSignatureServiceCode(order.signature_type)
    if (!!signatureServiceCode) valueAddedServiceList.push({ serviceCode: signatureServiceCode })

    // TODO: OMG handle duty and tax (consignee, shipper, assigned dhl account)
    // TODO: OMG handle commercial invoice
    // TODO: OMG declared value

    // Handle pickup
    let pickupReq: any = { "isRequested": false }
    if (!!order.pickup?.is_needed) {
      const pickup = order.pickup

      let pickupCity = pickup.shipper_city || pickup.shipper_country_a2
      if (pickup.shipper_country_a2 == "HK") {
        pickupCity = pickup.shipper_country_a2
        pickup.shipper_spcode = null
      }
      let pickupCountry = countries[pickupCity.toUpperCase().trim()]
      pickupCity = pickupCountry ? pickupCountry.name : pickupCity

      pickupReq = {
        "isRequested": true,
        "closeTime": pickup.close_time?.slice(0, 2) + ':' + pickup.close_time?.slice(2),
        "location": pickup.pickup_point,
        "specialInstructions": { "value": pickup.instructions },
        "pickupDetails": {
          "postalAddress": {
            "postalCode": pickup.shipper_postcode,
            "cityName": pickupCity,
            "countryCode": pickup.shipper_country_a2,
          },
          "contactInformation": {
            "phone": pickup.phone_country_code + pickup.phone_no,
            "companyName": cutString(pickup.company_name?.length > 0 ? pickup.company_name : credential.display_name, 100),
            "fullName": cutString(order.shipper_name, 22),
          },
        },
      }

      const addressLineList = splitStringByLength(pickup.address_line, 45)
      if (addressLineList.length >= 1) pickupReq.pickupDetails.postalAddress.addressLine1 = addressLineList[0]
      if (addressLineList.length >= 2) pickupReq.pickupDetails.postalAddress.addressLine2 = addressLineList[1]
      if (addressLineList.length >= 3) pickupReq.pickupDetails.postalAddress.addressLine3 = addressLineList[2]
    }

    // TODO: OMG track

    // TODO: OMG handle direct delivery

    const now = moment()
    const req = {
      "plannedShippingDateAndTime": now.add(10, 'minutes').format("YYYY-MM-DDTHH:mm:ss [GMT]Z"),
      "pickup": pickupReq,
      "productCode": order.service,
      "localProductCode": order.service,
      "getRateEstimates": false,
      "accounts": [{ "typeCode": "shipper", "number": credential.account_no }],
      "customerDetails": {
        "shipperDetails": {
          "postalAddress": shipperAddress,
          "contactInformation": shipperContact,
        },
        "receiverDetails": {
          "postalAddress": receiverAddress,
          "contactInformation": receiverContact,
        }
      },
      "valueAddedServices": valueAddedServiceList,
      "content": {
        "packages": packageList,
        "isCustomsDeclarable": true,
        "declaredValue": 120,
        "declaredValueCurrency": "USD",
        "exportDeclaration": {
          "lineItems": [
            {
              "number": 1,
              "description": "Harry Steward biography first edition",
              "price": 15,
              "quantity": {
                "value": 4,
                "unitOfMeasurement": "GM"
              },
              "commodityCodes": [
                {
                  "typeCode": "outbound",
                  "value": "84713000"
                },
                {
                  "typeCode": "inbound",
                  "value": "5109101110"
                }
              ],
              "exportReasonType": "permanent",
              "manufacturerCountry": "US",
              "exportControlClassificationNumber": "US123456789",
              "weight": {
                "netValue": 0.1,
                "grossValue": 0.7
              },
              "isTaxesPaid": true,
              "additionalInformation": [
                "450pages"
              ],
              "customerReferences": [
                {
                  "typeCode": "AFE",
                  "value": "1299210"
                }
              ],
              "customsDocuments": [
                {
                  "typeCode": "COO",
                  "value": "MyDHLAPI - LN#1-CUSDOC-001"
                }
              ]
            },
            {
              "number": 2,
              "description": "Andromeda Chapter 394 - Revenge of Brook",
              "price": 15,
              "quantity": {
                "value": 4,
                "unitOfMeasurement": "GM"
              },
              "commodityCodes": [
                {
                  "typeCode": "outbound",
                  "value": "6109100011"
                },
                {
                  "typeCode": "inbound",
                  "value": "5109101111"
                }
              ],
              "exportReasonType": "permanent",
              "manufacturerCountry": "US",
              "exportControlClassificationNumber": "US123456789",
              "weight": {
                "netValue": 0.1,
                "grossValue": 0.7
              },
              "isTaxesPaid": true,
              "additionalInformation": [
                "36pages"
              ],
              "customerReferences": [
                {
                  "typeCode": "AFE",
                  "value": "1299211"
                }
              ],
              "customsDocuments": [
                {
                  "typeCode": "COO",
                  "value": "MyDHLAPI - LN#1-CUSDOC-001"
                }
              ]
            }
          ],
          "invoice": {
            "number": "2667168671",
            "date": "2022-10-22",
            "instructions": [
              "Handle with care"
            ],
            "totalNetWeight": 0.4,
            "totalGrossWeight": 0.5,
            "customerReferences": [
              {
                "typeCode": "UCN",
                "value": "UCN-783974937"
              },
              {
                "typeCode": "CN",
                "value": "CUN-76498376498"
              },
              {
                "typeCode": "RMA",
                "value": "MyDHLAPI-TESTREF-001"
              }
            ],
            "termsOfPayment": "100 days",
            "indicativeCustomsValues": {
              "importCustomsDutyValue": 150.57,
              "importTaxesValue": 49.43
            }
          },
          "remarks": [{ "value": "Right side up only" }], // TODO: OMG confirm if we need this
          "recipientReference": "01291344", // TODO: OMG confirm if we need this
          "packageMarks": "Fragile glass bottle",
          "declarationNotes": [
            {
              "value": "up to three declaration notes"
            }
          ],
          "exportReference": "export reference",
          "exportReason": "export reason",
          "exportReasonType": "permanent",
          "shipmentType": "personal",
          "customsDocuments": [
            {
              "typeCode": "INV",
              "value": "MyDHLAPI - CUSDOC-001"
            }
          ]
        },
        "description": "Shipment",
        "USFilingTypeValue": "12345",
        "incoterm": "DAP",
        "unitOfMeasurement": isMetric ? "metric" : "imperial",
      },
      "outputImageProperties": {
        "printerDPI": 300,
        "encodingFormat": "pdf",
        "imageOptions": [
          {
            "typeCode": "invoice",
            "templateName": "COMMERCIAL_INVOICE_P_10",
            "isRequested": true,
            "invoiceType": "commercial",
            "languageCode": "eng",
            "languageCountryCode": "US"
          },
          {
            "typeCode": "waybillDoc",
            "templateName": "ARCH_8x4",
            "isRequested": true,
            "hideAccountNumber": false,
            "numberOfCopies": 1
          },
          {
            "typeCode": "label",
            "templateName": "ECOM26_84_001",
            "renderDHLLogo": true,
            "fitLabelsToA4": false
          }
        ],
        "splitTransportAndWaybillDocLabels": true,
        "allDocumentsInOneImage": false,
        "splitDocumentsByPages": false,
        "splitInvoiceAndReceipt": true,
        "receiptAndLabelsInOneImage": false
      },
      "getTransliteratedResponse": false,
      "estimatedDeliveryDate": {
        "isRequested": true,
        "typeCode": "QDDC"
      },
      "getAdditionalInformation": [
        {
          "typeCode": "pickupDetails",
          "isRequested": true
        }
      ],
    }

    // Send request to partner
    let partnerRequestResponseDO = await PartnerRequestResponseDAO.create({
      partner: PARTNER.DHL,
      partner_version: PARTNER_VERSION.DHL.V1_BASIC,
      url: url,
      request: req,
      response: null,
      source_type: SOURCE_TYPE.ORDER,
      source_id: order.order_id,
    })
    const result = await post({ credential: credential, url: url, reqBody: req })
    const successStatus = 201
    const respDocumentList = result?.data?.documents || []
    let data = result?.data
    if (respDocumentList.length > 0) {
      const documentList = await Promise.all(respDocumentList?.map(async (document) => {
        const uploadedFile = await uploader.uploadBase64Txt(document.content)
        return {
          type: document.typeCode?.toLowerCase(),
          format: document.imageFormat?.toLowerCase(),
          file: uploadedFile,
        }
      }))
      data = { ...data, documents: documentList }
    }
    partnerRequestResponseDO = await PartnerRequestResponseDAO.updateById({
      id: partnerRequestResponseDO.id, params: {
        response: result.status == successStatus ? {
          status: result?.status,
          headers: result?.headers,
          data: data,
        } : {
          status: result?.response?.status,
          headers: result?.response?.headers,
          data: result?.response?.data,
        }
      }
    })

    // Handle response
    const response = partnerRequestResponseDO.response
    if (response.status != successStatus) throw response // TODO: OMG handle error

    // TODO: OMG format result
    const resp = response.data
    const trackNo = resp?.shipmentTrackingNumber
    const prn = resp?.dispatchConfirmationNumber
    // const billingWeight = { value: 0, unit: 'KG' }
    // const negotiatedCharge = { amount: 0, currency: 'HKD' }

    return {
      orderId: order.order_id,
      trackNo: trackNo,
      prn: prn, // pickup request number

      // TODO: OMG TBC
      // billingWeight: billingWeight,
      // negotiatedCharge: negotiatedCharge,

      documentList: resp?.documents,
    }
  },
  async track({ credential, trackNo }): Promise<[TrackResult, ResultError]> {
    return [{ trackNo: '', status: '', description: '', packageCount: -1, activityList: [], raw: {} }, null]
    // TODO: OMG, cause don't know why not found in testnet

    const url = strapi.config.get('url.dhl.base', '') + '/tracking?shipmentTrackingNumber=' + encodeURI(trackNo) // TODO: consider batch tracking
    const result = await get({ credential, url })
    if (result.status != 200) throw result // TODO: OMG handle error

    const shipmentList = result.data?.shipments || []
    if (shipmentList.length <= 0) {
      // handle invalid response from ups
      console.error("UPS response missing shipment", result.data)
      return [null, { ...ERRORS.VENDOR_INVALID_RESP, meta: result.data }]
    }

    const shipment = shipmentList[0]
    const trackResult = {
      trackNo: shipment.shipmentTrackingNumber,
      status: '', // TODO: OMG
      description: shipment.description,
      packageCount: shipment.numberOfPieces,
      activityList: [],  // TODO: OMG
      raw: result.data // raw result from vendor
    }
    return [trackResult, null]
  },
}

/* Methods */

async function get({ credential, url }) {
  const config = { headers: await getHeaders(credential) }
  return axios.get(url, config)
}

async function post({ credential, url, reqBody }) {
  const config = { headers: await getHeaders(credential) }
  try {
    return await axios.post(url, reqBody, config)
  } catch (e) {
    console.log("OMG", JSON.stringify(e))
    return e
  }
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

function getSignatureServiceCode(signatureType: string) {
  switch (signatureType) {
    case SIGNATURE_TYPE.REQUIRED:
      return DHL_SERVICE_CODE.SIGNATURE
    case SIGNATURE_TYPE.ADULT_REQUIRED:
      return DHL_SERVICE_CODE.ADULT_SIGNATURE
    default:
      return null
  }
}

function splitStringByLength(str, length) {
  let result = []
  while (str.length > length) {
    result.push(str.slice(0, length))
    str = str.slice(length)
  }
  if (str.length > 0) result.push(str)
  return result
}

function cutString(str, length) {
  if (str.length > length) {
    return str.slice(0, length)
  }
  return str
}
