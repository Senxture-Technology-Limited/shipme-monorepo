const qs = require('qs');

import { RatingReq } from "../../../helpers/request";
import { CredentialRating, ShipmentOrderResult } from '../../../helpers/model';
import { FedexV1BaseClient } from "./base";
import { FedexV1RatingClient } from "./rating";
import { FedexV1ShipmentClient } from "./shipment";

class FedexV1Client {
  protected baseClient: FedexV1BaseClient;
  protected ratingClient: FedexV1RatingClient;
  protected shipmentClient: FedexV1ShipmentClient;

  constructor() {
    this.baseClient = new FedexV1BaseClient()
    this.ratingClient = new FedexV1RatingClient({ baseClient: this.baseClient });
    this.shipmentClient = new FedexV1ShipmentClient({ baseClient: this.baseClient });
  }

  async rate(params: { credential: any, req: RatingReq }): Promise<CredentialRating[]> {
    return this.ratingClient.rate({ credential: params.credential, req: params.req })
  }

  async ship({ credential, order }: { credential: any, order: any }): Promise<ShipmentOrderResult> {
    return this.shipmentClient.ship({ credential: credential, order: order })
  }
}

export default new FedexV1Client();

