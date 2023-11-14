import ups from "./ups/ups";
import dhl from "./dhl";
import kld from "./kld/kld";
import { RatingReq } from "../helpers/request";

interface Vendor {
  quote({ credential, req }: { credential: any, req: RatingReq }): Promise<Object>
  submitOrder(credential, order)
  trackOrder(credential, trackID)
  trackAndUpdateOrder(credential, order)
}

export function getVendor(vendor): Vendor {
  switch (vendor) {
    case "ups":
      return ups();
    case "dhl":
      return dhl();
    case "kld":
      return kld();
  }

  // TODO : handle no such vendor
}
