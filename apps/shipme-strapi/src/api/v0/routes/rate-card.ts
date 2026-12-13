export default {
  routes: [
    {
      method: 'POST',
      path: '/rate-card/all',
      handler: 'rate-card.listAll',
      config: {
        policies: [],
        middlewares: [],
      },
    },
    {
      method: 'POST',
      path: '/rate-card/create-or-update',
      handler: 'rate-card.createOrUpdate',
      config: {
        policies: [],
        middlewares: [],
      },
    },
    {
      method: 'POST',
      path: '/rate-card/update-prices',
      handler: 'rate-card.updatePrices',
      config: {
        policies: [],
        middlewares: [],
      },
    },
  ],
};
