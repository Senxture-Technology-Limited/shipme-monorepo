import { ExtractedRateTable } from "./rate-card-import-parser"
import {
  assertIncomingServiceTablesAreUnique,
  deleteCollectionRows,
  deleteStoredDrafts,
  deleteTemporaryDraftGroup,
  insertGroupCollections,
} from "./rate-card-import-draft-store"

export type ReplacementSummary = {
  group_id: string
  collection_type: "total" | "freight"
  collection_count: number
  rate_count: number
  linked_customer_count: number
}

export async function replaceRateCardGroup(params: {
  jobId: string
  tables: ExtractedRateTable[]
}, strapiInstance = strapi): Promise<ReplacementSummary> {
  return await (strapiInstance.db as any).connection.transaction(async (trx) => {
    const job = await trx("rate_card_import_jobs")
      .where("job_id", params.jobId)
      .forUpdate()
      .first()
    if (!job) throw new Error("rate card import job does not exist")
    if (job.status === "completed" && job.result_summary) {
      return parseResultSummary(job.result_summary)
    }
    if (job.status !== "creating") {
      throw new Error(`rate card import job cannot create from status ${job.status}`)
    }
    if (!["total", "freight"].includes(job.collection_type)) {
      throw new Error("rate card import job has invalid collection_type")
    }
    if (!Array.isArray(params.tables) || params.tables.length === 0) {
      throw new Error("rate card import contains no service tables")
    }
    if (!job.draft_group_id) throw new Error("rate card import job has no draft group")

    const createNew = job.create_new === true || Number(job.create_new) === 1
    const draftGroup = await trx("rate_card_groups")
      .where("group_id", job.draft_group_id)
      .forUpdate()
      .first()
    if (!draftGroup || !isTrue(draftGroup.is_draft)) {
      throw new Error("rate card import draft group does not exist")
    }
    const now = new Date()
    const draftMembers = await trx("rate_card_group_members")
      .select("collection_id")
      .where("group_id", job.draft_group_id)
    const draftCollectionIds = draftMembers.map((member) => member.collection_id)
    const draftAssignments = draftCollectionIds.length > 0
      ? await trx("rate_card_assignments")
        .select("id")
        .whereIn("rate_card_collection_id", draftCollectionIds)
      : []
    if (draftAssignments.length > 0) {
      throw new Error("rate card import draft collections must not have assignments")
    }

    let group
    let customerIds: string[] = []
    let assignmentPairs: Array<{ source_type: string, source_id: string }> = []
    let inserted: { collectionIds: string[], rateCount: number }
    if (createNew) {
      if (job.group_id !== job.draft_group_id) {
        throw new Error("new rate card import must promote its draft group")
      }
      if (typeof job.target_name !== "string" || !job.target_name.trim()) {
        throw new Error("new rate card import has no target name")
      }
      const mappings = await trx("rate_card_import_drafts").where("job_id", job.job_id)
      await deleteStoredDrafts(trx, mappings)
      await deleteCollectionRows(trx, draftCollectionIds)
      const targetPublic = isTrue(job.target_public)
      inserted = await insertGroupCollections(trx, {
        groupId: draftGroup.group_id,
        groupName: job.target_name.trim(),
        collectionType: job.collection_type,
        public: targetPublic,
        published: true,
        tables: params.tables,
      })
      await trx("rate_card_groups")
        .where("group_id", draftGroup.group_id)
        .update({
          name: job.target_name.trim(),
          public: targetPublic,
          is_draft: false,
          collection_type: job.collection_type,
          published_at: now,
          updated_at: now,
        })
      group = { ...draftGroup, name: job.target_name.trim(), public: targetPublic }
    } else {
      group = await trx("rate_card_groups")
        .where("group_id", job.group_id)
        .forUpdate()
        .first()
      if (!group || isTrue(group.is_draft)) throw new Error("target rate card group does not exist")
      const groupCollectionType = ["total", "freight"].includes(group.collection_type)
        ? group.collection_type
        : "freight"
      if (groupCollectionType !== job.collection_type) {
        throw new Error("target rate card group collection_type changed after import was queued")
      }
      const oldMembers = await trx("rate_card_group_members")
        .select("collection_id")
        .where("group_id", job.group_id)
      if (oldMembers.length === 0) throw new Error("target rate card group has no service tables")
      const oldCollectionIds = oldMembers.map((member) => member.collection_id)
      const oldCollections = await trx("rate_card_collections")
        .select("collection_id", "vendor", "vendor_service", "delivery_type", "package_type")
        .whereIn("collection_id", oldCollectionIds)
      if (oldCollections.length !== oldCollectionIds.length) {
        throw new Error("target rate card group has missing service tables")
      }
      assertIncomingServiceTablesAreUnique(oldCollections, params.tables)
      const oldAssignments = await trx("rate_card_assignments")
        .select("source_type", "source_id")
        .whereIn("rate_card_collection_id", oldCollectionIds)
      const assignmentPairMap = new Map<string, { source_type: string, source_id: string }>()
      oldAssignments.forEach((assignment) => {
        if (!assignment.source_type || assignment.source_id == null) return
        const pair = {
          source_type: String(assignment.source_type),
          source_id: String(assignment.source_id),
        }
        assignmentPairMap.set(`${pair.source_type}\u0000${pair.source_id}`, pair)
      })
      assignmentPairs = [...assignmentPairMap.values()]
      customerIds = [...new Set<string>(
        assignmentPairs
          .filter((assignment) => assignment.source_type === "customer")
          .map((assignment) => assignment.source_id),
      )]
      const targetPublic = isTrue(group.public)
      inserted = await insertGroupCollections(trx, {
        groupId: group.group_id,
        groupName: group.name,
        collectionType: job.collection_type,
        public: targetPublic,
        published: true,
        tables: params.tables,
      })
      const newAssignments = assignmentPairs.flatMap((assignment) => (
        inserted.collectionIds.map((collectionId) => ({
          source_type: assignment.source_type,
          source_id: assignment.source_id,
          rate_card_collection_id: collectionId,
          created_at: now,
          updated_at: now,
          published_at: now,
        }))
      ))
      for (let offset = 0; offset < newAssignments.length; offset += 500) {
        await trx("rate_card_assignments").insert(newAssignments.slice(offset, offset + 500))
      }
      await deleteTemporaryDraftGroup(trx, job.draft_group_id, job.job_id)
      await trx("rate_card_groups")
        .where("group_id", group.group_id)
        .update({
          collection_type: job.collection_type,
          updated_at: now,
        })
    }
    await trx("rate_card_import_drafts").where("job_id", job.job_id).del()
    await trx("rate_card_import_worksheets").where("job_id", job.job_id).del()

    const summary: ReplacementSummary = {
      group_id: group.group_id,
      collection_type: job.collection_type,
      collection_count: inserted.collectionIds.length,
      rate_count: inserted.rateCount,
      linked_customer_count: customerIds.length,
    }
    await trx("rate_card_import_jobs")
      .where("job_id", job.job_id)
      .update({
        status: "completed",
        progress: 100,
        message: "Rate card import completed",
        error: null,
        extraction_plan: null,
        result_summary: JSON.stringify(summary),
        completed_at: now,
        next_attempt_at: null,
        locked_at: null,
        updated_at: now,
      })
    return summary
  })
}

function parseResultSummary(value: unknown): ReplacementSummary {
  return (typeof value === "string" ? JSON.parse(value) : value) as ReplacementSummary
}

function isTrue(value: unknown): boolean {
  return value === true || Number(value) === 1
}
