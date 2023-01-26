export default {
  routes: [
    {
      method: 'POST',
      path: '/shipment-orders/create',
      handler: 'shipment-order.create',
      config: {
        policies: [],
        middlewares: [],
      },
    },
    {
      method: 'GET',
      path: '/shipment-orders/list',
      handler: 'shipment-order.list',
      config: {
        policies: [],
        middlewares: [],
      },
    },
  ],
};
