import ups from "./ups";
import dhl from "./dhl";

interface Vendor {
  quote(credential, data): Promise<Object>
  createOrder(credential, order): Promise<Object>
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
