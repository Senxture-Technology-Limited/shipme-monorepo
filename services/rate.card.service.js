import getConfig from 'next/config';

import { restClient } from '../helpers/rest-client';

const { publicRuntimeConfig } = getConfig();
const baseUrl = `${publicRuntimeConfig.apiUrl}`;

export const rateCardService = {
  list,
  createOrUpdate,
  updatePrices,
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

function createOrUpdate({ collectionId, name, vendorService, delivery_type, collectionType, isPublic, packageType, rateCardList }) {
  return restClient.post(`${baseUrl}/rate-card/create-or-update`, {
    collection_id: !!collectionId ? collectionId : null,
    name: name,
    vendor_service: vendorService,
    delivery_type: delivery_type,
    collection_type: collectionType,
    public: isPublic,
    package_type: packageType || null,
    rate_card_list: rateCardList,
  }, 'admin');
}

function updatePrices({ updates }) {
  return restClient.post(`${baseUrl}/rate-card/update-prices`, {
    updates: updates,
  }, 'admin');
}
