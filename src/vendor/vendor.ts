import ups from "./ups/ups";
import dhl from "./dhl";

interface Vendor {
  quote(credential, data): Promise<Object>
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
  }

  // TODO : handle no such vendor
}
