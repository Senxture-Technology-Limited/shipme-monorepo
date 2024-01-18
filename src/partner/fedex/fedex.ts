import { Channel, CredentialRating, ShipmentOrderResult, TrackResult } from '../../helpers/model';
import { ResultError } from '../../helpers/constants';
import { FedexOAuthClient } from "./oauth.client";
import { RatingReq } from "../../helpers/request";
import { Mutex } from 'async-mutex';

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
  return client.rating({ credential: credential, req: req })
}

async function submitOrder({ credential, order }): Promise<ShipmentOrderResult> {
  throw Error("FedEx submit order not yet supported")
}

async function track({ credential, trackNo }): Promise<[TrackResult, ResultError]> {
  throw Error("FedEx track not yet supported")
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

let CLIENT_MAP = {}
const lock = new Mutex();

interface Client {
  rating({ credential, req }: { credential: any, req: RatingReq }): Promise<CredentialRating[]>
}

async function getClientByCredential({ credential }): Promise<Client> {
  let client = null;
  const release = await lock.acquire();
  try {
    client = CLIENT_MAP[credential?.partner_version]
    if (!client) {
      switch (credential?.partner_version) {
        default:
          client = new FedexOAuthClient({ baseUrl: strapi.config.get('url.fedex.v1_oauth.base', '') })
      }

      CLIENT_MAP[credential?.partner_version] = client
    }
  } finally {
    release();
  }

  return client;
}
