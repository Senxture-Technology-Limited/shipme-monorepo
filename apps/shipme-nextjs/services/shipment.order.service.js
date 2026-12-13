import getConfig from 'next/config';

import { restClient } from '../helpers/rest-client';
import moment from 'moment-timezone';
import { USER_TYPE } from './constants';

const { publicRuntimeConfig } = getConfig();
const baseUrl = `${publicRuntimeConfig.apiUrl}`;

export const shipmentOrderService = {
  getById,
  list,
  quote,
  create,
  update,
  submitReview,
  remove,
  canDelete,
  cancelPickup,
  reschedulePickup,

  createInBatch,

  getStatusDisplayName,
  getTrackingStatusDisplayName,
  getTrackNo,

  quoteAndSaveDraft,
  saveDraft,
  quoteByRateCard,
};

function getById(id, userType) {
  return restClient.get(`${baseUrl}/shipment-orders/get?id=${id}`, userType);
}

/**
 */
function list(userType, { status, reviewResult, fromDate, tillDate, isDetailRequired }) {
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

function remove(id, userType) {
  return restClient.post(`${baseUrl}/shipment-orders/delete`, {
    orderId: id,
  }, userType);
}

function submitReview(id, { reviewResult, reviewReason, priceAmt, priceCcy }, userType) {
  return restClient.post(`${baseUrl}/shipment-orders/review`, {
    orderId: id,
    reviewResult, reviewReason, priceAmt, priceCcy
  }, userType).then((resp) => { return resp?.data });
}

function cancelPickup(id, { reason } = {}) {
  return restClient.post(`${baseUrl}/shipment-orders/pickup/cancel`, { orderId: id, reason }, USER_TYPE.ADMIN);
}

/**
 * @param {{ pickupDate: string, readyTime: string, closeTime: string }} pickupDate YYYYMMDD, times HHmm in the shipper's local time
 */
function reschedulePickup(id, { pickupDate, readyTime, closeTime }) {
  return restClient.post(`${baseUrl}/shipment-orders/pickup/reschedule`, { orderId: id, pickupDate, readyTime, closeTime }, USER_TYPE.ADMIN);
}

async function createInBatch({ req }) {
  return await restClient.post(`${baseUrl}/v1/user/shipment/batch-create`, req, USER_TYPE.USER);
}

const STATUS_DISPLAY_NAME = {
  "draft": "Draft",
  "pending_submit": "Pending Submit",
  "submitted": "Submitted",
  "approved": "Approved",
  "rejected": "Rejected",
  "deleted": "Deleted",
  "cancelled": "Cancelled",
}

function getStatusDisplayName(order) {
  let status = order.status;
  if (status == "reviewed") {
    status = order.review_result;
  }

  return STATUS_DISPLAY_NAME[status] || status;
}

function canDelete(order) {
  if (!order) return false
  return order.status !== "deleted" && order.status !== "cancelled"
}

function getTrackingStatusDisplayName(order) {
  let display = order.tracking_status?.replace("_", " ").toUpperCase();
  let style = {}

  if (display == "PROCESSING") {
    const now = moment()
    const created = moment(order.createdAt)
    const daysProcessed = now.diff(created, 'days');

    display = display + ` (${daysProcessed} days)`
    if (daysProcessed > 3) {
      style = { color: 'red' }
    }
  }

  return <span style={style}>{display}</span>
}

function getTrackNo(order) {
  return order.track_no || order.detail?.vendor_resp?.ShipmentResponse?.ShipmentResults?.ShipmentIdentificationNumber || order.detail?.vendor_resp?.body?.transNo
}

/* v1 */

async function quoteAndSaveDraft({ draftId, order }) {
  return restClient.post(`${baseUrl}/v1/user/shipment/draft-quote`, {
    draft_id: draftId,
    order: order,
  }, USER_TYPE.USER);
}

async function saveDraft({ draftId, order }) {
  return restClient.post(`${baseUrl}/v1/user/shipment/draft-save`, {
    draft_id: draftId,
    order: order,
  }, USER_TYPE.USER);
}

async function quoteByRateCard(req) {
  return restClient.post(`${baseUrl}/v1/user/shipment/quote`, req, USER_TYPE.USER);
}