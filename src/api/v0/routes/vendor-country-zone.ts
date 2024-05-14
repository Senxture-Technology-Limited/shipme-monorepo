/**
 * vendor-country-zone router
 */

export default {
  routes: [
    {
      method: 'GET',
      path: '/vendor-country-zones/list',
      handler: 'vendor-country-zone.list',
      config: {
        policies: [],
        middlewares: [],
      },
    },
  ],
};
