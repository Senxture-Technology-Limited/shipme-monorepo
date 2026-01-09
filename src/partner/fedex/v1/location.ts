import { LocationOutput, LocationResult } from "../../../helpers/model";
import { FedexV1BaseClient } from "./base";

export class FedexV1LocationClient {
  protected baseClient: FedexV1BaseClient;

  constructor(params: { baseClient: FedexV1BaseClient }) {
    this.baseClient = params.baseClient;
  }

  async listLocations(params: { credential: any, location: any }): Promise<LocationResult> {
    const { credential, location } = params;

    const req = {
      location: {
        address: {
          countryCode: location.country_code,
          postalCode: location.postal_code,
        }
      }
    }

    // send request
    // const resp = await this.baseClient.post({
    //   credential: credential,
    //   reqBody: req,
    //   path: "/pickup/v1/pickups",
    //   shouldSave: { source: SOURCE.ORDER, source_type: SOURCE_TYPE.PICKUP, source_id: order.order_id },
    //   credentialType: CREDENTIAL_TYPE.GENERAL,
    // })


    return
  }
}