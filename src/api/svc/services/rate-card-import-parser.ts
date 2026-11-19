import * as XLSX from "xlsx"
import { PARTNER_MAP } from "../../../helpers/constants"

export type DestinationColumnPlan = {
  column: string
  code: string
  type: "zone" | "country_alpha_2"
}

export type RateTablePlan = {
  sheet: string
  range: string
  header_row: number
  vendor: string
  service: string
  direction: "import" | "export"
  package_type: string | null
  currency: string
  weight_unit: string
  weight_column: string
  destination_columns: DestinationColumnPlan[]
}

export type ExtractionPlan = {
  version: 1
  tables: RateTablePlan[]
  ignored_sheets: Array<{ sheet: string, reason: string }>
}

export type ExtractedRate = {
  weight_from: number
  weight_till: number | null
  price_amt: number
  price_type?: "percentage"
  weight_unit: string
  price_ccy: string
  to_code: string
  to_code_type: "zone" | "country_alpha_2"
  source_sheet?: string
  source_cell?: string
}

// Matches any country (to_code) or any direction (delivery_type)
export const RATE_CARD_WILDCARD = "*"

export type ExtractedRateTable = {
  vendor: string
  service: string
  delivery_type: "import" | "export" | typeof RATE_CARD_WILDCARD
  package_type: string | null
  currency: string
  weight_unit: string
  rates: ExtractedRate[]
  name?: string
}

export class RateCardImportValidationError extends Error {
  issues: string[]

  constructor(issues: string[]) {
    super(issues.join("\n"))
    this.name = "RateCardImportValidationError"
    this.issues = issues
  }
}

const PLAN_KEYS = ["version", "tables", "ignored_sheets"]
const TABLE_KEYS = [
  "sheet", "range", "header_row", "vendor", "service", "direction",
  "package_type", "currency", "weight_unit", "weight_column", "destination_columns",
]
const DESTINATION_KEYS = ["column", "code", "type"]
const IGNORED_SHEET_KEYS = ["sheet", "reason"]
const EXTRACTED_TABLE_KEYS = [
  "vendor", "service", "delivery_type", "package_type", "currency", "weight_unit", "rates", "name",
]
const EXTRACTED_RATE_KEYS = [
  "weight_from", "weight_till", "price_amt", "price_type", "weight_unit", "price_ccy",
  "to_code", "to_code_type", "source_sheet", "source_cell",
]

export function parseAndValidateExtractionPlan(value: unknown): ExtractionPlan {
  const parsed = typeof value === "string" ? parseJsonResponse(value) : value
  const issues: string[] = []

  if (!isObject(parsed)) {
    throw new RateCardImportValidationError(["AI extraction plan must be a JSON object"])
  }

  checkExactKeys(parsed, PLAN_KEYS, "plan", issues)
  if (parsed.version !== 1) issues.push("plan.version must be 1")
  if (!Array.isArray(parsed.tables) || parsed.tables.length === 0) {
    issues.push("plan.tables must contain at least one table")
  }
  if (!Array.isArray(parsed.ignored_sheets)) {
    issues.push("plan.ignored_sheets must be an array")
  }

  const tables = Array.isArray(parsed.tables) ? parsed.tables : []
  tables.forEach((table, index) => validateTablePlan(table, index, issues))

  const ignoredSheets = Array.isArray(parsed.ignored_sheets) ? parsed.ignored_sheets : []
  ignoredSheets.forEach((entry, index) => {
    const path = `plan.ignored_sheets[${index}]`
    if (!isObject(entry)) {
      issues.push(`${path} must be an object`)
      return
    }
    checkExactKeys(entry, IGNORED_SHEET_KEYS, path, issues)
    if (!isNonEmptyString(entry.sheet)) issues.push(`${path}.sheet must be a non-empty string`)
    if (!isNonEmptyString(entry.reason)) issues.push(`${path}.reason must be a non-empty string`)
  })

  if (issues.length > 0) throw new RateCardImportValidationError(issues)

  return {
    version: 1,
    tables: tables.map((table: any) => ({
      sheet: table.sheet.trim(),
      range: table.range.trim().toUpperCase(),
      header_row: table.header_row,
      vendor: table.vendor.trim().toLowerCase(),
      service: table.service.trim(),
      direction: table.direction.trim().toLowerCase(),
      package_type: normalizePackageType(table.package_type),
      currency: table.currency.trim().toUpperCase(),
      weight_unit: normalizeWeightUnit(table.weight_unit),
      weight_column: table.weight_column.trim().toUpperCase(),
      destination_columns: table.destination_columns.map((destination: any) => ({
        column: destination.column.trim().toUpperCase(),
        code: destination.code.trim().toUpperCase(),
        type: destination.type.trim().toLowerCase(),
      })),
    })),
    ignored_sheets: ignoredSheets.map((entry: any) => ({
      sheet: entry.sheet.trim(),
      reason: entry.reason.trim(),
    })),
  } as ExtractionPlan
}

