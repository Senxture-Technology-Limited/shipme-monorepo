/**
 * rate-card service
 */

import { factories } from '@strapi/strapi';

export default {
  ...factories.createCoreService('api::rate-card.rate-card'),

  matchPublicRateCardCollection,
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

async function matchPublicRateCardCollection({ vendor, service, isExport }) {
  const deliveryType = isExport ? "export" : "import"
  const collectionList = await strapi.db.query("api::dao.rate-card-collection").findMany({
    where: {
      vendor: vendor,
      vendor_service: service,
      delivery_type: deliveryType,
      public: true,
    },
    limit: 1
  }) || []
  return collectionList[0]
}

async function matchRateCardCollection({ vendor, service, isExport, collectionIdList }) {
  const deliveryType = isExport ? "export" : "import"
  const collectionList = await strapi.db.query("api::dao.rate-card-collection").findMany({
    where: {
      vendor: vendor,
      vendor_service: service,
      delivery_type: deliveryType,
      collection_id: { $in: collectionIdList },
    },
    limit: 1
  }) || []
  return collectionList[0]
}

async function matchRateCard({
  collectionId, countryAlpha2, rateCardWeight, zone,
}) {
  const commonMeta = { sort: { weight_from: 'desc' } }
  const commonFilters = {
    collection_id: collectionId,
    weight_from: { $lte: rateCardWeight },
  }

  let rateCard = await get({
    ...commonMeta,
    filters: {
      ...commonFilters, 
      to_code_type: "country_alpha_2",
      to_code: countryAlpha2
    },
  });

  rateCard = rateCard || await get({
    ...commonMeta,
    filters: { ...commonFilters, to_code_type: "zone", to_code: zone.zone_code },
  })
  if (!rateCard) return null

  return { ...rateCard, zone_code: zone?.zone_code }
}