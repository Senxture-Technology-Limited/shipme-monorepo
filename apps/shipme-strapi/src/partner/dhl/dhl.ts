import { Channel, CredentialRating, LocationResult, LocationReq, PickupResult, ShipmentOrderDocument, TrackResult } from '../../helpers/model';
import { ResultError, VENDOR } from '../../helpers/constants';
import dhlBasicClient from "./basic.client";
import { RatingReq } from "../../helpers/request";
import { VendorFuelSurchargeVO } from '../../models/vo';
import scrapper from './scrapper';

export default () => ({
  quote,
  submitOrder,
  voidShipment,
  uploadShipmentDocuments,
  schedulePickup,
  bookPickup,
  cancelPickup,
  track,
  fetchFuelSurchargeList,

  handleCredential,

  listChannel,
  listLocation,
  isSupported,
});

/**
 * rating service
 */

async function quote({ credential, req }: { credential: any, req: RatingReq }): Promise<CredentialRating[]> {
  const client = await getClientByCredential(credential)
  return client.rating({ credential: credential, req: req })
}

async function submitOrder({ credential, order }: { credential: any, order: any }) {
  const client = await getClientByCredential(credential)
  return client.submitOrder({ credential: credential, order: order })
}

// DHL does not support deleting a shipment, so the order is only soft deleted.
// Left api call code in comment
async function voidShipment({ credential, order }) {
  // const client = await getClientByCredential(credential)
  // return client.voidShipment({ credential, order })
  return true
}

async function uploadShipmentDocuments({ order }: { order: any, detail?: any }): Promise<ShipmentOrderDocument[]> {
  const credential = order?.credential_rating?.credential
  const client = await getClientByCredential(credential)
  return client.uploadShipmentDocuments({ order })
}

async function track({ credential, trackNo }): Promise<[TrackResult, ResultError]> {
  const client = await getClientByCredential(credential)
  return client.track({ credential: credential, trackNo: trackNo })
}

// KLD/K5 orders route here; their DHL pickups stay unsupported. Use bookPickup to rebook a direct DHL order.
async function schedulePickup(credential, pickup, order, orderId, orderDetailId) {
  throw Error("DHL schedule pickup not yet supported")
}

async function bookPickup({ credential, order }): Promise<PickupResult> {
  const client = await getClientByCredential(credential)
  return client.bookPickup({ credential, order })
}

async function cancelPickup({ credential, order, booking, reason }): Promise<void> {
  const client = await getClientByCredential(credential)
  return client.cancelPickup({ credential, order, prn: booking?.prn, reason })
}

async function fetchFuelSurchargeList(): Promise<VendorFuelSurchargeVO[]> {
  return scrapper.fetchFuelSurchargeList();
}

function handleCredential(params: { credential: any }): Promise<void> {
  return;
}

async function listChannel({ credential }): Promise<Channel[]> {
  return [];
}

async function listLocation({ location }: { location: LocationReq }): Promise<LocationResult[]> {
  throw new Error("DHL list location not yet supported");
}

function isSupported(req: RatingReq): boolean {
  return req.vendor == VENDOR.DHL
}

/* Internal */


async function getClientByCredential(credential) {
  switch (credential?.partner_version) {
    default:
      return dhlBasicClient
  }
}
