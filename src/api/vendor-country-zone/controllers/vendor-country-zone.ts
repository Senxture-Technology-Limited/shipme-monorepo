/**
 * vendor-country-zone controller
 */

export default {
  list,
};

async function list(ctx, next) {
  try {
    const data = await strapi.entityService.findMany("api::vendor-country-zone.vendor-country-zone", {
      filters: {},
    })
    ctx.body = data;
  } catch (err) {
    console.log(err)
    ctx.badRequest(err);
  }
}