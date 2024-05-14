/**
 * discount-assignment router
 */

export default {
  routes: [
    {
      method: 'POST',
      path: '/discount/all/assigned',
      handler: 'discount.listAssigned',
      config: {
        policies: [],
        middlewares: [],
      },
    },
    {
      method: 'POST',
      path: '/discount/assign',
      handler: 'discount.assign',
      config: {
        policies: [],
        middlewares: [],
      },
    },
    {
      method: 'POST',
      path: '/discount/unassign',
      handler: 'discount.unassign',
      config: {
        policies: [],
        middlewares: [],
      },
    },
  ],
};
