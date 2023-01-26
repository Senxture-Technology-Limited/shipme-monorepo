import getConfig from 'next/config';

import { restClient } from '../helpers/rest-client';

const { publicRuntimeConfig } = getConfig();
const baseUrl = `${publicRuntimeConfig.apiUrl}`;

export const shipmentOrderService = {
  list,
  create,
};

/**
 */
function list() {
  return restClient.get(`${baseUrl}/shipment-orders/list`);
}

/**
 * @param {
 * }
 * @returns {{
 * }}
 */
function create(req) {
  return restClient.post(`${baseUrl}/shipment-orders/create`, req).then((resp) => { return resp.data });
}

/**
 * @param {
 * }
 * @returns {{
 * }}
 */
function update(id, req) {
  return restClient.put(`${baseUrl}/shipment-orders/${id}`, req).then((resp) => { return resp.data });
}

/**
 * 
 * @param {string} id 
 * @returns {{
 * }}
 */
function remove(id) {
  return restClient.delete(`${baseUrl}/shipment-orders/${id}`).then((resp) => { return resp.data });
}