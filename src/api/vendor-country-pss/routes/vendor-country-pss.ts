/**
 * vendor-country-pss router
 */

export default {
  routes: [
    {
      method: 'GET',
      path: '/vendor-country-pss/list',
      handler: 'vendor-country-pss.list',
      config: {
        policies: [],
        middlewares: [],
      },
    },
  ],
};
