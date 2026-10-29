import { assertIncomingServiceTablesAreUnique } from "./rate-card-import-draft-store"

export const MEMBERSHIP_OWNED = "owned"
export const MEMBERSHIP_LINKED = "linked"
export const GROUP_ASSIGNMENT_TABLE = "rate_card_group_assignments"

export function isLinkedMembership(membership: unknown): boolean {
  return membership === MEMBERSHIP_LINKED
}

export function isOwnedMembership(membership: unknown): boolean {
  return !isLinkedMembership(membership)
}

export function parseCollectionIdList(value: unknown, fieldName = "collection_ids"): string[] {
  if (value == null) return []
  if (!Array.isArray(value) || value.some((id) => typeof id !== "string" || !id.trim())) {
    throw new Error(`${fieldName} must be an array of non-empty strings`)
  }
  return uniqueStrings(value)
}

export function uniqueStrings(values: unknown[]): string[] {
  return [...new Set(values.map((value) => `${value || ""}`.trim()).filter((value) => value.length > 0))]
}

export function parseCollectionType(value: unknown, required?: true): "total" | "freight"
export function parseCollectionType(value: unknown, required: false): "total" | "freight" | undefined
export function parseCollectionType(value: unknown, required = true): "total" | "freight" | undefined {
  if (value == null || value === "") {
    if (required) throw new Error("collection_type must be total or freight")
    return undefined
  }
  if (value !== "total" && value !== "freight") {
    throw new Error("collection_type must be total or freight")
  }
  return value
}

export async function linkCollectionsIntoGroup(
  trx: any,
  params: { groupId: string, collectionIds: string[] },
): Promise<{ linked_count: number, linked_customer_count: number }> {
  const collectionIds = uniqueStrings(params.collectionIds)
  if (collectionIds.length === 0) {
    throw new Error("at least one collection_id is required")
  }

  const group = await trx("rate_card_groups")
    .where("group_id", params.groupId)
    .forUpdate()
    .first()
  if (!group) throw new Error("rate card group does not exist")
  if (isDraft(group)) throw new Error("draft rate card groups cannot be updated")

  const existingMembers = await trx("rate_card_group_members")
    .select("group_id", "collection_id", "membership")
    .where("group_id", params.groupId)
    .forUpdate()
  const existingIds = new Set<string>(
    existingMembers
      .map((member) => `${member.collection_id || ""}`.trim())
      .filter((id) => id.length > 0),
  )
  const alreadyLinked = collectionIds.filter((id) => existingIds.has(id))
  if (alreadyLinked.length > 0) {
    throw new Error("one or more service tables are already in this rate card")
  }

  const existingCollectionIds: string[] = [...existingIds]
  const existingCollections = existingCollectionIds.length > 0
    ? await trx("rate_card_collections")
      .select("collection_id", "vendor", "vendor_service", "delivery_type", "package_type", "collection_type")
      .whereIn("collection_id", existingCollectionIds)
    : []

  const collections = await trx("rate_card_collections")
    .select("collection_id", "vendor", "vendor_service", "delivery_type", "package_type", "collection_type")
    .whereIn("collection_id", collectionIds)
    .forUpdate()
  if (collections.length !== collectionIds.length) {
    throw new Error("one or more collection_ids do not exist")
  }

  const ownerMembers = await trx("rate_card_group_members")
    .select("group_id", "collection_id", "membership")
    .whereIn("collection_id", collectionIds)
  const ownedByCollection = new Map<string, string>()
  ownerMembers.forEach((member) => {
    if (!isOwnedMembership(member.membership)) return
    ownedByCollection.set(member.collection_id, member.group_id)
  })
  if (collectionIds.some((id) => !ownedByCollection.get(id))) {
    throw new Error("one or more service tables have no owner")
  }
  if (collectionIds.some((id) => ownedByCollection.get(id) === params.groupId)) {
    throw new Error("one or more service tables are already in this rate card")
  }

  const ownerGroupIds = [...new Set(
    collectionIds
      .map((id) => ownedByCollection.get(id))
      .filter((id): id is string => !!id),
  )]
  const ownerGroups = await trx("rate_card_groups")
    .select("group_id", "is_draft")
    .whereIn("group_id", ownerGroupIds)
  if (ownerGroups.length !== ownerGroupIds.length) {
    throw new Error("one or more service tables have no owner")
  }
  if (ownerGroups.some((ownerGroup) => isDraft(ownerGroup))) {
    throw new Error("draft rate card collections cannot be linked")
  }

  assertIncomingServiceTablesAreUnique(
    existingCollections,
    collections.map((collection) => ({
      vendor: collection.vendor,
      service: collection.vendor_service,
      delivery_type: collection.delivery_type,
      package_type: collection.package_type,
      collection_type: collection.collection_type,
    })),
  )

  const assignmentPairs = await sourcePairsAssignedToGroup(trx, params.groupId)
  const now = new Date()
  await trx("rate_card_group_members").insert(collectionIds.map((collectionId) => ({
    group_id: params.groupId,
    collection_id: collectionId,
    membership: MEMBERSHIP_LINKED,
    created_at: now,
    updated_at: now,
    published_at: now,
  })))

  const existingAssignments = assignmentPairs.length > 0
    ? await trx("rate_card_assignments")
      .select("source_type", "source_id", "rate_card_collection_id")
      .whereIn("rate_card_collection_id", collectionIds)
    : []
  const existingKeySet = new Set(existingAssignments.map((assignment) => (
    `${assignment.source_type}\u0000${assignment.source_id}\u0000${assignment.rate_card_collection_id}`
  )))
  const newAssignments = []
  assignmentPairs.forEach((pair) => {
    collectionIds.forEach((collectionId) => {
      const key = `${pair.source_type}\u0000${pair.source_id}\u0000${collectionId}`
      if (existingKeySet.has(key)) return
      newAssignments.push({
        source_type: pair.source_type,
        source_id: pair.source_id,
        rate_card_collection_id: collectionId,
        created_at: now,
        updated_at: now,
        published_at: now,
      })
    })
  })
  if (newAssignments.length > 0) {
    await trx("rate_card_assignments").insert(newAssignments)
  }

  return {
    linked_count: collectionIds.length,
    linked_customer_count: [...new Set(
      assignmentPairs
        .filter((pair) => pair.source_type === "customer")
        .map((pair) => pair.source_id),
    )].length,
  }
}

