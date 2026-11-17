import { countries } from "countries-list";
import { cutString, getTimezoneByCountry, splitStringByLength } from "../../../helpers/utils";
import { CREDENTIAL_TYPE, FedexV1BaseClient, getFedexCredential } from "./base";
import moment from "moment-timezone";
import { PARTNER, PARTNER_VERSION } from "../../../helpers/constants";
import { PickupResult } from "../../../helpers/model";
import BigNumber from "bignumber.js";
import { isSuccessStatus, PickupHttpResponse, sendPickupRequest } from "../../pickup-request";

const WEIGHT_UNITS = new Map<string, string>([
  ["KGS", "KG"],
  ["LBS", "LBS"],
])

const PICKUP_PATH = "/pickup/v1/pickups"
const CANCEL_PICKUP_PATH = "/pickup/v1/pickups/cancel"
const CARRIER_CODE = "FDXE"

export class FedexV1PickupClient {
  protected baseClient: FedexV1BaseClient;

  constructor(params: { baseClient: FedexV1BaseClient }) {
    this.baseClient = params.baseClient;
  }

  async pickup(params: { credential: any, order: any }): Promise<PickupResult> {
    const isTest = strapi.config.get("vendor.fedex.is_test") == true;
    const credential = getFedexCredential(params.credential, isTest);
    const order = params.order || {}
    const pickup = order.pickup;

    let pickupCity = pickup.shipper_city || pickup.shipper_country_a2
    if (pickup.shipper_country_a2 == "HK") {
      pickupCity = pickup.shipper_country_a2
      pickup.shipper_spcode = null
    }
    let pickupCountry = countries[pickupCity.toUpperCase().trim()]
    pickupCity = pickupCountry ? pickupCountry.name : pickupCity

    // check pickup.shipper_postcode is all 0
    if (pickup.shipper_postcode == "N/A" || pickup.shipper_postcode?.match(/^[0]+$/)) pickup.shipper_postcode = null

    const timezone = getTimezoneByCountry(pickup.shipper_country_a2, pickup.shipper_spcode)
    const readyAt = moment.tz(`${pickup.pickup_date}${pickup.ready_time}`, "YYYYMMDDHHmm", timezone)
    const isSameDay = readyAt.isSame(moment.tz(timezone), "day")

    const req: PickupReq = {
      associatedAccountNumber: { value: credential.acctNo },
      originDetail: {
        pickupLocation: {
          contact: {
            companyName: cutString(pickup.company_name?.length > 0 ? pickup.company_name : credential.company, 35),
            personName: cutString(order.shipper_name, 70),
            phoneNumber: pickup.phone_no,
            phoneExtension: pickup.phone_country_code,
          },
          address: {
            streetLines: splitStringByLength(pickup.address_line, 45),
            city: pickupCity,
            stateOrProvinceCode: pickup.shipper_spcode || pickup.shipper_country_a2,
            postalCode: pickup.shipper_postcode,
            countryCode: pickup.shipper_country_a2,
            residential: pickup.is_residential == true,
            addressClassification: "UNKNOWN",
          },
        },
        readyDateTimestamp: readyAt.format("YYYY-MM-DDTHH:mm:ssZ"),
        customerCloseTime: moment(pickup.close_time, "HHmm").format("HH:mm:ss"),
        pickupDateType: isSameDay ? "SAME_DAY" : "FUTURE_DAY",
      },
      totalWeight: {
        units: WEIGHT_UNITS.get(pickup.weight_unit) || pickup.weight_unit,
        value: pickup.total_weight,
      },
      packageCount: pickup.pieces.reduce((sum: BigNumber, piece: any) => sum.plus(new BigNumber(piece.quantity)), new BigNumber(0)).toNumber(),
      carrierCode: CARRIER_CODE,
      remarks: pickup.instructions,
    }

    const resp = await sendPickupRequest({
      partner: PARTNER.FEDEX,
      partnerVersion: PARTNER_VERSION.FEDEX.V1_OAUTH,
      method: "POST",
      url: this.baseClient.getUrl(credential, PICKUP_PATH),
      body: req,
      orderId: order.order_id,
      send: () => this.baseClient.request({ credential, method: "POST", path: PICKUP_PATH, reqBody: req, credentialType: CREDENTIAL_TYPE.GENERAL }),
    })

    const output = resp.data?.output
    if (!isSuccessStatus(resp.status) || !output?.pickupConfirmationCode) throw new Error(getErrorMessage(resp))

    return {
      prn: `${output.location || ""}${output.pickupConfirmationCode}`,
      ref: {
        location: output.location,
        confirmation_code: output.pickupConfirmationCode,
        scheduled_date: readyAt.format("YYYY-MM-DD"),
      },
    }
  }

  async cancel(params: { credential: any, order: any, ref: any }): Promise<void> {
    const isTest = strapi.config.get("vendor.fedex.is_test") == true;
    const credential = getFedexCredential(params.credential, isTest);
    const { order, ref } = params
    if (!ref?.confirmation_code || !ref?.scheduled_date) throw new Error("FedEx pickup confirmation code and date are missing, cannot cancel")

    const req = {
      associatedAccountNumber: { value: credential.acctNo },
      pickupConfirmationCode: ref.confirmation_code,
      scheduledDate: ref.scheduled_date,
      location: ref.location,
      carrierCode: CARRIER_CODE,
    }

    const resp = await sendPickupRequest({
      partner: PARTNER.FEDEX,
      partnerVersion: PARTNER_VERSION.FEDEX.V1_OAUTH,
      method: "PUT",
      url: this.baseClient.getUrl(credential, CANCEL_PICKUP_PATH),
      body: req,
      orderId: order.order_id,
      send: () => this.baseClient.request({ credential, method: "PUT", path: CANCEL_PICKUP_PATH, reqBody: req, credentialType: CREDENTIAL_TYPE.GENERAL }),
    })

    if (!isSuccessStatus(resp.status)) throw new Error(getErrorMessage(resp))
  }
}

function getErrorMessage(resp: PickupHttpResponse) {
  const message = (resp?.data?.errors || []).map((e: any) => e?.message || e?.code).filter(Boolean).join(", ")
  return message || `FedEx pickup request failed (HTTP ${resp?.status})`
}

// interface for pickup request
export interface PickupReq {
  associatedAccountNumber: {
    value: string
  },
  originDetail: {
    pickupLocation: {
      contact: {
        companyName: string,
        personName: string,
        phoneNumber: string,
        phoneExtension: string
      },
      address: {
        streetLines: string[],
        city: string,
        stateOrProvinceCode: string,
        postalCode?: string,
        countryCode: string,
        residential: boolean,
        addressClassification: string
      }
    },
    readyDateTimestamp: string,
    customerCloseTime: string,
    pickupDateType: string
  },
  totalWeight: {
    units: string,
    value: number
  },
  packageCount: number,
  carrierCode: string,
  remarks: string,
}
