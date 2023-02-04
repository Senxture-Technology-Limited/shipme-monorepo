/**
 * A set of functions called "actions" for `rating`
 */

export default {
  quote,
  getFuelCharges,
};

async function quote(ctx, next) {
  try {
    let req = ctx.request.body
    const data = await strapi
      .service("api::rating.rating")
      .quote(req);
    // TODO validate request

    ctx.body = data;
  } catch (err) {
    ctx.badRequest("Post report controller error", { moreDetails: err });
  }
}

async function getFuelCharges() {
  return await strapi.service("api::rating.rating").getFuelCharges();
}