export async function unlinkCollectionFromGroup(
  trx: any,
  params: { groupId: string, collectionId: string },
): Promise<{ group_deleted: boolean, unassigned_customer_count: number }> {
  const group = await trx("rate_card_groups")
    .where("group_id", params.groupId)
    .forUpdate()
    .first()
  if (!group) throw new Error("rate card group does not exist")
  if (isDraft(group)) throw new Error("draft rate card groups cannot be updated")

  const member = await trx("rate_card_group_members")
    .select("group_id", "collection_id", "membership")
    .where({
      group_id: params.groupId,
      collection_id: params.collectionId,
    })
    .forUpdate()
    .first()
  if (!member) throw new Error("invalid collection_id")
  if (!isLinkedMembership(member.membership)) {
    throw new Error("cannot unlink an owned service table")
  }

  const assignmentPairs = await sourcePairsAssignedToGroup(trx, params.groupId)
  const customerIds = [...new Set(
    assignmentPairs
      .filter((pair) => pair.source_type === "customer")
      .map((pair) => pair.source_id),
  )]

  await trx("rate_card_group_members")
    .where({
      group_id: params.groupId,
      collection_id: params.collectionId,
    })
    .del()

  const remainingMember = await trx("rate_card_group_members")
    .select("id")
    .where("group_id", params.groupId)
    .first()
  let groupDeleted = false
  if (!remainingMember) {
    await deleteGroupAssignmentsForGroups(trx, [params.groupId])
    await trx("rate_card_groups").where("group_id", params.groupId).del()
    groupDeleted = true
  }

  const unassignedCustomerCount = (await dropAssignmentsUnlessStillGranted(trx, {
    sourceType: "customer",
    sourceIds: customerIds,
    collectionIds: [params.collectionId],
    exceptGroupIds: groupDeleted ? [params.groupId] : [],
  })) > 0 ? customerIds.length : 0

  return {
    group_deleted: groupDeleted,
    unassigned_customer_count: unassignedCustomerCount,
  }
}

export type LinkReplacementGroup = {
  group_id: string
  name: string
  // "drop" only removes the old link because the group already contains the new table.
  action: "replace" | "drop"
  customer_count: number
}

export type LinkReplacementResult = {
  from_collection_id: string
  to_collection_id: string
  dry_run: boolean
  groups: LinkReplacementGroup[]
  replaced_group_count: number
  linked_customer_count: number
}