export function extractRateTables(workbookData: Buffer, plan: ExtractionPlan): ExtractedRateTable[] {
  const workbook = XLSX.read(workbookData, {
    type: "buffer",
    raw: true,
    cellFormula: true,
    cellNF: false,
    cellText: false,
  })
  const issues: string[] = []
  const coveredSheets = new Set([
    ...plan.tables.map((table) => table.sheet),
    ...plan.ignored_sheets.map((entry) => entry.sheet),
  ])
  plan.ignored_sheets.forEach((entry) => {
    if (!workbook.Sheets[entry.sheet]) issues.push(`ignored sheet "${entry.sheet}" does not exist`)
  })
  workbook.SheetNames.forEach((sheet) => {
    if (!coveredSheets.has(sheet)) issues.push(`sheet "${sheet}" is not classified by the extraction plan`)
  })
  const sections = plan.tables.map((table, index) => extractTable(workbook, table, index, issues))
  const tables = mergeExtractedRateTables(sections, issues)
  if (issues.length > 0) throw new RateCardImportValidationError(issues)
  return tables
}

export function normalizePackageType(value: unknown): string | null {
  if (value === null || value === undefined || String(value).trim() === "") return null
  const normalized = String(value).trim().toUpperCase().replace(/[\s-]+/g, "_")
  if (normalized === "ENVELOPE" || normalized === "FEDEX_ENVELOPE") return "FEDEX_ENVELOPE"
  if (normalized === "PAK" || normalized === "FEDEX_PAK") return "FEDEX_PAK"
  if (
    normalized === "PACKAGE"
    || normalized === "YOUR_PACKAGING"
    || normalized === "GENERAL"
    || normalized === "NULL"
  ) return null
  throw new RateCardImportValidationError([`unsupported package type: ${String(value)}`])
}

export function parseWeight(value: unknown): { weight_from: number, weight_till: number | null } {
  if (typeof value === "number") {
    assertPositiveFinite(value, "weight")
    return { weight_from: value, weight_till: value }
  }
  if (typeof value !== "string" || !value.trim()) {
    throw new RateCardImportValidationError(["weight must be a positive number, range a-b, or open range >a"])
  }

  const text = value.trim().replace(/,/g, "").replace(/[–—]/g, "-")
  const openMatch = text.match(/^>\s*(\d+(?:\.\d+)?)$/) || text.match(/^(\d+(?:\.\d+)?)\s*>$/)
  if (openMatch) {
    const from = Number(openMatch[1])
    assertPositiveFinite(from, "weight")
    return { weight_from: from, weight_till: null }
  }

  const rangeMatch = text.match(/^(\d+(?:\.\d+)?)\s*-\s*(\d+(?:\.\d+)?)$/)
  if (rangeMatch) {
    const from = Number(rangeMatch[1])
    const till = Number(rangeMatch[2])
    assertPositiveFinite(from, "weight_from")
    assertPositiveFinite(till, "weight_till")
    if (till < from) throw new RateCardImportValidationError(["weight range end must be >= start"])
    return { weight_from: from, weight_till: till }
  }

  const single = Number(text)
  if (Number.isFinite(single)) {
    assertPositiveFinite(single, "weight")
    return { weight_from: single, weight_till: single }
  }
  throw new RateCardImportValidationError([`invalid weight value: ${text}`])
}

