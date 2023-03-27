import getConfig from 'next/config';

import { restClient } from '../helpers/rest-client';

const { publicRuntimeConfig } = getConfig();
const baseUrl = `${publicRuntimeConfig.apiUrl}`;

export const userTierService = {
  list,
};

function list() {
  return restClient.get(`${baseUrl}/user-tiers?pagination[page]=1&pagination[pageSize]=99999`, 'admin');
}
