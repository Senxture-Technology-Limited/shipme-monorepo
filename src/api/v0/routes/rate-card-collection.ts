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
      path: '/rate-card-collection/groups/assignable',
      handler: 'rate-card-collection.listAssignableGroups',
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
    {
      method: 'POST',
      path: '/rate-card-collection/merge',
      handler: 'rate-card-collection.merge',
      config: {
        policies: [],
        middlewares: [],
      },
    },
    {
      method: 'POST',
      path: '/rate-card-collection/update-group',
      handler: 'rate-card-collection.updateGroup',
      config: {
        policies: [],
        middlewares: [],
      },
    },
    {
      method: 'POST',
      path: '/rate-card-collection/update-collection',
      handler: 'rate-card-collection.updateCollection',
      config: {
        policies: [],
        middlewares: [],
      },
    },
  ],
};
