/**
 * PSS (peak season surcharge) versions.
 *
 * Each (vendor, service, delivery_type) has its own version history. A version
 * holds one PSS per country and takes effect at 00:00 PSS_TIMEZONE on its
 * effective_at date. The version used for a shipment is the latest
 * non-cancelled one whose effective_at is on or before the shipment date.
 */

import BigNumber from "bignumber.js"
import moment from "moment-timezone"
import { VENDOR } from "../../../helpers/constants"
import { PSS_COUNTRY_ALPHA_2_LIST, getPssCountryName } from "../../../helpers/pss-country"
import { VendorCountryPssDO, VendorCountryPssVersionDO } from "../../dao/services/models"
import vendorCountryPssDao from "../../dao/services/vendor-country-pss-dao"
import vendorCountryPssVersionDao from "../../dao/services/vendor-country-pss-version-dao"

export const PSS_TIMEZONE = "Asia/Singapore"
const PSS_DELIVERY_TYPE_LIST = ["export", "import"]
const PSS_VERSION_STATUS = {
  ACTIVE: "active",
  SCHEDULED: "scheduled",
  INACTIVE: "inactive",
  CANCELLED: "cancelled",
}

const VERSION_TABLE = "vendor_country_pss_versions"
const PSS_TABLE = "vendor_country_psses"
const PSS_MAX = new BigNumber("99999999.99") // vendor_country_psses.pss is decimal(10,2)
const SERVICE_PATTERN = /^[A-Za-z0-9_]{1,64}$/
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/
const MAX_REMARKS_LENGTH = 1000
const MAX_REPORTED_ISSUES = 50

export default {
  getCountryPss,
  listActiveRows,
  listVersions,
  getVersion,
  getTemplate,
  previewVersion,
  createVersion,
  cancelVersion,
}

export type PssTuple = { vendor: string, service: string, deliveryType: string }
export type PssRowReq = { country_alpha_2?: any, pss?: any, line?: any }
export type PssVersionReq = PssTuple & { effectiveAt: any, remarks?: any, rows: PssRowReq[] }

export class PssValidationError extends Error {
  issues: string[]
  constructor(issues: string[]) {
    super(summarizeIssues(issues))
    this.issues = issues
  }
}

/* Lookup */

export function toPssDate(at?: Date | string | moment.Moment): string {
  return (at ? moment(at) : moment()).tz(PSS_TIMEZONE).format("YYYY-MM-DD")
}

async function getCountryPss(params: PssTuple & { countryAlpha2: string, at?: Date | string | moment.Moment }): Promise<VendorCountryPssDO | null> {
  const { countryAlpha2, at, ...tuple } = params
  const version = await getActiveVersion(tuple, at)
  if (!version) return null
  return await vendorCountryPssDao.get({
    filter: { version_id: version.id, country_alpha_2: countryAlpha2 },
  })
}

async function listActiveRows(at?: Date): Promise<VendorCountryPssDO[]> {
  const today = toPssDate(at)
  const versionList = await vendorCountryPssVersionDao.all({
    filter: { cancelled_at: { $null: true }, effective_at: { $lte: today } },
  })
  const activeList = pickActiveVersions(versionList, today)
  if (activeList.length === 0) return []
  return await vendorCountryPssDao.all({
    filter: { version_id: { $in: activeList.map((version) => version.id) } },
  })
}

/* Versions */

async function listVersions(params: { vendor?: any, service?: any, deliveryType?: any }) {
  const filter = {}
  if (typeof params.vendor === "string" && params.vendor.trim()) filter["vendor"] = params.vendor.trim().toLowerCase()
  if (typeof params.service === "string" && params.service.trim()) filter["service"] = params.service.trim()
  if (typeof params.deliveryType === "string" && params.deliveryType.trim()) filter["delivery_type"] = params.deliveryType.trim().toLowerCase()

  const versionList = await vendorCountryPssVersionDao.all({ filter })
  const today = toPssDate()
  const activeIds = new Set(pickActiveVersions(versionList, today).map((version) => version.id))
  return versionList
    .map((version) => toVersionVO(version, today, activeIds))
    .sort((a, b) => (
      a.vendor.localeCompare(b.vendor)
      || a.service.localeCompare(b.service)
      || a.delivery_type.localeCompare(b.delivery_type)
      || b.version - a.version
    ))
}

