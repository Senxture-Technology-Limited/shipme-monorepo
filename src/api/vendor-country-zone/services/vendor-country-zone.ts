/**
 * vendor-country-zone service
 */

import { factories } from '@strapi/strapi';

export default {
  ...factories.createCoreService('api::vendor-country-zone.vendor-country-zone'),

  get,
}

async function get(meta: Object): Promise<Object> {
  return (await strapi.entityService.findMany(
    "api::vendor-country-zone.vendor-country-zone",
    {
      ...meta,
      limit: 1,
    },
  ))[0];
}
