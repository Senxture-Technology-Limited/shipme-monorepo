import getConfig from 'next/config';

import { restClient } from '../helpers/rest-client';

const { publicRuntimeConfig } = getConfig();
const baseUrl = `${publicRuntimeConfig.apiUrl}`;

export const rateService = {
    quote,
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
function quote(req) {
    return restClient.post(`${baseUrl}/rating`, req);
}
