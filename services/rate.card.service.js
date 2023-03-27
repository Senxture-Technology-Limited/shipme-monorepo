import getConfig from 'next/config';

import { restClient } from '../helpers/rest-client';

const { publicRuntimeConfig } = getConfig();
const baseUrl = `${publicRuntimeConfig.apiUrl}`;

export const rateCardService = {
    list,
};

/**
 * @returns {{
 *  id: number,
 *  attributes: {
 *      vendor: string,
 *      username: string,
 *      password: string,
 *      access_key: string,
 *      account_no: string,
 *      display_name: string,
 *      createdAt: string,
 *  }
 * }[]}
 */
function list() {
    return restClient.get(`${baseUrl}/rate-cards/list`, 'admin');
}
