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
    req.user_tier = req.user_tier || -1 // -1 means for all user tiers
    let records = []

    req.rate_card_list?.forEach((rateCard) => {
      Object.entries(rateCard.countryMap).forEach(([country_alpha_2, price_amt]) => {
        records.push({
          vendor_service: req.vendor_service,
          user_tier: req.user_tier,
          weight_from: rateCard.weight_from,
          weight_till: rateCard.weight_till,
          price_amt: price_amt,
          price_ccy: "HKD",
          to_country_alpha_2: country_alpha_2,
          weight_unit: "KGS",
        })
      })
    })

    await strapi.db.query('api::rate-card.rate-card').deleteMany({
      where: {
        vendor_service: req.vendor_service,
        user_tier: req.user_tier,
      }
    })
    console.log(records)
    await strapi.db.query('api::rate-card.rate-card').createMany({
      data: records,
    })

    ctx.body = true;
  } catch (err) {
    console.log(err)
    ctx.badRequest(err);
  }
}