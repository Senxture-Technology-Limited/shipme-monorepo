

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

export const _VENDOR_SERVICE_MAP = {
  "ups;65": "UPS - Saver",
  "ups;08": "UPS - Expedited",
  "ups;07": "UPS - Express",
  "ups;96": "UPS - Worldwide Express Freight",
  "dhl;P": "DHL - Express Worldwide nondoc",
  "fedex;FEDEX_INTERNATIONAL_PRIORITY": "FedEx - International Priority®",
  "fedex;INTERNATIONAL_ECONOMY": "FedEx - International Economy®",
}

export const _VENDOR_SERVICE_KEY = Object.entries(_VENDOR_SERVICE_MAP).reduce((acc, [key, value]) => { acc[value] = key; return acc; }, {});

function getVendorServiceMap() {
  return _VENDOR_SERVICE_MAP
}