async function getVersion(params: { versionId: any }) {
  const versionId = parseVersionId(params.versionId)
  const version = await vendorCountryPssVersionDao.getById({ id: versionId })
  if (!version) throw new Error("PSS version not found")
  const siblingList = await vendorCountryPssVersionDao.all({
    filter: { vendor: version.vendor, service: version.service, delivery_type: version.delivery_type },
  })
  const today = toPssDate()
  const activeIds = new Set(pickActiveVersions(siblingList, today).map((v) => v.id))
  const rowList = await vendorCountryPssDao.all({ filter: { version_id: version.id } })
  return {
    version: toVersionVO(version, today, activeIds),
    rows: rowList
      .map((row) => ({
        country_alpha_2: row.country_alpha_2,
        country_name: getPssCountryName(row.country_alpha_2),
        pss: Number(row.pss),
      }))
      .sort((a, b) => a.country_alpha_2.localeCompare(b.country_alpha_2)),
  }
}

// One row per PSS country, prefilled from the active version (pss is null when there is none).
async function getTemplate(params: { vendor: any, service: any, deliveryType: any }) {
  const tuple = parseTuple(params)
  if (tuple.issues.length) throw new PssValidationError(tuple.issues)
  const active = await getActiveVersionWithRows(tuple.value)
  return {
    vendor: tuple.value.vendor,
    service: tuple.value.service,
    delivery_type: tuple.value.deliveryType,
    base_version: active ? { id: active.version.id, version: active.version.version } : null,
    rows: PSS_COUNTRY_ALPHA_2_LIST.map((countryAlpha2) => ({
      country_alpha_2: countryAlpha2,
      country_name: getPssCountryName(countryAlpha2),
      pss: active?.pssMap.has(countryAlpha2) ? active.pssMap.get(countryAlpha2) : null,
    })),
  }
}

// Validates an upload without saving it, and compares it with the active version.
async function previewVersion(req: PssVersionReq) {
  const checked = checkVersionReq(req)
  if (checked.issues.length) return { issues: checked.issues }
  const { tuple, effectiveAt, rows, defaultedCountryList } = checked.value
  const issues = await checkEffectiveDateIsFree(tuple, effectiveAt)
  if (issues.length) return { issues }

  const active = await getActiveVersionWithRows(tuple)
  const changeList = rows
    .filter((row) => !active || active.pssMap.get(row.country_alpha_2) !== row.pss)
    .map((row) => ({
      country_alpha_2: row.country_alpha_2,
      country_name: getPssCountryName(row.country_alpha_2),
      from: active?.pssMap.has(row.country_alpha_2) ? active.pssMap.get(row.country_alpha_2) : null,
      to: row.pss,
    }))
  return {
    issues: [],
    effective_at: effectiveAt,
    country_count: rows.length,
    base_version: active ? { id: active.version.id, version: active.version.version } : null,
    change_list: changeList,
    defaulted_list: defaultedCountryList.map((country) => ({ country_alpha_2: country, country_name: getPssCountryName(country) })),
  }
}

async function createVersion(req: PssVersionReq & { uploadedBy?: string }) {
  const checked = checkVersionReq(req)
  if (checked.issues.length) throw new PssValidationError(checked.issues)
  const { tuple, effectiveAt, remarks, rows } = checked.value

  let versionId: number
  await (strapi.db as any).connection.transaction(async (trx) => {
    const siblingList = await trx(VERSION_TABLE)
      .where({ vendor: tuple.vendor, service: tuple.service, delivery_type: tuple.deliveryType })
      .forUpdate()
      .select("id", "version", "effective_at", "cancelled_at")
    if (siblingList.some((v) => !v.cancelled_at && normalizeDate(v.effective_at) === effectiveAt)) {
      throw new PssValidationError([effectiveDateTakenIssue(effectiveAt)])
    }

    const nextVersion = siblingList.reduce((max, v) => Math.max(max, Number(v.version) || 0), 0) + 1
    const now = new Date()
    await trx(VERSION_TABLE).insert({
      vendor: tuple.vendor,
      service: tuple.service,
      delivery_type: tuple.deliveryType,
      version: nextVersion,
      effective_at: effectiveAt,
      remarks: remarks,
      country_count: rows.length,
      uploaded_by: req.uploadedBy || null,
      created_at: now,
      updated_at: now,
    })
    const inserted = await trx(VERSION_TABLE)
      .where({ vendor: tuple.vendor, service: tuple.service, delivery_type: tuple.deliveryType, version: nextVersion })
      .first("id")
    versionId = inserted.id

    await trx(PSS_TABLE).insert(rows.map((row) => ({
      country_alpha_2: row.country_alpha_2,
      vendor: tuple.vendor,
      service: tuple.service,
      delivery_type: tuple.deliveryType,
      pss: row.pss,
      version_id: versionId,
      created_at: now,
      updated_at: now,
      published_at: now,
    })))
  })

  return (await getVersion({ versionId })).version
}

