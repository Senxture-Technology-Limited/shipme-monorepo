import axios from 'axios';
import moment from 'moment';
const qs = require('qs');

import { RatingReq } from "../../helpers/request";
import { FEDEX, SIGNATURE_TYPE } from '../../helpers/constants';
import { CredentialRating, ShipmentOrderResult } from '../../helpers/model';
import credential from '../../api/admin/controllers/credential';

const WEIGHT_UNITS = new Map<string, string>([
  ["metric", "KG"],
  ["imperial", "LBS"],
])

class FedexOAuthClient {
  baseClient: BaseClient;
  ratingClient: RatingClient;
  shipmentClient: ShipmentClient;

  constructor() {
    this.baseClient = new BaseClient()
    this.ratingClient = new RatingClient({ baseClient: this.baseClient });
    this.shipmentClient = new ShipmentClient({ baseClient: this.baseClient });
  }

  async rate(params: { credential: any, req: RatingReq }): Promise<CredentialRating[]> {
    return this.ratingClient.rate({ credential: params.credential, req: params.req })
  }

  async ship({ credential, order }: { credential: any, order: any }): Promise<ShipmentOrderResult> {
    return this.shipmentClient.ship({ credential: credential, order: order })
  }
}

export default new FedexOAuthClient();

class RatingClient {
  baseClient: BaseClient;

  constructor(params: { baseClient: BaseClient }) {
    this.baseClient = params.baseClient;
  }

  async rate(params: { credential: any, req: RatingReq }): Promise<CredentialRating[]> {
    const { credential, req } = params;

    const from = req.from
    const to = req.to

    const measureUnitService = await strapi.service('api::measure-unit.measure-unit')
    const isMetric = await measureUnitService.isMetric(req.from.country_a2)
    const weightUnit = isMetric ? 'KG' : 'LB'
    const dimensionUnit = isMetric ? 'CM' : 'IN'

    let specialServiceTypes = []
    let package_list = []
    let commodity_list = []

    // Handle packages
    for (const pkg of req.package_list) {
      for (let i = 0; i < pkg.quantity; i++) {
        package_list.push({
          weight: { value: pkg.weight, units: weightUnit },
          dimensions: { length: pkg.length, width: pkg.width, height: pkg.height, units: dimensionUnit }, // did not work with this for FedEx testnet
        })
      }

      commodity_list.push({
        description: 'Package',
        quantity: pkg.quantity,
        quantityUnits: "PCS",
        weight: {
          units: weightUnit,
          value: pkg.weight,
        },
        customsValue: { // TODO: OMG TBC
          amount: 100,
          currency: "HKD"
        },
      })
    }

    // Handle signature
    if (req.signature_type == SIGNATURE_TYPE.REQUIRED) {
      specialServiceTypes.push("SIGNATURE_OPTION")
    } else if (req.signature_type == SIGNATURE_TYPE.ADULT_REQUIRED) {
      specialServiceTypes.push("ADULT_SIGNATURE_REQUIRED")
    }

    // Build request body
    let reqBody = {
      "accountNumber": {
        "value": credential.account_no
      },
      "requestedShipment": {
        "shipper": {
          "address": {
            "countryCode": from.country_a2,
            "postalCode": from.postal_code,
          }
        },
        "recipient": {
          "address": {
            "countryCode": to.country_a2,
            "postalCode": to.postal_code,
          }
        },
        "shipDateStamp": moment().add(1, "days").format('YYYY-MM-DD'),
        "pickupType": "USE_SCHEDULED_PICKUP",
        "serviceType": req.service,
        "rateRequestType": [
          FEDEX.RATE_REQUEST_TYPE.OFFICIAL,
          FEDEX.RATE_REQUEST_TYPE.ACCT_DISCOUNT,
        ],
        "shipmentSpecialServices": {
          "specialServiceTypes": specialServiceTypes,
        },
        "customsClearanceDetail": {
          "dutiesPayment": { // TODO: OMG
            "paymentType": "SENDER", // TODO: OMG
            "payor": { // TODO: OMG
              "responsibleParty": null
            }
          },
          "commodities": commodity_list,
        },
        "requestedPackageLineItems": package_list,
      }
    }

    try {
      const resp = await this.baseClient.post({ credential: credential, path: "/rate/v1/rates/quotes", reqBody: reqBody });
      const dataList = resp.data?.output?.rateReplyDetails || []
      const data = dataList.length > 0 ? dataList[0] : {}

      const rateMap = (data.ratedShipmentDetails || []).reduce((m, rate) => { m[rate.rateType] = rate; return m }, {})
      const listRate = rateMap['LIST'] || {}
      const accountRate = rateMap['ACCOUNT'] || {}
      const billingWeight = listRate.shipmentRateDetail?.totalBillingWeight?.value
      const billingWeightUnit = listRate.shipmentRateDetail?.totalBillingWeight?.units

      let items = [];
      (listRate.shipmentRateDetail?.surCharges || []).forEach((charge) => {
        items.push({
          code: charge.type,
          item: charge.description,
          currency: listRate.currency,
          amount: charge.amount,
        })
      });
      (listRate.ancillaryFeesAndTaxes || []).forEach((feeAndTax) => {
        items.push({
          code: feeAndTax.type,
          item: feeAndTax.description,
          currency: listRate.currency,
          amount: feeAndTax.amount,
        })
      })

      let result = {
        credential: {
          id: credential.id,
          partner: credential.partner,
          partner_version: credential.partner_version,
          display_name: credential.display_name,
          account_no: credential.account_no,

          channel: null,
        },
        rate: {
          total: {
            amount: listRate.totalNetChargeWithDutiesAndTaxes,
            currency: listRate.currency,
            negotiatedAmount: accountRate.totalNetChargeWithDutiesAndTaxes,
            negotiatedCurrency: accountRate.currency,
          },
          base: {
            amount: listRate.totalBaseCharge,
            currency: listRate.currency,
            negotiatedAmount: accountRate.totalBaseCharge,
            negotiatedCurrency: accountRate.currency,
          },
          items: items,
        },
        billing: {
          weight: billingWeight,
          weightUnit: WEIGHT_UNITS.has(billingWeightUnit) ? WEIGHT_UNITS.get(billingWeightUnit) : billingWeightUnit,
        },
        rateAmount: accountRate.totalNetCharge,
        rateCurrency: accountRate.currency,
        now: new Date(),
      }

      // TODO: OMG, handle duty and tax
      // TODO: OMG, handle direct delivery only
      // TODO: OMG, handle residential
      // TODO: OMG, handle declared value
      // TODO: OMG, handle more than 1 package not working
      return [result];
    } catch (e) {
      // TODO: OMG handle error
      throw e
    }
  }
}

