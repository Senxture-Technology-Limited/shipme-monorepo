
const _VENDOR_SERVICE_MAP = {
  "ups;65": "UPS - Saver",
  "ups;08": "UPS - Expedited",
  "ups;07": "UPS - Express",
  "ups;96": "UPS - Worldwide Express Freight",
  "dhl;P": "DHL - Express Worldwide nondoc",
}

export const vendorService = {
  getVendorServiceMap,
};

function getVendorServiceMap() {
  return _VENDOR_SERVICE_MAP
}
