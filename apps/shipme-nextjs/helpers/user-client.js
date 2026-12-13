
import { strapiClient } from "./strapi-client";

export const userClient = {
  shipmentBatchGet,
  shipmentBatchList,
  shipmentList,
};

/* 
 * pagination: { page, size, order_by_list }
 */
async function shipmentBatchGet({ filter: { id }, additional: { isShipmentRequired } }) {
  let filterParams = {}
  let additionalParams = {}
  if (id) filterParams.id = id;
  if (isShipmentRequired) additionalParams.is_shipment_required = isShipmentRequired;
  let req = { filter: filterParams, additional: additionalParams }
  return await strapiClient.post(`/v1/user/shipment/batch-get`, req, 'user');
}

/* 
 * pagination: { page, size, order_by_list }
 */
async function shipmentBatchList({ filter: { }, pagination }) {
  let filterParams = {}
  let req = { filter: filterParams, pagination: pagination }
  return await strapiClient.post(`/v1/user/shipment/batch-list`, req, 'user');
}

/* 
 * pagination: { page, size, order_by_list }
 */
async function shipmentList({ filter: { status, reviewResult, fromDate, tillDate, batchId }, pagination, additional }) {
  let filterParams = {}
  if (status) filterParams.status = status;
  if (reviewResult) filterParams.review_result = reviewResult;
  if (fromDate) filterParams.from_date = fromDate;
  if (tillDate) filterParams.till_date = tillDate;
  if (batchId) filterParams.batch_id = batchId;
  let req = { filter: filterParams, pagination: pagination, additional: additional }
  return await strapiClient.post(`/v1/user/shipment/list`, req, 'user');
}