import moment from "moment";
import { TRACKING_STATUS, VENDOR } from "../../helpers/constants";
import { Channel, CredentialRating, LocationResult, LocationReq, ShipmentOrderResult } from "../../helpers/model";
import { RatingReq } from "../../helpers/request";
import { getPartner } from "../partner";
import omsClient from "./oms.client";
import oisClient from "./ois.client";
import CredentialDAO from "../../api/dao/services/CredentialDAO";
const BigNumber = require('bignumber.js')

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

const _oisClient = oisClient();
const _omsClient = omsClient();

/* Public Methods */

async function quote({ credential, req }: { credential: any, req: RatingReq }): Promise<CredentialRating[]> {
  const client = await _getClientByPartnerVersion({ partnerVersion: credential?.partner_version })
  const result = await client.rating({ credential: credential, req: req });
  return result
}

async function submitOrder({ credential, channel, order }) {
  const client = await _getClientByPartnerVersion({ partnerVersion: credential?.partner_version })
  const result = await client.shipping({ credential: credential, channel: channel, order: order })

  const detail = await strapi.db.query("api::shipment-order-detail.shipment-order-detail").findOne({
    where: { order_id: order.order_id },
    limit: 1
  })

  await schedulePickup(null, order.pickup, order, order.id, detail.id)

  // mark order as pending tracking
  await strapi.entityService.update("api::dao.shipment-order", order.id, {
    data: {
      track_no: result?.trackNo,
      tracking_status: TRACKING_STATUS.PENDING_PICKUP.code,
      to_track_at: moment().add(TRACKING_STATUS.PENDING_PICKUP.track_after_mins, "minutes").valueOf(),
    },
  })

  return result
}

async function uploadShipmentDocuments() {
  return null
}

async function schedulePickup(credential, pickup, order, orderId, detailId) {
  if (!credential) credential = await CredentialDAO.getCredentialByVendor(order.vendor, { is_kld_default: true })
  if (!credential) credential = await CredentialDAO.getCredentialByVendor(order.vendor)
  return getPartner(order.vendor).schedulePickup(credential, pickup, order, orderId, detailId)
}

function listChannel({ credential }): Promise<Channel[]> {
  return _omsClient.listChannel({ credential: credential })
}

async function listLocation({ credential, location }: { credential: any, location: LocationReq }): Promise<LocationResult[]> {
  throw new Error("KLD list location not yet supported");
}

function handleCredential(params: { credential: any }): Promise<void> {
  return;
}

function isSupported(req: RatingReq): boolean {
  if (![VENDOR.UPS, VENDOR.DHL, VENDOR.FEDEX].includes(req.vendor)) return false
  if (req.from?.country_a2 != 'HK') return false // only support export
  const lithium_cells = req.additional?.lithium_cells
  if (!!lithium_cells && lithium_cells != "") return false
  return true
}

/* Internal */

async function _getClientByPartnerVersion({ partnerVersion }) {
  switch (partnerVersion) {
    case "v1":
      return v1Client;
  }
}

const v1Client = {
  rating: _omsClient.rating,
  shipping: _oisClient.shipping,
}