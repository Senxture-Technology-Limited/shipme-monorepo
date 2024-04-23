const qs = require('qs');

import { RatingReq } from "../../../helpers/request";
import { CredentialRating, PickupResult, ShipmentOrderResult, TrackResult } from '../../../helpers/model';
import { FedexV1BaseClient } from "./base";
import { FedexV1RatingClient } from "./rating";
import { FedexV1ShipmentClient } from "./shipment";
import { FedexV1PickupClient } from "./pickup";
import { FedexV1TrackingClient } from "./tracking";
import { ResultError } from "../../../helpers/constants";

class FedexV1Client {
  protected baseClient: FedexV1BaseClient;
  protected ratingClient: FedexV1RatingClient;
  protected shipmentClient: FedexV1ShipmentClient;
  protected pickupClient: FedexV1PickupClient;
  protected trackClient: FedexV1TrackingClient;

  constructor() {
    this.baseClient = new FedexV1BaseClient()
    this.ratingClient = new FedexV1RatingClient({ baseClient: this.baseClient });
    this.shipmentClient = new FedexV1ShipmentClient({ baseClient: this.baseClient });
    this.pickupClient = new FedexV1PickupClient({ baseClient: this.baseClient });
    this.trackClient = new FedexV1TrackingClient({ baseClient: this.baseClient });
  }

  async rate(params: { credential: any, req: RatingReq }): Promise<CredentialRating[]> {
    return this.ratingClient.rate({ credential: params.credential, req: params.req })
  }

  async ship({ credential, order }: { credential: any, order: any }): Promise<ShipmentOrderResult> {
    return this.shipmentClient.ship({ credential: credential, order: order })
  }

  async pickup(params: { credential: any, order: any }): Promise<PickupResult> {
    const pickup = params.order?.pickup
    if (!params.credential || !pickup?.is_needed) return
    return this.pickupClient.pickup({ credential: params.credential, order: params.order })
  }

  async track(params: { credential: any, trackNo: string }): Promise<[TrackResult, ResultError]> {
    return this.trackClient.track({ credential: params.credential, trackNo: params.trackNo })
  }
}

export default new FedexV1Client();

