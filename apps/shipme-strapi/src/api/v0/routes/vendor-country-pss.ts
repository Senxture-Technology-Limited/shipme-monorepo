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
    {
      method: 'POST',
      path: '/vendor-country-pss/version/list',
      handler: 'vendor-country-pss.listVersions',
      config: {
        policies: [],
        middlewares: [],
      },
    },
    {
      method: 'POST',
      path: '/vendor-country-pss/version/get',
      handler: 'vendor-country-pss.getVersion',
      config: {
        policies: [],
        middlewares: [],
      },
    },
    {
      method: 'POST',
      path: '/vendor-country-pss/version/template',
      handler: 'vendor-country-pss.template',
      config: {
        policies: [],
        middlewares: [],
      },
    },
    {
      method: 'POST',
      path: '/vendor-country-pss/version/preview',
      handler: 'vendor-country-pss.previewVersion',
      config: {
        policies: [],
        middlewares: [],
      },
    },
    {
      method: 'POST',
      path: '/vendor-country-pss/version/create',
      handler: 'vendor-country-pss.createVersion',
      config: {
        policies: [],
        middlewares: [],
      },
    },
    {
      method: 'POST',
      path: '/vendor-country-pss/version/cancel',
      handler: 'vendor-country-pss.cancelVersion',
      config: {
        policies: [],
        middlewares: [],
      },
    },
  ],
};
