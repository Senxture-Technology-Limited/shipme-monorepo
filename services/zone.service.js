import getConfig from 'next/config';

import { restClient } from '../helpers/rest-client';

const { publicRuntimeConfig } = getConfig();
const baseUrl = `${publicRuntimeConfig.apiUrl}`;

export const zoneService = {
  getFullZoneMap,
  getZoneMap,

  list,
};

// TODO: OMG actually shall load from server ?
const _ZONE_MAP = {
  "ups": {
    "import": {
      1: "Zone 1",
      2: "Zone 2",
      3: "Zone 3",
      4: "Zone 4",
      5: "Zone 5",
      6: "Zone 6",
      7: "Zone 7",
      8: "Zone 8",
      9: "Zone 9",
      10: "Zone 10",
    },
    "export": {
      1: "Zone 1",
      2: "Zone 2",
      3: "Zone 3",
      4: "Zone 4",
      5: "Zone 5",
      6: "Zone 6",
      7: "Zone 7",
      8: "Zone 8",
      9: "Zone 9",
      10: "Zone 10",
    },
  },
  "dhl": {
    "export": {
      1: "Zone 1",
      2: "Zone 2",
      3: "Zone 3",
      4: "Zone 4",
      5: "Zone 5",
      6: "Zone 6",
      7: "Zone 7",
      8: "Zone 8",
      9: "Zone 9",
      10: "Zone 10",
    },
    // TODO: OMG DHL import
  },
}

function getFullZoneMap() {
  return _ZONE_MAP
}

function getZoneMap(vendor, delivery_type) {
  let zoneMap = _ZONE_MAP[vendor] || {}
  zoneMap = zoneMap[delivery_type] || {}
  return zoneMap
}

function list() {
  return restClient.get(`${baseUrl}/vendor-country-zones/list`, 'admin');
}
