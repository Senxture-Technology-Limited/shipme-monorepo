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
  ],
}