export function mergeExtractedRateTables(
  sections: ExtractedRateTable[],
  issues: string[] = [],
): ExtractedRateTable[] {
  const tableMap = new Map<string, ExtractedRateTable>()

  sections.forEach((section) => {
    const identity = serviceTableIdentity(section)
    const current = tableMap.get(identity)
    if (!current) {
      tableMap.set(identity, { ...section, rates: [...section.rates] })
      return
    }
    if (current.currency !== section.currency || current.weight_unit !== section.weight_unit) {
      issues.push(`${identity}: sections must use the same currency and weight unit`)
      return
    }
    current.rates.push(...section.rates)
  })

  tableMap.forEach((table, identity) => {
    const ratePriceMap = new Map<string, number>()
    const weightRangeMap = new Map<string, { from: number, till: number | null, cell: string }>()
    const duplicateLocations: string[] = []

    table.rates.forEach((rate) => {
      const rateKey = [
        rate.weight_from,
        rate.weight_till == null ? "open" : rate.weight_till,
        rate.to_code_type,
        rate.to_code,
      ].join("|")
      const previousPrice = ratePriceMap.get(rateKey)
      const location = rateLocation(rate)
      if (previousPrice !== undefined) {
        duplicateLocations.push(location)
      }
      ratePriceMap.set(rateKey, rate.price_amt)

      const weightKey = `${rate.weight_from}|${rate.weight_till == null ? "open" : rate.weight_till}`
      if (!weightRangeMap.has(weightKey)) {
        weightRangeMap.set(weightKey, {
          from: rate.weight_from,
          till: rate.weight_till,
          cell: rate.source_cell || location,
        })
      }
    })

    const tableLabel = serviceTableLabel(table)
    if (duplicateLocations.length > 0) {
      issues.push(
        `${tableLabel}: duplicated. Remove one duplicate card or correct the misclassified card.`
        + formatLocationExamples(duplicateLocations),
      )
    }

    const ranges = [...weightRangeMap.values()].sort((a, b) => (
      a.from - b.from || (a.till == null ? Number.MAX_VALUE : a.till) - (b.till == null ? Number.MAX_VALUE : b.till)
    ))
    validateWeightRanges(ranges, identity, issues)
    table.rates.sort((a, b) => (
      a.weight_from - b.weight_from
      || a.to_code_type.localeCompare(b.to_code_type)
      || a.to_code.localeCompare(b.to_code)
    ))
  })

  return [...tableMap.values()]
}

export function validateExtractedRateTable(value: unknown, path = "table"): ExtractedRateTable {
  const issues: string[] = []
  if (!isObject(value)) {
    throw new RateCardImportValidationError([`${path} must be an object`])
  }
  checkExactKeys(value, EXTRACTED_TABLE_KEYS, path, issues, ["name"])

  const vendor = typeof value.vendor === "string" ? value.vendor.trim() : ""
  const service = typeof value.service === "string" ? value.service.trim() : ""
  const deliveryType = typeof value.delivery_type === "string" ? value.delivery_type.trim() : ""
  const currency = typeof value.currency === "string" ? value.currency.trim() : ""
  const weightUnit = typeof value.weight_unit === "string" ? value.weight_unit.trim() : ""

  if (!vendor || vendor !== vendor.toLowerCase() || !Object.prototype.hasOwnProperty.call(PARTNER_MAP, vendor)) {
    issues.push(`${path}.vendor must be a supported lowercase vendor`)
  }
  const serviceMap = (PARTNER_MAP as any)[vendor]?.service_map || {}
  if (!service || !Object.prototype.hasOwnProperty.call(serviceMap, service)) {
    issues.push(`${path}.service is not supported for ${vendor || "vendor"}`)
  }
  if (!["import", "export", RATE_CARD_WILDCARD].includes(deliveryType)) {
    issues.push(`${path}.delivery_type must be import, export or ${RATE_CARD_WILDCARD}`)
  }
  if (!/^[A-Z]{3}$/.test(currency)) {
    issues.push(`${path}.currency must be a three-letter uppercase currency code`)
  }
  if (!["KGS", "LBS"].includes(weightUnit)) {
    issues.push(`${path}.weight_unit must be KGS or LBS`)
  }

  let packageType: string | null = null
  try {
    packageType = normalizePackageType(value.package_type)
    if (value.package_type !== packageType) {
      issues.push(`${path}.package_type must be canonical`)
    }
    if (packageType && vendor !== "fedex") {
      issues.push(`${path}.package_type is only supported for fedex`)
    }
  } catch (error) {
    issues.push(`${path}.package_type ${(error as Error).message}`)
  }

  if (!Array.isArray(value.rates) || value.rates.length === 0) {
    issues.push(`${path}.rates must contain at least one rate`)
  }
  const rates = Array.isArray(value.rates)
    ? value.rates.map((rate, index) => validateExtractedRate(
      rate,
      `${path}.rates[${index}]`,
      weightUnit,
      currency,
      issues,
    )).filter((rate): rate is ExtractedRate => !!rate)
    : []

  let name: string | undefined
  if (Object.prototype.hasOwnProperty.call(value, "name")) {
    if (typeof value.name !== "string") {
      issues.push(`${path}.name must be a string`)
    } else {
      name = value.name.trim()
      if (name.length > 255) {
        issues.push(`${path}.name must be at most 255 characters`)
      }
    }
  }

  const table: ExtractedRateTable = {
    vendor,
    service,
    delivery_type: deliveryType as ExtractedRateTable["delivery_type"],
    package_type: packageType,
    currency,
    weight_unit: weightUnit,
    rates,
    ...(name !== undefined ? { name } : {}),
  }
  mergeExtractedRateTables([table], issues)
  if (issues.length > 0) throw new RateCardImportValidationError(issues)
  return table
}

