import { FedexV1BaseClient } from "./base";


export class FedexV1DocumentClient {
  baseClient: FedexV1BaseClient;

  constructor(params: { baseClient: FedexV1BaseClient }) {
    this.baseClient = params.baseClient;
  }

  async upload() {
    // TODO: OMG upload document
  }
}