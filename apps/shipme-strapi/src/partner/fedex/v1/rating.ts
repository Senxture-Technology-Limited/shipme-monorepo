import measureUnitSvc from "../../../api/svc/services/measure-unit-svc";
import { FEDEX, SIGNATURE_TYPE } from "../../../helpers/constants";
import { isAuthFailure } from "../../../helpers/auth-error";
import { CredentialRating } from "../../../helpers/model";
import { RatingReq } from "../../../helpers/request";
import { CREDENTIAL_TYPE, FedexV1BaseClient, getFedexCredential } from "./base";
import moment from 'moment';
import BigNumber from 'bignumber.js';

const WEIGHT_UNITS = new Map<string, string>([
  ["metric", "KG"],
  ["imperial", "LBS"],
])

export class FedexV1RatingClient {
  protected baseClient: FedexV1BaseClient;

  constructor(params: { baseClient: FedexV1BaseClient }) {
    this.baseClient = params.baseClient;
  }

  async rate(params: { credential: any, req: RatingReq }): Promise<CredentialRating[]> {
    const { credential, req } = params;

    const from = req.from
    const to = req.to

    const isMetric = await measureUnitSvc.isMetric(req.from.country_a2)
    const weightUnit = isMetric ? 'KG' : 'LB'
    const dimensionUnit = isMetric ? 'CM' : 'IN'

    let specialServiceTypes = []
    let package_list = []
    let commodity_list = []

    let packageSpecialServices = { specialServiceTypes: [] }

    // Handle signature
    if (req.signature_type == SIGNATURE_TYPE.REQUIRED) {
      packageSpecialServices.specialServiceTypes.push("SIGNATURE_OPTION");
      packageSpecialServices["signatureOptionType"] = "DIRECT";
    } else if (req.signature_type == SIGNATURE_TYPE.ADULT_REQUIRED) {
      packageSpecialServices.specialServiceTypes.push("SIGNATURE_OPTION");
      packageSpecialServices["signatureOptionType"] = "ADULT"
    }

    // Handle packages
    for (const pkg of req.package_list) {
      const pkgWeight = isMetric ? pkg.weight : Number(measureUnitSvc.kgToPound(new BigNumber(pkg.weight)).toFixed(2))
      const pkgLength = isMetric ? pkg.length : Number(measureUnitSvc.cmToInch(new BigNumber(pkg.length)).toFixed(2))
      const pkgWidth = isMetric ? pkg.width : Number(measureUnitSvc.cmToInch(new BigNumber(pkg.width)).toFixed(2))
      const pkgHeight = isMetric ? pkg.height : Number(measureUnitSvc.cmToInch(new BigNumber(pkg.height)).toFixed(2))

      for (let i = 0; i < pkg.quantity; i++) {
        package_list.push({
          weight: { value: pkgWeight, units: weightUnit },
          dimensions: { length: pkgLength, width: pkgWidth, height: pkgHeight, units: dimensionUnit }, // did not work with this for FedEx testnet
          packageSpecialServices: packageSpecialServices,
        })
      }

      commodity_list.push({
        description: 'Package',
        quantity: pkg.quantity,
        quantityUnits: "PCS",
        weight: {
          units: weightUnit,
          value: pkgWeight,
        },
        customsValue: { // TODO: OMG TBC
          amount: 100,
          currency: "HKD"
        },
      })
    }

    // Build request body
    let reqBody = {
      "accountNumber": {
        "value": credential.account_no
      },
      "rateRequestControlParameters": {
        "returnTransitTimes": true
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
            "residential": !!to.is_residential ? "true" : "false",
          }
        },
        "shipDateStamp": moment().utcOffset("+08:00").format('YYYY-MM-DD'),
        "pickupType": "USE_SCHEDULED_PICKUP",
        "packagingType": req.package_type || "YOUR_PACKAGING",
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
      const fedexCredential = getFedexCredential(credential, false)

      const resp = await this.baseClient.post({ credential: fedexCredential, path: "/rate/v1/rates/quotes", reqBody: reqBody, credentialType: CREDENTIAL_TYPE.GENERAL });
      if (resp?.status != 200) {
        console.error(resp, resp?.data?.errors)
        return []
      }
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
        credential: credential,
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
          weight: isMetric ? billingWeight : measureUnitSvc.poundToKg(new BigNumber(billingWeight)).decimalPlaces(1, BigNumber.ROUND_UP).toNumber(),
          weightUnit: isMetric ? (WEIGHT_UNITS.has(billingWeightUnit) ? WEIGHT_UNITS.get(billingWeightUnit) : billingWeightUnit) : "KG",
        },
        rateAmount: accountRate.totalNetCharge,
        rateCurrency: accountRate.currency,
        tint: null,
        now: new Date(),
      }

      const commit = data.commit || {}
      if (!!commit.dateDetail?.dayFormat) {
        const estimatedDate = moment(commit.dateDetail?.dayFormat)
        const estimatedDaysFrom = Math.abs(moment().diff(estimatedDate, "days"))
        const estimatedDaysTo = estimatedDaysFrom + 1
        result.tint = {
          daysFrom: estimatedDaysFrom,
          daysTo: estimatedDaysTo,
          date: estimatedDate.format("YYYY-MM-DD"),
        }
      }

      // TODO: OMG, handle duty and tax
      // TODO: OMG, handle direct delivery only
      // TODO: OMG, handle declared value

      return [result];
    } catch (e) {
      // keep AuthError intact so the credential is blocked. Other errors stay as before.
      if (isAuthFailure(e)) throw e
      // TODO: OMG handle error
      console.error(e?.response?.data, e?.response?.data?.errors || e)
      throw e.data
    }
  }
}