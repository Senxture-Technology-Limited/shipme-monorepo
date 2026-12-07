import { ERRORS } from "../../../helpers/constants"
import { filterLiveRateCardCollections } from "./rate-card-live-visibility"
import { RATE_CARD_WILDCARD } from "./rate-card-import-parser"

export default {
  matchRateCardByCustomer,
  matchRateCardCollectionByCustomer,

  findPublicRateCardCollection,
  findRateCardCollection,
  findRateCard,
}

async function matchRateCardByCustomer(params: {
  customerNo: string, vendor: string, service: string, zoneDO: any, isExport: boolean, weight: number, packageType?: string,
}) {
  const { customerNo, vendor, service, zoneDO, isExport, weight, packageType } = params

  // Match the actual rate row, not just the first eligible collection.
  const rateCardCollectionList = await matchRateCardCollectionsByCustomer({
    customerNo: customerNo,
    vendor: vendor,
    service: service,
    isExport: isExport,
    packageType: packageType,
  })
  if (!rateCardCollectionList || rateCardCollectionList.length <= 0) throw ERRORS.ORDER_UNSUPPORTED_NO_COLLECTION.message

  for (const rateCardCollection of rateCardCollectionList) {
    const rateCardDO = await findRateCard({
      collectionId: rateCardCollection.collection_id,
      countryAlpha2: zoneDO.country_alpha_2,
      rateCardWeight: weight,
      zone: zoneDO,
    })
    if (rateCardDO) return {
      ...rateCardDO,
      collection_type: rateCardCollection.collection_type,
    }
  }

  throw ERRORS.ORDER_UNSUPPORTED_NO_RATECARD.message
}

async function matchRateCardCollectionByCustomer(params: {
  customerNo: string, vendor: string, service: string, isExport: boolean, packageType?: string,
}) {
  const rateCardCollectionList = await matchRateCardCollectionsByCustomer(params)
  return rateCardCollectionList[0] || null
}

async function matchRateCardCollectionsByCustomer(params: {
  customerNo: string, vendor: string, service: string, isExport: boolean, packageType?: string,
}) {
  const { customerNo, vendor, service, isExport, packageType } = params
  const groupAssignmentList = await strapi.db.query("api::rate-card-group-assignment.rate-card-group-assignment").findMany({
    where: { source_type: "customer", source_id: customerNo?.trim() },
  }) || []
  const groupIdList = [...new Set(
    groupAssignmentList
      .map((assignment) => `${assignment.group_id || ""}`.trim())
      .filter((groupId) => groupId.length > 0),
  )]
  const memberList = groupIdList.length > 0
    ? await strapi.db.query("api::dao.rate-card-group-member").findMany({
      where: { group_id: { $in: groupIdList } },
    }) || []
    : []
  const collectionIdList = [...new Set(
    memberList
      .map((member) => `${member.collection_id || ""}`.trim())
      .filter((collectionId) => collectionId.length > 0),
  )]

  if (collectionIdList.length <= 0) {
    // find public rate card collection if not assigned
    return await findPublicRateCardCollectionList({
      vendor: vendor,
      service: service,
      isExport: isExport,
      packageType: packageType,
    })
  }

  // get the matched rate card if collection is assigned via group
  return await findRateCardCollectionList({
    vendor: vendor,
    service: service,
    isExport: isExport,
    collectionIdList: collectionIdList,
    packageType: packageType,
  })
}

async function get(meta) {
  return (await strapi.db.query("api::dao.rate-card").findMany({
    where: meta.filters || {},
    orderBy: meta.sort,
    limit: 1,
  }))[0];
}

async function findPublicRateCardCollection({ vendor, service, isExport, packageType = null }) {
  const collectionList = await findPublicRateCardCollectionList({ vendor, service, isExport, packageType })
  return collectionList[0] || null
}

async function findPublicRateCardCollectionList({ vendor, service, isExport, packageType = null }) {
  const deliveryType = isExport ? "export" : "import"
  return await findRateCardCollectionsByType({
    vendor: vendor,
    service: service,
    deliveryType: deliveryType,
    packageType: packageType,
    extraWhere: { public: true },
  })
}

async function findRateCardCollection({ vendor, service, isExport, collectionIdList, packageType = null }) {
  const collectionList = await findRateCardCollectionList({ vendor, service, isExport, collectionIdList, packageType })
  return collectionList[0] || null
}

async function findRateCardCollectionList({ vendor, service, isExport, collectionIdList, packageType = null }) {
  const deliveryType = isExport ? "export" : "import"
  return await findRateCardCollectionsByType({
    vendor: vendor,
    service: service,
    deliveryType: deliveryType,
    packageType: packageType,
    extraWhere: { collection_id: { $in: collectionIdList } },
  })
}

async function findRateCardCollectionsByType({ vendor, service, deliveryType, packageType, extraWhere }) {
  let matchedCollectionList = []
  for (const packageTypeFilter of getPackageTypeFilters(packageType)) {
    for (const collectionType of ["total", "freight"]) {
      const collectionList = await strapi.db.query("api::dao.rate-card-collection").findMany({
        where: {
          vendor: vendor,
          vendor_service: service,
          delivery_type: { $in: [deliveryType, RATE_CARD_WILDCARD] },
          collection_type: collectionType,
          ...extraWhere,
          ...packageTypeFilter,
        },
      }) || []
      matchedCollectionList = [...matchedCollectionList, ...collectionList]
    }
  }
  return await filterLiveRateCardCollections(matchedCollectionList)
}

function getPackageTypeFilters(packageType?: string) {
  if (!packageType || packageType === "YOUR_PACKAGING") {
    return [{ package_type: { $null: true } }]
  }
  return [
    { package_type: packageType },
    { package_type: { $null: true } },
  ]
}

async function findRateCard({
  collectionId, countryAlpha2, rateCardWeight, zone,
}) {
  const commonMeta = { sort: { weight_from: 'desc' } }
  const commonFilters = {
    collection_id: collectionId,
    weight_from: { $lte: rateCardWeight },
  }

  let rateCard = await get({
    ...commonMeta,
    filters: {
      ...commonFilters,
      to_code_type: "country_alpha_2",
      to_code: countryAlpha2
    },
  });

  rateCard = rateCard || await get({
    ...commonMeta,
    filters: { ...commonFilters, to_code_type: "zone", to_code: zone.zone_code },
  })
  rateCard = rateCard || await get({
    ...commonMeta,
    filters: { ...commonFilters, to_code_type: "country_alpha_2", to_code: RATE_CARD_WILDCARD },
  })
  if (!rateCard) return null

  // Single-weight tier: must match exactly
  if (rateCard.weight_till == rateCard.weight_from && rateCard.weight_from != rateCardWeight) {
    return null
  }
  // Range tier: weight must not exceed weight_till
  if (rateCard.weight_till != null && rateCard.weight_from != rateCard.weight_till && rateCardWeight > rateCard.weight_till) {
    return null
  }

  return { ...rateCard, zone_code: zone?.zone_code }
}