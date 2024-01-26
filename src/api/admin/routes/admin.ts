/**
 * credential router
 */

import { factories } from '@strapi/strapi';


export default {
  routes: [
    /* Credential */
    {
      method: 'POST',
      path: '/admin/credential/channel/list',
      handler: 'credential.listChannel',
      config: {
        policies: [],
        middlewares: [],
      },
    },

    /* Error */
    {
      method: 'GET',
      path: '/admin/error/all',
      handler: 'error.all',
      config: {
        policies: [],
        middlewares: [],
      },
    },
  ],
}
