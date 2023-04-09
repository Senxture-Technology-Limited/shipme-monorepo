import getConfig from 'next/config';

import { restClient } from '../helpers/rest-client';

const { publicRuntimeConfig } = getConfig();
const baseUrl = `${publicRuntimeConfig.apiUrl}`;

export const rateCardService = {
    list,
    createOrUpdate,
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

function createOrUpdate({ vendorService, userTier, delivery_type, rateCardList }) {
    return restClient.post(`${baseUrl}/rate-cards/create-or-update`, { 
      vendor_service: vendorService, 
      user_tier: userTier, 
      delivery_type: delivery_type, 
      rate_card_list: rateCardList,
    }, 'admin');
}