export async function replaceCollectionLinks(
  trx: any,
  params: { fromCollectionId: string, toCollectionId: string, dryRun?: boolean },
): Promise<LinkReplacementResult> {
  const fromCollectionId = `${params.fromCollectionId || ""}`.trim()
  const toCollectionId = `${params.toCollectionId || ""}`.trim()
  if (!fromCollectionId || !toCollectionId) {
    throw new Error("from_collection_id and to_collection_id are required")
  }
  if (fromCollectionId === toCollectionId) {
    throw new Error("cannot replace a rate card with itself")
  }

  const collections = await trx("rate_card_collections")
    .select("collection_id", "vendor", "vendor_service", "delivery_type", "package_type", "collection_type")
    .whereIn("collection_id", [fromCollectionId, toCollectionId])
    .forUpdate()
  const toCollection = collections.find((collection) => collection.collection_id === toCollectionId)
  if (!collections.some((collection) => collection.collection_id === fromCollectionId)) {
    throw new Error("rate card to replace does not exist")
  }
  if (!toCollection) throw new Error("replacement rate card does not exist")

  const members = await trx("rate_card_group_members")
    .select("group_id", "collection_id", "membership")
    .whereIn("collection_id", [fromCollectionId, toCollectionId])
    .forUpdate()
  const fromOwner = members.find((member) => (
    member.collection_id === fromCollectionId && isOwnedMembership(member.membership)
  ))
  const toOwner = members.find((member) => (
    member.collection_id === toCollectionId && isOwnedMembership(member.membership)
  ))
  if (!fromOwner) throw new Error("only owned rate cards can be replaced")
  if (!toOwner) throw new Error("replacement rate card has no owner")

  const ownerGroups = await trx("rate_card_groups")
    .select("group_id", "is_draft")
    .whereIn("group_id", uniqueStrings([fromOwner.group_id, toOwner.group_id]))
  if (ownerGroups.some((group) => isDraft(group))) {
    throw new Error("draft rate cards cannot be replaced")
  }

  const linkerGroupIds = uniqueStrings(
    members
      .filter((member) => member.collection_id === fromCollectionId && isLinkedMembership(member.membership))
      .map((member) => member.group_id),
  )
  if (linkerGroupIds.length === 0) {
    throw new Error("no other rate card group links this rate card")
  }
  const groupsHavingTarget = new Set(
    members
      .filter((member) => member.collection_id === toCollectionId)
      .map((member) => member.group_id),
  )

  const linkerGroups = await trx("rate_card_groups")
    .select("group_id", "name", "is_draft")
    .whereIn("group_id", linkerGroupIds)
    .forUpdate()
  const linkerGroupById = new Map<string, any>(linkerGroups.map((group) => [group.group_id, group]))
  const linkerMembers = await trx("rate_card_group_members")
    .select("group_id", "collection_id")
    .whereIn("group_id", linkerGroupIds)
    .forUpdate()
  const siblingIds = uniqueStrings(
    linkerMembers
      .map((member) => member.collection_id)
      .filter((id) => id !== fromCollectionId && id !== toCollectionId),
  )
  const siblingCollections = siblingIds.length > 0
    ? await trx("rate_card_collections")
      .select("collection_id", "vendor", "vendor_service", "delivery_type", "package_type", "collection_type")
      .whereIn("collection_id", siblingIds)
    : []
  const siblingById = new Map<string, any>(siblingCollections.map((collection) => [collection.collection_id, collection]))

  const groups: LinkReplacementGroup[] = []
  const pairsByGroup = new Map<string, Array<{ source_type: string, source_id: string }>>()
  const conflictNames: string[] = []
  for (const groupId of linkerGroupIds) {
    const group = linkerGroupById.get(groupId)
    if (!group || isDraft(group)) throw new Error("one or more linking rate card groups are not live")
    const action = groupsHavingTarget.has(groupId) ? "drop" : "replace"
    if (action === "replace") {
      const remaining = linkerMembers
        .filter((member) => member.group_id === groupId)
        .map((member) => siblingById.get(member.collection_id))
        .filter(Boolean)
      try {
        assertIncomingServiceTablesAreUnique(remaining, [{
          vendor: toCollection.vendor,
          service: toCollection.vendor_service,
          delivery_type: toCollection.delivery_type,
          package_type: toCollection.package_type,
          collection_type: toCollection.collection_type,
        }])
      } catch (err) {
        conflictNames.push(group.name || groupId)
        continue
      }
    }
    const pairs = await sourcePairsAssignedToGroup(trx, groupId)
    pairsByGroup.set(groupId, pairs)
    groups.push({
      group_id: groupId,
      name: group.name || "",
      action,
      customer_count: pairs.filter((pair) => pair.source_type === "customer").length,
    })
  }
  if (conflictNames.length > 0) {
    throw new Error(
      `replacement rate card duplicates an existing vendor, service, delivery type, and package type in: ${conflictNames.join(", ")}`,
    )
  }

  const allPairs = [...pairsByGroup.values()].flat()
  const linkedCustomerCount = uniqueStrings(
    allPairs.filter((pair) => pair.source_type === "customer").map((pair) => pair.source_id),
  ).length
  const result: LinkReplacementResult = {
    from_collection_id: fromCollectionId,
    to_collection_id: toCollectionId,
    dry_run: params.dryRun === true,
    groups,
    replaced_group_count: groups.length,
    linked_customer_count: linkedCustomerCount,
  }
  if (params.dryRun) return result

  const now = new Date()
  await trx("rate_card_group_members")
    .where("collection_id", fromCollectionId)
    .whereIn("group_id", linkerGroupIds)
    .del()
  const replaceGroupIds = groups.filter((group) => group.action === "replace").map((group) => group.group_id)
  if (replaceGroupIds.length > 0) {
    await trx("rate_card_group_members").insert(replaceGroupIds.map((groupId) => ({
      group_id: groupId,
      collection_id: toCollectionId,
      membership: MEMBERSHIP_LINKED,
      created_at: now,
      updated_at: now,
      published_at: now,
    })))
  }

  const sourceIdsByType = new Map<string, string[]>()
  for (const pair of allPairs) {
    await ensureCollectionAssignments(trx, {
      sourceType: pair.source_type,
      sourceId: pair.source_id,
      collectionIds: [toCollectionId],
    })
    sourceIdsByType.set(pair.source_type, [...(sourceIdsByType.get(pair.source_type) || []), pair.source_id])
  }
  for (const [sourceType, sourceIds] of sourceIdsByType.entries()) {
    await dropAssignmentsUnlessStillGranted(trx, {
      sourceType,
      sourceIds,
      collectionIds: [fromCollectionId],
      exceptGroupIds: [],
    })
  }
  await trx("rate_card_groups")
    .whereIn("group_id", linkerGroupIds)
    .update({ updated_at: now })

  return result
}

