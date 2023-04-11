import getConfig from 'next/config';

import { restClient } from '../helpers/rest-client';

const { publicRuntimeConfig } = getConfig();
const baseUrl = `${publicRuntimeConfig.apiUrl}`;

export const userTierService = {
  list,
  create,
  update,
  remove,
};

function list(page, pageSize) {
  if (!page || page <= 0) page = 1
  let url = `${baseUrl}/user-tiers?publicationState=preview&pagination[page]=${page}`
  if (pageSize && pageSize > 0) url += `&pagination[pageSize]=${pageSize}`
  return restClient.get(url, 'admin');
}

function create(req) {
  return restClient.post(`${baseUrl}/user-tiers`, req, 'admin').then((resp) => { return resp?.data });
}

function update(id, req) {
  return restClient.put(`${baseUrl}/user-tiers/${id}`, req, 'admin').then((resp) => { return resp?.data });
}

function remove(id) {
  return restClient.delete(`${baseUrl}/user-tiers/${id}`, 'admin').then((resp) => { return resp?.data });
}