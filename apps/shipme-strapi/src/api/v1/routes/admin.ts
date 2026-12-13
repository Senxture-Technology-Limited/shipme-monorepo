export default {
  routes: [
    {
      method: 'POST',
      path: '/v1/admin/address/spcity/list',
      handler: 'admin.addressSpCityList',
      config: {
        policies: [],
        middlewares: [],
      },
    },
    {
      method: 'POST',
      path: '/v1/admin/credential/create',
      handler: 'admin.credentialCreate',
      config: {
        policies: [],
        middlewares: [],
      },
    },
    {
      method: 'POST',
      path: '/v1/admin/credential/update',
      handler: 'admin.credentialUpdate',
      config: {
        policies: [],
        middlewares: [],
      },
    },
    {
      method: 'POST',
      path: '/v1/admin/credential/priority',
      handler: 'admin.credentialPriorityUpdate',
      config: {
        policies: [],
        middlewares: [],
      },
    },
    {
      method: 'POST',
      path: '/v1/admin/fuel/fetch',
      handler: 'admin.fetchFuelSurchargeList',
      config: {
        policies: [],
        middlewares: [],
      },
    },
    {
      method: 'GET',
      path: '/v1/admin/fuel/surcharges',
      handler: 'admin.fuelSurchargeList',
      config: {
        policies: [],
        middlewares: [],
      },
    },
    {
      method: 'GET',
      path: '/v1/admin/file/batch-download',
      handler: 'admin.fileBatchDownload',
      config: {
        policies: [],
        middlewares: [],
      },
    },
    {
      method: 'POST',
      path: '/v1/admin/shipment/list',
      handler: 'admin.shipmentList',
      config: {
        policies: [],
        middlewares: [],
      },
    },
  ]
}