export function validateExtractedRateTables(values: unknown[]): ExtractedRateTable[] {
  const tables: ExtractedRateTable[] = []
  const issues: string[] = []
  values.forEach((value, index) => {
    try {
      tables.push(validateExtractedRateTable(value, `tables[${index}]`))
    } catch (error) {
      if (error instanceof RateCardImportValidationError) {
        issues.push(...error.issues)
      } else {
        throw error
      }
    }
  })
  if (issues.length > 0) throw new RateCardImportValidationError(issues)
  return tables
}

function validateExtractedRate(
  value: unknown,
  path: string,
  tableWeightUnit: string,
  tableCurrency: string,
  issues: string[],
): ExtractedRate | null {
  if (!isObject(value)) {
    issues.push(`${path} must be an object`)
    return null
  }
  checkExactKeys(value, EXTRACTED_RATE_KEYS, path, issues, ["price_type", "source_sheet", "source_cell"])

  const weightFrom = value.weight_from
  const weightTill = value.weight_till
  const price = value.price_amt
  if (typeof weightFrom !== "number" || !Number.isFinite(weightFrom) || weightFrom < 0) {
    issues.push(`${path}.weight_from must be a finite number of 0 or more`)
  }
  if (
    weightTill !== null
    && (typeof weightTill !== "number" || !Number.isFinite(weightTill) || weightTill <= 0)
  ) {
    issues.push(`${path}.weight_till must be a positive finite number or null`)
  }
  if (typeof weightFrom === "number" && typeof weightTill === "number" && weightTill < weightFrom) {
    issues.push(`${path}.weight_till must be greater than or equal to weight_from`)
  }
  if (typeof price !== "number" || !Number.isFinite(price) || price <= 0) {
    issues.push(`${path}.price_amt must be a positive finite number`)
  } else if (Math.abs(price - Math.round(price * 100) / 100) > 1e-9) {
    issues.push(`${path}.price_amt must have at most two decimal places`)
  }
  if (value.price_type !== undefined && value.price_type !== null && value.price_type !== "percentage") {
    issues.push(`${path}.price_type must be percentage when provided`)
  }
  if (value.weight_unit !== tableWeightUnit) {
    issues.push(`${path}.weight_unit must match table.weight_unit`)
  }
  if (value.price_ccy !== tableCurrency) {
    issues.push(`${path}.price_ccy must match table.currency`)
  }
  if (typeof value.to_code !== "string" || !value.to_code.trim()) {
    issues.push(`${path}.to_code must be a non-empty string`)
  }
  if (!["zone", "country_alpha_2"].includes(value.to_code_type)) {
    issues.push(`${path}.to_code_type must be zone or country_alpha_2`)
  }
  const toCode = typeof value.to_code === "string" ? value.to_code.trim() : ""
  if (toCode && toCode !== toCode.toUpperCase()) {
    issues.push(`${path}.to_code must be canonical uppercase`)
  }
  if (value.to_code_type === "country_alpha_2" && toCode !== RATE_CARD_WILDCARD && !/^[A-Z]{2}$/.test(toCode)) {
    issues.push(`${path}.to_code must be an uppercase two-letter country code or ${RATE_CARD_WILDCARD}`)
  }
  for (const sourceField of ["source_sheet", "source_cell"]) {
    const sourceValue = value[sourceField]
    if (
      sourceValue !== undefined
      && (typeof sourceValue !== "string" || !sourceValue.trim())
    ) {
      issues.push(`${path}.${sourceField} must be a non-empty string when provided`)
    }
  }

  return {
    weight_from: weightFrom as number,
    weight_till: weightTill as number | null,
    price_amt: price as number,
    ...(value.price_type === "percentage" ? { price_type: "percentage" as const } : {}),
    weight_unit: tableWeightUnit,
    price_ccy: tableCurrency,
    to_code: toCode,
    to_code_type: value.to_code_type as "zone" | "country_alpha_2",
    ...(typeof value.source_sheet === "string" ? { source_sheet: value.source_sheet.trim() } : {}),
    ...(typeof value.source_cell === "string" ? { source_cell: value.source_cell.trim() } : {}),
  }
}

