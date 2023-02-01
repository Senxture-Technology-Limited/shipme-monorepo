export default {
  routes: [
    {
      method: 'POST',
      path: '/rating',
      handler: 'rating.quote',
      config: {
        policies: [],
        middlewares: [],
      },
    },
    {
      method: 'GET',
      path: '/rating/fuel-charge',
      handler: 'rating.getFuelCharges',
      config: {
        policies: [],
        middlewares: [],
      },
    },
  ],
};
