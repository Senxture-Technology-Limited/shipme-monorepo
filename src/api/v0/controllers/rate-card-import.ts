import { v4 as uuid } from "uuid"
import FileSvc from "../../svc/services/FileSvc"
import {
  cancelActivePoeRequest,
  cancelActivePoeWorksheetRequest,
} from "../../svc/services/poe-rate-card-client"
import {
  RateCardImportValidationError,
  mergeExtractedRateTables,
  validateExtractedRateTable,
  validateExtractedRateTables,
} from "../../svc/services/rate-card-import-parser"
import { replaceRateCardGroup } from "../../svc/services/rate-card-import-replacement"
import {
  deleteStoredDrafts,
  deleteTemporaryDraftGroup,
  insertDraftTables,
  listStoredDrafts,
  replaceStoredDraft,
} from "../../svc/services/rate-card-import-draft-store"

const JOB_UID = "api::rate-card-import-job.rate-card-import-job"
const WORKSHEET_TABLE = "rate_card_import_worksheets"
const DRAFT_TABLE = "rate_card_import_drafts"
const MUTABLE_STATUSES = ["queued", "parsing", "reviewing"]
const UNFINISHED_STATUSES = ["queued", "parsing", "validating", "reviewing", "creating", "failed"]
const XLSX_MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
const ALLOWED_XLSX_MIMES = [XLSX_MIME, "application/octet-stream"]
const MAX_XLSX_SIZE_KB = 10 * 1024

export default {
  start,
  status,
  draftList,
  draftSave,
  draftDelete,
  submit,
  retry,
  restartWorksheet,
  cancel,
}

async function start(ctx) {
  try {
    const req = ctx.request.body || {}
    const uploadFileId = Number(req.upload_file_id)
    if (!Number.isInteger(uploadFileId) || uploadFileId <= 0) {
      ctx.badRequest("upload_file_id must be a positive integer")
      return
    }

    const createNew = !req.group_id
    const target = createNew
      ? validateNewRateCardTarget(req)
      : await loadValidGroup(requiredString(req.group_id, "group_id"))
    const file = await FileSvc.getFileById(uploadFileId)
    validateXlsxFile(file)

    const jobId = uuid()
    const groupId = createNew ? uuid() : target.group_id
    const draftGroupId = createNew ? groupId : uuid()
    const now = new Date()
    await (strapi.db as any).connection.transaction(async (trx) => {
      if (!createNew) {
        const lockedTarget = await trx("rate_card_groups")
          .where("group_id", groupId)
          .forUpdate()
          .first()
        if (!lockedTarget || isTrue(lockedTarget.is_draft)) {
          throw new Error("target rate card group does not exist")
        }
        const collectionType = ["total", "freight"].includes(lockedTarget.collection_type)
          ? lockedTarget.collection_type
          : "freight"
        if (collectionType !== target.collection_type) {
          throw new Error("target rate card group changed before import could start")
        }
        const unfinished = await trx("rate_card_import_jobs")
          .select("job_id")
          .where("group_id", groupId)
          .whereIn("status", UNFINISHED_STATUSES)
          .first()
        if (unfinished) throw new Error("rate card group already has an unfinished import")
      }
      await trx("rate_card_groups").insert({
        group_id: draftGroupId,
        name: target.name,
        public: false,
        is_draft: true,
        collection_type: target.collection_type,
        created_at: now,
        updated_at: now,
        published_at: null,
      })
      await trx("rate_card_import_jobs").insert({
        job_id: jobId,
        group_id: groupId,
        draft_group_id: draftGroupId,
        create_new: createNew,
        target_name: target.name,
        target_public: isTrue(target.public),
        collection_type: target.collection_type,
        upload_file_id: uploadFileId,
        upload_file_name: file.name,
        status: "queued",
        progress: 0,
        message: "Rate card import queued",
        attempts: 0,
        max_attempts: 3,
        next_attempt_at: now,
        created_at: now,
        updated_at: now,
      })
    })
    const job = await findJob(jobId)
    if (!job) throw new Error("rate card import job could not be created")
    ctx.body = { data: formatJob(job) }
  } catch (error) {
    ctx.badRequest(safeMessage(error))
  }
}

