import { VENDOR_MAP } from "../components/constants/vendor";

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

function getVendorServiceMap() {
  let vendorServiceMap = {}
  Object.entries(VENDOR_MAP).forEach(([vendor, m]) => {
    Object.entries(m.service_map || {}).forEach(([service, s]) => {
      vendorServiceMap[`${vendor};${service}`] = `${m.name} - ${s.name}`
    })
  })
  return vendorServiceMap;
}

export const _VENDOR_SERVICE_MAP = getVendorServiceMap();
export const _VENDOR_SERVICE_KEY = Object.entries(_VENDOR_SERVICE_MAP).reduce((acc, [key, value]) => { acc[value] = key; return acc; }, {});