export async function upsertGroupAssignment(
  trx: any,
  params: { sourceType: string, sourceId: string, groupId: string },
): Promise<boolean> {
  const existing = await trx(GROUP_ASSIGNMENT_TABLE)
    .where({
      source_type: params.sourceType,
      source_id: params.sourceId,
      group_id: params.groupId,
    })
    .forUpdate()
    .first()
  if (existing) return false
  const now = new Date()
  await trx(GROUP_ASSIGNMENT_TABLE).insert({
    source_type: params.sourceType,
    source_id: params.sourceId,
    group_id: params.groupId,
    created_at: now,
    updated_at: now,
    published_at: now,
  })
  return true
}

export async function deleteGroupAssignment(
  trx: any,
  params: { sourceType: string, sourceId: string, groupId: string },
): Promise<number> {
  return trx(GROUP_ASSIGNMENT_TABLE)
    .where({
      source_type: params.sourceType,
      source_id: params.sourceId,
      group_id: params.groupId,
    })
    .del()
}

export async function deleteGroupAssignmentsForGroups(trx: any, groupIds: string[]): Promise<number> {
  const ids = uniqueStrings(groupIds)
  if (ids.length === 0) return 0
  return trx(GROUP_ASSIGNMENT_TABLE).whereIn("group_id", ids).del()
}

export async function sourcePairsAssignedToGroup(
  trx: any,
  groupId: string,
): Promise<Array<{ source_type: string, source_id: string }>> {
  const rows = await trx(GROUP_ASSIGNMENT_TABLE)
    .select("source_type", "source_id")
    .where("group_id", groupId)
  const byPair = new Map<string, { source_type: string, source_id: string }>()
  rows.forEach((row) => {
    if (!row.source_type || row.source_id == null) return
    byPair.set(`${row.source_type}\u0000${row.source_id}`, {
      source_type: String(row.source_type),
      source_id: String(row.source_id),
    })
  })
  return [...byPair.values()]
}

export async function sourceIdsAssignedToGroups(
  trx: any,
  sourceType: string,
  groupIds: string[],
): Promise<string[]> {
  const ids = uniqueStrings(groupIds)
  if (ids.length === 0) return []
  const rows = await trx(GROUP_ASSIGNMENT_TABLE)
    .select("source_id")
    .where("source_type", sourceType)
    .whereIn("group_id", ids)
  return uniqueStrings(rows.map((row) => row.source_id))
}

