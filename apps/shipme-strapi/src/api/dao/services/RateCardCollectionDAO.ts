import { Pagination } from "../../../dao/common"
import { isLinkedMembership, isOwnedMembership } from "../../svc/services/rate-card-group-membership"
const BigNumber = require("bignumber.js")

interface ListParams {
  query: any,
  pagination: Pagination,
}

export default {
  listGroups,
  async list({ query, pagination }: ListParams) {
    const sourceQuery = { ...(query || {}) }
    const searchName = typeof sourceQuery.name === "string" ? sourceQuery.name.trim() : ""
    if (typeof sourceQuery.name === "string") delete sourceQuery.name

    const queriedCollectionList = await strapi.db.query("api::dao.rate-card-collection").findMany({
      where: sourceQuery,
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
    const membershipMeta = membershipMetaFromMembers(memberList, groupList)
    const groupMemberMap = {}
    memberList.forEach((member) => {
      if (!groupMemberMap[member.group_id]) groupMemberMap[member.group_id] = []
      const collection = collectionMap.get(member.collection_id)
      if (collection) groupMemberMap[member.group_id].push({ collection, membership: member.membership })
    })
    const importJobMap = new Map()
    importJobList.forEach((job) => {
      if (!importJobMap.has(job.draft_group_id)) importJobMap.set(job.draft_group_id, job)
    })

    let aggregateList = []
    groupList.forEach((group) => {
      aggregateList.push(formatAggregateRateCard({
        group,
        childMembers: groupMemberMap[group.group_id] || [],
        importJob: importJobMap.get(group.group_id),
        membershipMeta,
      }))
    })

    aggregateList = aggregateList.sort((a, b) => {
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    })

    if (searchName) {
      const needle = searchName.toLowerCase()
      aggregateList = aggregateList.filter((row) => matchesRateCardSearch(row, needle))
    }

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
    if (collection) members.push({ collection, membership: member.membership })
    membersByGroup.set(member.group_id, members)
  })
  const relatedCollectionIds = [...new Set(memberList.map((member) => member.collection_id).filter(Boolean))]
  const relatedMembers = relatedCollectionIds.length > 0
    ? await strapi.db.query("api::dao.rate-card-group-member").findMany({
      where: { collection_id: { $in: relatedCollectionIds } },
    })
    : memberList
  const extraOwnerGroupIds = [...new Set(
    relatedMembers
      .filter((member) => isOwnedMembership(member.membership))
      .map((member) => member.group_id)
      .filter((groupId) => !resolvedGroupIds.includes(groupId)),
  )]
  const extraOwnerGroups = extraOwnerGroupIds.length > 0
    ? await strapi.db.query("api::dao.rate-card-group").findMany({
      where: { group_id: { $in: extraOwnerGroupIds } },
    })
    : []
  const membershipMeta = membershipMetaFromMembers(relatedMembers, [...groupList, ...extraOwnerGroups])

  return groupList
    .map((group) => formatAggregateRateCard({
      group,
      childMembers: membersByGroup.get(group.group_id) || [],
      importJob: null,
      membershipMeta,
    }))
    .filter((group) => group.rate_card_group_member_count > 0)
}

function membershipMetaFromMembers(memberList, groupList) {
  const groupNameById = new Map(groupList.map((group) => [group.group_id, group.name]))
  const ownerByCollection = new Map()
  const linkedCountByCollection = new Map()
  memberList.forEach((member) => {
    if (isOwnedMembership(member.membership)) {
      ownerByCollection.set(member.collection_id, member.group_id)
      return
    }
    if (isLinkedMembership(member.membership)) {
      linkedCountByCollection.set(
        member.collection_id,
        (linkedCountByCollection.get(member.collection_id) || 0) + 1,
      )
    }
  })
  return { groupNameById, ownerByCollection, linkedCountByCollection }
}

function formatAggregateRateCard({ group, childMembers, importJob, membershipMeta }) {
  const childCollectionList = childMembers.map((member) => member.collection)
  const primaryCollection = childCollectionList[0]
  const collectionTypes = [...new Set(
    childCollectionList
      .map((collection) => collection.collection_type)
      .filter((type) => type === "total" || type === "freight"),
  )]
  const collectionType = collectionTypes.length === 1 ? collectionTypes[0] : null
  const normalizedCollectionList = childMembers.map((member) => {
    const owned = isOwnedMembership(member.membership)
    const ownerGroupId = owned
      ? group.group_id
      : membershipMeta.ownerByCollection.get(member.collection.collection_id) || group.group_id
    const memberType = member.collection.collection_type === "total" ? "total" : "freight"
    return {
      ...member.collection,
      collection_type: memberType,
      membership: owned ? "owned" : "linked",
      owner_group_id: ownerGroupId,
      owner_group_name: membershipMeta.groupNameById.get(ownerGroupId) || group.name,
      linked_group_count: owned
        ? (membershipMeta.linkedCountByCollection.get(member.collection.collection_id) || 0)
        : 0,
    }
  })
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

function matchesRateCardSearch(row, needle: string) {
  const groupName = typeof row.name === "string" ? row.name.toLowerCase() : ""
  if (groupName.includes(needle)) return true
  return (row.rate_card_collection_list || []).some((collection) => {
    const collectionName = typeof collection?.name === "string" ? collection.name.toLowerCase() : ""
    return collectionName.includes(needle)
  })
}

function isTrue(value: unknown): boolean {
  return value === true || Number(value) === 1
}
