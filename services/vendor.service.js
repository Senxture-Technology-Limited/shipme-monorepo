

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
  "dhl;P": "DHL - Express Worldwide nondoc",
  "fedex;FEDEX_INTERNATIONAL_PRIORITY": "FedEx - 國際優先速遞服務®",
  "fedex;INTERNATIONAL_ECONOMY": "FedEx - 國際經濟速遞服務®",
}

function getVendorServiceMap() {
  return _VENDOR_SERVICE_MAP
}