export async function ensureCollectionAssignments(
  trx: any,
  params: { sourceType: string, sourceId: string, collectionIds: string[] },
): Promise<number> {
  const collectionIds = uniqueStrings(params.collectionIds)
  if (collectionIds.length === 0) return 0
  const existingAssignments = await trx("rate_card_assignments")
    .select("rate_card_collection_id")
    .where({
      source_type: params.sourceType,
      source_id: params.sourceId,
    })
    .whereIn("rate_card_collection_id", collectionIds)
    .forUpdate()
  const assignedIds = new Set(
    existingAssignments.map((assignment) => assignment.rate_card_collection_id),
  )
  const missingIds = collectionIds.filter((id) => !assignedIds.has(id))
  if (missingIds.length === 0) return 0
  const now = new Date()
  await trx("rate_card_assignments").insert(missingIds.map((id) => ({
    source_type: params.sourceType,
    source_id: params.sourceId,
    rate_card_collection_id: id,
    created_at: now,
    updated_at: now,
    published_at: now,
  })))
  return missingIds.length
}

export async function transferGroupAssignmentsToGroup(
  trx: any,
  previousGroupIds: string[],
  groupId: string,
): Promise<void> {
  const ids = uniqueStrings(previousGroupIds).filter((id) => id !== groupId)
  if (ids.length === 0) return
  const rows = await trx(GROUP_ASSIGNMENT_TABLE)
    .select("source_type", "source_id", "group_id")
    .whereIn("group_id", ids)
  const existing = await trx(GROUP_ASSIGNMENT_TABLE)
    .select("source_type", "source_id")
    .where("group_id", groupId)
  const existingKeys = new Set(
    existing.map((row) => `${row.source_type}\u0000${row.source_id}`),
  )
  const now = new Date()
  const inserts = []
  rows.forEach((row) => {
    if (!row.source_type || row.source_id == null) return
    const key = `${row.source_type}\u0000${row.source_id}`
    if (existingKeys.has(key)) return
    existingKeys.add(key)
    inserts.push({
      source_type: String(row.source_type),
      source_id: String(row.source_id),
      group_id: groupId,
      created_at: now,
      updated_at: now,
      published_at: now,
    })
  })
  if (inserts.length > 0) {
    await trx(GROUP_ASSIGNMENT_TABLE).insert(inserts)
  }
}

export async function dropAssignmentsUnlessStillGranted(
  trx: any,
  params: {
    sourceType: string
    sourceIds: string[]
    collectionIds: string[]
    exceptGroupIds: string[]
  },
): Promise<number> {
  const sourceIds = uniqueStrings(params.sourceIds)
  const collectionIds = uniqueStrings(params.collectionIds)
  if (sourceIds.length === 0 || collectionIds.length === 0) return 0

  let removed = 0
  for (const sourceId of sourceIds) {
    const granted = await collectionIdsGrantedByAssignedGroups(
      trx,
      params.sourceType,
      sourceId,
      params.exceptGroupIds,
    )
    const toDrop = collectionIds.filter((id) => !granted.has(id))
    if (toDrop.length === 0) continue
    removed += await trx("rate_card_assignments")
      .where({
        source_type: params.sourceType,
        source_id: sourceId,
      })
      .whereIn("rate_card_collection_id", toDrop)
      .del()
  }
  return removed
}

async function collectionIdsGrantedByAssignedGroups(
  trx: any,
  sourceType: string,
  sourceId: string,
  exceptGroupIds: string[],
): Promise<Set<string>> {
  const except = new Set(exceptGroupIds)
  const assignedGroups = await trx(GROUP_ASSIGNMENT_TABLE)
    .select("group_id")
    .where({
      source_type: sourceType,
      source_id: sourceId,
    })
  const groupIds = uniqueStrings(
    assignedGroups
      .map((row) => row.group_id)
      .filter((groupId) => groupId && !except.has(groupId)),
  )
  if (groupIds.length === 0) return new Set()
  const members = await trx("rate_card_group_members")
    .select("collection_id")
    .whereIn("group_id", groupIds)
  return new Set(uniqueStrings(members.map((member) => member.collection_id)))
}

function isDraft(row: { is_draft?: unknown }): boolean {
  return row.is_draft === true || Number(row.is_draft) === 1
}
