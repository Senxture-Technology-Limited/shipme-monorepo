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
  return restClient.post(`${baseUrl}/rate-card/all`, 'admin');
}

function createOrUpdate({ collectionId, name, vendorService, userTier, delivery_type, collectionType, isPublic, rateCardList }) {
  return restClient.post(`${baseUrl}/rate-card/create-or-update`, {
    collection_id: !!collectionId ? collectionId : null,
    name: name,
    vendor_service: vendorService,
    user_tier: userTier,
    delivery_type: delivery_type,
    collection_type: collectionType,
    public: isPublic,
    rate_card_list: rateCardList,
  }, 'admin');
}