function validateTablePlan(value: unknown, index: number, issues: string[]) {
  const path = `plan.tables[${index}]`
  if (!isObject(value)) {
    issues.push(`${path} must be an object`)
    return
  }
  checkExactKeys(value, TABLE_KEYS, path, issues, ["package_type"])

  if (!isNonEmptyString(value.sheet)) issues.push(`${path}.sheet must be a non-empty string`)
  if (!isNonEmptyString(value.range) || !isCellRange(value.range)) issues.push(`${path}.range must be an A1 cell range`)
  if (!Number.isInteger(value.header_row) || Number(value.header_row) < 1) {
    issues.push(`${path}.header_row must be a positive integer`)
  }

  const vendor = normalizedString(value.vendor)
  if (!Object.prototype.hasOwnProperty.call(PARTNER_MAP, vendor)) {
    issues.push(`${path}.vendor is not a supported vendor`)
  }
  const serviceMap = (PARTNER_MAP as any)[vendor]?.service_map || {}
  if (!isNonEmptyString(value.service) || !Object.prototype.hasOwnProperty.call(serviceMap, value.service.trim())) {
    issues.push(`${path}.service is not a supported service code for ${vendor || "vendor"}`)
  }
  if (!["import", "export"].includes(normalizedString(value.direction))) {
    issues.push(`${path}.direction must be import or export`)
  }
  try {
    const packageType = normalizePackageType(value.package_type)
    if (packageType && vendor !== "fedex") {
      issues.push(`${path}.package_type is only supported for fedex`)
    }
  } catch (error) {
    issues.push(`${path}.package_type ${(error as Error).message}`)
  }
  if (!isNonEmptyString(value.currency) || !/^[A-Za-z]{3}$/.test(value.currency.trim())) {
    issues.push(`${path}.currency must be a three-letter currency code`)
  }
  try {
    normalizeWeightUnit(value.weight_unit)
  } catch (error) {
    issues.push(`${path}.weight_unit ${(error as Error).message}`)
  }
  if (!isNonEmptyString(value.weight_column) || !/^[A-Za-z]{1,3}$/.test(value.weight_column.trim())) {
    issues.push(`${path}.weight_column must be an Excel column name`)
  }
  if (!Array.isArray(value.destination_columns) || value.destination_columns.length === 0) {
    issues.push(`${path}.destination_columns must contain at least one destination`)
    return
  }

  const destinationColumns = new Set<string>()
  value.destination_columns.forEach((destination, destinationIndex) => {
    const destinationPath = `${path}.destination_columns[${destinationIndex}]`
    if (!isObject(destination)) {
      issues.push(`${destinationPath} must be an object`)
      return
    }
    checkExactKeys(destination, DESTINATION_KEYS, destinationPath, issues)
    const column = normalizedString(destination.column).toUpperCase()
    if (!/^[A-Z]{1,3}$/.test(column)) issues.push(`${destinationPath}.column must be an Excel column name`)
    if (destinationColumns.has(column)) issues.push(`${destinationPath}.column is duplicated`)
    destinationColumns.add(column)
    if (!isNonEmptyString(destination.code)) issues.push(`${destinationPath}.code must be a non-empty string`)
    const type = normalizedString(destination.type)
    if (!["zone", "country_alpha_2"].includes(type)) {
      issues.push(`${destinationPath}.type must be zone or country_alpha_2`)
    }
    if (type === "country_alpha_2" && !/^[A-Za-z]{2}$/.test(String(destination.code || "").trim())) {
      issues.push(`${destinationPath}.code must be a two-letter country code`)
    }
  })
}

