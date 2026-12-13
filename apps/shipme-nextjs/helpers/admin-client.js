
import { strapiClient } from "./strapi-client";

export const adminClient = {
  shipmentList,
};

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
  return await strapiClient.post(`/v1/admin/shipment/list`, req, 'admin');
}
