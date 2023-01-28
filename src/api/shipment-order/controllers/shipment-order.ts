/**
 * shipment-order controller
 */

export default {
  list: async (ctx, next) => {
    try {
      let filters = {}
      if (ctx.state.user.role.type === 'admin') {
      } else {
        filters["user"] = ctx.state.user.id.toString()
      }

      const data = await strapi.entityService.findMany("api::shipment-order.shipment-order", {
        filters: filters,
        sort: { createdAt: 'desc' },
      })
      ctx.body = data;
    } catch (err) {
      console.log(err)
      ctx.badRequest("Post report controller error", { moreDetails: err });
    }
  },
  create: async (ctx, next) => {
    try {
      let req = { ...ctx.request.body }
      req.user = ctx.state.user.id.toString()
      req.status = 'submitted'

      const data = await strapi.entityService.create("api::shipment-order.shipment-order", {
        data: req
      })
      ctx.body = data;
    } catch (err) {
      console.log(err)
      ctx.badRequest("Post report controller error", { moreDetails: err });
    }
  }
};