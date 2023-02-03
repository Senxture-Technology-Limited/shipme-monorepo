/**
 * shipment-order service
 */

import moment from 'moment';

export default {
  create,
}

async function create(data, userType, userId) {
  data.order_id = genAutoId();

  let credentialRatingList = await strapi.service("api::rating.rating").quote({
    service: data.service,
    fromCountryCode: data.shipper_country_a2,
    fromPostalCode: data.shipper_postcode,
    fromStateProvinceCode: data.shipper_spcode,
    fromCity: data.shipper_city,
    toCountryCode: data.receiver_country_a2,
    toPostalCode: data.receiver_postcode,
    toStateProvinceCode: data.receiver_spcode,
    toCity: data.receiver_city,
    packages: data.packages,
    signatureType: data.signature_type,
    declaredValue: data.declared_val_amt,
    dutyAndTaxPayer: data.tnd_pay_by,
  })

  if (!credentialRatingList || credentialRatingList.length <= 0) {
    // TODO throw error
  } else {
    data.credential_rating = credentialRatingList.reduce((prev, curr) => {
      return prev?.rate?.total?.negotiatedAmount < curr?.rate?.total?.negotiatedAmount
    })
  }

  // TODO wrap into transaction
  let order = await strapi.entityService.create("api::shipment-order.shipment-order", { data: data })
  await strapi.entityService.create("api::shipment-order-snapshot.shipment-order-snapshot", {
    data: {
      order_id: order.order_id,
      snapshot: order,
      operator_type: userType,
      operator_id: userId,
      description: 'Order Created',
    }
  })
}

function genAutoId() {
  // (YYMMDDHHmmss + 3位 random) => 32 進制 => UPPER CASE
  const idPrefix = parseInt(moment().format('YYMMDDHHmmss')).toString(32).toUpperCase()
  const salt = Math.floor(Math.random() * 2).toString()
  return idPrefix + salt;
}