export default {
  routes: [
    {
      method: 'GET',
      path: '/shipment-orders/list',
      handler: 'shipment-order.list',
      config: {
        policies: [],
        middlewares: [],
      },
    },
    {
      method: 'GET',
      path: '/shipment-orders/get',
      handler: 'shipment-order.get',
      config: {
        policies: [],
        middlewares: [],
      },
    },
    {
      method: 'POST',
      path: '/shipment-orders/quote',
      handler: 'shipment-order.quote',
      config: {
        policies: [],
        middlewares: [],
      },
    },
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
      method: 'POST',
      path: '/shipment-orders/update',
      handler: 'shipment-order.update',
      config: {
        policies: [],
        middlewares: [],
      },
    },
    {
      method: 'POST',
      path: '/shipment-orders/delete',
      handler: 'shipment-order.remove',
      config: {
        policies: [],
        middlewares: [],
      },
    },
    {
      method: 'POST',
      path: '/shipment-orders/review',
      handler: 'shipment-order.submitReview',
      config: {
        policies: [],
        middlewares: [],
      },
    },
    {
      method: 'POST',
      path: '/shipment-orders/pickup/cancel',
      handler: 'shipment-order.cancelPickup',
      config: {
        policies: [],
        middlewares: [],
      },
    },
    {
      method: 'POST',
      path: '/shipment-orders/pickup/reschedule',
      handler: 'shipment-order.reschedulePickup',
      config: {
        policies: [],
        middlewares: [],
      },
    },
  ],
};
