const qs = require('qs');
import { v4 as uuid } from 'uuid';

import { RatingReq } from "../../../helpers/request";
import { Channel, CredentialRating, PickupResult, ShipmentOrderResult, TrackResult } from '../../../helpers/model';
import { ResultError } from "../../../helpers/constants";
import credentialDao from '../../../api/dao/services/credential-dao';
import { K5V1BaseClient } from './base';
import { K5V1RatingClient } from './rating';
import { K5V1ShipmentClient } from './shipment';
import { K5V1ChannelClient } from './channel';

class K5V1Client {
  protected baseClient: K5V1BaseClient;
  protected ratingClient: K5V1RatingClient;
  protected shipmentClient: K5V1ShipmentClient;
  protected channelClient: K5V1ChannelClient;
  // protected documentClient: FedexV1DocumentClient;

  protected etdLetterheadImagePath: string;
  protected etdSignatureImagePath: string;

  constructor() {
    this.baseClient = new K5V1BaseClient()
    this.ratingClient = new K5V1RatingClient({ baseClient: this.baseClient });
    this.shipmentClient = new K5V1ShipmentClient({ baseClient: this.baseClient });
    this.channelClient = new K5V1ChannelClient({ baseClient: this.baseClient });
    // this.documentClient = new FedexV1DocumentClient({ baseClient: this.baseClient });
  }

  async rate(params: { credential: any, req: RatingReq }): Promise<CredentialRating[]> {
    return this.ratingClient.rate({ credential: params.credential, req: params.req })
  }

  async ship({ credential, channel, order }: { credential: any, channel: Channel, order: any }): Promise<ShipmentOrderResult> {
    return this.shipmentClient.ship({ credential: credential, channel: channel, order: order })
  }

  async handleCredential({ credential }): Promise<void> {
    return;
  }

  async listChannel({ credential }): Promise<Channel[]> {
    return this.channelClient.listChannel({ credential: credential })
  }
}

export default new K5V1Client();

