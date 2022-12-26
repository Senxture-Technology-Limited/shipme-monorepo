/**
 * A set of functions called "actions" for `rating`
 */

export default {
  quote: async (ctx, next) => {
    try {
      const data = await strapi
        .service("api::rating.rating")
        .quote(ctx);

      ctx.body = data;
    } catch (err) {
      ctx.badRequest("Post report controller error", { moreDetails: err });
    }
  }
};
