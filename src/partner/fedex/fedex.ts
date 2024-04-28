import { Channel, CredentialRating, PickupResult, ShipmentOrderResult, TrackResult } from '../../helpers/model';
import { FEDEX, PARTNER_VERSION, ResultError, TRACKING_STATUS } from '../../helpers/constants';
import { RatingReq } from "../../helpers/request";
import { Mutex } from 'async-mutex';
import v1Client from './v1/client';

export default () => ({
  quote,
  submitOrder,
  schedulePickup,

  listChannel,
  isSupported,
  track,
});


/**
 * rating service
 */

async function quote({ credential, req }: { credential: any, req: RatingReq }): Promise<CredentialRating[]> {
  const client = await getClientByCredential({ credential: credential })
  return client.rate({ credential: credential, req: req })
}

async function submitOrder({ credential, order }): Promise<ShipmentOrderResult> {
  const client = await getClientByCredential({ credential: credential })
  const result = await client.ship({ credential: credential, order: order })
  try {
    const pickup = await client.pickup({ credential, order });
    result.prn = pickup?.prn;
  } catch (e) {
    console.error('Failed to schedule pickup', e)
  }

  return result
}

async function track({ credential, trackNo }): Promise<[TrackResult, ResultError]> {
  const client = await getClientByCredential({ credential: credential })
  return client.track({ credential, trackNo })
}

async function schedulePickup(credential, pickup, order, orderId, orderDetailId) {
  const client = await getClientByCredential({ credential: credential })
  return client.pickup({ credential, order })
}

async function listChannel({ credential }): Promise<Channel[]> {
  return [];
}

function isSupported(req: RatingReq): boolean {
  return req.vendor == 'fedex'
}

/* Internal */

interface Client {
  rate(params: { credential: any, req: RatingReq }): Promise<CredentialRating[]>
  ship(params: { credential: any, order: any }): Promise<ShipmentOrderResult>
  pickup(params: { credential: any, order: any }): Promise<PickupResult>
  track(params: { credential: any, trackNo: string }): Promise<[TrackResult, ResultError]>
}

async function getClientByCredential({ credential }): Promise<Client> {
  switch (credential?.partner_version) {
    case PARTNER_VERSION.FEDEX.V1_OAUTH:
      return v1Client;
    default:
      return v1Client;
  }
}
