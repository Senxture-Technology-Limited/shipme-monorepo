import FileSvc from "./FileSvc"
import {
  cancelActivePoeRequest,
  classifyRateCardSheets,
  createRateCardsFromWorksheet,
  TransientPoeError,
} from "./poe-rate-card-client"
import {
  ClassifiedWorksheet,
  listWorkbookSheetNames,
  splitWorkbookIntoWorksheets,
} from "./rate-card-ai-output-parser"
import {
  ExtractedRateTable,
  validateExtractedRateTables,
} from "./rate-card-import-parser"
import {
  deleteStoredDrafts,
  insertDraftTables,
} from "./rate-card-import-draft-store"
import { v4 as uuid } from "uuid"

const PROCESSING_STATUSES = ["parsing", "validating"]
const STALE_AFTER_MS = 15 * 60 * 1000
const WORKSHEET_CONCURRENCY = 5
const WORKSHEET_TABLE = "rate_card_import_worksheets"
const DRAFT_TABLE = "rate_card_import_drafts"

export async function processNextRateCardImportJob(strapiInstance = strapi): Promise<boolean> {
  await recoverStaleJobs(strapiInstance)
  const job = await claimNextJob(strapiInstance)
  if (!job) return false
  await processRateCardImportJob(job, strapiInstance)
  return true
}

export async function processRateCardImportJob(job: any, strapiInstance = strapi): Promise<void> {
  try {
    if (await isJobCancelled(strapiInstance, job.job_id)) return
    const workbookBase64 = await FileSvc.downloadFileB64ById(job.upload_file_id)
    if (await isJobCancelled(strapiInstance, job.job_id)) return
    const workbookData = Buffer.from(workbookBase64, "base64")
    const workbookSheetNames = listWorkbookSheetNames(workbookData)
    let worksheetRows = await listWorksheetRows(strapiInstance, job.job_id)
    if (worksheetRows.length === 0) {
      const startedClassifying = await updateJob(strapiInstance, job.job_id, {
        progress: 15,
        message: `Classifying ${workbookSheetNames.length} worksheets`,
        locked_at: new Date(),
      }, "parsing")
      if (!startedClassifying) return
      const selectedWorksheets = await classifyRateCardSheets({
        jobId: job.job_id,
        sheetNames: workbookSheetNames,
      })
      if (await isJobCancelled(strapiInstance, job.job_id)) return
      worksheetRows = await persistSelectedWorksheets(
        strapiInstance,
        job.job_id,
        selectedWorksheets,
      )
    }
    if (await isJobCancelled(strapiInstance, job.job_id)) return
    const selectedSheetNames = worksheetRows.map((worksheet) => worksheet.sheet_name)
    const selectedSheets = await updateJob(strapiInstance, job.job_id, {
      progress: 20,
      message: `Selected ${selectedSheetNames.length} of ${workbookSheetNames.length} worksheets`,
      locked_at: new Date(),
    }, "parsing")
    if (!selectedSheets) return

    const worksheets = splitWorkbookIntoWorksheets(workbookData, selectedSheetNames)
    await processWorksheets(job.job_id, worksheets, worksheetRows, strapiInstance)
    if (await isJobCancelled(strapiInstance, job.job_id)) return

    worksheetRows = await listWorksheetRows(strapiInstance, job.job_id)
    const unsettledCount = worksheetRows.filter((worksheet) => (
      !["completed", "error"].includes(worksheet.status)
    )).length
    if (unsettledCount > 0) {
      throw new Error(`${unsettledCount} worksheets did not settle during analysis`)
    }
    const rateCardCount = worksheetRows.reduce(
      (total, worksheet) => total + Number(worksheet.rate_card_count || 0),
      0,
    )
    const errorCount = worksheetRows.filter((worksheet) => worksheet.status === "error").length
    await updateJob(strapiInstance, job.job_id, {
      status: "reviewing",
      progress: 70,
      message: errorCount > 0
        ? `Ready for review with ${errorCount} worksheet errors`
        : "Ready for rate card review",
      error: null,
      extraction_plan: JSON.stringify({
        workbook_worksheet_count: workbookSheetNames.length,
        selected_worksheet_count: worksheets.length,
        rate_card_count: rateCardCount,
        worksheet_error_count: errorCount,
      }),
      locked_at: null,
    }, "parsing")
  } catch (error) {
    cancelActivePoeRequest(job.job_id)
    if (await isJobCancelled(strapiInstance, job.job_id)) return
    if (!await isJobProcessing(strapiInstance, job.job_id)) return
    await handleJobError(job, error, strapiInstance)
  }
}

