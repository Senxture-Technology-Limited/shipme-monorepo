import { Channel, CredentialRating, LocationResult, LocationReq, PickupResult, ShipmentOrderDocument, ShipmentOrderResult, TrackResult } from '../../helpers/model';
import { PARTNER_VERSION, ResultError } from '../../helpers/constants';
import { RatingReq } from "../../helpers/request";
import v1Client from './v1/client';
import scrapper from './scrapper/client';
import { VendorFuelSurchargeVO } from '../../models/vo';
import credentialDao from '../../api/dao/services/credential-dao';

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
  listLocation,
  
  handleCredential,

  listChannel,
  isSupported,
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
    const pickupCredentialId = credential.details?.pickup?.credential_id
    let pickupCredential = !!pickupCredentialId ? await credentialDao.getById({ id: pickupCredentialId }) : null
    if (!pickupCredential || !!pickupCredential.blocked) pickupCredential = credential
    credential = pickupCredential

    const pickup = await client.pickup({ credential, order });
    result.prn = pickup?.prn;
    result.pickup = pickup;
  } catch (e) {
    console.error('Failed to schedule pickup', e)
    result.pickupError = e?.message || `${e}`
  }

  return result
}

async function voidShipment({ credential, order }) {
  const client = await getClientByCredential({ credential })
  return client.cancelShipment({ credential, order })
}

async function bookPickup({ credential, order }): Promise<PickupResult> {
  const client = await getClientByCredential({ credential: credential })
  return client.pickup({ credential, order })
}

async function cancelPickup({ credential, order, booking }): Promise<void> {
  const client = await getClientByCredential({ credential: credential })
  return client.cancelPickup({ credential, order, ref: booking?.ref })
}

async function uploadShipmentDocuments({ order }: { order: any, detail?: any }): Promise<ShipmentOrderDocument[]> {
  const credential = order?.credential_rating?.credential
  const client = await getClientByCredential({ credential })
  return client.uploadShipmentDocuments({ order })
}

async function track({ credential, trackNo }): Promise<[TrackResult, ResultError]> {
  const client = await getClientByCredential({ credential: credential })
  return client.track({ credential, trackNo })
}

async function schedulePickup(credential, pickup, order, orderId, orderDetailId) {
  const client = await getClientByCredential({ credential: credential })
  return client.pickup({ credential, order })
}

async function fetchFuelSurchargeList(): Promise<VendorFuelSurchargeVO[]> {
  return await scrapper.fetchFuelSurchargeList();
}

async function handleCredential({ credential }) {
  const client = await getClientByCredential({ credential: credential });

  const imageIdList = credential.details?.etd_image_id_list
  if (!imageIdList || imageIdList.length <= 0) await client.handleCredential({ credential });

  return;
}

async function listLocation({ credential, location }: { credential: any, location: LocationReq }): Promise<LocationResult[]> {
  const client = await getClientByCredential({ credential: credential })
  return client.listLocation({ credential, location })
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
  cancelShipment(params: { credential: any, order: any }): Promise<any>
  uploadShipmentDocuments(params: { order: any }): Promise<ShipmentOrderDocument[]>
  pickup(params: { credential: any, order: any }): Promise<PickupResult>
  cancelPickup(params: { credential: any, order: any, ref: any }): Promise<void>
  track(params: { credential: any, trackNo: string }): Promise<[TrackResult, ResultError]>
  handleCredential(params: { credential: any }): Promise<void>
  listLocation(params: { credential: any, location: LocationReq }): Promise<LocationResult[]>
}

async function getClientByCredential({ credential }): Promise<Client> {
  switch (credential?.partner_version) {
    case PARTNER_VERSION.FEDEX.V1_OAUTH:
      return v1Client;
    default:
      return v1Client;
  }
}
