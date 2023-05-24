import getConfig from 'next/config';

import { restClient } from '../helpers/rest-client';

const { publicRuntimeConfig } = getConfig();
const baseUrl = `${publicRuntimeConfig.apiUrl}`;

export const shipmentOrderService = {
  getById,
  list,
  quote,
  create,
  update,
  submitReview,

  getCmOrInch,
  getKgOrPounds,

  getStatusDisplayName,
};

function getById(id, userType) {
  return restClient.get(`${baseUrl}/shipment-orders/get?id=${id}`, userType);
}

/**
 */
function list(userType, { status, reviewResult, fromDate, tillDate, isDetailRequired}) {
  let query = []
  if (status) query.push("status=" + status)
  if (reviewResult) query.push("review_result=" + reviewResult)
  if (fromDate) query.push("from_date=" + fromDate)
  if (tillDate) query.push("till_date=" + tillDate)
  if (isDetailRequired) query.push("is_detail_required=" + isDetailRequired);

  return restClient.get(`${baseUrl}/shipment-orders/list${query ? `?${query.join('&')}` : ""}`, userType);
}

/**
 * @param {
* }
* @returns {{
* }}
*/
function quote(req, userType) {
  return restClient.post(`${baseUrl}/shipment-orders/quote`, req, userType);
}

/**
 * @param {
 * }
 * @returns {{
 * }}
 */
function create(req, userType) {
  return restClient.post(`${baseUrl}/shipment-orders/create`, req, userType);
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
  }, userType);
}

/**
 * 
 * @param {string} id 
 * @returns {{
 * }}
 */
function submitReview(id, { reviewResult, reviewReason, priceAmt, priceCcy }, userType) {
  return restClient.post(`${baseUrl}/shipment-orders/review`, {
    orderId: id,
    reviewResult, reviewReason, priceAmt, priceCcy
  }, userType).then((resp) => { return resp?.data });
}

function getCmOrInch(order) {
  return isOrderMetric(order) ? "CM" : "IN";
}

function getKgOrPounds(order) {
  return isOrderMetric(order) ? "KG" : "Pounds";
}

function isOrderMetric(order) {
  return order.shipper_country_a2.toLowerCase() == "HK".toLowerCase()
}

const STATUS_DISPLAY_NAME = {
  "pending_submit": "Pending Submit",
  "submitted": "Submitted",
  "approved": "Approved",
  "rejected": "Rejected",
}

function getStatusDisplayName(order) {
  let status = order.status;
  if (status == "reviewed") {
    status = order.review_result;
  }

  return STATUS_DISPLAY_NAME[status] || status;
}
