import getConfig from 'next/config';

import { restClient } from '../helpers/rest-client';

const { publicRuntimeConfig } = getConfig();
const baseUrl = `${publicRuntimeConfig.apiUrl}`;

export const rateService = {
  quote,
  getServiceDisplayMap,
  getFuelCharges,
  getVendorFuelSurcharges,
  getServiceUpsCopySymbolMap,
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

function getServiceDisplayMap() {
  return {
    "ups;65": "Express Saver",
    "ups;08": "Expedited",
    "ups;07": "Express",
    "ups;96": "Worldwide Express Freight",
    "dhl;P": "Express Worldwide nondoc",
  }
}

function getFuelCharges({ page, pageSize }) {
  return restClient.get(`${baseUrl}/ups-fuel-surcharges?publicationState=preview&pagination[page]=${page}&pagination[pageSize]=${pageSize}&sort=date:desc`, 'admin')
}

function getVendorFuelSurcharges(userType = 'admin') {
  const path = userType === 'admin' ? '/v1/admin/fuel/surcharges' : '/v1/user/fuel/surcharges';
  return restClient.get(`${baseUrl}${path}`, userType)
}

function getServiceUpsCopySymbolMap() {
  return {
    "ups;65": "1P",
    "ups;08": "2",
    "ups;07": "1",
    "ups;96": "1P",
  }
}