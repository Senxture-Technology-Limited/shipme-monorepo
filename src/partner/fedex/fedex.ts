import { CredentialRating, TrackResult } from '../../helpers/model';
import { ResultError } from '../../helpers/constants';
import fedexOauthClient from "./oauth.client";
import { RatingReq } from "../../helpers/request";

export default () => ({
  quote,
  submitOrder,
  schedulePickup,

  isSupported,
  track,
});


/**
 * rating service
 */

async function quote({ credential, req }: { credential: any, req: RatingReq }): Promise<CredentialRating> {
  const client = getClientByCredential(credential)
  return client.rating({ credential: credential, req: req })
}

async function submitOrder(credential, order) {
  throw Error("FedEx submit order not yet supported")
}

async function track({ credential, trackNo }): Promise<[TrackResult, ResultError]> {
  throw Error("FedEx track not yet supported")
}

async function schedulePickup(credential, pickup, order, orderId, orderDetailId) {
  throw Error("FedEx track & update order not yet supported")
}

function isSupported({ vendor }): boolean {
  return vendor == 'fedex'
}

/* Internal */


const getClientByCredential = (credential) => {
  switch (credential?.partner_version) {
    default:
      return fedexOauthClient
  }
}
