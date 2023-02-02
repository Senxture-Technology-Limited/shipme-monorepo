import getConfig from 'next/config';

import { restClient } from '../helpers/rest-client';
import { SP_CODE_MAP } from './constants';

const { publicRuntimeConfig } = getConfig();
const baseUrl = `${publicRuntimeConfig.apiUrl}`;

export const addressService = {
  validate,
  getSpCodeMap,
};

/**
 * @param {{
 *  countryCode: string,
 *  postalCode: string,
 *  stateProvinceCode: string, // optional
 *  city: string // optional
 * }}
 * 
 * @returns {{
 *  error: "Error", // only appear when error exists
 *  result: [{
 *      stateProvinceCode: string,
 *      city: string
 *  }]
 * }}
 */
function validate(req) {
  return restClient.post(`${baseUrl}/address/validate`, req, 'admin');
}

function getSpCodeMap() {
  console.log(SP_CODE_MAP);
  return { ...SP_CODE_MAP } // { "country alpha2" : { "sp code" : "state / province name" } }
}