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
  ],
};
