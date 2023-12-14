/**
 * A set of functions called "actions" for `rating`
 */

export default {
  quote,
};

async function quote(ctx, next) {
  try {
    let req = ctx.request.body
    const data = await strapi
      .service("api::rating.rating")
      .quote({req: req, isNegotiatedRateRequired: false});
    // TODO validate request

    ctx.body = data;
  } catch (err) {
    console.error("quote", err)
    ctx.badRequest(err);
  }
}
