import { LocationOutput, LocationResult } from "../../../helpers/model";
import { FedexV1BaseClient } from "./base";

export class FedexV1LocationClient {
  protected baseClient: FedexV1BaseClient;

  constructor(params: { baseClient: FedexV1BaseClient }) {
    this.baseClient = params.baseClient;
  }

  async listLocations(params: { credential: any, order: any }): Promise<LocationResult> {
    return
  }
}