class ShipmentClient {
  baseClient: BaseClient;

  constructor(params: { baseClient: BaseClient }) {
    this.baseClient = params.baseClient;
  }

  async ship({ credential, order }: { credential: any, order: any }): Promise<ShipmentOrderResult> {
    let req = this.getDefaultReq()

    // TODO: OMG unit measurement: metric (KG/CM) vs imperial (LB/IN)

    await this.addAddressToReq({ credential, order, req })
    await this.addPackagesToReq({ credential, order, req })
    await this.addCommercialInvoiceToReq({ credential, order, req })
    await this.addSignatureToReq({ credential, order, req })
    await this.addTaxAndDutyToReq({ credential, order, req })
    // TODO: OMG vat no.
    // TODO: OMG eori
    // TODO: OMG shipper reference number
    // TODO: OMG direct delivery
    // TODO: OMG pickup

    const result = await this.sendReq({ credential, order, req })
    return result
  }

  /* Internal */

  protected async addAddressToReq(params: { credential: any, order: any, req: ShipmentReq }) {
    const { credential, order, req } = params;

    const shipper_phone_extension = order.shipper_phone_country_code || ""
    const receiver_phone_extension = order.receiver_phone_country_code || ""

    req.requestedShipment.shipper = {
      address: {
        streetLines: [order.shipper_addr, order.shipper_addr_2, order.shipper_street].filter(line => line),
        city: order.shipper_city || order.shipper_country_a2,
        stateOrProvinceCode: order.shipper_spcode,
        postalCode: order.shipper_postcode,
        countryCode: order.shipper_country_a2,
        residential: !!order.shipper_is_residential,
      },
      contact: {
        personName: order.shipper_name,
        phoneNumber: shipper_phone_extension + order.shipper_phone_no,
        companyName: order.shipper_company_name,
        emailAddress: order.shipper_email,
      }
    }

    req.requestedShipment.recipients.push({
      address: {
        streetLines: [order.receiver_addr, order.receiver_addr_2, order.receiver_street].filter(line => line),
        city: order.receiver_city,
        stateOrProvinceCode: order.receiver_spcode,
        postalCode: order.receiver_postcode,
        countryCode: order.receiver_country_a2,
        residential: !!order.receiver_is_residential,
      },
      contact: {
        personName: order.receiver_name,
        phoneNumber: receiver_phone_extension + order.receiver_phone_no,
        companyName: order.receiver_company_name,
        emailAddress: order.shipper_email,
      }
    })

    // TODO: OMG shipper company, email : use credential or user’s input
  }

