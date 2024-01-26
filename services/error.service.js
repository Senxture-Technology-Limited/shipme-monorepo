import getConfig from 'next/config';
import { restClient } from '../helpers/rest-client';

const { publicRuntimeConfig } = getConfig();
const baseUrl = `${publicRuntimeConfig.apiUrl}`;

export default {
  all,
};

function all() {
  return restClient.get(`${baseUrl}/admin/error/all`, 'admin');
}
