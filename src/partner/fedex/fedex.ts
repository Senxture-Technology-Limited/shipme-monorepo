import { Channel, CredentialRating, ShipmentOrderResult, TrackResult } from '../../helpers/model';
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
  return client.ship({ credential: credential, order: order })
}

async function track({ credential, trackNo }): Promise<[TrackResult, ResultError]> {
  // TODO: OMG
  return [{ trackNo: trackNo, status: TRACKING_STATUS.ERROR.code, description: '', packageCount: -1, activityList: [], raw: {} }, null]
}

async function schedulePickup(credential, pickup, order, orderId, orderDetailId) {
  throw Error("FedEx track & update order not yet supported")
}

async function listChannel({ credential }): Promise<Channel[]> {
  return [];
}

function isSupported({ vendor }): boolean {
  return vendor == 'fedex'
}

/* Internal */

interface Client {
  rate(params: { credential: any, req: RatingReq }): Promise<CredentialRating[]>
  ship(params: { credential: any, order: any }): Promise<ShipmentOrderResult>
}

async function getClientByCredential({ credential }): Promise<Client> {
  switch (credential?.partner_version) {
    case PARTNER_VERSION.FEDEX.V1_OAUTH:
      return v1Client;
    default:
      return v1Client;
  }
}
