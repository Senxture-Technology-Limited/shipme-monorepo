import { v4 as uuid } from "uuid"
import { assertIncomingServiceTablesAreUnique } from "./rate-card-import-draft-store"

export const MEMBERSHIP_OWNED = "owned"
export const MEMBERSHIP_LINKED = "linked"
export const GROUP_ASSIGNMENT_TABLE = "rate_card_group_assignments"
const RATE_BATCH_SIZE = 500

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

export type GroupReplacementLinkGroup = {
  group_id: string
  name: string
  // "drop" only removes old links because the group already contains every replacement table.
  action: "replace" | "drop"
  customer_count: number
}

export type GroupReplacementMapping = {
  from_collection_id: string
  to_collection_id: string
}

export type GroupReplacementResult = {
  from_group_id: string
  to_group_id: string
  dry_run: boolean
  mapping: GroupReplacementMapping[]
  groups: GroupReplacementLinkGroup[]
  owner_group: {
    group_id: string
    name: string
    customer_count: number
  }
  replaced_group_count: number
  linked_customer_count: number
}

export type CopyGroupResult = {
  group_id: string
  name: string
  owned_count: number
  linked_count: number
}

export function collectionIdentityKey(collection: {
  vendor?: string
  vendor_service?: string
  delivery_type?: string
  package_type?: string | null
  collection_type?: string | null
}): string {
  return [
    collection.vendor,
    collection.vendor_service,
    collection.delivery_type,
    collection.package_type || "",
    collection.collection_type || "",
  ].map((value) => `${value || ""}`.trim().toLowerCase()).join("\u0000")
}

export async function copyRateCardGroup(
  trx: any,
  params: { groupId: string, name?: string },
): Promise<CopyGroupResult> {
  const groupId = `${params.groupId || ""}`.trim()
  if (!groupId) throw new Error("group_id is required")

  const group = await trx("rate_card_groups")
    .where("group_id", groupId)
    .forUpdate()
    .first()
  if (!group) throw new Error("rate card group does not exist")
  if (isDraft(group)) throw new Error("draft rate card groups cannot be copied")

  const members = await trx("rate_card_group_members")
    .select("group_id", "collection_id", "membership")
    .where("group_id", groupId)
    .forUpdate()
  if (members.length === 0) throw new Error("rate card group has no rate cards")

  const ownedMembers = members.filter((member) => isOwnedMembership(member.membership))
  const linkedMembers = members.filter((member) => isLinkedMembership(member.membership))
  const ownedIds = uniqueStrings(ownedMembers.map((member) => member.collection_id))
  const linkedIds = uniqueStrings(linkedMembers.map((member) => member.collection_id))

  const ownedCollections = ownedIds.length > 0
    ? await trx("rate_card_collections")
      .whereIn("collection_id", ownedIds)
      .forUpdate()
    : []
  if (ownedCollections.length !== ownedIds.length) {
    throw new Error("rate card group has missing owned rate cards")
  }
  const rates = ownedIds.length > 0
    ? await trx("rate_cards").whereIn("collection_id", ownedIds).orderBy("id", "asc")
    : []

  const now = new Date()
  const newGroupId = uuid()
  const sourceName = typeof group.name === "string" ? group.name.trim() : ""
  const requestedName = typeof params.name === "string" ? params.name.trim() : ""
  const name = requestedName || `Copy of ${sourceName || "rate card"}`
  if (name.length < 1 || name.length > 255) {
    throw new Error("name must be between 1 and 255 characters")
  }

  await trx("rate_card_groups").insert({
    group_id: newGroupId,
    name,
    public: group.public === true || Number(group.public) === 1,
    is_draft: false,
    collection_type: group.collection_type || "freight",
    created_at: now,
    updated_at: now,
    published_at: now,
  })

  const idMap = new Map<string, string>()
  if (ownedCollections.length > 0) {
    const collectionRows = ownedCollections.map((collection) => {
      const newCollectionId = uuid()
      idMap.set(collection.collection_id, newCollectionId)
      return {
        collection_id: newCollectionId,
        name: collection.name,
        vendor: collection.vendor,
        vendor_service: collection.vendor_service,
        delivery_type: collection.delivery_type,
        package_type: collection.package_type,
        collection_type: collection.collection_type,
        public: collection.public === true || Number(collection.public) === 1,
        created_at: now,
        updated_at: now,
        published_at: now,
      }
    })
    await trx("rate_card_collections").insert(collectionRows)
    await trx("rate_card_group_members").insert(ownedIds.map((collectionId) => ({
      group_id: newGroupId,
      collection_id: idMap.get(collectionId),
      membership: MEMBERSHIP_OWNED,
      created_at: now,
      updated_at: now,
      published_at: now,
    })))

    const rateRows = rates.map((rate) => ({
      collection_id: idMap.get(rate.collection_id),
      vendor: rate.vendor,
      vendor_service: rate.vendor_service,
      delivery_type: rate.delivery_type,
      weight_from: rate.weight_from,
      weight_till: rate.weight_till,
      price_amt: rate.price_amt,
      weight_unit: rate.weight_unit,
      price_ccy: rate.price_ccy,
      to_code: rate.to_code,
      to_code_type: rate.to_code_type,
      created_at: now,
      updated_at: now,
      published_at: now,
    }))
    for (let offset = 0; offset < rateRows.length; offset += RATE_BATCH_SIZE) {
      await trx("rate_cards").insert(rateRows.slice(offset, offset + RATE_BATCH_SIZE))
    }
  }

  if (linkedIds.length > 0) {
    await trx("rate_card_group_members").insert(linkedIds.map((collectionId) => ({
      group_id: newGroupId,
      collection_id: collectionId,
      membership: MEMBERSHIP_LINKED,
      created_at: now,
      updated_at: now,
      published_at: now,
    })))
  }

  return {
    group_id: newGroupId,
    name,
    owned_count: ownedIds.length,
    linked_count: linkedIds.length,
  }
}

