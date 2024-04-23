import ups from "./ups/ups";
import dhl from "./dhl/dhl";
import fedex from "./fedex/fedex";
import { RatingReq } from "../helpers/request";
import { Channel, CredentialRating, ShipmentOrderResult, TrackResult } from '../helpers/model';
import { ResultError } from "../helpers/constants";
import kld from "./kld/kld";

interface Partner {
  quote({ credential, req }: { credential: any, req: RatingReq }): Promise<CredentialRating[]>
  submitOrder({ credential, channel, order })
  schedulePickup(credential, pickup, order, orderId, orderDetailId)

  listChannel({ credential }): Promise<Channel[]>
  isSupported(req: RatingReq): boolean
}

interface PartnerMap {
  [partnerId: string]: Partner;
}
let PARTNER_MAP: PartnerMap = {
  ups: ups(),
  dhl: dhl(),
  fedex: fedex(),
  kld: kld(),
}

export function getPartner(partnerId): Partner {
  return PARTNER_MAP[partnerId]
  // TODO : handle no such partner
}

interface Vendor {
  track({ credential, trackNo }): Promise<[TrackResult, ResultError]>
}

export function getVendor(vendor): Vendor {
  switch (vendor) {
    case "ups":
      return ups();
    case "dhl":
      return dhl();
    case "fedex":
      return fedex();
  }

  // TODO : handle no such vendor
}