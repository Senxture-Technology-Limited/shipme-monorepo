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
  create,
  update,
};

async function create(ctx, next) {
  try {
    let req = { ...ctx.request.body }
    // TODO validate req
    req.user_id = ctx.state.user.id.toString()
    req.status = 'submitted'
    const data = await strapi.service('api::shipment-order.shipment-order').create(req, 'user', req.user_id)
    ctx.body = data;
  } catch (err) {
    console.log(err)
    ctx.badRequest("Post report controller error", { moreDetails: err });
  }
}

async function update(ctx, next) {
  try {
    let { order_id, updateParams } = ctx.request.body
    // TODO validate updateParams

    let filters = {}
    if (ctx.state.user.role.type === 'admin') {
    } else {
      filters["user_id"] = ctx.state.user.id.toString()
    }
    const order = await strapi.entityService.findOne("api::shipment-order.shipment-order", order_id, {
      filters: filters,
    });

    if (!order) {
      ctx.badRequest("Order not found");
      return
    }

    const data = await strapi.service('api::shipment-order.shipment-order').update(
      order, updateParams, 'user', ctx.state.user.id.toString()
    )
    ctx.body = data;
  } catch (err) {
    console.log(err)
    ctx.badRequest("Post report controller error", { moreDetails: err });
  }
}