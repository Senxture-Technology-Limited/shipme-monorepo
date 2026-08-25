import { Pagination } from "../../../dao/common"
const BigNumber = require("bignumber.js")

interface ListParams {
  query: any,
  pagination: Pagination,
}

export default {
  listGroups,
  async list({ query, pagination }: ListParams) {
    const queriedCollectionList = await strapi.db.query("api::dao.rate-card-collection").findMany({
      where: query,
      orderBy: { createdAt: 'desc' }, // TODO: handle by pagination
    })
    const groupList = await strapi.db.query("api::dao.rate-card-group").findMany({
      orderBy: { createdAt: 'desc' },
    })
    const memberList = await strapi.db.query("api::dao.rate-card-group-member").findMany({})
    const draftGroupIds = groupList
      .filter((group) => isTrue(group.is_draft))
      .map((group) => group.group_id)
    const importJobList = draftGroupIds.length > 0
      ? await strapi.db.query("api::rate-card-import-job.rate-card-import-job").findMany({
        where: { draft_group_id: { $in: draftGroupIds } },
        orderBy: { updatedAt: 'desc' },
      })
      : []

    const collectionMap = new Map(queriedCollectionList.map((collection) => [collection.collection_id, collection]))
    const groupMemberMap = {}
    memberList.forEach((member) => {
      if (!groupMemberMap[member.group_id]) groupMemberMap[member.group_id] = []
      groupMemberMap[member.group_id].push(member.collection_id)
    })
    const importJobMap = new Map()
    importJobList.forEach((job) => {
      if (!importJobMap.has(job.draft_group_id)) importJobMap.set(job.draft_group_id, job)
    })

    let aggregateList = []
    groupList.forEach((group) => {
      const childCollectionList = (groupMemberMap[group.group_id] || [])
        .map((collectionId) => collectionMap.get(collectionId))
        .filter((collection) => !!collection)

      aggregateList.push(formatAggregateRateCard({
        group,
        childCollectionList,
        importJob: importJobMap.get(group.group_id),
      }))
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

async function listGroups({
  groupIds,
  includeDrafts = false,
}: {
  groupIds?: string[],
  includeDrafts?: boolean,
}) {
  if (groupIds && groupIds.length === 0) return []
  const groupList = await strapi.db.query("api::dao.rate-card-group").findMany({
    where: {
      ...(!includeDrafts ? { is_draft: false } : {}),
      ...(groupIds ? { group_id: { $in: groupIds } } : {}),
    },
    orderBy: { createdAt: "desc" },
  })
  if (groupList.length === 0) return []

  const resolvedGroupIds = groupList.map((group) => group.group_id)
  const memberList = await strapi.db.query("api::dao.rate-card-group-member").findMany({
    where: { group_id: { $in: resolvedGroupIds } },
  })
  const collectionIds = memberList.map((member) => member.collection_id)
  const collectionList = collectionIds.length > 0
    ? await strapi.db.query("api::dao.rate-card-collection").findMany({
      where: { collection_id: { $in: collectionIds } },
    })
    : []
  const collectionMap = new Map(collectionList.map((collection) => [collection.collection_id, collection]))
  const membersByGroup = new Map<string, any[]>()
  memberList.forEach((member) => {
    const members = membersByGroup.get(member.group_id) || []
    const collection = collectionMap.get(member.collection_id)
    if (collection) members.push(collection)
    membersByGroup.set(member.group_id, members)
  })

  return groupList
    .map((group) => formatAggregateRateCard({
      group,
      childCollectionList: membersByGroup.get(group.group_id) || [],
      importJob: null,
    }))
    .filter((group) => group.rate_card_group_member_count > 0)
}

function formatAggregateRateCard({ group, childCollectionList, importJob }) {
  const primaryCollection = childCollectionList[0]
  const collectionType = ["total", "freight"].includes(group.collection_type)
    && (childCollectionList.length === 0
      || childCollectionList.every((collection) => collection.collection_type === group.collection_type))
    ? group.collection_type
    : "freight"
  const normalizedCollectionList = childCollectionList.map((collection) => ({
    ...collection,
    collection_type: collectionType,
  }))
  return {
    ...(primaryCollection || {}),
    name: group.name,
    public: group.public,
    is_draft: isTrue(group.is_draft),
    collection_type: collectionType,
    createdAt: group.createdAt || primaryCollection?.createdAt,
    rate_card_group_id: group.group_id,
    rate_card_group_member_count: childCollectionList.length,
    rate_card_collection_list: normalizedCollectionList,
    rate_card_import_job_id: importJob?.job_id || null,
    rate_card_import_job_status: importJob?.status || null,
    rate_card_import_job_progress: importJob?.progress ?? null,
    rate_card_import_job_message: importJob?.message || null,
  }
}

function isTrue(value: unknown): boolean {
  return value === true || Number(value) === 1
}
