import { v4 as uuid } from "uuid"
import { ExtractedRateTable } from "./rate-card-import-parser"

const DRAFT_TABLE = "rate_card_import_drafts"
const RATE_BATCH_SIZE = 500

export type StoredDraft = {
  draft_id: string
  job_id: string
  draft_group_id: string
  collection_id: string
  source: "ai" | "manual"
  source_sheet: string | null
  position: number | null
  table: ExtractedRateTable
}

export async function listStoredDrafts(
  connection: any,
  jobId: string,
  draftId?: string,
): Promise<StoredDraft[]> {
  const query = connection(DRAFT_TABLE)
    .where("job_id", jobId)
  if (draftId) query.where("draft_id", draftId)
  const mappings = await query
    .orderBy("position", "asc")
    .orderBy("id", "asc")
  if (mappings.length === 0) return []

  const collectionIds = mappings.map((mapping) => mapping.collection_id)
  const collections = await connection("rate_card_collections")
    .whereIn("collection_id", collectionIds)
  const rates = await connection("rate_cards")
    .whereIn("collection_id", collectionIds)
    .orderBy("id", "asc")
  const collectionMap = new Map(collections.map((collection) => [
    collection.collection_id,
    collection,
  ]))
  const rateMap = new Map<string, any[]>()
  rates.forEach((rate) => {
    if (!rateMap.has(rate.collection_id)) rateMap.set(rate.collection_id, [])
    rateMap.get(rate.collection_id).push(rate)
  })

  return mappings.map((mapping) => {
    const collection = collectionMap.get(mapping.collection_id)
    const collectionRates = rateMap.get(mapping.collection_id) || []
    if (!collection || collectionRates.length === 0) {
      throw new Error(`rate card import draft ${mapping.draft_id} has missing live rows`)
    }
    return {
      ...mapping,
      source_sheet: mapping.source_sheet || null,
      position: mapping.position == null ? null : Number(mapping.position),
      table: tableFromLiveRows(collection, collectionRates),
    }
  })
}

export async function insertDraftTables(
  trx: any,
  params: {
    jobId: string
    draftGroupId: string
    collectionType: "total" | "freight"
    source: "ai" | "manual"
    sourceSheet: string | null
    position: number
    tables: ExtractedRateTable[]
  },
): Promise<Array<{ draft_id: string, collection_id: string }>> {
  if (params.tables.length === 0) return []
  const inserted = await insertGroupCollections(trx, {
    groupId: params.draftGroupId,
    groupName: "Rate card import draft",
    collectionType: params.collectionType,
    public: false,
    published: false,
    tables: params.tables,
  })
  const now = new Date()
  const mappings = inserted.collectionIds.map((collectionId, index) => ({
    draft_id: uuid(),
    job_id: params.jobId,
    draft_group_id: params.draftGroupId,
    collection_id: collectionId,
    source: params.source,
    source_sheet: params.sourceSheet,
    position: params.position + index,
    created_at: now,
    updated_at: now,
  }))
  await trx(DRAFT_TABLE).insert(mappings)
  return mappings.map(({ draft_id, collection_id }) => ({ draft_id, collection_id }))
}

export async function insertGroupCollections(
  trx: any,
  params: {
    groupId: string
    groupName: string
    collectionType: "total" | "freight"
    public: boolean
    published: boolean
    tables: ExtractedRateTable[]
  },
): Promise<{ collectionIds: string[], rateCount: number }> {
  assertUniqueServiceTables(params.tables)
  const now = new Date()
  const collectionIds = params.tables.map(() => uuid())
  await trx("rate_card_collections").insert(params.tables.map((table, index) => ({
    collection_id: collectionIds[index],
    name: resolvedCollectionName(params.groupName, table, params.published),
    vendor: table.vendor,
    vendor_service: table.service,
    delivery_type: table.delivery_type,
    collection_type: params.collectionType,
    package_type: table.package_type,
    public: params.public,
    created_at: now,
    updated_at: now,
    published_at: params.published ? now : null,
  })))
  await trx("rate_card_group_members").insert(collectionIds.map((collectionId) => ({
    group_id: params.groupId,
    collection_id: collectionId,
    membership: "owned",
    created_at: now,
    updated_at: now,
    published_at: params.published ? now : null,
  })))

  const rateRows = params.tables.flatMap((table, tableIndex) => table.rates.map((rate) => ({
    collection_id: collectionIds[tableIndex],
    vendor: table.vendor,
    vendor_service: table.service,
    delivery_type: table.delivery_type,
    weight_from: rate.weight_from,
    weight_till: rate.weight_till,
    price_amt: rate.price_amt,
    price_type: rate.price_type || null,
    weight_unit: rate.weight_unit,
    price_ccy: rate.price_ccy,
    to_code: rate.to_code,
    to_code_type: rate.to_code_type,
    created_at: now,
    updated_at: now,
    published_at: params.published ? now : null,
  })))
  for (let offset = 0; offset < rateRows.length; offset += RATE_BATCH_SIZE) {
    await trx("rate_cards").insert(rateRows.slice(offset, offset + RATE_BATCH_SIZE))
  }
  return { collectionIds, rateCount: rateRows.length }
}

