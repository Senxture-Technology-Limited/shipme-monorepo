/**
 * rate-card controller
 */

import rateCardCollectionSvc from "../../svc/services/rate-card-collection-svc";
import { filterLiveRateCards } from "../../svc/services/rate-card-live-visibility";
import { assertIncomingServiceTablesAreUnique } from "../../svc/services/rate-card-import-draft-store";
import { RATE_CARD_PRICE_TYPE_PERCENTAGE } from "../../svc/services/quotation-percentage-svc";


const { v4: uuid } = require('uuid')

export default {
  listAll,
  createOrUpdate,
  updatePrices,
};

async function listAll(ctx, next) {
  try {
    const { query } = ctx.request.body
    const data = await strapi.db.query("api::dao.rate-card").findMany({
      where: query || {},
      orderBy: { createdAt: 'desc' },
    })
    ctx.body = await filterLiveRateCards(data);
  } catch (err) {
    console.log(err)
    ctx.badRequest(err);
  }
}

async function createOrUpdate(ctx, next) {
  try {
    let req = { ...ctx.request.body }
    let records = []
    if (!["total", "freight"].includes(req.collection_type)) {
      ctx.badRequest("collection_type must be total or freight")
      return
    }

    let [vendor, vendor_service] = req.vendor_service.split(";")
    const isReqHasCollectionId = !!req.collection_id
    let collection_id = req.collection_id || uuid()
    let group_id = req.group_id || uuid()
    let existingGroup = null
    if (isReqHasCollectionId) {
      const actualMember = await strapi.db.query("api::dao.rate-card-group-member").findOne({
        where: { collection_id: collection_id },
      })
      if (req.group_id && req.group_id !== actualMember?.group_id) {
        ctx.badRequest("group_id must match the collection's actual rate card group")
        return
      }
      if (actualMember) {
        group_id = actualMember.group_id
        existingGroup = await strapi.db.query("api::dao.rate-card-group").findOne({
          where: { group_id: actualMember.group_id },
        })
        if (!existingGroup) {
          ctx.badRequest("Rate card group not found")
          return
        }
      }
    } else if (req.group_id) {
      existingGroup = await strapi.db.query("api::dao.rate-card-group").findOne({
        where: { group_id: req.group_id },
      })
      if (!existingGroup) {
        ctx.badRequest("Rate card group not found")
        return
      }
    }
    if (existingGroup && (existingGroup.is_draft === true || Number(existingGroup.is_draft) === 1)) {
      ctx.badRequest("draft rate card groups and collections cannot be updated")
      return
    }
    const packageType = req.package_type || null
    try {
      await assertNoDuplicateServiceTableInGroup({
        groupId: group_id,
        collectionId: collection_id,
        vendor,
        vendorService: vendor_service,
        deliveryType: req.delivery_type,
        packageType,
        collectionType: req.collection_type,
      })
    } catch (err) {
      ctx.badRequest(err.message || err)
      return
    }
    let common = {
      collection_id: collection_id,
      weight_unit: "KGS",
      price_ccy: "HKD",
    }

    // create or update collection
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

    if (!isReqHasCollectionId && !req.group_id) {
      await strapi.entityService.create('api::dao.rate-card-group', {
        data: {
          group_id: group_id,
          name: req.name,
          public: req.public == true,
          is_draft: false,
          collection_type: req.collection_type,
        }
      })
    }

    if (!isReqHasCollectionId) {
      await strapi.entityService.create('api::dao.rate-card-group-member', {
        data: {
          group_id: group_id,
          collection_id: collection_id,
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

async function assertNoDuplicateServiceTableInGroup({
  groupId,
  collectionId,
  vendor,
  vendorService,
  deliveryType,
  packageType,
  collectionType,
}) {
  const memberList = await strapi.db.query("api::dao.rate-card-group-member").findMany({
    where: { group_id: groupId },
  }) || []
  const siblingCollectionIds = memberList
    .map((member) => member.collection_id)
    .filter((id) => id && id !== collectionId)
  if (siblingCollectionIds.length <= 0) return

  const siblingList = await strapi.db.query("api::dao.rate-card-collection").findMany({
    where: { collection_id: { $in: siblingCollectionIds } },
  }) || []
  assertIncomingServiceTablesAreUnique(siblingList, [{
    vendor,
    service: vendorService,
    delivery_type: deliveryType,
    package_type: packageType,
    collection_type: collectionType,
  }])
}

async function updatePrices(ctx, next) {
  try {
    const { updates } = ctx.request.body
    if (!Array.isArray(updates) || updates.length <= 0) {
      ctx.badRequest("Missing price updates")
      return
    }

    for (const update of updates) {
      const id = Number(update.id)
      const priceAmt = Number(update.price_amt)
      if (!id || isNaN(priceAmt) || priceAmt <= 0) {
        ctx.badRequest("Invalid price update")
        return
      }
      if (update.price_type != null && update.price_type !== RATE_CARD_PRICE_TYPE_PERCENTAGE) {
        ctx.badRequest("Invalid price type")
        return
      }
    }
    const rateRows = await strapi.db.query("api::dao.rate-card").findMany({
      where: { id: { $in: updates.map((update) => Number(update.id)) } },
    })
    const collectionIds = [...new Set(rateRows.map((rate) => rate.collection_id).filter(Boolean))]
    if (collectionIds.length > 0) {
      const members = await strapi.db.query("api::dao.rate-card-group-member").findMany({
        where: { collection_id: { $in: collectionIds } },
      })
      const groupIds = [...new Set(members.map((member) => member.group_id).filter(Boolean))]
      if (groupIds.length > 0) {
        const groups = await strapi.db.query("api::dao.rate-card-group").findMany({
          where: { group_id: { $in: groupIds }, is_draft: true },
        })
        if (groups.length > 0) {
          ctx.badRequest("draft rate card prices cannot be updated")
          return
        }
      }
    }

    for (const update of updates) {
      await strapi.entityService.update("api::dao.rate-card", update.id, {
        data: {
          price_amt: Number(update.price_amt),
          ...(update.price_type !== undefined ? { price_type: update.price_type } : {}),
        },
      })
    }

    ctx.body = true;
  } catch (err) {
    console.log(err)
    ctx.badRequest(err);
  }
}
