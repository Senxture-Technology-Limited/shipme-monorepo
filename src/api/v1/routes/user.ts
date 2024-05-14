export default {
  routes: [
    {
      method: 'POST',
      path: '/v1/user/shipment/quote',
      handler: 'user.shipmentQuote',
      config: {
        policies: [],
        middlewares: [],
      },
    },
  ]
}
