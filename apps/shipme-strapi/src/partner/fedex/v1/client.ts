const qs = require('qs');
import { v4 as uuid } from 'uuid';

import { RatingReq } from "../../../helpers/request";
import { CredentialRating, LocationResult, LocationReq, PickupResult, ShipmentOrderResult, TrackResult } from '../../../helpers/model';
import { FedexV1BaseClient } from "./base";
import { FedexV1RatingClient } from "./rating";
import { FedexV1ShipmentClient } from "./shipment";
import { FedexV1PickupClient } from "./pickup";
import { FedexV1TrackingClient } from "./tracking";
import { ResultError } from "../../../helpers/constants";
import { FedexV1DocumentClient } from "./document";
import { FedexV1LocationClient } from "./location";
import credentialDao from '../../../api/dao/services/credential-dao';

class FedexV1Client {
  protected baseClient: FedexV1BaseClient;
  protected ratingClient: FedexV1RatingClient;
  protected shipmentClient: FedexV1ShipmentClient;
  protected pickupClient: FedexV1PickupClient;
  protected trackClient: FedexV1TrackingClient;
  protected documentClient: FedexV1DocumentClient;
  protected locationClient: FedexV1LocationClient;

  protected etdLetterheadImagePath: string;
  protected etdSignatureImagePath: string;

  constructor() {
    this.baseClient = new FedexV1BaseClient()
    this.ratingClient = new FedexV1RatingClient({ baseClient: this.baseClient });
    this.shipmentClient = new FedexV1ShipmentClient({ baseClient: this.baseClient });
    this.pickupClient = new FedexV1PickupClient({ baseClient: this.baseClient });
    this.trackClient = new FedexV1TrackingClient({ baseClient: this.baseClient });
    this.documentClient = new FedexV1DocumentClient({ baseClient: this.baseClient });
    this.locationClient = new FedexV1LocationClient({ baseClient: this.baseClient });

    this.etdLetterheadImagePath = strapi.config.get("vendor.fedex.etd.letterhead_image_path")
    this.etdSignatureImagePath = strapi.config.get("vendor.fedex.etd.signature_image_path")
  }

  async rate(params: { credential: any, req: RatingReq }): Promise<CredentialRating[]> {
    return this.ratingClient.rate({ credential: params.credential, req: params.req })
  }

  async spotRate(params: { credential: any, req: RatingReq }): Promise<CredentialRating[]> {
    return this.ratingClient.spotRate({ credential: params.credential, req: params.req })
  }

  async ship({ credential, order }: { credential: any, order: any }): Promise<ShipmentOrderResult> {
    return this.shipmentClient.ship({ credential: credential, order: order })
  }

  async cancelShipment({ credential, order }) {
    return this.shipmentClient.cancel({ credential, order })
  }

  async uploadShipmentDocuments({ order }: { order: any }) {
    return this.shipmentClient.uploadShipmentDocuments({ order })
  }

  async pickup(params: { credential: any, order: any }): Promise<PickupResult> {
    const pickup = params.order?.pickup
    if (!params.credential || !pickup?.is_needed) return
    return this.pickupClient.pickup({ credential: params.credential, order: params.order })
  }

  async track(params: { credential: any, trackNo: string }): Promise<[TrackResult, ResultError]> {
    return this.trackClient.track({ credential: params.credential, trackNo: params.trackNo })
  }

  async handleCredential({ credential }) {
    const resp = await this.documentClient.uploadImage({
      credential: credential, path: this.etdLetterheadImagePath,
      document: {
        "document": {
          "referenceId": uuid().toString(),
          "name": "signature.PNG",
          "contentType": "image/png",
          "meta": { "imageType": "SIGNATURE", "imageIndex": "IMAGE_1" }
        },
        "rules": { "workflowName": "LetterheadSignature" }
      }
    });
    const resp2 = await this.documentClient.uploadImage({
      credential: credential, path: this.etdSignatureImagePath, 
      document: {
        "document": {
          "referenceId": uuid().toString(),
          "name": "letterhead.PNG",
          "contentType": "image/png",
          "meta": { "imageType": "LETTERHEAD", "imageIndex": "IMAGE_2" }
        },
        "rules": { "workflowName": "LetterheadSignature" }
      }
    });

    credentialDao.updateById({ id: credential.id, data: { 
      details: {...credential.details, etd_image_id_list: [resp.id, resp2.id] }
    }})
  }

  async listLocation(params: { location: LocationReq }): Promise<LocationResult[]> {
    return this.locationClient.listLocation({ location: params.location })
  }
}

export default new FedexV1Client();