type ServiceTableIdentity = {
  vendor?: string
  service?: string
  vendor_service?: string
  delivery_type?: string
  package_type?: string | null
  collection_type?: string | null
}

function duplicateIdentityMessage(): string {
  return "rate card group already has this vendor, service, delivery type, and package type"
}

// A freight and a total card may coexist in the same group for the same service table.
// Only treat the same collection_type (or a missing collection_type) as a duplicate.
function isDuplicateCollectionType(existingType: unknown, incomingType: unknown): boolean {
  const left = `${existingType || ""}`.trim()
  const right = `${incomingType || ""}`.trim()
  if (left && right && left !== right) return false
  return true
}

function assertUniqueServiceTables(tables: ServiceTableIdentity[]): void {
  const byKey = new Map<string, ServiceTableIdentity>()
  tables.forEach((table) => {
    const key = serviceTableKey(table)
    const existing = byKey.get(key)
    if (existing && isDuplicateCollectionType(existing.collection_type, table.collection_type)) {
      throw new Error(duplicateIdentityMessage())
    }
    if (!existing) byKey.set(key, table)
  })
}

export function assertIncomingServiceTablesAreUnique(
  existing: ServiceTableIdentity[],
  incoming: ServiceTableIdentity[],
): void {
  const existingByKey = new Map(existing.map((table) => [serviceTableKey({
    vendor: table.vendor,
    service: table.service || table.vendor_service,
    delivery_type: table.delivery_type,
    package_type: table.package_type,
  }), table]))
  incoming.forEach((table) => {
    const key = serviceTableKey(table)
    const matched = existingByKey.get(key)
    if (!matched) return
    if (!isDuplicateCollectionType(matched.collection_type, table.collection_type)) return
    throw new Error(duplicateIdentityMessage())
  })
  assertUniqueServiceTables(incoming)
}

function serviceTableKey(table: ServiceTableIdentity): string {
  return [
    table.vendor,
    table.service || table.vendor_service,
    table.delivery_type,
    table.package_type || "",
  ].map((value) => `${value || ""}`.trim().toLowerCase()).join("\u0000")
}

export async function replaceStoredDraft(
  trx: any,
  stored: StoredDraft,
  table: ExtractedRateTable,
  collectionType: "total" | "freight",
): Promise<void> {
  const now = new Date()
  const updated = await trx("rate_card_collections")
    .where("collection_id", stored.collection_id)
    .update({
      name: resolvedCollectionName("Rate card import draft", table, false),
      vendor: table.vendor,
      vendor_service: table.service,
      delivery_type: table.delivery_type,
      collection_type: collectionType,
      package_type: table.package_type,
      public: false,
      published_at: null,
      updated_at: now,
    })
  if (updated !== 1) throw new Error("rate card import draft collection does not exist")
  await trx("rate_card_assignments")
    .where("rate_card_collection_id", stored.collection_id)
    .del()
  await trx("rate_cards").where("collection_id", stored.collection_id).del()
  const rows = table.rates.map((rate) => ({
    collection_id: stored.collection_id,
    vendor: table.vendor,
    vendor_service: table.service,
    delivery_type: table.delivery_type,
    weight_from: rate.weight_from,
    weight_till: rate.weight_till,
    price_amt: rate.price_amt,
    price_type: rate.price_type || null,
    weight_unit: rate.weight_unit,
    price_ccy: rate.price_ccy,
    to_code: rate.to_code,
    to_code_type: rate.to_code_type,
    created_at: now,
    updated_at: now,
    published_at: null,
  }))
  for (let offset = 0; offset < rows.length; offset += RATE_BATCH_SIZE) {
    await trx("rate_cards").insert(rows.slice(offset, offset + RATE_BATCH_SIZE))
  }
  await trx(DRAFT_TABLE)
    .where({ job_id: stored.job_id, draft_id: stored.draft_id })
    .update({ updated_at: now })
}

