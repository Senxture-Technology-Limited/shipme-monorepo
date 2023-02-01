const BigNumber = require('bignumber.js')

/**
 * shipment-order controller
 */

export default {
  getById: async (ctx, next) => {
    try {
      const { id } = ctx.params;
      let filters = {}
      if (ctx.state.user.role.type !== 'admin') {
      } else {
        filters['user_id'] = ctx.state.user.id;
      }

      const order = await strapi.entityService.findOne("api::shipment-order.shipment-order", id, {
        filters: filters,
      });

      if (order.user_id) {
        const user = await strapi.entityService.findOne("plugin::users-permissions.user", order.user_id);
        order.user = user
      }

      ctx.body = order;
    } catch (err) {
      console.log(err)
      ctx.badRequest("Post report controller error", { moreDetails: err });
    }
  },
  list: async (ctx, next) => {
    try {
      let filters = {}
      if (ctx.state.user.role.type === 'admin') {
      } else {
        filters["user_id"] = ctx.state.user.id.toString()
      }

      const data = await strapi.entityService.findMany("api::shipment-order.shipment-order", {
        filters: filters,
        sort: { createdAt: 'desc' },
      })

      const userIdSet = new Set(data.map(order => order.user_id))
      const userList = await strapi.entityService.findMany("plugin::users-permissions.user", {
        filters: { id: [...userIdSet] },
      });
      const userMap = userList.reduce((acc, user) => { acc[user.id] = user; return acc }, {})

      data.forEach(order => order.user = userMap[order.user_id])

      ctx.body = data;
    } catch (err) {
      console.log(err)
      ctx.badRequest("Post report controller error", { moreDetails: err });
    }
  },
  create: async (ctx, next) => {
    try {
      let req = { ...ctx.request.body }
      // TODO validate req
      req.user_id = ctx.state.user.id.toString()
      req.status = 'submitted'
      req.total_weight = req.packages.reduce((acc, pkg) => acc.plus(new BigNumber(pkg.weight).multipliedBy(pkg.quantity)), new BigNumber(0))
      const data = await strapi.service('api::shipment-order.shipment-order').create(req, 'user', req.user_id)
      ctx.body = data;
    } catch (err) {
      console.log(err)
      ctx.badRequest("Post report controller error", { moreDetails: err });
    }
  }
};