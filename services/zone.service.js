import getConfig from 'next/config';

import { restClient } from '../helpers/rest-client';
import { VENDOR_ZONE_MAP } from './constants';

const { publicRuntimeConfig } = getConfig();
const baseUrl = `${publicRuntimeConfig.apiUrl}`;

export const zoneService = {
  getFullZoneMap,
  getZoneMap,

  list,
};

function getFullZoneMap() {
  return _ZONE_MAP
}

function getZoneMap(vendor) {
  let zoneMap = VENDOR_ZONE_MAP[vendor] || {}
  return zoneMap
}

function list() {
  return restClient.get(`${baseUrl}/vendor-country-zones/list`, 'admin');
}
