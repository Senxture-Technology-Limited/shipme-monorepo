/**
 * rate-card-collection service
 */

import { factories } from '@strapi/strapi';

export default {
  ...factories.createCoreService('api::rate-card-collection.rate-card-collection'),

  getByCollectionId,
  get,
}

async function getByCollectionId(id) {
  return await get({ filters: { collection_id: id } })
}

async function get(meta) {
  return (await strapi.entityService.findMany(
    "api::rate-card-collection.rate-card-collection",
    {
      ...meta,
      limit: 1,
    },
  ))[0];
}
