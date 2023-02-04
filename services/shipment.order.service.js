import getConfig from 'next/config';

import { restClient } from '../helpers/rest-client';

const { publicRuntimeConfig } = getConfig();
const baseUrl = `${publicRuntimeConfig.apiUrl}`;

export const shipmentOrderService = {
  getById,
  list,
  create,
  update,
  submitReview,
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
    orderId: id,
    updateParams: updateParams,
  }, userType).then((resp) => { return resp?.data });
}

/**
 * 
 * @param {string} id 
 * @returns {{
 * }}
 */
function submitReview(id, {reviewResult, reviewReason, priceAmt, priceCcy}, userType) {
  return restClient.post(`${baseUrl}/shipment-orders/review`, {
    orderId: id,
    reviewResult, reviewReason, priceAmt, priceCcy
  }, userType).then((resp) => { return resp?.data });
}