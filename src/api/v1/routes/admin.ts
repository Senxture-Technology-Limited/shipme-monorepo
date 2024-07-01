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
      path: '/v1/admin/shipment/list',
      handler: 'admin.shipmentList',
      config: {
        policies: [],
        middlewares: [],
      },
    },
  ]
}
