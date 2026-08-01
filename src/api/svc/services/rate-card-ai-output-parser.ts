import * as XLSX from "xlsx"
import { PARTNER_MAP } from "../../../helpers/constants"
import {
  ExtractedRate,
  ExtractedRateTable,
  RateCardImportValidationError,
  mergeExtractedRateTables,
  normalizePackageType,
} from "./rate-card-import-parser"

const OUTPUT_KEYS = ["rate_cards", "errors"]
const ERROR_KEYS = ["location", "value", "reason"]
const RATE_CARD_KEYS = [
  "vendor",
  "service",
  "direction",
  "package_type",
  "currency",
  "weight_unit",
  "csv",
]

export type WorksheetWorkbook = {
  sheetName: string
  workbookBase64: string
}

export function listWorkbookSheetNames(workbookData: Buffer): string[] {
  const workbook = XLSX.read(workbookData, {
    type: "buffer",
    raw: true,
  })
  return [...workbook.SheetNames]
}

export function splitWorkbookIntoWorksheets(
  workbookData: Buffer,
  selectedSheetNames?: string[],
): WorksheetWorkbook[] {
  const workbook = XLSX.read(workbookData, {
    type: "buffer",
    raw: true,
    cellFormula: true,
    cellNF: false,
    cellText: false,
  })
  const selectedSet = selectedSheetNames ? new Set(selectedSheetNames) : null
  if (selectedSet) {
    const missingNames = [...selectedSet].filter((sheetName) => !workbook.Sheets[sheetName])
    if (missingNames.length > 0) {
      throw new RateCardImportValidationError([
        `selected worksheets do not exist: ${missingNames.join(", ")}`,
      ])
    }
  }

  return workbook.SheetNames
    .filter((sheetName) => !selectedSet || selectedSet.has(sheetName))
    .map((sheetName) => {
      const worksheetWorkbook = XLSX.utils.book_new()
      XLSX.utils.book_append_sheet(worksheetWorkbook, workbook.Sheets[sheetName], sheetName)
      const worksheetData = XLSX.write(worksheetWorkbook, {
        type: "buffer",
        bookType: "xlsx",
        compression: true,
      })
      return {
        sheetName,
        workbookBase64: worksheetData.toString("base64"),
      }
    })
}

export function validateRateSheetSelection(value: unknown, sheetNames: string[]): string[] {
  const parsed = typeof value === "string" ? parseLastJsonValue(value) : value
  const issues: string[] = []
  if (!isObject(parsed)) {
    throw new RateCardImportValidationError(["rate-sheet selection must be a JSON object"])
  }
  checkExactKeys(parsed, ["rate_sheets"], "rate-sheet selection", issues)
  if (!Array.isArray(parsed.rate_sheets) || parsed.rate_sheets.length === 0) {
    issues.push("rate-sheet selection.rate_sheets must contain at least one sheet")
  }

  const availableNames = new Set(sheetNames)
  const selectedNames = new Set<string>()
  if (Array.isArray(parsed.rate_sheets)) {
    parsed.rate_sheets.forEach((sheetName, index) => {
      if (typeof sheetName !== "string" || !sheetName.trim()) {
        issues.push(`rate-sheet selection.rate_sheets[${index}] must be a non-empty string`)
        return
      }
      if (!availableNames.has(sheetName)) {
        issues.push(`rate-sheet selection contains unknown worksheet ${JSON.stringify(sheetName)}`)
      }
      if (selectedNames.has(sheetName)) {
        issues.push(`rate-sheet selection duplicates worksheet ${JSON.stringify(sheetName)}`)
      }
      selectedNames.add(sheetName)
    })
  }
  if (issues.length > 0) throw new RateCardImportValidationError(issues)
  return [...selectedNames]
}

