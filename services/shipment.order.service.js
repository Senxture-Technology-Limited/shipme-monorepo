import getConfig from 'next/config';

import { restClient } from '../helpers/rest-client';

const { publicRuntimeConfig } = getConfig();
const baseUrl = `${publicRuntimeConfig.apiUrl}`;

export const shipmentOrderService = {
  getById,
  list,
  create,
  update,
};

function getById(id, userType) {
  return restClient.get(`${baseUrl}/shipment-orders/get/${id}`, userType);
}

/**
 */
function list(userType) {
  return restClient.get(`${baseUrl}/shipment-orders/list`, userType);
}

/**
 * @param {
 * }
 * @returns {{
 * }}
 */
function create(req, userType) {
  return restClient.post(`${baseUrl}/shipment-orders/create`, req, userType).then((resp) => { return resp?.data });
}

/**
 * @param {
 * }
 * @returns {{
 * }}
 */
function update(id, updateParams, userType) {
  return restClient.post(`${baseUrl}/shipment-orders/update`, {
    order_id: id,
    update: updateParams,
  }, userType).then((resp) => { return resp?.data });
}

/**
 * 
 * @param {string} id 
 * @returns {{
 * }}
 */
function remove(id, userType) {
  return restClient.delete(`${baseUrl}/shipment-orders/${id}`, userType).then((resp) => { return resp?.data });
}