async function cancelVersion(params: { versionId: any, cancelledBy?: string }) {
  const versionId = parseVersionId(params.versionId)
  const version = await vendorCountryPssVersionDao.getById({ id: versionId })
  if (!version) throw new Error("PSS version not found")
  if (version.cancelled_at) throw new Error(`Version ${version.version} is already cancelled`)
  if (normalizeDate(version.effective_at) <= toPssDate()) {
    throw new Error(`Version ${version.version} is already in effect; upload a new version instead`)
  }
  await vendorCountryPssVersionDao.updateById({
    id: versionId,
    data: { cancelled_at: new Date(), cancelled_by: params.cancelledBy || null },
  })
  return (await getVersion({ versionId })).version
}

/* Validation */

export function checkVersionReq(req: PssVersionReq) {
  const tuple = parseTuple(req)
  const issues = [...tuple.issues]

  const effectiveAt = typeof req.effectiveAt === "string" ? req.effectiveAt.trim() : ""
  if (!DATE_PATTERN.test(effectiveAt) || !moment(effectiveAt, "YYYY-MM-DD", true).isValid()) {
    issues.push("effective_at must be a date in YYYY-MM-DD format")
  } else if (effectiveAt < toPssDate()) {
    issues.push(`effective_at cannot be in the past (today is ${toPssDate()} in ${PSS_TIMEZONE})`)
  }

  let remarks = null
  if (req.remarks != null && req.remarks !== "") {
    if (typeof req.remarks !== "string" || req.remarks.length > MAX_REMARKS_LENGTH) {
      issues.push(`remarks must be text of at most ${MAX_REMARKS_LENGTH} characters`)
    } else {
      remarks = req.remarks.trim() || null
    }
  }

  const rows = parseRows(req.rows)
  issues.push(...rows.issues)

  return {
    issues,
    value: { tuple: tuple.value, effectiveAt, remarks, rows: rows.value, defaultedCountryList: rows.defaultedCountryList },
  }
}

export function parseRows(rowList: PssRowReq[]) {
  if (!Array.isArray(rowList) || rowList.length === 0) {
    return { issues: ["The upload has no country rows"], defaultedCountryList: [], value: [] }
  }
  const allowed = new Set(PSS_COUNTRY_ALPHA_2_LIST)
  const seen = new Set<string>()
  const pssMap = new Map<string, number>()
  const issues = []
  rowList.forEach((row, i) => {
    const label = `Line ${Number.isInteger(row?.line) ? row.line : i + 1}`
    const country = typeof row?.country_alpha_2 === "string" ? row.country_alpha_2.trim().toUpperCase() : ""
    if (!country) return issues.push(`${label}: missing country_alpha_2`)
    if (!allowed.has(country)) return issues.push(`${label}: unknown country code ${country}`)
    if (seen.has(country)) return issues.push(`${label}: duplicate country ${country}`)
    seen.add(country)

    const raw = typeof row.pss === "number" ? String(row.pss) : typeof row.pss === "string" ? row.pss.trim() : ""
    if (raw === "") return
    if (!/^\d+(\.\d+)?$/.test(raw)) return issues.push(`${label}: PSS for ${country} must be a number of 0 or more, got "${raw}"`)
    const value = new BigNumber(raw)
    if (value.decimalPlaces() > 2) return issues.push(`${label}: PSS for ${country} has more than 2 decimal places`)
    if (value.isGreaterThan(PSS_MAX)) return issues.push(`${label}: PSS for ${country} is too large`)
    pssMap.set(country, value.toNumber())
  })

  // Missing or blank countries are saved as 0 (no surcharge); the preview lists them so the uploader can check.
  const defaultedCountryList = PSS_COUNTRY_ALPHA_2_LIST.filter((country) => !pssMap.has(country))

  return {
    issues,
    defaultedCountryList,
    value: PSS_COUNTRY_ALPHA_2_LIST.map((country) => ({ country_alpha_2: country, pss: pssMap.has(country) ? pssMap.get(country) : 0 })),
  }
}

function parseTuple(params: { vendor?: any, service?: any, deliveryType?: any }) {
  const issues = []
  const vendor = typeof params.vendor === "string" ? params.vendor.trim().toLowerCase() : ""
  const service = typeof params.service === "string" ? params.service.trim() : ""
  const deliveryType = typeof params.deliveryType === "string" ? params.deliveryType.trim().toLowerCase() : ""
  if (!Object.values(VENDOR).includes(vendor)) issues.push(`vendor must be one of ${Object.values(VENDOR).join(", ")}`)
  if (!SERVICE_PATTERN.test(service)) issues.push("service must be a vendor service code")
  if (!PSS_DELIVERY_TYPE_LIST.includes(deliveryType)) issues.push(`delivery_type must be one of ${PSS_DELIVERY_TYPE_LIST.join(", ")}`)
  return { issues, value: { vendor, service, deliveryType } as PssTuple }
}

