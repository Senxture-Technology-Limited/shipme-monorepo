export default {
  routes: [
    {
      method: 'GET',
      path: '/v1/public/ping',
      handler: 'public.ping',
      config: {
        policies: [],
        middlewares: [],
      },
    },
    {
      method: 'GET',
      path: '/v1/public/version',
      handler: 'public.version',
      config: {
        auth: false,
        policies: [],
        middlewares: [],
      },
    },
    {
      method: 'POST',
      path: '/v1/public/shipment-order/quote',
      handler: 'public.shipmentOrderQuote',
      config: {
        policies: [],
        middlewares: [],
      },
    },
  ]
}
