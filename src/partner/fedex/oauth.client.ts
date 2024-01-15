import axios from 'axios';
import moment from 'moment';
const qs = require('qs');

import { RatingReq } from "../../helpers/request";
import { SIGNATURE_TYPE } from '../../helpers/constants';
import { CredentialRating } from '../../helpers/model';

const WEIGHT_UNITS = new Map<string, string>([
  ["metric", "KG"],
  ["imperial", "LBS"],
])

export class FedexOAuthClient {
  baseUrl: string

  constructor({ baseUrl }: { baseUrl: string }) {
    this.baseUrl = baseUrl
  }

  async rating({ credential, req }: { credential: any, req: RatingReq }): Promise<CredentialRating[]> {
    let url = this.baseUrl + "/rate/v1/rates/quotes"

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
          // TODO: OMG (TBC) dimensions: { length: pkg.length, width: pkg.width, height: pkg.height, units: dimensionUnit }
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
        "pickupType": "CONTACT_FEDEX_TO_SCHEDULE", // 表示將聯絡 FedEx 要求收件。
        "serviceType": req.service,
        "rateRequestType": [
          "LIST", // Official price
          "ACCOUNT", // Discount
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
      const resp = await this.post({ credential: credential, url: url, reqBody: reqBody });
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

      // TODO: OMG, handle dimensions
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


  /* Internal Functions */

  async get({ credential, url }) {
    const token = await this.getJWTToken(credential)

    // set content-type header and data as json in args parameter
    let config = {
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${token}`,
        "transId": `${Date.now()}`, // TODO : TBC, An identifier unique to the request.
        "transactionSrc": `${Date.now()}`, // TODO : TBC, Identifies the client/source application that is calling
      }
    }

    return axios.get(url, config)
  }

  async post({ credential, reqBody, url }) {
    const token = await this.getJWTToken(credential)

    // set content-type header and data as json in args parameter
    let config = {
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${token}`,
      }
    }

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
