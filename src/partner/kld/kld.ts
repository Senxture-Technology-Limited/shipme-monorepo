import moment from "moment";
import { TRACKING_STATUS, VENDOR } from "../../helpers/constants";
import { Channel, CredentialRating, ShipmentOrderResult } from "../../helpers/model";
import { RatingReq } from "../../helpers/request";
import { getPartner } from "../partner";
import omsClient from "./oms.client";
import oisClient from "./ois.client";
const BigNumber = require('bignumber.js')

export default () => ({
  quote,
  submitOrder,
  schedulePickup,

  listChannel,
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

  await schedulePickup(credential, order.pickup, order, order.id, detail.id)

  // mark order as pending tracking
  await strapi.entityService.update("api::shipment-order.shipment-order", order.id, {
    data: {
      track_no: result?.trackNo,
      tracking_status: TRACKING_STATUS.PENDING_PICKUP.code,
      to_track_at: moment().add(TRACKING_STATUS.PENDING_PICKUP.track_after_mins, "minutes").valueOf(),
    },
  })

  return result
}

async function schedulePickup(credential, pickup, order, orderId, detailId) {
  if (!credential) {
    const credentialList = await strapi.entityService.findMany("api::credential.credential", {
      filters: { is_public: true, partner: order.vendor },
      limit: 1,
    })
    credential = credentialList[0]
  }
  return getPartner(order.vendor).schedulePickup(credential, pickup, order, orderId, detailId)
}

function listChannel({ credential }): Promise<Channel[]> {
  return _omsClient.listChannel({ credential: credential })
}

function isSupported({ vendor, from_country_a2, invoice_type }): boolean {
  if (![VENDOR.UPS].includes(vendor)) return false // only support UPS
  if (from_country_a2 != 'HK') return false // only support export
  if (invoice_type == "self_upload") return false // not yet support self upload
  // TODO: OMG not support 3rd party ups account ???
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