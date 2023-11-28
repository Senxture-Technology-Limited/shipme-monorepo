import ups from "./ups/ups";
import dhl from "./dhl";
import kld from "./kld/kld";
import { RatingReq } from "../helpers/request";
import { CredentialRating } from '../helpers/model';

interface Partner {
  quote({ credential, req }: { credential: any, req: RatingReq }): Promise<CredentialRating>
  submitOrder(credential, order)
  trackOrder(credential, trackID)
  trackAndUpdateOrder({ credential, order, detail })
  schedulePickup(credential, pickup, order, orderId, orderDetailId)

  isSupported(order): boolean
}

export function getPartner(partner): Partner {
  switch (partner) {
    case "ups":
      return ups();
    case "dhl":
      return dhl();
    case "kld":
      return kld();
  }

  // TODO : handle no such vendor
}

export function getVendor(vendor): Partner {
  switch (vendor) {
    case "ups":
      return ups();
    case "dhl":
      return dhl();
  }
}