async function status(ctx) {
  try {
    const jobId = requiredString(ctx.request.body?.job_id, "job_id")
    const job = await findJob(jobId)
    if (!job) {
      ctx.notFound("rate card import job does not exist")
      return
    }
    const worksheets = await (strapi.db as any).connection(WORKSHEET_TABLE)
      .where("job_id", jobId)
      .orderBy("position", "asc")
      .orderBy("id", "asc")
    ctx.body = {
      data: {
        ...formatJob(job),
        worksheets: worksheets.map(formatWorksheet),
      },
    }
  } catch (error) {
    ctx.badRequest(safeMessage(error))
  }
}

async function draftList(ctx) {
  try {
    const jobId = requiredString(ctx.request.body?.job_id, "job_id")
    if (!await findJob(jobId)) {
      ctx.notFound("rate card import job does not exist")
      return
    }
    const drafts = await listStoredDrafts((strapi.db as any).connection, jobId)
    ctx.body = { data: drafts.map(formatDraft) }
  } catch (error) {
    ctx.badRequest(safeMessage(error))
  }
}

async function draftSave(ctx) {
  try {
    const req = ctx.request.body || {}
    const jobId = requiredString(req.job_id, "job_id")
    const draftId = req.draft_id === undefined
      ? null
      : requiredString(req.draft_id, "draft_id")
    const table = validateExtractedRateTable(req.table)
    const saved = await (strapi.db as any).connection.transaction(async (trx) => {
      const job = await mutableJobForUpdate(trx, jobId)
      if (!job) throw new Error("rate card import job does not exist")
      if (!MUTABLE_STATUSES.includes(job.status)) {
        throw new Error(`rate card import drafts cannot be changed from status ${job.status}`)
      }
      if (!job.draft_group_id) throw new Error("rate card import job has no draft group")
      let savedDraftId: string
      if (draftId) {
        const existing = await listStoredDrafts(trx, jobId, draftId)
        if (existing.length !== 1) throw new Error("rate card import draft does not exist for this job")
        await replaceStoredDraft(trx, existing[0], table, job.collection_type)
        savedDraftId = draftId
      } else {
        const lastDraft = await trx(DRAFT_TABLE)
          .select("position")
          .where("job_id", jobId)
          .orderBy("position", "desc")
          .first()
        const nextPosition = Number.isInteger(Number(lastDraft?.position))
          ? Number(lastDraft.position) + 1
          : 0
        const inserted = await insertDraftTables(trx, {
          jobId,
          draftGroupId: job.draft_group_id,
          collectionType: job.collection_type,
          source: "manual",
          sourceSheet: null,
          position: nextPosition,
          tables: [table],
        })
        savedDraftId = inserted[0].draft_id
      }
      const stored = await listStoredDrafts(trx, jobId, savedDraftId)
      if (stored.length !== 1) throw new Error("rate card import draft could not be loaded")
      return stored[0]
    })
    ctx.body = { data: formatDraft(saved) }
  } catch (error) {
    ctx.badRequest(safeMessage(error))
  }
}

async function draftDelete(ctx) {
  try {
    const jobId = requiredString(ctx.request.body?.job_id, "job_id")
    const draftId = requiredString(ctx.request.body?.draft_id, "draft_id")
    await (strapi.db as any).connection.transaction(async (trx) => {
      const job = await mutableJobForUpdate(trx, jobId)
      if (!job) throw new Error("rate card import job does not exist")
      if (!MUTABLE_STATUSES.includes(job.status)) {
        throw new Error(`rate card import drafts cannot be changed from status ${job.status}`)
      }
      const stored = await listStoredDrafts(trx, jobId, draftId)
      if (stored.length !== 1) throw new Error("rate card import draft does not exist for this job")
      await deleteStoredDrafts(trx, stored)
    })
    ctx.body = { data: { draft_id: draftId, deleted: true } }
  } catch (error) {
    ctx.badRequest(safeMessage(error))
  }
}