  protected async addPackagesToReq(params: { credential: any, order: any, req: ShipmentReq }) {
    const { credential, order, req } = params;
    
    // TODO: OMG handle packages by quantity
    let packages: PackageLineItem[] = []
    for (let pkg of order.packages) {
        packages.push({

            "sequenceNumber": `${i}`,
            "weight": { "units": "KG", "value": 10.4 },
            "dimensions": { "length": "1", "width": "1", "height": "1", "units": "CM" },
            "groupPackageCount": pkg.quantity,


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
    req.requestedShipment.requestedPackageLineItems = packages;
  }

  protected async addCommercialInvoiceToReq(params: { credential: any, order: any, req: ShipmentReq }) {
    // TODO: OMG Commercial Invoice (not required, official, upload)
  }

  protected async addSignatureToReq(params: { credential: any, order: any, req: ShipmentReq }) {
    // TODO: OMG signature (no, required, adult)
  }

  protected async addTaxAndDutyToReq(params: { credential: any, order: any, req: ShipmentReq }) {
    // TODO: OMG tax and duty (shipper, consignee, consignee with account, third party with account)
  }

  protected async sendReq(params: { credential: any, order: any, req: ShipmentReq }): Promise<ShipmentOrderResult> {
    // TODO: OMG send request to fedex
    // TODO: OMG save partner request & resposne
    // TODO: OMG parse response and return result
    return null
  }

  protected getDefaultReq(): ShipmentReq {
    return {
      "requestedShipment": {
        "shipDatestamp": moment().format("YYYY-MM-DD"),
        "shipper": {
          "address": { "streetLines": [], "city": "", "stateOrProvinceCode": "", "postalCode": "", "countryCode": "", "residential": false },
          "contact": { "personName": "", "phoneNumber": "", "companyName": "" }
        },
        "recipients": [],
        "pickupType": "CONTACT_FEDEX_TO_SCHEDULE",
        "serviceType": "INTERNATIONAL_ECONOMY",
        "packagingType": "YOUR_PACKAGING",
        "shippingChargesPayment": { "paymentType": "SENDER" },
        "shipmentSpecialServices": { "specialServiceTypes": [] },
        "expressFreightDetail": {
          "bookingConfirmationNumber": "",
          "shippersLoadAndCount": 2,
          "packingListEnclosed": true
        },
        "labelSpecification": {
          "labelFormatType": "COMMON2D",
          "imageType": "ZPLII",
          "labelStockType": "STOCK_4X6"
        },
        "customsClearanceDetail": {
          "commercialInvoice": {
            "freightCharge": { "amount": 0, "currency": "USD" },
            "taxesOrMiscellaneousCharge": { "amount": 0, "currency": "USD" },
            "termsOfSale": "DAP"
          },
          "dutiesPayment": { "paymentType": "RECIPIENT" },
          "commodities": [
            {
              "unitPrice": { "amount": "24.000000", "currency": "USD" },
              "numberOfPieces": 120,
              "quantity": "120",
              "quantityUnits": "PCS",
              "customsValue": { "amount": 2880, "currency": "USD" },
              "countryOfManufacture": "CN",
              "harmonizedCode": "85176910",
              "description": "Calling Receiver ",
              "name": "Calling Receiver",
              "weight": { "units": "KG", "value": 1.2 }
            },
            {
              "unitPrice": { "amount": "905.000000", "currency": "USD" },
              "numberOfPieces": 1,
              "quantity": "1",
              "quantityUnits": "PCS",
              "customsValue": { "amount": 905, "currency": "USD" },
              "countryOfManufacture": "CN",
              "harmonizedCode": "",
              "description": "shipping cost ",
              "name": "shipping cost",
              "weight": { "units": "KG", "value": 2 }
            }
          ],
          "totalCustomsValue": { "amount": 3785, "currency": "USD" },
          "insuranceCharge": { "amount": 0, "currency": "USD" }
        },
        "shippingDocumentSpecification": {
          "shippingDocumentTypes": ["COMMERCIAL_INVOICE"],
          "commercialInvoiceDetail": {
            "documentFormat": { "docType": "PDF", "stockType": "PAPER_LETTER" }
          }
        },
        "requestedPackageLineItems": [
          {
            "sequenceNumber": "1",
            "customerReferences": [
              { "customerReferenceType": "CUSTOMER_REFERENCE", "value": "testing" },
              { "customerReferenceType": "P_O_NUMBER", "value": "" }
            ],
            "weight": { "units": "KG", "value": 10.4 },
            "dimensions": { "length": "1", "width": "1", "height": "1", "units": "CM" },
            "groupPackageCount": 1
          },
          {
            "sequenceNumber": "2",
            "customerReferences": [
              { "customerReferenceType": "CUSTOMER_REFERENCE", "value": "test12346" },
              { "customerReferenceType": "P_O_NUMBER", "value": "" }
            ],
            "weight": { "units": "KG", "value": 10.4 },
            "dimensions": { "length": "1", "width": "1", "height": "1", "units": "CM" },
            "groupPackageCount": 1
          }
        ]
      },
      "labelResponseOptions": "URL_ONLY",
      "accountNumber": { "value": "{{fedex.acct.no}}" },
      "shipAction": "CONFIRM",
      "processingOptionType": "ALLOW_ASYNCHRONOUS"
    }
  }
}

class BaseClient {
  baseUrl: string;

  constructor() {
    this.baseUrl = strapi.config.get("url.v1_oauth.base")
  }

  async get(params: { credential: any, path: string }) {
    const { credential, path } = params
    const token = await this.getJWTToken(credential)

    // set content-type header and data as json in args parameter
    const config = {
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${token}`,
        "transId": `${Date.now()}`, // TODO : TBC, An identifier unique to the request.
        "transactionSrc": `${Date.now()}`, // TODO : TBC, Identifies the client/source application that is calling
      }
    }

    const url = `${this.baseUrl}${path}`
    return axios.get(url, config)
  }

  async post(params: { credential: any, reqBody: any, path: string }) {
    const { credential, reqBody, path } = params;
    const token = await this.getJWTToken(credential)

    // set content-type header and data as json in args parameter
    const config = {
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${token}`,
        "transId": `${Date.now()}`, // TODO : TBC, An identifier unique to the request.
        "transactionSrc": `${Date.now()}`, // TODO : TBC, Identifies the client/source application that is calling
      }
    }

    const url = `${this.baseUrl}${path}`
    return axios.post(url, reqBody, config)
  }

  JWT_MAP = {}

  async getJWTToken(credential) {
    const jwtObj = await this.getJWT(credential)
    return jwtObj.token
  }

  async getJWT(credential) {
    const now = moment()
    let jwtObj = this.JWT_MAP[credential.id]

    // return if jwt is not needed to refresh
    if (!!jwtObj && jwtObj.refreshAt?.isAfter(now)) {
      return jwtObj
    }

    // TODO: get jwt from ups if not existed, or expired
    let url = this.baseUrl + '/oauth/token';
    const credentialDetails = credential.details

    const body = {
      grant_type: 'client_credentials',
      client_id: credentialDetails.client_id,
      client_secret: credentialDetails.client_secret,
    }
    const config = { headers: { "Content-Type": "application/x-www-form-urlencoded" } }
    const resp = await axios.post(url, decodeURIComponent(qs.stringify(body)), config)

    // TODO: validate resp

    let data = resp.data
    let refreshAt = moment().add(10800, 'seconds') // default 3 hours
    try {
      const issuedAt = moment()
      if (issuedAt.isAfter(moment().add(5, 'minutes'))) throw new Error("invalid issued_at")
      const expiresIn = parseInt(data['expires_in']) - 30 * 60 // 30 minutes earlier
      refreshAt = issuedAt.add(expiresIn, 'seconds')
    } catch (e) {
      console.error("invalid response from ups oauth", data, moment())
    }

    jwtObj = {
      token: data['access_token'],
      refreshAt: refreshAt,
    }
    this.JWT_MAP[credential.id] = jwtObj

    return jwtObj
  }
}