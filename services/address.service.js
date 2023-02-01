import getConfig from 'next/config';

import { restClient } from '../helpers/rest-client';

const { publicRuntimeConfig } = getConfig();
const baseUrl = `${publicRuntimeConfig.apiUrl}`;

export const addressService = {
    validate,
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
