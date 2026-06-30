import { Pagination } from "../../../dao/common"
const BigNumber = require("bignumber.js")

interface ListParams {
  query: any,
  pagination: Pagination,
}

export default {
  async list({ query, pagination }: ListParams) {
    const collectionList = await strapi.db.query("api::dao.rate-card-collection").findMany({
      where: query,
      orderBy: { createdAt: 'desc' }, // TODO: handle by pagination
    })
    const groupList = await strapi.db.query("api::dao.rate-card-group").findMany({
      orderBy: { createdAt: 'desc' },
    })
    const memberList = await strapi.db.query("api::dao.rate-card-group-member").findMany({})

    const collectionMap = new Map(collectionList.map((collection) => [collection.collection_id, collection]))
    const groupMemberMap = {}
    const groupedCollectionIdSet = new Set()
    memberList.forEach((member) => {
      if (!groupMemberMap[member.group_id]) groupMemberMap[member.group_id] = []
      groupMemberMap[member.group_id].push(member.collection_id)
      groupedCollectionIdSet.add(member.collection_id)
    })

    let aggregateList = []
    groupList.forEach((group) => {
      const childCollectionList = (groupMemberMap[group.group_id] || [])
        .map((collectionId) => collectionMap.get(collectionId))
        .filter((collection) => !!collection)

      if (childCollectionList.length <= 0) return

      aggregateList.push(formatAggregateRateCard({ group, childCollectionList }))
    })

    collectionList.forEach((collection) => {
      if (groupedCollectionIdSet.has(collection.collection_id)) return
      aggregateList.push(formatVirtualAggregateRateCard(collection))
    })

    aggregateList = aggregateList.sort((a, b) => {
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    })

    const total = aggregateList.length
    const offset = new BigNumber(pagination.page).minus(1).times(pagination.size).toNumber()

    return {
      pagination: { // TODO: return pagination != request pagination
        page: pagination.page,
        size: pagination.size,
        total: total,
      },
      list: aggregateList.slice(offset, offset + pagination.size),
    }
  },
}

function formatAggregateRateCard({ group, childCollectionList }) {
  const primaryCollection = childCollectionList[0]
  return {
    ...primaryCollection,
    name: group.name,
    public: group.public,
    createdAt: group.createdAt || primaryCollection.createdAt,
    rate_card_group_id: group.group_id,
    rate_card_group_member_count: childCollectionList.length,
    rate_card_collection_list: childCollectionList,
  }
}

function formatVirtualAggregateRateCard(collection) {
  return {
    ...collection,
    rate_card_group_id: null,
    rate_card_group_member_count: 1,
    rate_card_collection_list: [collection],
  }
}
