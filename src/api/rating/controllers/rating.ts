/**
 * A set of functions called "actions" for `rating`
 */

export default {
  quote,
  getFuelCharges,
};

async function quote(ctx, next) {
  try {
    const data = await strapi
      .service("api::rating.rating")
      .quote(ctx);

    ctx.body = data;
  } catch (err) {
    ctx.badRequest("Post report controller error", { moreDetails: err });
  }
}

async function getFuelCharges() {
  return await strapi.service("api::rating.rating").getFuelCharges();
}