export default {
  routes: [
    {
      method: 'GET',
      path: '/rate-cards/list',
      handler: 'rate-card.list',
      config: {
        policies: [],
        middlewares: [],
      },
    },
    {
      method: 'POST',
      path: '/rate-cards/create-or-update',
      handler: 'rate-card.createOrUpdate',
      config: {
        policies: [],
        middlewares: [],
      },
    },
  ],
};
