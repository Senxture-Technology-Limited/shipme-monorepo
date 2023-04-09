

export const vendorService = {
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
}

function getVendorServiceMap() {
  return _VENDOR_SERVICE_MAP
}

const _VENDOR_ZONE_MAP = {
  "ups": {
    "import": {
      "z1": "Zone 1",
      "z2": "Zone 2",
      "z3": "Zone 3",
      "z4": "Zone 4",
      "z5": "Zone 5",
      "z6": "Zone 6",
      "z7": "Zone 7",
      "z8": "Zone 8",
      "z9": "Zone 9",
    },
    "export": {
      "z1": "Zone 1",
      "z2": "Zone 2",
      "z3": "Zone 3",
      "z4": "Zone 4",
      "z5": "Zone 5",
      "z6": "Zone 6",
      "z7": "Zone 7",
      "z8": "Zone 8",
      "z9": "Zone 9",
    },
  },
}

function getVendorZoneMap() {
  return _VENDOR_ZONE_MAP
}