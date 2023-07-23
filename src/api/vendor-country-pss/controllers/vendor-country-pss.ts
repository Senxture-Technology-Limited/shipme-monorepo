/**
 * vendor-country-pss controller
 */

export default {
  list,
};

async function list(ctx, next) {
  try {
    const data = await strapi.entityService.findMany("api::vendor-country-pss.vendor-country-pss", {
      filters: {},
    })
    ctx.body = data;
  } catch (err) {
    console.log(err)
    ctx.badRequest(err);
  }
}