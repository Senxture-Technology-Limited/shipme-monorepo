import getConfig from 'next/config';

import { restClient } from '../helpers/rest-client';

const { publicRuntimeConfig } = getConfig();
const baseUrl = `${publicRuntimeConfig.apiUrl}`;

export const rateService = {
    quote,
    getServiceMap,
    getFuelCharges,
};

/**
 * @param {
 *  fromPostalCode: string;
 *  fromCountryCode: string;
 *  toPostalCode: string;
 *  toCountryCode: string;
 *
 *  weight: number;
 *  length: number;
 *  width: number;
 *  height: number;
 *  pieces: number;
 *  service: string;
 * } req 
 * 
 * @returns {Promise<{
 *  credential: {
 *      vendor: string;
 *      username: string;
 *      displayName: string;
 *  };
 *  rate: {
 *      currency: string;
 *      amount: number;
 *  };
 * }>}
 */
function quote(req, userType) {
    return restClient.post(`${baseUrl}/rating`, req, userType);
}

function getServiceMap() {
  return {
    "ups;65": "UPS - Saver",
    "ups;08": "UPS - Expedited",
    "ups;07": "UPS - Express",
    "ups;96": "UPS - Worldwide Express Freight",
    "dhl;P": "DHL - Express Worldwide nondoc",
  }
}

function getFuelCharges() {
  return restClient.get(`${baseUrl}/rating/fuel-charge`, 'admin')
}