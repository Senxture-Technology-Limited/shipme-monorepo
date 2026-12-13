import axios from "axios"
import { PARTNER_MAP } from "../../../helpers/constants"
import {
  ExtractedRateTable,
  RateCardImportValidationError,
} from "./rate-card-import-parser"
import {
  ClassifiedWorksheet,
  detectVisibleFedExPackageTypes,
  FedExPackageType,
  parseAndValidateAiRateCards,
  validateRateSheetClassification,
} from "./rate-card-ai-output-parser"
import { parseSheetNameIdentity, SheetNameIdentity } from "./rate-card-sheet-name-identity"

const activePoeRequests = new Map<string, Map<string, Set<AbortController>>>()

export const RATE_CARD_DESTINATION_PROMPT_RULES = [
  "A cell may contain multiple countries separated by semicolons (;). When that cell is a country-specific override, use the same column's price for every country listed in that cell.",
  "When a zone code appears only once among the destination columns, it is authoritative and that column must emit only zone:<code>.",
  "When the same zone code appears in multiple columns, keep the first/general zone column as zone:<code> and treat later columns headed by explicit country names as country-specific overrides.",
  "For a country-specific override column, emit one country:<two-letter country code> key per listed country, each using that column's price, and do not emit another zone key from that column.",
  "Country names above a unique zone column only describe that zone's coverage and must not be expanded into country keys.",
  "Use country:<two-letter country code> only when the column explicitly prices one country and has no zone code.",
  "Never emit both zone and country destination keys from the same source column.",
  "Example: if a general zone 1 column prices 110.95 and a later Vietnam column also marked zone 1 prices 99.90, emit zone:1 = 110.95 and country:VN = 99.90.",
]

export const RATE_CARD_PACKAGE_PROMPT_RULES = [
  "Separate prices under different FedEx package types (Envelope, Pak, and Package/YOUR_PACKAGING) into separate rate_cards objects.",
  "Prices from one package section must stay in that package's rate card, including when weights or destinations overlap another package section.",
]

export class TransientPoeError extends Error {
  constructor(message: string) {
    super(message)
    this.name = "TransientPoeError"
  }
}

export function cancelActivePoeRequest(jobId: string): boolean {
  const requestsByKey = activePoeRequests.get(jobId)
  if (!requestsByKey || requestsByKey.size === 0) return false
  requestsByKey.forEach((controllers) => {
    controllers.forEach((controller) => controller.abort())
  })
  return true
}

export function cancelActivePoeWorksheetRequest(jobId: string, sheetName: string): boolean {
  const controllers = activePoeRequests.get(jobId)?.get(sheetName)
  if (!controllers || controllers.size === 0) return false
  controllers.forEach((controller) => controller.abort())
  return true
}

export async function classifyRateCardSheets(params: {
  jobId: string
  sheetNames: string[]
}): Promise<ClassifiedWorksheet[]> {
  const supportedServices = buildSupportedServices()
  const prompt = [
    "Select worksheets that may contain primary transportation rate tables.",
    "A rate sheet normally contains vendor/service labels, weight rows or ranges, and zone/country prices.",
    "Exclude catalogs, indexes, zone-definition/mapping sheets, terms, fuel surcharges, and other-service fee sheets.",
    "If uncertain, include the worksheet so valid rates are not missed.",
    `Use only these vendor/service mappings: ${JSON.stringify(supportedServices)}.`,
    "For each selected worksheet, infer vendor, service, and direction from its name only.",
    "Use null for any identity field that cannot be inferred confidently from the worksheet name.",
    "Copy worksheet names exactly. Do not rename, normalize, explain, or add keys.",
    "Return ONLY one JSON object in this exact form:",
    "{\"rate_sheets\":[{\"sheet_name\":\"exact worksheet name\",\"vendor\":\"ups|dhl|fedex|null\",\"service\":\"supported service code|null\",\"direction\":\"import|export|null\"}]}",
    `Worksheet names: ${JSON.stringify(params.sheetNames)}.`,
  ].join("\n")
  const content = await requestPoe({
    jobId: params.jobId,
    label: "sheet-classifier",
    prompt,
  })
  try {
    return resolveClassifiedWorksheets(
      validateRateSheetClassification(content, params.sheetNames),
    )
  } catch (error) {
    if (!(error instanceof RateCardImportValidationError)) throw error
    const repairedContent = await requestPoe({
      jobId: params.jobId,
      label: "sheet-classifier:validation-repair",
      prompt: [
        prompt,
        "Your previous response failed validation. Return one complete corrected replacement JSON object.",
        `Validation errors:\n${error.message}`,
        `Previous response:\n${content}`,
      ].join("\n\n"),
    })
    return resolveClassifiedWorksheets(
      validateRateSheetClassification(repairedContent, params.sheetNames),
    )
  }
}

