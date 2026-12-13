export default {
  routes: [
    {
      method: 'POST',
      path: '/v1/user/address/spcity/list',
      handler: 'user.addressSpCityList',
      config: {
        policies: [],
        middlewares: [],
      },
    },
    {
      method: 'GET',
      path: '/v1/user/file/batch-download',
      handler: 'user.fileBatchDownload',
      config: {
        policies: [],
        middlewares: [],
      },
    },
    {
      method: 'POST',
      path: '/v1/user/location/list',
      handler: 'user.locationList',
      config: {
        policies: [],
        middlewares: [],
      },
    },
    {
      method: 'POST',
      path: '/v1/user/quotation/save',
      handler: 'user.quotationSave',
      config: {
        policies: [],
        middlewares: [],
      },
    },
    {
      method: 'POST',
      path: '/v1/user/quotation/list',
      handler: 'user.quotationList',
      config: {
        policies: [],
        middlewares: [],
      },
    },
    {
      method: 'POST',
      path: '/v1/user/shipment/batch-create',
      handler: 'user.shipmentBatchCreate',
      config: {
        policies: [],
        middlewares: [],
      },
    },
    {
      method: 'POST',
      path: '/v1/user/shipment/batch-get',
      handler: 'user.shipmentBatchGet',
      config: {
        policies: [],
        middlewares: [],
      },
    },
    {
      method: 'POST',
      path: '/v1/user/shipment/batch-list',
      handler: 'user.shipmentBatchList',
      config: {
        policies: [],
        middlewares: [],
      },
    },
    {
      method: 'POST',
      path: '/v1/user/shipment/draft-save',
      handler: 'user.shipmentDraftSave',
      config: {
        policies: [],
        middlewares: [],
      },
    },
    {
      method: 'POST',
      path: '/v1/user/shipment/draft-quote',
      handler: 'user.shipmentDraftQuote',
      config: {
        policies: [],
        middlewares: [],
      },
    },
    {
      method: 'POST',
      path: '/v1/user/shipment/list',
      handler: 'user.shipmentList',
      config: {
        policies: [],
        middlewares: [],
      },
    },
    {
      method: 'POST',
      path: '/v1/user/shipment/quote',
      handler: 'user.shipmentQuote',
      config: {
        policies: [],
        middlewares: [],
      },
    },
    {
      method: 'POST',
      path: '/v1/user/user/update',
      handler: 'user.userUpdate',
      config: {
        policies: [],
        middlewares: [],
      },
    },
    {
      method: 'GET',
      path: '/v1/user/fuel/surcharges',
      handler: 'user.fuelSurchargeList',
      config: {
        policies: [],
        middlewares: [],
      },
    },
  ]
}
