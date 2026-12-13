export default {
  routes: [
    {
      method: 'POST',
      path: '/rating',
      handler: 'rating.quote',
      config: {
        policies: [],
        middlewares: [],
      },
    },
  ],
};
