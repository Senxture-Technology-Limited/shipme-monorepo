import { CredentialRating, TrackResult } from '../../helpers/model';
import { ResultError } from '../../helpers/constants';
import dhlBasicClient from "./basic.client";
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
  const client = await getClientByCredential(credential)
  return client.rating({ credential: credential, req: req })
}

async function submitOrder({ credential, order }: { credential: any, order: any }) {
  // TODO: OMG get client by credential
  const client = getClientByCredential(credential)


  // TODO: OMG handle different package type
  // TODO: OMG format address (from, to)
  // TODO: OMG handle packages (remember to times quantity)

  // TODO: OMG handle residential
  // TODO: OMG handle duty and tax (consignee, shipper, assigned dhl account)
  // TODO: OMG handle signature
  // TODO: OMG handle commercial invoice
  // TODO: OMG handle airway bill
  // TODO: OMG declared value
  // TODO: OMG pickup
  // TODO: OMG track

  // TODO: OMG handle direct delivery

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


async function getClientByCredential(credential) {
  switch (credential?.partner_version) {
    default:
      return dhlBasicClient
  }
}
