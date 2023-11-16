import ups from "./ups/ups";
import dhl from "./dhl";
import kld from "./kld/kld";
import { RatingReq } from "../helpers/request";

interface Partner {
  quote({ credential, req }: { credential: any, req: RatingReq }): Promise<Object>
  submitOrder(credential, order)
  trackOrder(credential, trackID)
  trackAndUpdateOrder(credential, order)

  isVendorSupported(vendor: string): boolean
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