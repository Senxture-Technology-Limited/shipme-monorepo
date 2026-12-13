import getConfig from 'next/config';

import { restClient } from '../helpers/rest-client';

const { publicRuntimeConfig } = getConfig();
const baseUrl = `${publicRuntimeConfig.apiUrl}`;

export const pssService = {
  list,
};

function list() {
  return restClient.get(`${baseUrl}/vendor-country-pss/list`, 'admin');
}
