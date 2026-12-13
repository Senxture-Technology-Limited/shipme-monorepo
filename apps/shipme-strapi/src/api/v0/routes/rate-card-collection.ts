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
      path: '/rate-card-collection/list-linkable',
      handler: 'rate-card-collection.listLinkable',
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
    {
      method: 'POST',
      path: '/rate-card-collection/create-group-from-csv',
      handler: 'rate-card-collection.createGroupFromCsv',
      config: {
        policies: [],
        middlewares: [],
      },
    },
    {
      method: 'POST',
      path: '/rate-card-collection/add-collection',
      handler: 'rate-card-collection.addCollection',
      config: {
        policies: [],
        middlewares: [],
      },
    },
    {
      method: 'POST',
      path: '/rate-card-collection/link',
      handler: 'rate-card-collection.link',
      config: {
        policies: [],
        middlewares: [],
      },
    },
    {
      method: 'POST',
      path: '/rate-card-collection/unlink',
      handler: 'rate-card-collection.unlink',
      config: {
        policies: [],
        middlewares: [],
      },
    },
    {
      method: 'POST',
      path: '/rate-card-collection/copy-group',
      handler: 'rate-card-collection.copyGroup',
      config: {
        policies: [],
        middlewares: [],
      },
    },
    {
      method: 'POST',
      path: '/rate-card-collection/replace-group',
      handler: 'rate-card-collection.replaceGroup',
      config: {
        policies: [],
        middlewares: [],
      },
    },
    {
      method: 'POST',
      path: '/rate-card-collection/delete-groups',
      handler: 'rate-card-collection.deleteGroups',
      config: {
        policies: [],
        middlewares: [],
      },
    },
    {
      method: 'POST',
      path: '/rate-card-collection/delete-collection',
      handler: 'rate-card-collection.deleteCollections',
      config: {
        policies: [],
        middlewares: [],
      },
    },
  ],
};