async function processWorksheets(
  jobId: string,
  worksheets: Array<{ sheetName: string, workbookBase64: string }>,
  worksheetRows: any[],
  strapiInstance: any,
): Promise<void> {
  let nextIndex = 0
  let settledCount = worksheetRows.filter((worksheet) => (
    ["completed", "error"].includes(worksheet.status)
  )).length
  const rowBySheet = new Map(worksheetRows.map((worksheet) => [worksheet.sheet_name, worksheet]))

  const processNext = async () => {
    while (nextIndex < worksheets.length) {
      const index = nextIndex
      nextIndex += 1
      if (await isJobCancelled(strapiInstance, jobId)) return

      const worksheet = worksheets[index]
      const worksheetRow = rowBySheet.get(worksheet.sheetName)
      if (!worksheetRow) throw new Error(`worksheet row is missing for ${worksheet.sheetName}`)
      if (["completed", "error"].includes(worksheetRow.status)) continue

      const started = await strapiInstance.db.connection(WORKSHEET_TABLE)
        .where({
          worksheet_id: worksheetRow.worksheet_id,
          job_id: jobId,
        })
        .whereIn("status", ["queued", "analyzing"])
        .update({
          status: "analyzing",
          error: null,
          updated_at: new Date(),
        })
      if (started !== 1) continue

      try {
        const tables = validateExtractedRateTables(await createRateCardsFromWorksheet({
          jobId,
          sheetName: worksheet.sheetName,
          workbookBase64: worksheet.workbookBase64,
          identity: {
            vendor: worksheetRow.vendor || null,
            service: worksheetRow.service || null,
            direction: worksheetRow.direction || null,
          },
        }))
        if (await isJobCancelled(strapiInstance, jobId)) return
        const persisted = await persistWorksheetSuccess(
          strapiInstance,
          jobId,
          worksheetRow,
          tables,
        )
        if (!persisted) return
      } catch (error) {
        if (await isJobCancelled(strapiInstance, jobId)) return
        await strapiInstance.db.connection(WORKSHEET_TABLE)
          .where({
            worksheet_id: worksheetRow.worksheet_id,
            job_id: jobId,
          })
          .whereIn("status", ["analyzing"])
          .update({
            status: "error",
            error: safeErrorMessage(error),
            rate_card_count: 0,
            updated_at: new Date(),
          })
      }

      settledCount += 1
      const stillParsing = await updateJob(
        strapiInstance,
        jobId,
        {
          progress: 20 + Math.floor((settledCount / worksheets.length) * 45),
          message: `Analyzed ${settledCount} of ${worksheets.length} worksheets`,
          locked_at: new Date(),
        },
        "parsing",
      )
      if (!stillParsing) return
    }
  }

  const workerCount = Math.min(WORKSHEET_CONCURRENCY, worksheets.length)
  await Promise.all(Array.from({ length: workerCount }, () => processNext()))
}

async function listWorksheetRows(strapiInstance: any, jobId: string): Promise<any[]> {
  return await strapiInstance.db.connection(WORKSHEET_TABLE)
    .where("job_id", jobId)
    .orderBy("position", "asc")
    .orderBy("id", "asc")
}

async function persistSelectedWorksheets(
  strapiInstance: any,
  jobId: string,
  worksheets: ClassifiedWorksheet[],
): Promise<any[]> {
  return await strapiInstance.db.connection.transaction(async (trx) => {
    const job = await trx("rate_card_import_jobs")
      .where("job_id", jobId)
      .forUpdate()
      .first()
    if (!job || job.status !== "parsing") return []
    const existing = await trx(WORKSHEET_TABLE)
      .where("job_id", jobId)
      .orderBy("position", "asc")
      .orderBy("id", "asc")
    if (existing.length > 0) return existing

    const now = new Date()
    await trx(WORKSHEET_TABLE).insert(worksheets.map((worksheet, position) => ({
      worksheet_id: uuid(),
      job_id: jobId,
      sheet_name: worksheet.sheet_name,
      vendor: worksheet.vendor,
      service: worksheet.service,
      direction: worksheet.direction,
      position,
      status: "queued",
      error: null,
      rate_card_count: 0,
      created_at: now,
      updated_at: now,
    })))
    return await trx(WORKSHEET_TABLE)
      .where("job_id", jobId)
      .orderBy("position", "asc")
      .orderBy("id", "asc")
  })
}

async function persistWorksheetSuccess(
  strapiInstance: any,
  jobId: string,
  worksheet: any,
  tables: ExtractedRateTable[],
): Promise<boolean> {
  return await strapiInstance.db.connection.transaction(async (trx) => {
    const job = await trx("rate_card_import_jobs")
      .where("job_id", jobId)
      .forUpdate()
      .first()
    if (!job || job.status !== "parsing") return false
    if (!job.draft_group_id) throw new Error("rate card import job has no draft group")

    const now = new Date()
    const previousMappings = await trx(DRAFT_TABLE)
      .where({
        job_id: jobId,
        source: "ai",
        source_sheet: worksheet.sheet_name,
      })
    await deleteStoredDrafts(trx, previousMappings)
    if (tables.length > 0) {
      await insertDraftTables(trx, {
        jobId,
        draftGroupId: job.draft_group_id,
        collectionType: job.collection_type,
        source: "ai",
        sourceSheet: worksheet.sheet_name,
        position: Number(worksheet.position || 0) * 1000,
        tables,
      })
    }
    const updatedCount = await trx(WORKSHEET_TABLE)
      .where({
        worksheet_id: worksheet.worksheet_id,
        job_id: jobId,
      })
      .update({
        status: "completed",
        error: null,
        rate_card_count: tables.length,
        updated_at: now,
      })
    return updatedCount === 1
  })
}

