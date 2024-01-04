import ups from "./ups/ups";
import dhl from "./dhl/dhl";
import fedex from "./fedex/fedex";
import kld from "./kld/kld";
import { RatingReq } from "../helpers/request";
import { CredentialRating, ShipmentOrderResult, TrackResult } from '../helpers/model';
import { ResultError } from "../helpers/constants";

interface Partner {
  quote({ credential, req }: { credential: any, req: RatingReq }): Promise<CredentialRating>
  submitOrder({ credential, order })
  schedulePickup(credential, pickup, order, orderId, orderDetailId)

  isSupported(order): boolean
}

export function getPartner(partner): Partner {
  switch (partner) {
    case "ups":
      return ups();
    case "dhl":
      return dhl();
    case "fedex":
      return fedex();
    case "kld":
      return kld();
  }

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