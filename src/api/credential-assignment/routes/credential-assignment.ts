/**
 * credential-assignment router
 */

export default {
  routes: [
    {
      method: 'POST',
      path: '/credential/all/assigned',
      handler: 'credential-assignment.listAssigned',
      config: {
        policies: [],
        middlewares: [],
      },
    },
    {
      method: 'POST',
      path: '/credential/assign',
      handler: 'credential-assignment.assign',
      config: {
        policies: [],
        middlewares: [],
      },
    },
    {
      method: 'POST',
      path: '/credential/unassign',
      handler: 'credential-assignment.unassign',
      config: {
        policies: [],
        middlewares: [],
      },
    },
  ],
};
