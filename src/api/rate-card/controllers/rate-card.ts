/**
 * rate-card controller
 */


import { factories } from '@strapi/strapi'

export default {
  list,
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