async function submit(ctx) {
  const jobId = (() => {
    try {
      return requiredString(ctx.request.body?.job_id, "job_id")
    } catch (error) {
      ctx.badRequest(safeMessage(error))
      return null
    }
  })()
  if (!jobId) return

  try {
    const claim = await (strapi.db as any).connection.transaction(async (trx) => {
      const job = await mutableJobForUpdate(trx, jobId)
      if (!job) return { state: "missing" as const }
      if (job.status === "completed" || job.status === "creating") {
        return { state: "existing" as const }
      }
      if (job.status !== "reviewing") {
        throw new Error(`rate card import cannot be submitted from status ${job.status}`)
      }
      const drafts = await listStoredDrafts(trx, jobId)
      if (drafts.length === 0) throw new Error("rate card import requires at least one draft")
      const validated = validateExtractedRateTables(drafts.map((draft) => draft.table))
      const mergeIssues: string[] = []
      const tables = mergeExtractedRateTables(validated, mergeIssues)
      if (mergeIssues.length > 0) throw new RateCardImportValidationError(mergeIssues)
      if (tables.length === 0) throw new Error("rate card import requires at least one service table")
      const now = new Date()
      await trx("rate_card_import_jobs")
        .where({ job_id: jobId, status: "reviewing" })
        .update({
        status: "creating",
        progress: 75,
        message: "Submitting rate card service tables",
        error: null,
        locked_at: now,
        updated_at: now,
      })
      return { state: "claimed" as const, tables }
    })
    if (claim.state === "missing") {
      ctx.notFound("rate card import job does not exist")
      return
    }
    if (claim.state === "existing") {
      ctx.body = { data: formatJob(await findJob(jobId)) }
      return
    }

    await replaceRateCardGroup({ jobId, tables: claim.tables })
    const completed = await findJob(jobId)
    ctx.body = { data: formatJob(completed) }
  } catch (error) {
    const message = safeMessage(error)
    await (strapi.db as any).connection("rate_card_import_jobs")
      .where("job_id", jobId)
      .whereIn("status", ["reviewing", "creating"])
      .update({
        status: "reviewing",
        progress: 70,
        message: "Rate card import needs review",
        error: message.slice(0, 10000),
        locked_at: null,
        updated_at: new Date(),
      })
    ctx.badRequest(message)
  }
}

async function retry(ctx) {
  try {
    const jobId = requiredString(ctx.request.body?.job_id, "job_id")
    const job = await findJob(jobId)
    if (!job) {
      ctx.notFound("rate card import job does not exist")
      return
    }
    if (job.status !== "failed") {
      ctx.badRequest("only failed rate card import jobs can be retried")
      return
    }

    const draftGroup = job.draft_group_id
      ? await strapi.db.query("api::dao.rate-card-group").findOne({
        where: { group_id: job.draft_group_id },
      })
      : null
    if (!draftGroup || !isTrue(draftGroup.is_draft)) {
      throw new Error("rate card import draft group does not exist")
    }
    if (!job.create_new) {
      await loadValidGroup(job.group_id, job.collection_type)
    }
    const now = new Date()
    const updatedCount = await (strapi.db as any).connection.transaction(async (trx) => {
      const retryableJob = await trx("rate_card_import_jobs")
        .where({ job_id: jobId, status: "failed" })
        .forUpdate()
        .first()
      if (!retryableJob) return 0
      await trx(WORKSHEET_TABLE).where("job_id", jobId).del()
      const aiDrafts = await trx(DRAFT_TABLE).where({ job_id: jobId, source: "ai" })
      await deleteStoredDrafts(trx, aiDrafts)
      return await trx("rate_card_import_jobs")
        .where({ job_id: jobId, status: "failed" })
        .update({
          status: "queued",
          progress: 0,
          message: "Rate card import queued for retry",
          error: null,
          attempts: 0,
          extraction_plan: null,
          result_summary: null,
          started_at: null,
          completed_at: null,
          next_attempt_at: now,
          locked_at: null,
          updated_at: now,
        })
    })
    if (updatedCount !== 1) {
      ctx.badRequest("rate card import job is no longer retryable")
      return
    }
    ctx.body = { data: formatJob(await findJob(jobId)) }
  } catch (error) {
    ctx.badRequest(safeMessage(error))
  }
}

