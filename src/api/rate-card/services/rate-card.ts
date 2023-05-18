/**
 * rate-card service
 */

import { factories } from '@strapi/strapi';

export default {
  ...factories.createCoreService('api::rate-card.rate-card'),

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

async function matchRateCard({
  vendor, service, isExport, userTier, countryAlpha2, rateCardWeight,
}) {
  const deliveryType = isExport ? "export" : "import"

  const commonMeta = { sort: { weight_from: 'desc' } }
  const commonFilters = {
    vendor: vendor,
    vendor_service: service,
    user_tier: userTier,
    delivery_type: deliveryType,
    weight_from: { $lte: rateCardWeight },
  }

  let rateCard = await get({
    ...commonMeta,
    filters: { ...commonFilters, to_code_type: "country_alpha_2", to_code: countryAlpha2 },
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