export async function createRateCardsFromWorksheet(params: {
  jobId: string
  sheetName: string
  workbookBase64: string
  identity?: SheetNameIdentity
}): Promise<ExtractedRateTable[]> {
  const sheetNameIdentity = parseSheetNameIdentity(params.sheetName)
  const identity = {
    vendor: params.identity?.vendor || sheetNameIdentity.vendor,
    service: params.identity?.service || sheetNameIdentity.service,
    direction: params.identity?.direction || sheetNameIdentity.direction,
  }
  const supportedServices = buildSupportedServices(identity.vendor)

  const expectedPackageTypes = identity.vendor === "fedex"
    ? detectVisibleFedExPackageTypes(Buffer.from(params.workbookBase64, "base64"))
    : undefined
  const identifiedFields = [
    identity.vendor ? `vendor "${identity.vendor}"` : null,
    identity.service ? `service "${identity.service}"` : null,
    identity.direction ? `direction "${identity.direction}"` : null,
  ].filter(Boolean).join(", ")

  const prompt = [
    "Analyze the attached worksheet.",
    "Return ONLY one final JSON object with no markdown, drafts, corrections, or commentary.",
    "Transcribe every rate exactly as displayed. Never calculate, estimate, or silently omit a populated price.",
    ...(!identity.service
      ? [`Use only these vendor/service mappings: ${JSON.stringify(supportedServices)}.`]
      : []),
    "The worksheet name is the most reliable source for vendor, service, and direction. Use sheet content only for fields the name does not identify.",
    ...(identifiedFields
      ? [`The worksheet name identifies ${identifiedFields}. Use these exact values on every rate card from this worksheet.`]
      : []),
    ...(expectedPackageTypes
      ? [
        "Use these exact source-heading to output mappings for the visible package sections:",
        ...formatPackageMappings(expectedPackageTypes),
        "Return one separate rate_cards object for every listed package section and no other package types.",
      ]
      : []),
    "Never output collection_type, name, public, or source-cell metadata.",
    "Always output currency as HKD, regardless of any currency shown in the workbook.",
    "Return one object per final vendor/service/direction/package rate card. Combine normal-weight and multiplier/range rows for the same rate card.",
    ...RATE_CARD_PACKAGE_PROMPT_RULES,
    "Map Envelope to FEDEX_ENVELOPE, Pak to FEDEX_PAK, and Package/YOUR_PACKAGING to null (General).",
    "Within one rate card, each weight range and destination pair must appear only once.",
    "Include only primary transportation tables with weight rows and zone/country prices.",
    "Exclude catalogs, indexes, zone-definition sheets, terms, notes, formulas, dimensional-weight instructions, fuel surcharges, other-service fees, and MRPP/minimum-rate reference tables.",
    "Blank, dash, N/A, and unavailable destination cells are expected and must be omitted.",
    "The exact output schema is:",
    JSON.stringify({
      rate_cards: [{
        vendor: "ups|dhl|fedex",
        service: "supported service code",
        direction: "import|export",
        package_type: "FEDEX_ENVELOPE|FEDEX_PAK|null",
        currency: "HKD",
        weight_unit: "KG|KGS|LB|LBS",
        csv: [{
          weight_from: 0.5,
          weight_till: 0.5,
          "zone:1": 100.25,
        }],
      }],
      errors: [{
        location: "cell, row, or table label",
        value: "unreadable or malformed source value",
        reason: "why it cannot be safely transcribed",
      }],
    }),
    "Weights must be JSON numbers: actual weight uses equal weight_from and weight_till; a range uses its numeric bounds; an open range uses weight_till null.",
    "Prices must be positive JSON numbers rounded to the nearest 0.01 using ordinary decimal rounding.",
    "Every emitted price must have at most two decimal places. Example: 123.456 becomes 123.46 and 123.4 may remain 123.4.",
    "Never output numeric strings, booleans, formulas, placeholders, more than two decimal places, or floating-point artifacts.",
    "Each csv row must contain weight_from, weight_till, and every valid destination price on that source row.",
    "Destination keys must be zone:<zone code> or country:<two-letter country code>.",
    ...RATE_CARD_DESTINATION_PROMPT_RULES,
    "Package, YOUR_PACKAGING, General, or missing package means package_type null. Envelope and Pak remain package-specific.",
    "The errors array is reserved only for source values required by a supported rate card that cannot be safely transcribed.",
    "Never put warnings, assumptions, service-mapping rationale, ambiguity notes, informational notes, or handling notes in errors.",
    "Never both emit a value or table and report that same value or table in errors.",
    "If every supported rate card and populated price was emitted, errors must be exactly [].",
    "If a required populated value cannot be transcribed confidently, omit that value from rate_cards and add one precise errors entry. Never hide a genuine omission.",
    "If the worksheet has no supported rate cards, return {\"rate_cards\":[],\"errors\":[]}.",
    "Example source: UPS Saver Export; Weight | Zone 1 | Zone 2; 0.5 | 100.25 | 120; 21-44 | 30.50 | 40; 1000 > | 25 | 35.",
    "Example output:",
    JSON.stringify({
      rate_cards: [{
        vendor: "ups",
        service: "65",
        direction: "export",
        package_type: null,
        currency: "HKD",
        weight_unit: "KGS",
        csv: [
          { weight_from: 0.5, weight_till: 0.5, "zone:1": 100.25, "zone:2": 120 },
          { weight_from: 21, weight_till: 44, "zone:1": 30.5, "zone:2": 40 },
          { weight_from: 1000, weight_till: null, "zone:1": 25, "zone:2": 35 },
        ],
      }],
      errors: [],
    }),
  ].join("\n")

  const content = await requestPoe({
    jobId: params.jobId,
    label: params.sheetName,
    prompt,
    requestKey: params.sheetName,
    file: {
      filename: `${params.sheetName}.xlsx`,
      workbookBase64: params.workbookBase64,
    },
  })
  try {
    return parseAndValidateAiRateCards(content, params.sheetName, identity, expectedPackageTypes)
  } catch (error) {
    if (!(error instanceof RateCardImportValidationError)) throw error
    const repairedContent = await requestPoe({
      jobId: params.jobId,
      label: `${params.sheetName}:validation-repair`,
      prompt: [
        prompt,
        "Your previous response failed server validation.",
        "Use the attached original worksheet to return one complete corrected replacement JSON object.",
        "Fix every listed issue while preserving all correctly transcribed rate rows and prices.",
        "Remove error entries that are only commentary, mapping rationale, ambiguity notes, or informational handling notes.",
        "Keep an error entry only when a required source value remains omitted because it genuinely cannot be transcribed.",
        "If all supported values are present in rate_cards, return errors as an empty array.",
        "Do not explain the correction and do not return a partial patch.",
        `Validation errors:\n${error.message}`,
        `Previous response:\n${content}`,
      ].join("\n\n"),
      requestKey: params.sheetName,
      file: {
        filename: `${params.sheetName}.xlsx`,
        workbookBase64: params.workbookBase64,
      },
    })
    return parseAndValidateAiRateCards(repairedContent, params.sheetName, identity, expectedPackageTypes)
  }
}