async function restartWorksheet(ctx) {
  try {
    const jobId = requiredString(ctx.request.body?.job_id, "job_id")
    const worksheetId = requiredString(ctx.request.body?.worksheet_id, "worksheet_id")
    const job = await findJob(jobId)
    if (!job) {
      ctx.notFound("rate card import job does not exist")
      return
    }
    if (["cancelled", "creating", "completed"].includes(job.status)) {
      ctx.badRequest(`worksheet cannot be restarted from job status ${job.status}`)
      return
    }
    const worksheet = await (strapi.db as any).connection(WORKSHEET_TABLE)
      .where({ job_id: jobId, worksheet_id: worksheetId })
      .first()
    if (!worksheet) {
      ctx.notFound("rate card import worksheet does not exist")
      return
    }
    if (!["queued", "analyzing", "error"].includes(worksheet.status)) {
      ctx.badRequest(`worksheet cannot be restarted from status ${worksheet.status}`)
      return
    }

    cancelActivePoeWorksheetRequest(jobId, worksheet.sheet_name)
    const now = new Date()
    await (strapi.db as any).connection.transaction(async (trx) => {
      await trx(WORKSHEET_TABLE)
        .where({ job_id: jobId, worksheet_id: worksheetId })
        .whereIn("status", ["queued", "analyzing", "error"])
        .update({
          status: "queued",
          error: null,
          rate_card_count: 0,
          updated_at: now,
        })
      await trx("rate_card_import_jobs")
        .where("job_id", jobId)
        .whereIn("status", ["parsing", "validating", "reviewing", "failed"])
        .update({
          status: "queued",
          message: `Restarting worksheet ${worksheet.sheet_name}`,
          error: null,
          attempts: 0,
          next_attempt_at: now,
          locked_at: null,
          updated_at: now,
        })
    })
    ctx.body = { data: formatJob(await findJob(jobId)) }
  } catch (error) {
    ctx.badRequest(safeMessage(error))
  }
}

async function cancel(ctx) {
  try {
    const jobId = requiredString(ctx.request.body?.job_id, "job_id")
    const job = await findJob(jobId)
    if (!job) {
      ctx.notFound("rate card import job does not exist")
      return
    }
    if (job.status === "cancelled") {
      if (job.draft_group_id) {
        await (strapi.db as any).connection.transaction(async (trx) => {
          await trx(WORKSHEET_TABLE).where("job_id", jobId).del()
          await deleteTemporaryDraftGroup(trx, job.draft_group_id, jobId)
        })
      }
      ctx.body = { data: formatJob(job) }
      return
    }
    if (!["queued", "parsing", "validating", "reviewing"].includes(job.status)) {
      ctx.badRequest(`rate card import cannot be cancelled from status ${job.status}`)
      return
    }

    cancelActivePoeRequest(jobId)
    const updatedCount = await (strapi.db as any).connection.transaction(async (trx) => {
      const current = await trx("rate_card_import_jobs")
        .where("job_id", jobId)
        .forUpdate()
        .first()
      if (!current || !["queued", "parsing", "validating", "reviewing"].includes(current.status)) return 0
      const now = new Date()
      const updated = await trx("rate_card_import_jobs")
        .where({ job_id: jobId, status: current.status })
        .update({
        status: "cancelled",
        progress: 0,
        message: "Rate card import cancelled",
        error: null,
        completed_at: now,
        next_attempt_at: null,
        locked_at: null,
        updated_at: now,
      })
      if (updated !== 1) return 0
      await trx(WORKSHEET_TABLE).where("job_id", jobId).del()
      if (current.draft_group_id) {
        await deleteTemporaryDraftGroup(trx, current.draft_group_id, jobId)
      }
      return updated
    })
    if (updatedCount !== 1) {
      ctx.badRequest("rate card import status changed before it could be cancelled")
      return
    }

    ctx.body = { data: formatJob(await findJob(jobId)) }
  } catch (error) {
    ctx.badRequest(safeMessage(error))
  }
}