export function parseAndValidateAiRateCards(value: unknown, sheetName: string): ExtractedRateTable[] {
  const parsed = typeof value === "string" ? parseLastJsonValue(value) : value
  if (!isObject(parsed)) {
    throw new RateCardImportValidationError([`${sheetName}: AI output must be a JSON object`])
  }

  const issues: string[] = []
  checkExactKeys(parsed, OUTPUT_KEYS, `${sheetName}: output`, issues)
  if (!Array.isArray(parsed.rate_cards)) {
    issues.push(`${sheetName}: output.rate_cards must be an array`)
  }
  if (!Array.isArray(parsed.errors)) {
    issues.push(`${sheetName}: output.errors must be an array`)
  } else {
    parsed.errors.forEach((error, index) => {
      const path = `${sheetName}: output.errors[${index}]`
      if (!isObject(error)) {
        issues.push(`${path} must be an object`)
        return
      }
      checkExactKeys(error, ERROR_KEYS, path, issues)
      if (typeof error.location !== "string" || !error.location.trim()) {
        issues.push(`${path}.location must be a non-empty string`)
      }
      if (typeof error.reason !== "string" || !error.reason.trim()) {
        issues.push(`${path}.reason must be a non-empty string`)
      }
      if (typeof error.reason === "string" && error.reason.trim()) {
        issues.push(
          `${sheetName}: AI could not transcribe ${String(error.location || "unknown location")}: `
          + `${error.reason.trim()} (value: ${JSON.stringify(error.value)})`,
        )
      }
    })
  }

  const rateCards = Array.isArray(parsed.rate_cards) ? parsed.rate_cards : []
  const tables = rateCards.map((rateCard, index) => parseRateCard(rateCard, index, sheetName, issues))
    .filter((table): table is ExtractedRateTable => !!table)
  const mergedTables = mergeExtractedRateTables(tables, issues)
  if (issues.length > 0) throw new RateCardImportValidationError(issues)
  return mergedTables
}

function parseRateCard(
  value: unknown,
  index: number,
  sheetName: string,
  issues: string[],
): ExtractedRateTable | null {
  const path = `${sheetName}: rate_cards[${index}]`
  if (!isObject(value)) {
    issues.push(`${path} must be an object`)
    return null
  }
  checkExactKeys(value, RATE_CARD_KEYS, path, issues, ["package_type"])

  const vendor = normalizedString(value.vendor)
  const service = typeof value.service === "string" ? value.service.trim() : ""
  const direction = normalizedString(value.direction)
  const currency = typeof value.currency === "string" ? value.currency.trim().toUpperCase() : ""

  if (!Object.prototype.hasOwnProperty.call(PARTNER_MAP, vendor)) {
    issues.push(`${path}.vendor is not supported`)
  }
  const serviceMap = (PARTNER_MAP as any)[vendor]?.service_map || {}
  if (!service || !Object.prototype.hasOwnProperty.call(serviceMap, service)) {
    issues.push(`${path}.service is not supported for ${vendor || "vendor"}`)
  }
  if (!["import", "export"].includes(direction)) {
    issues.push(`${path}.direction must be import or export`)
  }
  if (!/^[A-Z]{3}$/.test(currency)) {
    issues.push(`${path}.currency must be a three-letter currency code`)
  }

  let packageType: string | null = null
  try {
    packageType = normalizePackageType(value.package_type)
    if (packageType && vendor !== "fedex") {
      issues.push(`${path}.package_type is only supported for fedex`)
    }
  } catch (error) {
    issues.push(`${path}.package_type ${(error as Error).message}`)
  }

  let weightUnit = ""
  try {
    weightUnit = normalizeWeightUnit(value.weight_unit)
  } catch (error) {
    issues.push(`${path}.weight_unit ${(error as Error).message}`)
  }

  if (!Array.isArray(value.csv) || value.csv.length === 0) {
    issues.push(`${path}.csv must contain at least one row`)
    return null
  }

  const rates = value.csv.flatMap((row, rowIndex) => (
    parseCsvRow(row, `${path}.csv[${rowIndex}]`, sheetName, weightUnit, currency, issues)
  ))

  return {
    vendor,
    service,
    delivery_type: direction as "import" | "export",
    package_type: packageType,
    currency,
    weight_unit: weightUnit,
    rates,
  }
}

