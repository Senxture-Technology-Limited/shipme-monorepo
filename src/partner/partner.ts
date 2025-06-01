import ups from "./ups/ups";
import dhl from "./dhl/dhl";
import fedex from "./fedex/fedex";
import { RatingReq } from "../helpers/request";
import { Channel, CredentialRating, ShipmentOrderResult, TrackResult } from '../helpers/model';
import { ResultError, VENDOR } from "../helpers/constants";
import kld from "./kld/kld";
import { VendorFuelSurchargeVO } from "../models/vo";
import k5 from "./k5/k5";

interface Partner {
  quote({ credential, req }: { credential: any, req: RatingReq }): Promise<CredentialRating[]>
  submitOrder({ credential, channel, order }): Promise<ShipmentOrderResult>
  schedulePickup(credential, pickup, order, orderId, orderDetailId)

  handleCredential(params: { credential: any }): Promise<void>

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
  k5: k5(),
}

export function getPartner(partnerId): Partner {
  return PARTNER_MAP[partnerId]
  // TODO : handle no such partner
}

interface Vendor {
  track({ credential, trackNo }): Promise<[TrackResult, ResultError]>
  fetchFuelSurchargeList(): Promise<VendorFuelSurchargeVO[]>
}

export function getVendor(vendor): Vendor {
  switch (vendor) {
    case VENDOR.UPS:
      return ups();
    case VENDOR.DHL:
      return dhl();
    case VENDOR.FEDEX:
      return fedex();
  }

  // TODO : handle no such vendor
}