export async function replaceRateCardGroup(
  trx: any,
  params: { fromGroupId: string, toGroupId: string, dryRun?: boolean },
): Promise<GroupReplacementResult> {
  const fromGroupId = `${params.fromGroupId || ""}`.trim()
  const toGroupId = `${params.toGroupId || ""}`.trim()
  if (!fromGroupId || !toGroupId) {
    throw new Error("from_group_id and to_group_id are required")
  }
  if (fromGroupId === toGroupId) {
    throw new Error("cannot replace a rate card group with itself")
  }

  const groupRows = await trx("rate_card_groups")
    .select("group_id", "name", "is_draft")
    .whereIn("group_id", [fromGroupId, toGroupId])
    .forUpdate()
  const fromGroup = groupRows.find((group) => group.group_id === fromGroupId)
  const toGroup = groupRows.find((group) => group.group_id === toGroupId)
  if (!fromGroup) throw new Error("rate card group to replace does not exist")
  if (!toGroup) throw new Error("replacement rate card group does not exist")
  if (isDraft(fromGroup) || isDraft(toGroup)) {
    throw new Error("draft rate card groups cannot be replaced")
  }

  const members = await trx("rate_card_group_members")
    .select("group_id", "collection_id", "membership")
    .whereIn("group_id", [fromGroupId, toGroupId])
    .forUpdate()
  const fromOwnedIds = uniqueStrings(
    members
      .filter((member) => member.group_id === fromGroupId && isOwnedMembership(member.membership))
      .map((member) => member.collection_id),
  )
  const toOwnedIds = uniqueStrings(
    members
      .filter((member) => member.group_id === toGroupId && isOwnedMembership(member.membership))
      .map((member) => member.collection_id),
  )
  const toMemberIds = uniqueStrings(
    members
      .filter((member) => member.group_id === toGroupId)
      .map((member) => member.collection_id),
  )
  if (fromOwnedIds.length === 0) throw new Error("rate card group to replace has no owned rate cards")
  if (toOwnedIds.length === 0) throw new Error("replacement rate card group has no owned rate cards")
  if (toOwnedIds.length < fromOwnedIds.length) {
    throw new Error("replacement rate card group must have at least as many owned rate cards")
  }

  const ownedCollections = await trx("rate_card_collections")
    .select("collection_id", "vendor", "vendor_service", "delivery_type", "package_type", "collection_type")
    .whereIn("collection_id", [...fromOwnedIds, ...toOwnedIds])
    .forUpdate()
  const fromCollections = ownedCollections.filter((collection) => fromOwnedIds.includes(collection.collection_id))
  const toCollections = ownedCollections.filter((collection) => toOwnedIds.includes(collection.collection_id))
  if (fromCollections.length !== fromOwnedIds.length) {
    throw new Error("rate card group to replace has missing owned rate cards")
  }
  if (toCollections.length !== toOwnedIds.length) {
    throw new Error("replacement rate card group has missing owned rate cards")
  }

  const toByIdentity = new Map<string, any>()
  toCollections.forEach((collection) => {
    toByIdentity.set(collectionIdentityKey(collection), collection)
  })
  const mapping: GroupReplacementMapping[] = []
  const missingLabels: string[] = []
  fromCollections.forEach((collection) => {
    const match = toByIdentity.get(collectionIdentityKey(collection))
    if (!match) {
      missingLabels.push(formatCollectionIdentity(collection))
      return
    }
    mapping.push({
      from_collection_id: collection.collection_id,
      to_collection_id: match.collection_id,
    })
  })
  if (missingLabels.length > 0) {
    throw new Error(
      `replacement rate card group is missing rate cards for: ${missingLabels.join(", ")}`,
    )
  }
  const collectionMap = new Map(mapping.map((item) => [item.from_collection_id, item.to_collection_id]))
  const toCollectionById = new Map<string, any>(
    toCollections.map((collection) => [collection.collection_id, collection]),
  )

  const inbound = await trx("rate_card_group_members")
    .select("group_id", "collection_id", "membership")
    .whereIn("collection_id", fromOwnedIds)
    .forUpdate()
  const linkerGroupIds = uniqueStrings(
    inbound
      .filter((member) => (
        isLinkedMembership(member.membership)
        && member.group_id !== fromGroupId
      ))
      .map((member) => member.group_id),
  )

  const linkerGroups = linkerGroupIds.length > 0
    ? await trx("rate_card_groups")
      .select("group_id", "name", "is_draft")
      .whereIn("group_id", linkerGroupIds)
      .forUpdate()
    : []
  const linkerGroupById = new Map<string, any>(linkerGroups.map((group) => [group.group_id, group]))
  const linkerMembers = linkerGroupIds.length > 0
    ? await trx("rate_card_group_members")
      .select("group_id", "collection_id")
      .whereIn("group_id", linkerGroupIds)
      .forUpdate()
    : []
  const siblingIds = uniqueStrings(
    linkerMembers
      .map((member) => member.collection_id)
      .filter((id) => !fromOwnedIds.includes(id)),
  )
  const siblingCollections = siblingIds.length > 0
    ? await trx("rate_card_collections")
      .select("collection_id", "vendor", "vendor_service", "delivery_type", "package_type", "collection_type")
      .whereIn("collection_id", siblingIds)
    : []
  const siblingById = new Map<string, any>(siblingCollections.map((collection) => [collection.collection_id, collection]))

  const linkGroups: GroupReplacementLinkGroup[] = []
  const pairsByGroup = new Map<string, Array<{ source_type: string, source_id: string }>>()
  const insertsByGroup = new Map<string, string[]>()
  const conflictNames: string[] = []
  for (const groupId of linkerGroupIds) {
    const group = linkerGroupById.get(groupId)
    if (!group || isDraft(group)) throw new Error("one or more linking rate card groups are not live")

    const linkedFromIds = uniqueStrings(
      inbound
        .filter((member) => (
          member.group_id === groupId
          && isLinkedMembership(member.membership)
          && fromOwnedIds.includes(member.collection_id)
        ))
        .map((member) => member.collection_id),
    )
    const targetIds = uniqueStrings(linkedFromIds.map((id) => collectionMap.get(id)).filter(Boolean))
    const existingIds = new Set(
      linkerMembers
        .filter((member) => member.group_id === groupId)
        .map((member) => member.collection_id),
    )
    const toAdd = targetIds.filter((id) => !existingIds.has(id))
    if (toAdd.length > 0) {
      const remaining = linkerMembers
        .filter((member) => member.group_id === groupId && !linkedFromIds.includes(member.collection_id))
        .map((member) => siblingById.get(member.collection_id) || toCollectionById.get(member.collection_id))
        .filter(Boolean)
      try {
        assertIncomingServiceTablesAreUnique(
          remaining,
          toAdd.map((id) => {
            const collection = toCollectionById.get(id)
            if (!collection) throw new Error("replacement rate card does not exist")
            return {
              vendor: collection.vendor,
              service: collection.vendor_service,
              delivery_type: collection.delivery_type,
              package_type: collection.package_type,
              collection_type: collection.collection_type,
            }
          }),
        )
      } catch (err) {
        conflictNames.push(group.name || groupId)
        continue
      }
    }

    const pairs = await sourcePairsAssignedToGroup(trx, groupId)
    pairsByGroup.set(groupId, pairs)
    insertsByGroup.set(groupId, toAdd)
    linkGroups.push({
      group_id: groupId,
      name: group.name || "",
      action: toAdd.length > 0 ? "replace" : "drop",
      customer_count: pairs.filter((pair) => pair.source_type === "customer").length,
    })
  }
  if (conflictNames.length > 0) {
    throw new Error(
      `replacement rate card duplicates an existing vendor, service, delivery type, and package type in: ${conflictNames.join(", ")}`,
    )
  }

  const ownerPairs = await sourcePairsAssignedToGroup(trx, fromGroupId)
  const allAffectedPairs = [...pairsByGroup.values()].flat().concat(ownerPairs)
  const linkedCustomerCount = uniqueStrings(
    allAffectedPairs.filter((pair) => pair.source_type === "customer").map((pair) => pair.source_id),
  ).length
  const result: GroupReplacementResult = {
    from_group_id: fromGroupId,
    to_group_id: toGroupId,
    dry_run: params.dryRun === true,
    mapping,
    groups: linkGroups,
    owner_group: {
      group_id: fromGroupId,
      name: fromGroup.name || "",
      customer_count: ownerPairs.filter((pair) => pair.source_type === "customer").length,
    },
    replaced_group_count: linkGroups.length,
    linked_customer_count: linkedCustomerCount,
  }
  if (params.dryRun) return result

  const now = new Date()
  if (linkerGroupIds.length > 0) {
    await trx("rate_card_group_members")
      .whereIn("group_id", linkerGroupIds)
      .whereIn("collection_id", fromOwnedIds)
      .del()
    const insertRows = []
    for (const [groupId, collectionIds] of insertsByGroup.entries()) {
      collectionIds.forEach((collectionId) => {
        insertRows.push({
          group_id: groupId,
          collection_id: collectionId,
          membership: MEMBERSHIP_LINKED,
          created_at: now,
          updated_at: now,
          published_at: now,
        })
      })
    }
    if (insertRows.length > 0) {
      await trx("rate_card_group_members").insert(insertRows)
    }
  }

  for (const [groupId, pairs] of pairsByGroup.entries()) {
    const linkedFromIds = uniqueStrings(
      inbound
        .filter((member) => member.group_id === groupId && fromOwnedIds.includes(member.collection_id))
        .map((member) => member.collection_id),
    )
    const targetIds = uniqueStrings(linkedFromIds.map((id) => collectionMap.get(id)).filter(Boolean))
    const sourceIdsByType = new Map<string, string[]>()
    for (const pair of pairs) {
      await ensureCollectionAssignments(trx, {
        sourceType: pair.source_type,
        sourceId: pair.source_id,
        collectionIds: targetIds,
      })
      sourceIdsByType.set(pair.source_type, [...(sourceIdsByType.get(pair.source_type) || []), pair.source_id])
    }
    for (const [sourceType, sourceIds] of sourceIdsByType.entries()) {
      await dropAssignmentsUnlessStillGranted(trx, {
        sourceType,
        sourceIds,
        collectionIds: linkedFromIds,
        exceptGroupIds: [],
      })
    }
  }

  const ownerSourceIdsByType = new Map<string, string[]>()
  for (const pair of ownerPairs) {
    await upsertGroupAssignment(trx, {
      sourceType: pair.source_type,
      sourceId: pair.source_id,
      groupId: toGroupId,
    })
    await ensureCollectionAssignments(trx, {
      sourceType: pair.source_type,
      sourceId: pair.source_id,
      collectionIds: toMemberIds,
    })
    await deleteGroupAssignment(trx, {
      sourceType: pair.source_type,
      sourceId: pair.source_id,
      groupId: fromGroupId,
    })
    ownerSourceIdsByType.set(
      pair.source_type,
      [...(ownerSourceIdsByType.get(pair.source_type) || []), pair.source_id],
    )
  }
  for (const [sourceType, sourceIds] of ownerSourceIdsByType.entries()) {
    await dropAssignmentsUnlessStillGranted(trx, {
      sourceType,
      sourceIds,
      collectionIds: fromOwnedIds,
      exceptGroupIds: [fromGroupId],
    })
  }

  const touchGroupIds = uniqueStrings([fromGroupId, toGroupId, ...linkerGroupIds])
  await trx("rate_card_groups")
    .whereIn("group_id", touchGroupIds)
    .update({ updated_at: now })

  return result
}

function formatCollectionIdentity(collection: {
  vendor?: string
  vendor_service?: string
  delivery_type?: string
  package_type?: string | null
  collection_type?: string | null
}): string {
  const delivery = `${collection.delivery_type || ""}`.trim().toUpperCase() || "N/A"
  const service = `${collection.vendor || ""}/${collection.vendor_service || ""}`.trim() || "N/A"
  const packageType = collection.package_type || "General"
  const collectionType = `${collection.collection_type || ""}`.trim().toUpperCase() || "N/A"
  return `${delivery} | ${service} (${packageType}, ${collectionType})`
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