export async function deleteStoredDrafts(trx: any, mappings: any[]): Promise<void> {
  if (mappings.length === 0) return
  const draftIds = [...new Set(mappings.map((mapping) => mapping.draft_id).filter(Boolean))]
  const collectionIds = [...new Set(mappings.map((mapping) => mapping.collection_id).filter(Boolean))]
  if (draftIds.length > 0) {
    await trx(DRAFT_TABLE).whereIn("draft_id", draftIds).del()
  }
  await deleteCollectionRows(trx, collectionIds)
}

export async function deleteTemporaryDraftGroup(
  trx: any,
  draftGroupId: string,
  jobId?: string,
): Promise<void> {
  await trx("rate_card_groups")
    .where("group_id", draftGroupId)
    .forUpdate()
    .first()
  const mappings = await trx(DRAFT_TABLE)
    .where("draft_group_id", draftGroupId)
  if (jobId) {
    const jobMappings = await trx(DRAFT_TABLE).where("job_id", jobId)
    const byDraftId = new Map([...mappings, ...jobMappings].map((mapping) => [
      mapping.draft_id,
      mapping,
    ]))
    mappings.splice(0, mappings.length, ...byDraftId.values())
  }
  const members = await trx("rate_card_group_members")
    .select("collection_id")
    .where("group_id", draftGroupId)
  await deleteStoredDrafts(trx, mappings)
  await deleteCollectionRows(trx, members.map((member) => member.collection_id))
  await trx(DRAFT_TABLE).where("draft_group_id", draftGroupId).del()
  if (jobId) await trx(DRAFT_TABLE).where("job_id", jobId).del()
  await trx("rate_card_groups").where("group_id", draftGroupId).del()
}

export async function deleteCollectionRows(trx: any, collectionIds: string[]): Promise<void> {
  const uniqueIds = [...new Set(collectionIds.filter(Boolean))]
  if (uniqueIds.length === 0) return
  await trx("rate_card_assignments").whereIn("rate_card_collection_id", uniqueIds).del()
  await trx("rate_cards").whereIn("collection_id", uniqueIds).del()
  await trx("rate_card_group_members").whereIn("collection_id", uniqueIds).del()
  await trx("rate_card_collections").whereIn("collection_id", uniqueIds).del()
}

function tableFromLiveRows(collection: any, rates: any[]): ExtractedRateTable {
  const firstRate = rates[0]
  const name = typeof collection.name === "string" ? collection.name.trim() : ""
  return {
    vendor: collection.vendor,
    service: collection.vendor_service,
    delivery_type: collection.delivery_type,
    package_type: collection.package_type || null,
    currency: firstRate.price_ccy,
    weight_unit: firstRate.weight_unit,
    rates: rates.map((rate) => ({
      weight_from: Number(rate.weight_from),
      weight_till: rate.weight_till == null ? null : Number(rate.weight_till),
      price_amt: Number(rate.price_amt),
      ...(rate.price_type === "percentage" ? { price_type: "percentage" as const } : {}),
      weight_unit: rate.weight_unit,
      price_ccy: rate.price_ccy,
      to_code: rate.to_code,
      to_code_type: rate.to_code_type,
    })),
    ...(name ? { name } : {}),
  }
}

function resolvedCollectionName(
  groupName: string,
  table: ExtractedRateTable,
  published: boolean,
): string {
  const customName = typeof table.name === "string" ? table.name.trim() : ""
  if (customName) return customName.slice(0, 255)
  if (!published) return ""
  return collectionName(groupName, table)
}

function collectionName(groupName: string, table: ExtractedRateTable): string {
  const packageName = table.package_type ? ` ${table.package_type}` : ""
  return `${groupName} - ${table.vendor.toUpperCase()} ${table.service} ${table.delivery_type}${packageName}`
    .slice(0, 255)
}
