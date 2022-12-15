export default {
  routes: [
    {
      method: 'POST',
      path: '/address/validate',
      handler: 'address.validate',
      config: {
        policies: [],
        middlewares: [],
      },
    },
  ],
};