function formatPackageMappings(packageTypes: FedExPackageType[]): string[] {
  return packageTypes.map((packageType) => {
    if (packageType === "FEDEX_ENVELOPE") {
      return '- Source heading "(Envelope)" must use "package_type": "FEDEX_ENVELOPE".'
    }
    if (packageType === "FEDEX_PAK") {
      return '- Source heading "(Pak)" must use "package_type": "FEDEX_PAK".'
    }
    return '- Source heading "(Package)", YOUR_PACKAGING, or an unlabeled general table must use "package_type": null (General).'
  })
}

function buildSupportedServices(selectedVendor?: string | null): Record<string, Record<string, string>> {
  return Object.entries(PARTNER_MAP).reduce((result, [vendor, config]: [string, any]) => {
    if (selectedVendor && vendor !== selectedVendor) return result
    result[vendor] = Object.entries(config.service_map || {}).reduce((services, [code, service]: [string, any]) => {
      services[code] = service.name
      return services
    }, {} as Record<string, string>)
    return result
  }, {} as Record<string, Record<string, string>>)
}

export function resolveClassifiedWorksheets(worksheets: ClassifiedWorksheet[]): ClassifiedWorksheet[] {
  return worksheets.map((worksheet) => {
    const deterministic = parseSheetNameIdentity(worksheet.sheet_name)
    const vendor = deterministic.vendor || worksheet.vendor
    const aiServiceIsValid = !!worksheet.service
      && worksheet.vendor === vendor
      && !!(PARTNER_MAP as any)[vendor || ""]?.service_map?.[worksheet.service]
    return {
      sheet_name: worksheet.sheet_name,
      vendor,
      service: deterministic.service || (aiServiceIsValid ? worksheet.service : null),
      direction: deterministic.direction || worksheet.direction,
    }
  })
}

