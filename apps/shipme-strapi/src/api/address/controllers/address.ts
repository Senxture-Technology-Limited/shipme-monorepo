/**
 * A set of functions called "actions" for `rating`
 */

export default {
  validate: async (ctx, next) => {
    try {
      const data = await strapi
        .service("api::address.address")
        .validate(ctx);
      ctx.body = data;
    } catch (err) {
      console.error("validate address, cath err:", err)
      ctx.badRequest(err?.message);
    }
  }
};