async function claimNextJob(strapiInstance: any): Promise<any | null> {
  return await strapiInstance.db.connection.transaction(async (trx) => {
    const now = new Date()
    const job = await trx("rate_card_import_jobs")
      .where("status", "queued")
      .where("attempts", "<", trx.ref("max_attempts"))
      .andWhere((builder) => builder.whereNull("next_attempt_at").orWhere("next_attempt_at", "<=", now))
      .orderBy("created_at", "asc")
      .forUpdate()
      .skipLocked()
      .first()
    if (!job) return null

    const attempts = Number(job.attempts || 0) + 1
    await trx("rate_card_import_jobs")
      .where("id", job.id)
      .update({
        status: "parsing",
        progress: 10,
        message: "Analyzing workbook worksheets",
        error: null,
        attempts,
        started_at: job.started_at || now,
        completed_at: null,
        next_attempt_at: null,
        locked_at: now,
        updated_at: now,
      })
    return { ...job, status: "parsing", attempts, locked_at: now }
  })
}

async function recoverStaleJobs(strapiInstance: any): Promise<void> {
  const now = new Date()
  const staleBefore = new Date(now.getTime() - STALE_AFTER_MS)
  await strapiInstance.db.connection("rate_card_import_jobs")
    .where("status", "creating")
    .where("locked_at", "<", staleBefore)
    .update({
      status: "reviewing",
      progress: 70,
      message: "Recovered interrupted final submission",
      error: "Final submission was interrupted; review drafts and submit again",
      next_attempt_at: null,
      locked_at: null,
      updated_at: now,
    })

  await strapiInstance.db.connection("rate_card_import_jobs")
    .whereIn("status", PROCESSING_STATUSES)
    .where("locked_at", "<", staleBefore)
    .where("attempts", "<", strapiInstance.db.connection.ref("max_attempts"))
    .update({
      status: "queued",
      progress: 0,
      message: "Recovered interrupted import",
      next_attempt_at: now,
      locked_at: null,
      updated_at: now,
    })

  await strapiInstance.db.connection("rate_card_import_jobs")
    .whereIn("status", PROCESSING_STATUSES)
    .where("locked_at", "<", staleBefore)
    .where("attempts", ">=", strapiInstance.db.connection.ref("max_attempts"))
    .update({
      status: "failed",
      message: "Import stopped after repeated interruptions",
      error: "Import exceeded its maximum attempts after stale processing recovery",
      completed_at: now,
      next_attempt_at: null,
      locked_at: null,
      updated_at: now,
    })
}

async function handleJobError(job: any, error: unknown, strapiInstance: any): Promise<void> {
  const now = new Date()
  const attempts = Number(job.attempts || 0)
  const maxAttempts = Number(job.max_attempts || 3)
  const canRetry = isTransientError(error) && attempts < maxAttempts
  const message = safeErrorMessage(error)

  if (canRetry) {
    const delaySeconds = Math.min(300, 15 * Math.pow(2, Math.max(0, attempts - 1)))
    await updateJob(strapiInstance, job.job_id, {
      status: "queued",
      progress: 0,
      message: `Temporary import failure; retrying in ${delaySeconds} seconds`,
      error: message,
      next_attempt_at: new Date(now.getTime() + delaySeconds * 1000),
      locked_at: null,
    })
    return
  }

  await updateJob(strapiInstance, job.job_id, {
    status: "failed",
    message: "Rate card import failed",
    error: message,
    completed_at: now,
    next_attempt_at: null,
    locked_at: null,
  })
}

function isTransientError(error: any): boolean {
  if (error instanceof TransientPoeError) return true
  return ["NetworkingError", "TimeoutError", "RequestTimeout", "ECONNRESET", "ETIMEDOUT", "EAI_AGAIN"]
    .includes(error?.code)
}

function safeErrorMessage(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error)
  return message.slice(0, 10000)
}

async function isJobCancelled(strapiInstance: any, jobId: string): Promise<boolean> {
  const job = await strapiInstance.db.connection("rate_card_import_jobs")
    .select("status")
    .where("job_id", jobId)
    .first()
  return job?.status === "cancelled"
}

async function isJobProcessing(strapiInstance: any, jobId: string): Promise<boolean> {
  const job = await strapiInstance.db.connection("rate_card_import_jobs")
    .select("status")
    .where("job_id", jobId)
    .first()
  return PROCESSING_STATUSES.includes(job?.status)
}

async function updateJob(
  strapiInstance: any,
  jobId: string,
  values: Record<string, unknown>,
  expectedStatus?: string,
): Promise<boolean> {
  const query = strapiInstance.db.connection("rate_card_import_jobs")
    .where("job_id", jobId)
  if (expectedStatus) {
    query.where("status", expectedStatus)
  } else {
    query.whereNot("status", "cancelled")
  }
  const updatedCount = await query.update({ ...values, updated_at: new Date() })
  return updatedCount === 1
}
