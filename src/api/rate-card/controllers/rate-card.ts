/**
 * rate-card controller
 */


import { factories } from '@strapi/strapi'

export default {
  list,
  createOrUpdate,
};

async function list(ctx, next) {
  try {
    const data = await strapi.entityService.findMany("api::rate-card.rate-card", {
      filters: {},
    })
    ctx.body = data;
  } catch (err) {
    console.log(err)
    ctx.badRequest(err);
  }
}

async function createOrUpdate(ctx, next) {
  try {
    let req = { ...ctx.request.body }
    let records = []

    let [vendor, vendor_service] = req.vendor_service.split(";")

    req.rate_card_list?.forEach((rateCard) => {
      let common = {
        vendor: vendor,
        vendor_service: vendor_service,
        user_tier: req.user_tier,
        delivery_type: req.delivery_type,
        
        weight_unit: "KGS",
        price_ccy: "HKD",
      }

      Object.entries(rateCard.zoneMap).forEach(([zone_code, price_amt]) => {
        records.push({
          ...common,
         
          weight_from: rateCard.weight_from,
          weight_till: rateCard.weight_till,
          price_amt: price_amt,
          to_code: zone_code,
          to_code_type: "zone",
        })
      })

      Object.entries(rateCard.countryMap).forEach(([country_alpha_2, price_amt]) => {
        records.push({
          ...common,

          weight_from: rateCard.weight_from,
          weight_till: rateCard.weight_till,
          price_amt: price_amt,
          to_code: country_alpha_2,
          to_code_type: "country_alpha_2",
        })
      })
    })

    await strapi.db.query('api::rate-card.rate-card').deleteMany({
      where: {
        delivery_type: req.delivery_type,
        vendor: vendor,
        vendor_service: vendor_service,
        user_tier: req.user_tier,
      }
    })

    await strapi.db.query('api::rate-card.rate-card').createMany({
      data: records,
    })

    ctx.body = true;
  } catch (err) {
    console.log(err)
    ctx.badRequest(err);
  }
}