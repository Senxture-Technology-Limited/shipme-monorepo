

export const vendorService = {
  getVendorMap,
  getVendorServiceMap,
};

const _VENDOR_MAP = {
  "ups": "UPS",
  "dhl": "DHL",
  "fedex": "FedEx",
}

function getVendorMap() {
  return _VENDOR_MAP
}

const _VENDOR_SERVICE_MAP = {
  "ups;65": "UPS - Saver",
  "ups;08": "UPS - Expedited",
  "ups;07": "UPS - Express",
  "ups;96": "UPS - Worldwide Express Freight",
  "dhl;Q": "DHL - MEDICAL EXPRESS",
}

function getVendorServiceMap() {
  return _VENDOR_SERVICE_MAP
}
