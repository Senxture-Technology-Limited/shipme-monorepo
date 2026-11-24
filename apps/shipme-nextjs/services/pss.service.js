import getConfig from 'next/config';

import { restClient } from '../helpers/rest-client';

const { publicRuntimeConfig } = getConfig();
const baseUrl = `${publicRuntimeConfig.apiUrl}`;

export const pssService = {
  list,
  listVersions,
  getVersion,
  getTemplate,
  previewVersion,
  createVersion,
  cancelVersion,
};

// PSS rows currently in effect
function list() {
  return restClient.get(`${baseUrl}/vendor-country-pss/list`, 'admin');
}

function listVersions({ vendor, service, delivery_type } = {}) {
  return restClient.post(`${baseUrl}/vendor-country-pss/version/list`, { vendor, service, delivery_type }, 'admin');
}

function getVersion(versionId) {
  return restClient.post(`${baseUrl}/vendor-country-pss/version/get`, { version_id: versionId }, 'admin');
}

function getTemplate({ vendor, service, delivery_type }) {
  return restClient.post(`${baseUrl}/vendor-country-pss/version/template`, { vendor, service, delivery_type }, 'admin');
}

// req: { vendor, service, delivery_type, effective_at: 'YYYY-MM-DD', remarks, rows: [{ country_alpha_2, pss, line }] }
function previewVersion(req) {
  return restClient.post(`${baseUrl}/vendor-country-pss/version/preview`, req, 'admin');
}

function createVersion(req) {
  return restClient.post(`${baseUrl}/vendor-country-pss/version/create`, req, 'admin');
}

function cancelVersion(versionId) {
  return restClient.post(`${baseUrl}/vendor-country-pss/version/cancel`, { version_id: versionId }, 'admin');
}
