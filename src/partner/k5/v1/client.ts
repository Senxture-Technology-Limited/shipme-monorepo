const qs = require('qs');
import { v4 as uuid } from 'uuid';

import { RatingReq } from "../../../helpers/request";
import { Channel, CredentialRating, PickupResult, ShipmentOrderResult, TrackResult } from '../../../helpers/model';
import { ResultError } from "../../../helpers/constants";
import credentialDao from '../../../api/dao/services/credential-dao';
import { K5V1BaseClient } from './base';

class FedexV1Client {
  protected baseClient: K5V1BaseClient;
  // protected ratingClient: FedexV1RatingClient;
  // protected shipmentClient: FedexV1ShipmentClient;
  // protected pickupClient: FedexV1PickupClient;
  // protected trackClient: FedexV1TrackingClient;
  // protected documentClient: FedexV1DocumentClient;

  protected etdLetterheadImagePath: string;
  protected etdSignatureImagePath: string;

  constructor() {
    this.baseClient = new K5V1BaseClient()
    // this.ratingClient = new FedexV1RatingClient({ baseClient: this.baseClient });
    // this.shipmentClient = new FedexV1ShipmentClient({ baseClient: this.baseClient });
    // this.pickupClient = new FedexV1PickupClient({ baseClient: this.baseClient });
    // this.trackClient = new FedexV1TrackingClient({ baseClient: this.baseClient });
    // this.documentClient = new FedexV1DocumentClient({ baseClient: this.baseClient });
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

  async handleCredential({ credential }): Promise<void> {
    return;
  }

  async listChannel({ credential }): Promise<Channel[]> {
    return _omsClient.listChannel({ credential: credential })
  }
}

export default new FedexV1Client();

