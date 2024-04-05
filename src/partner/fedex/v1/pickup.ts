import { countries } from "countries-list";
import { cutString, splitStringByLength } from "../../../helpers/utils";
import { FedexV1BaseClient, getFedexCredential } from "./base";
import moment from "moment";
import { PARTNER, PARTNER_VERSION, SOURCE, SOURCE_TYPE } from "../../../helpers/constants";
import PartnerRequestResponseDAO from "../../../api/dao/services/PartnerRequestResponseDAO";
import { PickupResult } from "../../../helpers/model";
import BigNumber from "bignumber.js";

const WEIGHT_UNITS = new Map<string, string>([
  ["KGS", "KG"],
  ["LBS", "LBS"],
])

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
        readyDateTimestamp: moment(`${pickup.pickup_date}${pickup.ready_time}`, "YYYYMMDDHHmm").format("YYYY-MM-DDTHH:MM:SSZ"),
        customerCloseTime: moment(pickup.close_time, "HHmm").format("HH:MM:SS"),
        pickupDateType: "SAME_DAY",
      },
      totalWeight: {
        units: WEIGHT_UNITS.get(pickup.weight_unit) || pickup.weight_unit,
        value: pickup.total_weight,
      },
      packageCount: pickup.pieces.reduce((sum: BigNumber, piece: any) => sum.plus(new BigNumber(piece.quantity)), new BigNumber(0)).toNumber(),
      carrierCode: "FDXE",
      remarks: pickup.instructions,
    }
    console.log("OMG unit", WEIGHT_UNITS[pickup.weight_unit], pickup.weight_unit, WEIGHT_UNITS)

    // send request
    const resp = await this.baseClient.post({
      credential: credential,
      reqBody: req,
      path: "/pickup/v1/pickups",
      shouldSave: { source: SOURCE.ORDER, source_type: SOURCE_TYPE.PICKUP, source_id: order.order_id, }
    })

    return {
      prn: `${resp?.data?.output?.location}${resp?.data?.output?.pickupConfirmationCode}`
    }
  }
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