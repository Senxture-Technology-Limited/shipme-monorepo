/**
 * rate-card controller
 */

import rateCardCollectionSvc from "../../svc/services/rate-card-collection-svc";


const { v4: uuid } = require('uuid')

export default {
  listAll,
  createOrUpdate,
};

async function listAll(ctx, next) {
  try {
    const { query } = ctx.request.body
    const data = await strapi.entityService.findMany("api::dao.rate-card", {
      filters: query || {},
      sort: { createdAt: 'desc' },
    })
    ctx.body = data;
  } catch (err) {
    console.log(err)
    ctx.badRequest(err);
  }
}

async function createOrUpdate(ctx, next) {
  try {
    let req = { ...ctx.request.body }
    let records = []

    let [vendor, vendor_service] = req.vendor_service.split(";")
    const isReqHasCollectionId = !!req.collection_id
    let collection_id = req.collection_id || uuid()
    let common = {
      collection_id: collection_id,
      weight_unit: "KGS",
      price_ccy: "HKD",
    }

    // create or update collection
    const packageType = req.package_type || null
    if (!isReqHasCollectionId) {
      await strapi.entityService.create('api::dao.rate-card-collection', {
        data: {
          collection_id: collection_id,
          name: req.name,
          vendor: vendor,
          vendor_service: vendor_service,
          delivery_type: req.delivery_type,
          collection_type: req.collection_type,
          public: req.public == true,
          package_type: packageType,
        }
      })
    }

    let collection = await rateCardCollectionSvc.getByCollectionId(collection_id)
    if (!collection) {
      ctx.badRequest("Collection not found")
      return
    }

    if (isReqHasCollectionId) {
      await strapi.entityService.update("api::dao.rate-card-collection", collection.id, {
        data: {
          name: req.name,
          vendor: vendor,
          vendor_service: vendor_service,
          delivery_type: req.delivery_type,
          collection_type: req.collection_type,
          public: req.public == true,
          package_type: packageType,
        },
      })
    }

    // create or update rate cards
    req.rate_card_list?.forEach((rateCard) => {
      Object.entries(rateCard.zoneMap).forEach(([zone_code, price_amt]) => {
        records.push({
          ...common,

          weight_from: rateCard.weight_from,
          weight_till: rateCard.weight_till,
          price_amt: price_amt,
          to_code: zone_code,
          to_code_type: "zone",
        })
      })

      Object.entries(rateCard.countryMap).forEach(([country_alpha_2, price_amt]) => {
        records.push({
          ...common,

          weight_from: rateCard.weight_from,
          weight_till: rateCard.weight_till,
          price_amt: price_amt,
          to_code: country_alpha_2,
          to_code_type: "country_alpha_2",
        })
      })
    })

    await strapi.db.query('api::dao.rate-card').deleteMany({
      where: { collection_id: collection_id }
    })

    await strapi.db.query('api::dao.rate-card').createMany({
      data: records,
    })

    ctx.body = true;
  } catch (err) {
    console.log(err)
    ctx.badRequest(err);
  }
}
