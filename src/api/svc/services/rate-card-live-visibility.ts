export async function filterLiveRateCardCollections(
  collections: any[],
  strapiInstance = strapi,
): Promise<any[]> {
  if (collections.length === 0) return []

  const collectionIds = collections.map((collection) => collection.collection_id)
  const members = await strapiInstance.db.query("api::dao.rate-card-group-member").findMany({
    where: { collection_id: { $in: collectionIds } },
  }) || []
  const memberMap = new Map(members.map((member) => [member.collection_id, member]))
  const groupIds = [...new Set(members.map((member) => member.group_id).filter(Boolean))]
  const groups = groupIds.length > 0
    ? await strapiInstance.db.query("api::dao.rate-card-group").findMany({
      where: { group_id: { $in: groupIds } },
    }) || []
    : []
  const groupMap = new Map(groups.map((group) => [group.group_id, group]))

  return collections.filter((collection) => {
    const member: any = memberMap.get(collection.collection_id)
    if (!member) return false
    const group: any = groupMap.get(member.group_id)
    return !!group && !isTrue(group.is_draft)
  })
}

export async function filterLiveRateCards(
  rates: any[],
  strapiInstance = strapi,
): Promise<any[]> {
  if (rates.length === 0) return []
  const collectionIds = [...new Set(rates.map((rate) => rate.collection_id).filter(Boolean))]
  const collections = await strapiInstance.db.query("api::dao.rate-card-collection").findMany({
    where: { collection_id: { $in: collectionIds } },
  }) || []
  const liveCollections = await filterLiveRateCardCollections(collections, strapiInstance)
  const liveCollectionIds = new Set(liveCollections.map((collection) => collection.collection_id))
  return rates.filter((rate) => liveCollectionIds.has(rate.collection_id))
}

function isTrue(value: unknown): boolean {
  return value === true || Number(value) === 1
}