async function loadValidGroup(groupId: string, expectedCollectionType?: string): Promise<any> {
  const group = await strapi.db.query("api::dao.rate-card-group").findOne({
    where: { group_id: groupId },
  })
  if (!group) throw new Error("rate card group does not exist")
  if (isTrue(group.is_draft)) throw new Error("draft rate card groups cannot be imported into")
  const collectionType = ["total", "freight"].includes(group.collection_type)
    ? group.collection_type
    : "freight"
  if (expectedCollectionType && collectionType !== expectedCollectionType) {
    throw new Error("rate card group collection_type changed after the job was created")
  }

  const members = await strapi.db.query("api::dao.rate-card-group-member").findMany({
    where: { group_id: groupId },
  })
  if (!members || members.length === 0) throw new Error("rate card group has no service tables")
  const collections = await strapi.db.query("api::dao.rate-card-collection").findMany({
    where: { collection_id: { $in: members.map((member) => member.collection_id) } },
  })
  if (collections.length !== members.length) throw new Error("rate card group has missing service tables")
  return { ...group, collection_type: collectionType }
}

async function findJob(jobId: string): Promise<any | null> {
  const jobs = await strapi.entityService.findMany(JOB_UID, {
    filters: { job_id: jobId },
    limit: 1,
  })
  return jobs && jobs.length > 0 ? jobs[0] : null
}

async function mutableJobForUpdate(trx: any, jobId: string): Promise<any | null> {
  return await trx("rate_card_import_jobs")
    .where("job_id", jobId)
    .forUpdate()
    .first()
}

function validateXlsxFile(file: any) {
  if (!file) throw new Error("upload file does not exist")
  const name = typeof file.name === "string" ? file.name.trim() : ""
  const extension = typeof file.ext === "string" ? file.ext.toLowerCase() : ""
  if (!name.toLowerCase().endsWith(".xlsx") || extension !== ".xlsx" || !ALLOWED_XLSX_MIMES.includes(file.mime)) {
    throw new Error("upload file must be an XLSX workbook")
  }
  const sizeKb = Number(file.size)
  if (!Number.isFinite(sizeKb) || sizeKb <= 0 || sizeKb > MAX_XLSX_SIZE_KB) {
    throw new Error("XLSX workbook must be larger than 0 bytes and at most 10MB")
  }
}

function formatJob(job: any) {
  return {
    job_id: job.job_id,
    status: job.status,
    progress: job.progress,
    message: job.message,
    error: job.error,
    group_id: job.group_id,
    create_new: job.create_new === true || Number(job.create_new) === 1,
    target_name: job.target_name,
    target_public: job.target_public === true || Number(job.target_public) === 1,
    collection_type: job.collection_type,
    result_summary: parseJsonValue(job.result_summary),
    attempts: job.attempts,
    max_attempts: job.max_attempts,
    created_at: job.createdAt || job.created_at,
    updated_at: job.updatedAt || job.updated_at,
    started_at: job.started_at,
    completed_at: job.completed_at,
    next_attempt_at: job.next_attempt_at,
    locked_at: job.locked_at,
  }
}

function formatWorksheet(worksheet: any) {
  return {
    worksheet_id: worksheet.worksheet_id,
    sheet_name: worksheet.sheet_name,
    vendor: worksheet.vendor || null,
    service: worksheet.service || null,
    direction: worksheet.direction || null,
    position: worksheet.position,
    status: worksheet.status,
    error: worksheet.error,
    rate_card_count: Number(worksheet.rate_card_count || 0),
  }
}

function formatDraft(draft: any) {
  return {
    draft_id: draft.draft_id,
    source: draft.source,
    source_sheet: draft.source_sheet || null,
    position: draft.position,
    table: draft.table,
  }
}

function parseJsonValue(value: unknown): unknown {
  if (typeof value !== "string") return value || null
  try {
    return JSON.parse(value)
  } catch {
    return null
  }
}

function requiredString(value: unknown, field: string): string {
  if (typeof value !== "string" || !value.trim()) throw new Error(`${field} is required`)
  return value.trim()
}

function validateNewRateCardTarget(req: any) {
  const name = requiredString(req.name, "name")
  if (name.length > 255) throw new Error("name must be at most 255 characters")
  if (!["total", "freight"].includes(req.collection_type)) {
    throw new Error("collection_type must be total or freight")
  }
  if (typeof req.public !== "boolean") throw new Error("public must be a boolean")
  return {
    name,
    public: req.public,
    collection_type: req.collection_type,
  }
}

function safeMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

function isTrue(value: unknown): boolean {
  return value === true || Number(value) === 1
}
