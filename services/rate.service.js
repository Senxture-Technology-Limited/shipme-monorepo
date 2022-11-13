import getConfig from 'next/config';

import { restClient } from '../helpers/rest-client';

const { publicRuntimeConfig } = getConfig();
const baseUrl = `${publicRuntimeConfig.apiUrl}`;

export const rateService = {
    quote,
};

/**
 * @param {
 *  fromAddressLine: string;
 *  fromCity: string;
 *  fromStateProvinceCode: string;
 *  fromPostalCode: string;
 *  fromCountryCode: string;
 *
 *  toAddressLine: string;
 *  toCity: string;
 *  toStateProvinceCode: string;
 *  toPostalCode: string;
 *  toCountryCode: string;
 *
 *  weight: number;
 *  length: number;
 *  width: number;
 *  height: number;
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
function quote(req) {
    return restClient.post(`${baseUrl}/rating`, req);
}
