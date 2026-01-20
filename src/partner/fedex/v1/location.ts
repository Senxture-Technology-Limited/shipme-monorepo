import credentialDao from "../../../api/dao/services/credential-dao";
import CredentialDAO from "../../../api/dao/services/CredentialDAO";
import { VENDOR } from "../../../helpers/constants";
import { LocationOutput, LocationResult, LocationReq } from "../../../helpers/model";
import { FedexV1BaseClient, CREDENTIAL_TYPE, getFedexCredential } from "./base";

export class FedexV1LocationClient {
  protected baseClient: FedexV1BaseClient;

  constructor(params: { baseClient: FedexV1BaseClient }) {
    this.baseClient = params.baseClient;
  }

  async listLocation(params: { location: LocationReq }): Promise<LocationResult> {
    const credential = await CredentialDAO.getCredentialByVendor(VENDOR.FEDEX)

    const isTest = strapi.config.get("vendor.fedex.is_test") == true;
    const fedexCredential = getFedexCredential(credential, isTest);
    const location = params.location || {} as LocationReq;

    const req = {
      location: {
        address: {
          streetLines: location.street_lines || undefined,
          city: location.city || undefined,
          stateOrProvinceCode: location.state_or_province_code || undefined,
          postalCode: location.postal_code || undefined,
          countryCode: location.country_code || undefined,
        }
      }
    }

    // send request
    const resp = await this.baseClient.post({
      credential: fedexCredential,
      reqBody: req,
      path: "/location/v1/locations",
      credentialType: CREDENTIAL_TYPE.GENERAL,
    })
    console.log("OMG", resp)

    // Return the first location result from the list to match the return type
    const locationOutput: LocationOutput = resp?.data?.output;
    if (locationOutput?.locationDetailList && locationOutput.locationDetailList.length > 0) {
      return locationOutput.locationDetailList[0];
    }

    throw new Error("No locations found");
  }
}