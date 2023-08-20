export default {
  routes: [
    {
      method: 'POST',
      path: '/rate-card-collection/all',
      handler: 'rate-card-collection.listAll',
      config: {
        policies: [],
        middlewares: [],
      },
    },
    {
      method: 'POST',
      path: '/rate-card-collection/all/assigned',
      handler: 'rate-card-collection.listAssigned',
      config: {
        policies: [],
        middlewares: [],
      },
    },
    {
      method: 'POST',
      path: '/rate-card-collection/assign',
      handler: 'rate-card-collection.assign',
      config: {
        policies: [],
        middlewares: [],
      },
    },
    {
      method: 'POST',
      path: '/rate-card-collection/unassign',
      handler: 'rate-card-collection.unassign',
      config: {
        policies: [],
        middlewares: [],
      },
    },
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