function extractTable(workbook: XLSX.WorkBook, table: RateTablePlan, tableIndex: number, issues: string[]): ExtractedRateTable {
  const sheet = workbook.Sheets[table.sheet]
  const label = `sheet "${table.sheet}" table ${tableIndex + 1}`
  if (!sheet) {
    issues.push(`${label}: sheet does not exist`)
    return emptyTable(table)
  }

  let range: XLSX.Range
  try {
    range = XLSX.utils.decode_range(table.range)
  } catch {
    issues.push(`${label}: invalid range ${table.range}`)
    return emptyTable(table)
  }

  const weightColumnIndex = XLSX.utils.decode_col(table.weight_column)
  const destinationColumnIndexes = table.destination_columns.map((destination) => XLSX.utils.decode_col(destination.column))
  if (weightColumnIndex < range.s.c || weightColumnIndex > range.e.c) {
    issues.push(`${label}: weight column ${table.weight_column} is outside ${table.range}`)
  }
  destinationColumnIndexes.forEach((columnIndex, index) => {
    if (columnIndex < range.s.c || columnIndex > range.e.c) {
      issues.push(`${label}: destination column ${table.destination_columns[index].column} is outside ${table.range}`)
    }
  })

  table.destination_columns.forEach((destination) => {
    const headerAddress = `${destination.column}${table.header_row}`
    const headerCell = sheet[headerAddress]
    if (hasFormulaWithoutCachedValue(headerCell)) {
      issues.push(`${table.sheet}!${headerAddress}: formula has no cached value`)
      return
    }
    if (!headerCell || headerCell.v === null || headerCell.v === undefined || String(headerCell.v).trim() === "") {
      issues.push(`${table.sheet}!${headerAddress}: destination header is empty`)
      return
    }
    const header = String(headerCell.v).trim().toUpperCase()
    if (!headerMatchesDestination(header, destination.code)) {
      issues.push(`${table.sheet}!${headerAddress}: header does not match destination ${destination.code}`)
    }
  })

  const rates: ExtractedRate[] = []
  const weightRanges: Array<{ from: number, till: number | null, cell: string }> = []
  for (let row = range.s.r; row <= range.e.r; row += 1) {
    const weightAddress = XLSX.utils.encode_cell({ r: row, c: weightColumnIndex })
    const weightCell = sheet[weightAddress]
    const priceCells = destinationColumnIndexes.map((column) => {
      const address = XLSX.utils.encode_cell({ r: row, c: column })
      return { address, cell: sheet[address] }
    })
    const isBlank = isBlankCell(weightCell) && priceCells.every(({ cell }) => isBlankCell(cell))
    if (isBlank) continue

    if (hasFormulaWithoutCachedValue(weightCell)) {
      issues.push(`${table.sheet}!${weightAddress}: formula has no cached value`)
      continue
    }

    let parsedWeight: { weight_from: number, weight_till: number | null }
    try {
      parsedWeight = parseWeight(weightCell?.v)
    } catch (error) {
      issues.push(`${table.sheet}!${weightAddress}: ${(error as Error).message}`)
      continue
    }
    weightRanges.push({ from: parsedWeight.weight_from, till: parsedWeight.weight_till, cell: weightAddress })

    priceCells.forEach(({ address, cell }, destinationIndex) => {
      if (hasFormulaWithoutCachedValue(cell)) {
        issues.push(`${table.sheet}!${address}: formula has no cached value`)
        return
      }
      const price = typeof cell?.v === "number" ? cell.v : Number(cell?.v)
      if (!Number.isFinite(price) || price <= 0 || isBlankCell(cell)) {
        issues.push(`${table.sheet}!${address}: price must be a positive finite number`)
        return
      }
      const destination = table.destination_columns[destinationIndex]
      rates.push({
        weight_from: parsedWeight.weight_from,
        weight_till: parsedWeight.weight_till,
        price_amt: price,
        weight_unit: table.weight_unit,
        price_ccy: table.currency,
        to_code: destination.code,
        to_code_type: destination.type,
        source_sheet: table.sheet,
        source_cell: address,
      })
    })
  }

  validateWeightRanges(weightRanges, table.sheet, issues)
  if (rates.length === 0) issues.push(`${label}: table contains no rates`)

  return {
    vendor: table.vendor,
    service: table.service,
    delivery_type: table.direction,
    package_type: table.package_type,
    currency: table.currency,
    weight_unit: table.weight_unit,
    rates,
  }
}