async function requestPoe(params: {
  jobId: string
  label: string
  prompt: string
  requestKey?: string
  file?: { filename: string, workbookBase64: string }
}): Promise<string> {
  const apiKey = strapi.config.get("poe.apiKey") as string
  const model = strapi.config.get("poe.rateCardModel", "gpt-5.4-mini") as string
  const baseUrl = strapi.config.get("poe.baseUrl", "https://api.poe.com/v1") as string
  const timeoutMs = strapi.config.get("poe.rateCardTimeoutMs", 300000) as number
  const reasoningEffort = strapi.config.get("poe.rateCardReasoningEffort", "low") as string
  if (!apiKey) throw new Error("POE_API_KEY is not configured")

  const content: any[] = [{ type: "input_text", text: params.prompt }]
  if (params.file) {
    content.push({
      type: "input_file",
      filename: params.file.filename,
      file_data: `data:application/vnd.openxmlformats-officedocument.spreadsheetml.sheet;base64,${params.file.workbookBase64}`,
    })
  }
  const url = `${baseUrl}/responses`
  const requestBody: any = {
    model,
    temperature: 0,
    input: [{ role: "user", content }],
  }
  if (reasoningEffort) requestBody.reasoning = { effort: reasoningEffort }
  const requestKey = params.requestKey || params.label
  const logPrefix = `[rate-card-import][poe][${params.jobId}][${params.label}]`
  const startedAt = Date.now()
  const abortController = new AbortController()
  registerActiveRequest(params.jobId, requestKey, abortController)

  console.log(`${logPrefix} request`, JSON.stringify({
    url,
    headers: {
      Authorization: "[REDACTED]",
      "Content-Type": "application/json",
    },
    timeout_ms: timeoutMs,
    body: {
      ...requestBody,
      input: [{
        ...requestBody.input[0],
        content: content.map((part) => part.type === "input_file"
          ? {
            ...part,
            file_data: `[BASE64 OMITTED: ${params.file?.workbookBase64.length || 0} characters]`,
          }
          : part),
      }],
    },
  }, null, 2))

  let response
  try {
    response = await axios.post(url, requestBody, {
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      timeout: timeoutMs,
      signal: abortController.signal,
      maxBodyLength: 15 * 1024 * 1024,
      validateStatus: () => true,
    })
  } catch (error) {
    unregisterActiveRequest(params.jobId, requestKey, abortController)
    console.error(`${logPrefix} network error`, JSON.stringify({
      duration_ms: Date.now() - startedAt,
      message: safeNetworkMessage(error),
      code: axios.isAxiosError(error) ? error.code : undefined,
    }, null, 2))
    throw new TransientPoeError(safeNetworkMessage(error))
  }
  unregisterActiveRequest(params.jobId, requestKey, abortController)

  console.log(`${logPrefix} response`, JSON.stringify({
    status: response.status,
    duration_ms: Date.now() - startedAt,
    headers: {
      "content-type": response.headers?.["content-type"],
      "request-id": response.headers?.["request-id"] || response.headers?.["x-request-id"],
    },
    body: response.data,
  }, null, 2))

  if (response.status === 408 || response.status === 429 || response.status >= 500) {
    throw new TransientPoeError(`Poe temporarily unavailable (HTTP ${response.status})`)
  }
  if (response.status === 402) {
    throw new Error("Poe points exhausted; top up or wait for the next daily grant, then restart")
  }
  if (response.status < 200 || response.status >= 300) {
    throw new Error(`Poe rejected ${params.label} (HTTP ${response.status})`)
  }
  if (response.data?.status && response.data.status !== "completed") {
    throw new Error(`Poe returned ${response.data.status} for ${params.label}`)
  }

  const responseContent = extractOutputText(response.data)
  if (!responseContent) {
    throw new Error(`Poe returned an empty response for ${params.label}`)
  }
  return responseContent
}

function extractOutputText(data: any): string {
  const output = Array.isArray(data?.output) ? data.output : []
  return output
    .filter((item) => item?.type === "message" && Array.isArray(item.content))
    .flatMap((item) => item.content)
    .filter((part) => part?.type === "output_text" && typeof part.text === "string")
    .map((part) => part.text)
    .join("")
    .trim()
}

function registerActiveRequest(jobId: string, requestKey: string, controller: AbortController) {
  const requestsByKey = activePoeRequests.get(jobId) || new Map<string, Set<AbortController>>()
  const controllers = requestsByKey.get(requestKey) || new Set<AbortController>()
  controllers.add(controller)
  requestsByKey.set(requestKey, controllers)
  activePoeRequests.set(jobId, requestsByKey)
}

function unregisterActiveRequest(jobId: string, requestKey: string, controller: AbortController) {
  const requestsByKey = activePoeRequests.get(jobId)
  const controllers = requestsByKey?.get(requestKey)
  if (!requestsByKey || !controllers) return
  controllers.delete(controller)
  if (controllers.size === 0) requestsByKey.delete(requestKey)
  if (requestsByKey.size === 0) activePoeRequests.delete(jobId)
}

function safeNetworkMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    if (error.code === "ERR_CANCELED") return "Poe request cancelled"
    if (error.code === "ECONNABORTED") return "Poe request timed out"
    return "Poe network request failed"
  }
  return "Poe request failed"
}