function parseCsvRow(
  value: unknown,
  path: string,
  sheetName: string,
  weightUnit: string,
  currency: string,
  issues: string[],
): ExtractedRate[] {
  if (!isObject(value)) {
    issues.push(`${path} must be an object`)
    return []
  }
  if (!Object.prototype.hasOwnProperty.call(value, "weight_from")) {
    issues.push(`${path}.weight_from is required`)
    return []
  }
  if (!Object.prototype.hasOwnProperty.call(value, "weight_till")) {
    issues.push(`${path}.weight_till is required`)
    return []
  }
  const weightFrom = parsePositiveNumber(value.weight_from)
  const weightTill = value.weight_till === null ? null : parsePositiveNumber(value.weight_till)
  if (weightFrom === null) {
    issues.push(`${path}.weight_from must be a positive number`)
    return []
  }
  if (value.weight_till !== null && weightTill === null) {
    issues.push(`${path}.weight_till must be a positive number or null`)
    return []
  }
  if (weightTill !== null && weightTill < weightFrom) {
    issues.push(`${path}.weight_till must be greater than or equal to weight_from`)
    return []
  }

  const destinationKeys = Object.keys(value)
    .filter((key) => key !== "weight_from" && key !== "weight_till")
  if (destinationKeys.length === 0) {
    issues.push(`${path} must contain at least one destination price`)
    return []
  }

  const normalizedDestinations = new Set<string>()
  return destinationKeys.flatMap((key) => {
    const destination = parseDestinationKey(key)
    if (!destination) {
      issues.push(`${path}.${key} must use zone:<code> or country:<alpha-2>`)
      return []
    }
    const destinationKey = `${destination.type}:${destination.code}`
    if (normalizedDestinations.has(destinationKey)) {
      issues.push(`${path} duplicates destination ${destinationKey}`)
      return []
    }
    normalizedDestinations.add(destinationKey)

    const price = parsePrice(value[key])
    if (price === null) {
      issues.push(`${path}.${key} must be a positive number with at most two decimal places`)
      return []
    }

    return [{
      weight_from: weightFrom,
      weight_till: weightTill,
      price_amt: price,
      weight_unit: weightUnit,
      price_ccy: currency,
      to_code: destination.code,
      to_code_type: destination.type,
      source_sheet: sheetName,
      source_cell: `${path}.${key}`,
    }]
  })
}

function parseDestinationKey(key: string): {
  code: string
  type: "zone" | "country_alpha_2"
} | null {
  const match = key.match(/^(zone|country)\s*:\s*(.+)$/i)
  if (!match) return null
  const kind = match[1].toLowerCase()
  const code = match[2].trim().toUpperCase()
  if (!code) return null
  if (kind === "country" && !/^[A-Z]{2}$/.test(code)) return null
  return {
    code,
    type: kind === "country" ? "country_alpha_2" : "zone",
  }
}

function parsePrice(value: unknown): number | null {
  const number = parsePositiveNumber(value)
  if (number === null) return null
  const rounded = Math.round(number * 100) / 100
  return Math.abs(number - rounded) <= 1e-9 ? rounded : null
}

function parsePositiveNumber(value: unknown): number | null {
  if (typeof value !== "number") return null
  return Number.isFinite(value) && value > 0 ? value : null
}

function normalizeWeightUnit(value: unknown): string {
  const unit = typeof value === "string" ? value.trim().toUpperCase() : ""
  if (unit === "KG" || unit === "KGS") return "KGS"
  if (unit === "LB" || unit === "LBS") return "LBS"
  throw new RateCardImportValidationError(["must be KG/KGS or LB/LBS"])
}

export function parseLastJsonValue(response: string): unknown {
  const text = response.trim()
  const candidates = [text]
  const fencedPattern = /```(?:json)?\s*([\s\S]*?)\s*```/gi
  let match
  while ((match = fencedPattern.exec(text)) !== null) {
    candidates.push(match[1])
  }
  for (let index = candidates.length - 1; index >= 0; index -= 1) {
    try {
      return JSON.parse(candidates[index])
    } catch {
      // Try the previous candidate so a corrected final JSON block can recover an earlier malformed draft.
    }
  }
  throw new RateCardImportValidationError(["Poe returned invalid JSON"])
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

function isObject(value: unknown): value is Record<string, any> {
  return !!value && typeof value === "object" && !Array.isArray(value)
}

function normalizedString(value: unknown): string {
  return typeof value === "string" ? value.trim().toLowerCase() : ""
}
