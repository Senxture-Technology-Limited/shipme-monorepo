import { CredentialRating, TrackResult } from '../../helpers/model';
import { ResultError } from '../../helpers/constants';
import dhlBasicClient from "./basic.client";
import { RatingReq } from "../../helpers/request";

const WEIGHT_UNITS = new Map<string, string>([
  ["metric", "KG"],
  ["imperial", "LBS"],
])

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
  throw Error("DHL submit order not yet supported")
}

async function track({ credential, trackNo }): Promise<[TrackResult, ResultError]> {
  throw Error("DHL track not yet supported")
}

async function schedulePickup(credential, pickup, order, orderId, orderDetailId) {
  throw Error("DHL track & update order not yet supported")
}

function isSupported({ vendor }): boolean {
  return vendor == 'dhl'
}

/* Internal */


const getClientByCredential = (credential) => {
  switch (credential?.partner_version) {
    default:
      return dhlBasicClient
  }
}