function parseVersionId(value: any): number {
  const versionId = Number(value)
  if (!Number.isInteger(versionId) || versionId <= 0) throw new Error("version_id is required")
  return versionId
}

async function checkEffectiveDateIsFree(tuple: PssTuple, effectiveAt: string): Promise<string[]> {
  const existing = await vendorCountryPssVersionDao.get({
    filter: {
      vendor: tuple.vendor,
      service: tuple.service,
      delivery_type: tuple.deliveryType,
      cancelled_at: { $null: true },
      effective_at: effectiveAt,
    },
  })
  return existing ? [effectiveDateTakenIssue(effectiveAt, existing.version)] : []
}

function effectiveDateTakenIssue(effectiveAt: string, version?: number): string {
  const which = version ? `Version ${version}` : "Another version"
  return `${which} already takes effect on ${effectiveAt}; cancel it first or pick another date`
}

function summarizeIssues(issues: string[]): string {
  if (issues.length === 0) return ""
  const shown = issues.slice(0, MAX_REPORTED_ISSUES)
  const more = issues.length - shown.length
  return shown.join("\n") + (more > 0 ? `\n...and ${more} more` : "")
}

/* Internal */

// Same rule as pickActiveVersions, for a single (vendor, service, delivery_type).
async function getActiveVersion(tuple: PssTuple, at?: Date | string | moment.Moment): Promise<VendorCountryPssVersionDO | null> {
  return await vendorCountryPssVersionDao.get({
    filter: {
      vendor: tuple.vendor,
      service: tuple.service,
      delivery_type: tuple.deliveryType,
      cancelled_at: { $null: true },
      effective_at: { $lte: toPssDate(at) },
    },
    orderByList: [{ column: "effective_at", order: "desc" }, { column: "version", order: "desc" }],
  })
}

async function getActiveVersionWithRows(tuple: PssTuple) {
  const version = await getActiveVersion(tuple)
  if (!version) return null
  const rowList = await vendorCountryPssDao.all({ filter: { version_id: version.id } })
  return { version, pssMap: new Map(rowList.map((row) => [row.country_alpha_2, Number(row.pss)])) }
}

// Latest non-cancelled version already in effect, one per (vendor, service, delivery_type).
export function pickActiveVersions(versionList: VendorCountryPssVersionDO[], today: string): VendorCountryPssVersionDO[] {
  const activeMap = new Map<string, VendorCountryPssVersionDO>()
  for (const version of versionList) {
    const effectiveAt = normalizeDate(version.effective_at)
    if (version.cancelled_at || !effectiveAt || effectiveAt > today) continue
    const key = `${version.vendor};${version.service};${version.delivery_type}`
    const current = activeMap.get(key)
    if (!current || compareVersions(version, current) > 0) activeMap.set(key, version)
  }
  return [...activeMap.values()]
}

function compareVersions(a: VendorCountryPssVersionDO, b: VendorCountryPssVersionDO): number {
  return normalizeDate(a.effective_at).localeCompare(normalizeDate(b.effective_at)) || a.version - b.version
}

function toVersionVO(version: VendorCountryPssVersionDO, today: string, activeIds: Set<number>) {
  const effectiveAt = normalizeDate(version.effective_at)
  let status = PSS_VERSION_STATUS.INACTIVE
  if (version.cancelled_at) status = PSS_VERSION_STATUS.CANCELLED
  else if (effectiveAt > today) status = PSS_VERSION_STATUS.SCHEDULED
  else if (activeIds.has(version.id)) status = PSS_VERSION_STATUS.ACTIVE
  return {
    id: version.id,
    vendor: version.vendor,
    service: version.service,
    delivery_type: version.delivery_type,
    version: version.version,
    effective_at: effectiveAt,
    status: status,
    remarks: version.remarks,
    country_count: version.country_count,
    uploaded_by: version.uploaded_by,
    created_at: version.createdAt,
    cancelled_at: version.cancelled_at,
    cancelled_by: version.cancelled_by,
  }
}

// Strapi returns DATE columns as YYYY-MM-DD; raw knex (mysql2) returns a Date at local midnight.
export function normalizeDate(value: any): string {
  if (!value) return ""
  if (value instanceof Date) return moment(value).format("YYYY-MM-DD")
  return String(value).slice(0, 10)
}
