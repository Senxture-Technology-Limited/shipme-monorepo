/**
 * rate-card service
 */

import { factories } from '@strapi/strapi';

export default {
  ...factories.createCoreService('api::rate-card.rate-card'),

  matchRateCardCollection,
  matchRateCard,
}

async function get(meta) {
  return (await strapi.entityService.findMany(
    "api::rate-card.rate-card",
    {
      ...meta,
      limit: 1,
    },
  ))[0];
}

async function matchRateCardCollection({ vendor, service, isExport, collectionIdList }) {
  const deliveryType = isExport ? "export" : "import"
  const collectionList = await strapi.db.query("api::rate-card-collection.rate-card-collection").findMany({
    where: {
      vendor: vendor,
      vendor_service: service,
      delivery_type: deliveryType,
      collection_id: { $in: collectionIdList },
    },
    limit: 1
  }) || []
  console.log("omg", vendor, service, deliveryType, collectionIdList, collectionList)
  return collectionList[0]
}

async function matchRateCard({
  collectionId, vendor, isExport, countryAlpha2, rateCardWeight,
}) {
  const deliveryType = isExport ? "export" : "import"

  const commonMeta = { sort: { weight_from: 'desc' } }
  const commonFilters = {
    collection_id: collectionId,
    weight_from: { $lte: rateCardWeight },
  }

  let rateCard = await get({
    ...commonMeta,
    filters: {
      to_code_type: "country_alpha_2",
      to_code: countryAlpha2
    },
  });

  const zone = await strapi
    .service('api::vendor-country-zone.vendor-country-zone')
    .get({
      filters: {
        vendor: vendor,
        delivery_type: deliveryType,
        country_alpha_2: countryAlpha2,
      }
    });
  if (!zone) throw new Error("Unsupported Country Code: " + countryAlpha2)
  rateCard = rateCard || await get({
    ...commonMeta,
    filters: { ...commonFilters, to_code_type: "zone", to_code: zone.zone_code },
  })
  if (!rateCard) return null

  return { ...rateCard, zone_code: zone?.zone_code }
}