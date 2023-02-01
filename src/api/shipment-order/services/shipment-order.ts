/**
 * shipment-order service
 */

import moment from 'moment';

export default {
  create,
}

async function create(data, userType, userId) {
  data.order_id = genAutoId();

  // TODO wrap into transaction
  let order = await strapi.entityService.create("api::shipment-order.shipment-order", { data: data })
  await strapi.entityService.create("api::shipment-order-snapshot.shipment-order-snapshot", { data: {
    order_id: order.order_id,
    snapshot: order,
    operator_type: userType,
    operator_id: userId,
    description: 'Order Created',
  }})
}

function genAutoId() {
  // (YYMMDDHHmmss + 3位 random) => 32 進制 => UPPER CASE
  const idPrefix = parseInt(moment().format('YYMMDDHHmmss')).toString(32).toUpperCase()
  const salt = Math.floor(Math.random() * 2).toString()
  return idPrefix + salt;
}