function validateWeightRanges(
  ranges: Array<{ from: number, till: number | null, cell: string }>,
  sheet: string,
  issues: string[],
) {
  ranges.forEach((current, index) => {
    if (index === 0) return
    const previous = ranges[index - 1]
    if (previous.till === null) {
      issues.push(`${sheet}!${previous.cell}: open-ended weight must be the final row`)
      return
    }
    const overlaps = current.from < previous.till
      || (current.from === previous.till && current.till !== null)
    if (overlaps) {
      issues.push(`${sheet}!${current.cell}: weight range overlaps or is not ascending after ${previous.cell}`)
    }
  })
}

function emptyTable(table: RateTablePlan): ExtractedRateTable {
  return {
    vendor: table.vendor,
    service: table.service,
    delivery_type: table.direction,
    package_type: table.package_type,
    currency: table.currency,
    weight_unit: table.weight_unit,
    rates: [],
  }
}

function parseJsonResponse(response: string): unknown {
  const text = response.trim()
  const fenced = text.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i)
  const json = fenced ? fenced[1] : text
  try {
    return JSON.parse(json)
  } catch {
    throw new RateCardImportValidationError(["Poe returned invalid JSON"])
  }
}

function normalizeWeightUnit(value: unknown): string {
  const normalized = normalizedString(value).toUpperCase()
  if (normalized === "KG" || normalized === "KGS") return "KGS"
  if (normalized === "LB" || normalized === "LBS") return "LBS"
  throw new RateCardImportValidationError([`must be KG/KGS or LB/LBS`])
}

function serviceTableIdentity(table: Pick<ExtractedRateTable, "vendor" | "service" | "delivery_type" | "package_type">): string {
  return [
    table.vendor,
    table.service,
    table.delivery_type,
    table.package_type || "General",
  ].join("|")
}

function serviceTableLabel(
  table: Pick<ExtractedRateTable, "vendor" | "service" | "delivery_type" | "package_type">,
): string {
  const serviceName = (PARTNER_MAP as any)[table.vendor]?.service_map?.[table.service]?.name || table.service
  const packageType = table.package_type || "General"
  return `${table.vendor.toUpperCase()} ${serviceName} — ${table.delivery_type.toUpperCase()} — ${packageType}`
}

function formatLocationExamples(locations: string[]): string {
  const examples = [...new Set(locations)]
    .filter((location) => location !== "unknown source")
    .slice(0, 3)
  return examples.length > 0 ? ` Examples: ${examples.join(", ")}.` : ""
}

function rateLocation(rate: ExtractedRate): string {
  if (rate.source_sheet && rate.source_cell) return `${rate.source_sheet}!${rate.source_cell}`
  return rate.source_cell || rate.source_sheet || "unknown source"
}

function assertPositiveFinite(value: number, field: string) {
  if (!Number.isFinite(value) || value <= 0) {
    throw new RateCardImportValidationError([`${field} must be a positive finite number`])
  }
}

function checkExactKeys(
  value: Record<string, unknown>,
  allowed: string[],
  path: string,
  issues: string[],
  optional: string[] = [],
) {
  const allowedSet = new Set(allowed)
  const optionalSet = new Set(optional)
  Object.keys(value).forEach((key) => {
    if (!allowedSet.has(key)) issues.push(`${path}.${key} is not allowed`)
  })
  allowed.forEach((key) => {
    if (!optionalSet.has(key) && !Object.prototype.hasOwnProperty.call(value, key)) {
      issues.push(`${path}.${key} is required`)
    }
  })
}

function isCellRange(value: string): boolean {
  return /^[A-Za-z]{1,3}\d+:[A-Za-z]{1,3}\d+$/.test(value.trim())
}

function isObject(value: unknown): value is Record<string, any> {
  return !!value && typeof value === "object" && !Array.isArray(value)
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0
}

function normalizedString(value: unknown): string {
  return typeof value === "string" ? value.trim().toLowerCase() : ""
}

function isBlankCell(cell: XLSX.CellObject | undefined): boolean {
  if (!cell) return true
  if (cell.f) return false
  return cell.v === null || cell.v === undefined || String(cell.v).trim() === ""
}

function hasFormulaWithoutCachedValue(cell: XLSX.CellObject | undefined): boolean {
  return !!cell?.f && (cell.v === null || cell.v === undefined || cell.v === "")
}

function headerMatchesDestination(header: string, code: string): boolean {
  const escapedCode = code.toUpperCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
  return new RegExp(`(^|[^A-Z0-9])${escapedCode}([^A-Z0-9]|$)`).test(header)
}
