import { ERRORS, FEDEX, FEDEX_TRACKING_STATUS, ResultError, SIGNATURE_TYPE, TRACKING_STATUS } from "../../../helpers/constants";
import { CredentialRating, TrackResult } from "../../../helpers/model";
import { RatingReq } from "../../../helpers/request";
import { CREDENTIAL_TYPE, FedexV1BaseClient, getFedexCredential } from "./base";
import moment from 'moment';

const WEIGHT_UNITS = new Map<string, string>([
  ["metric", "KG"],
  ["imperial", "LBS"],
])

export class FedexV1TrackingClient {
  protected baseClient: FedexV1BaseClient;

  constructor(params: { baseClient: FedexV1BaseClient }) {
    this.baseClient = params.baseClient;
  }

  async track(params: { credential: any, trackNo: string }): Promise<[TrackResult, ResultError]> {
    const { credential, trackNo } = params;

    // Build request body
    let reqBody = {
      "includeDetailedScans": true,
      "trackingInfo": [{ "trackingNumberInfo": { "trackingNumber": trackNo } }]
    }

    try {
      const fedexCredential = getFedexCredential(credential, false)
      const resp = await this.baseClient.post({
        credential: fedexCredential,
        path: "/track/v1/trackingnumbers",
        reqBody: reqBody,
        credentialType: CREDENTIAL_TYPE.TRACK,
      });
      if (resp?.status != 200) {
        console.error(resp, resp?.data?.errors)
        return [null, { ...ERRORS.VENDOR_INVALID_RESP, meta: resp.data }]
      }

      const trackResultList = resp.data?.output?.completeTrackResults || []
      if (!trackResultList || trackResultList.length <= 0) {
        // handle invalid response from ups
        console.error("FedEx response missing completeTrackResults", resp.data)
        return [null, { ...ERRORS.VENDOR_INVALID_RESP, meta: resp.data }]
      }

      const shipmentList = trackResultList[0].trackResults || []
      if (!trackResultList || trackResultList.length <= 0) {
        // handle invalid response from ups
        console.error("FedEx response missing completeTrackResults.trackResults", resp.data)
        return [null, { ...ERRORS.VENDOR_INVALID_RESP, meta: resp.data }]
      }

      const shipment = shipmentList[0]
      const latestStatus = shipment.latestStatusDetail || {}

      let status = TRACKING_STATUS.PENDING_PICKUP.code
      switch (latestStatus.code) {
        case FEDEX_TRACKING_STATUS.DELIVERED:
          status = TRACKING_STATUS.DELIVERED.code
          break
        case FEDEX_TRACKING_STATUS.SHIPMENT_CANCELLED:
          status = TRACKING_STATUS.RETURNED.code
          break
        case FEDEX_TRACKING_STATUS.ORDER_CREATED:
          status = TRACKING_STATUS.PENDING_PICKUP.code
          break
      }

      let activityList = []
      for (const event of (shipment.scanEvents || [])) {
        const dateTime = moment(event.date);
        const address = event.scanLocation || {}
        activityList.push({
          unixMillis: dateTime.valueOf(),
          description: event.eventDescription,
          vendorStatus: event.eventType,
          address: {
            city: address.city,
            spCode: address.stateOrProvinceCode,
            countryA2: address.countryCode,
          },
        })
      }

      return [{
        trackNo: trackNo,
        status: status,
        description: latestStatus.description,
        activityList: activityList,
        packageCount: shipment.packageDetails?.weightAndDimensions?.packageCount?.weight?.length,
        raw: resp.data,
      }, null]
    } catch (e) {
      // TODO: OMG handle error
      throw e
    }
  }
}