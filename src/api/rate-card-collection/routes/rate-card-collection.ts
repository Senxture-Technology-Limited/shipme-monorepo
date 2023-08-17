export default {
  routes: [
    {
      method: 'POST',
      path: '/rate-card-collection/list',
      handler: 'rate-card-collection.list',
      config: {
        policies: [],
        middlewares: [],
      },
    },
  ],
};
