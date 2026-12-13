import { Channel, CredentialRating, LocationResult, LocationReq, PickupResult, ShipmentOrderResult, TrackResult } from '../../helpers/model';
import { PARTNER_VERSION, ResultError, TRACKING_STATUS, VENDOR } from '../../helpers/constants';
import { RatingReq } from "../../helpers/request";
import v1Client from './v1/client';
import CredentialDAO from '../../api/dao/services/CredentialDAO';
import { getPartner } from '../partner';
import ShipmentOrderDAO from '../../api/dao/services/ShipmentOrderDAO';
import moment from 'moment';

export default () => ({
  quote,
  submitOrder,
  uploadShipmentDocuments,
  schedulePickup,

  handleCredential,

  listChannel,
  listLocation,
  isSupported,
});


/**
 * rating service
 */

async function quote({ credential, req }: { credential: any, req: RatingReq }): Promise<CredentialRating[]> {
  const client = await getClientByCredential({ credential: credential })
  return client.rate({ credential: credential, req: req })
}

async function submitOrder({ credential, channel, order }): Promise<ShipmentOrderResult> {
  const client = await getClientByCredential({ credential: credential })
  const result = await client.ship({ credential: credential, channel: channel, order: order })

  const detail = await strapi.db.query("api::shipment-order-detail.shipment-order-detail").findOne({
    where: { order_id: order.order_id },
    limit: 1
  })

  await schedulePickup(null, order.pickup, order, order.id, detail.id)

  // mark order as pending tracking
  ShipmentOrderDAO.updateById({
    id: order.id,
    params: {
      track_no: result?.trackNo,
      tracking_status: TRACKING_STATUS.PENDING_PICKUP.code,
      to_track_at: moment().add(TRACKING_STATUS.PENDING_PICKUP.track_after_mins, "minutes").valueOf(),
    }
  })

  return result
}

async function uploadShipmentDocuments() {
  return null
}

async function schedulePickup(credential, pickup, order, orderId, detailId) {
  if (!credential) credential = await CredentialDAO.getCredentialByVendor(order.vendor, { is_k5_default: true })
  if (!credential) credential = await CredentialDAO.getCredentialByVendor(order.vendor)
  return getPartner(order.vendor).schedulePickup(credential, pickup, order, orderId, detailId)
}

async function handleCredential({ credential }) {
  const client = await getClientByCredential({ credential: credential });

  const imageIdList = credential.details?.etd_image_id_list
  if (!imageIdList || imageIdList.length <= 0) await client.handleCredential({ credential });

  return;
}

async function listChannel({ credential }): Promise<Channel[]> {
  const client = await getClientByCredential({ credential: credential });
  return client.listChannel({ credential: credential });
}

async function listLocation({ credential, location }: { credential: any, location: LocationReq }): Promise<LocationResult[]> {
  throw new Error("K5 list location not yet supported");
}

function isSupported(req: RatingReq): boolean {
  if (![VENDOR.UPS, VENDOR.DHL, VENDOR.FEDEX].includes(req.vendor)) return false
  if (req.from?.country_a2 != 'HK') return false; // only support export
  if (req.invoice?.type != undefined && req.invoice?.type != "required") return false; // not support not_required, self upload
  const lithium_cells = req.additional?.lithium_cells;
  if (!!lithium_cells && lithium_cells != "") return false;
  return true;
}

/* Internal */

interface Client {
  rate(params: { credential: any, req: RatingReq }): Promise<CredentialRating[]>
  ship(params: { credential: any, channel: Channel, order: any }): Promise<ShipmentOrderResult>
  handleCredential(params: { credential: any }): Promise<void>
  listChannel(params: { credential: any }): Promise<Channel[]>
}

async function getClientByCredential({ credential }): Promise<Client> {
  switch (credential?.partner_version) {
    case PARTNER_VERSION.K5.V1:
      return v1Client;
    default:
      return v1Client;
  }
}
