import axios from "axios"
import { PARTNER_MAP } from "../../../helpers/constants"
import {
  ExtractedRateTable,
  RateCardImportValidationError,
} from "./rate-card-import-parser"
import {
  parseAndValidateAiRateCards,
  validateRateSheetSelection,
} from "./rate-card-ai-output-parser"

const activePoeRequests = new Map<string, Set<AbortController>>()

export class TransientPoeError extends Error {
  constructor(message: string) {
    super(message)
    this.name = "TransientPoeError"
  }
}

export function cancelActivePoeRequest(jobId: string): boolean {
  const controllers = activePoeRequests.get(jobId)
  if (!controllers || controllers.size === 0) return false
  controllers.forEach((controller) => controller.abort())
  return true
}

export async function classifyRateCardSheets(params: {
  jobId: string
  sheetNames: string[]
}): Promise<string[]> {
  const prompt = [
    "Select worksheets that may contain primary transportation rate tables.",
    "A rate sheet normally contains vendor/service labels, weight rows or ranges, and zone/country prices.",
    "Exclude catalogs, indexes, zone-definition/mapping sheets, terms, fuel surcharges, and other-service fee sheets.",
    "If uncertain, include the worksheet so valid rates are not missed.",
    "Copy worksheet names exactly. Do not rename, normalize, explain, or add keys.",
    "Return ONLY one JSON object in this exact form: {\"rate_sheets\":[\"exact worksheet name\"]}.",
    `Worksheet names: ${JSON.stringify(params.sheetNames)}.`,
  ].join("\n")
  const content = await requestPoe({
    jobId: params.jobId,
    label: "sheet-classifier",
    prompt,
  })
  try {
    return validateRateSheetSelection(content, params.sheetNames)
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
    return validateRateSheetSelection(repairedContent, params.sheetNames)
  }
}

export async function createRateCardsFromWorksheet(params: {
  jobId: string
  sheetName: string
  workbookBase64: string
}): Promise<ExtractedRateTable[]> {
  const supportedServices = Object.entries(PARTNER_MAP).reduce((result, [vendor, config]: [string, any]) => {
    result[vendor] = Object.entries(config.service_map || {}).reduce((services, [code, service]: [string, any]) => {
      services[code] = service.name
      return services
    }, {} as Record<string, string>)
    return result
  }, {} as Record<string, Record<string, string>>)

  const prompt = [
    "Analyze the attached worksheet.",
    "Return ONLY one final JSON object with no markdown, drafts, corrections, or commentary.",
    "Transcribe every rate exactly as displayed. Never calculate, estimate, or silently omit a populated price.",
    `Use only these vendor/service mappings: ${JSON.stringify(supportedServices)}.`,
    "An explicit rate-table heading takes priority over an ambiguous worksheet name when choosing the service.",
    "Never output collection_type, name, public, or source-cell metadata.",
    "Return one object per final vendor/service/direction/package rate card. Combine normal-weight and multiplier/range rows for the same rate card.",
    "A FedEx worksheet may contain Envelope, Pak, and Package/YOUR_PACKAGING rates together. Return each package type as a separate rate_cards object.",
    "Map Envelope to FEDEX_ENVELOPE, Pak to FEDEX_PAK, and Package/YOUR_PACKAGING to null (General).",
    "Never combine rows or destination prices from different FedEx package types into one rate card, even when their weights and destinations match.",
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
        currency: "three-letter code",
        weight_unit: "KG|KGS|LB|LBS",
        csv: [{
          weight_from: 0.5,
          weight_till: 0.5,
          "zone:1": 100.25,
          "country:US": 90,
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
    "A destination column may list multiple countries sharing a parenthetical zone number. This is representable and must not be reported as an error.",
    "For a grouped-country column, convert every listed country to ISO alpha-2 and emit one country:<alpha-2> key per country, each with the same source-cell price. Keep the ordinary zone:<code> column as the fallback.",
    "Example: a column headed 'Belgium/Germany/Ireland/Luxembourg/Netherlands/United Kingdom (6)' with price 100 becomes country:BE, country:DE, country:IE, country:LU, country:NL, and country:GB, each set to 100. It does not replace zone:6.",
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
    file: {
      filename: `${params.sheetName}.xlsx`,
      workbookBase64: params.workbookBase64,
    },
  })
  try {
    return parseAndValidateAiRateCards(content, params.sheetName)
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
      file: {
        filename: `${params.sheetName}.xlsx`,
        workbookBase64: params.workbookBase64,
      },
    })
    return parseAndValidateAiRateCards(repairedContent, params.sheetName)
  }
}

async function requestPoe(params: {
  jobId: string
  label: string
  prompt: string
  file?: { filename: string, workbookBase64: string }
}): Promise<string> {
  const apiKey = strapi.config.get("poe.apiKey") as string
  const model = strapi.config.get("poe.rateCardModel", "kimi-k2.7-code-n") as string
  const baseUrl = strapi.config.get("poe.baseUrl", "https://api.poe.com/v1") as string
  const timeoutMs = strapi.config.get("poe.rateCardTimeoutMs", 300000) as number
  if (!apiKey) throw new Error("POE_API_KEY is not configured")

  const content: any[] = [{ type: "text", text: params.prompt }]
  if (params.file) {
    content.push({
      type: "file",
      file: {
        filename: params.file.filename,
        file_data: `data:application/vnd.openxmlformats-officedocument.spreadsheetml.sheet;base64,${params.file.workbookBase64}`,
      },
    })
  }
  const url = `${baseUrl}/chat/completions`
  const requestBody = {
    model,
    temperature: 0,
    messages: [{ role: "user", content }],
  }
  const logPrefix = `[rate-card-import][poe][${params.jobId}][${params.label}]`
  const startedAt = Date.now()
  const abortController = new AbortController()
  registerActiveRequest(params.jobId, abortController)

  console.log(`${logPrefix} request`, JSON.stringify({
    url,
    headers: {
      Authorization: "[REDACTED]",
      "Content-Type": "application/json",
    },
    timeout_ms: timeoutMs,
    body: {
      ...requestBody,
      messages: [{
        ...requestBody.messages[0],
        content: content.map((part) => part.type === "file"
          ? {
            ...part,
            file: {
              filename: part.file.filename,
              file_data: `[BASE64 OMITTED: ${params.file?.workbookBase64.length || 0} characters]`,
            },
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
    unregisterActiveRequest(params.jobId, abortController)
    console.error(`${logPrefix} network error`, JSON.stringify({
      duration_ms: Date.now() - startedAt,
      message: safeNetworkMessage(error),
      code: axios.isAxiosError(error) ? error.code : undefined,
    }, null, 2))
    throw new TransientPoeError(safeNetworkMessage(error))
  }
  unregisterActiveRequest(params.jobId, abortController)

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
  if (response.status < 200 || response.status >= 300) {
    throw new Error(`Poe rejected ${params.label} (HTTP ${response.status})`)
  }

  const responseContent = response.data?.choices?.[0]?.message?.content
  if (typeof responseContent !== "string" || !responseContent.trim()) {
    throw new Error(`Poe returned an empty response for ${params.label}`)
  }
  return responseContent
}

function registerActiveRequest(jobId: string, controller: AbortController) {
  const controllers = activePoeRequests.get(jobId) || new Set<AbortController>()
  controllers.add(controller)
  activePoeRequests.set(jobId, controllers)
}

function unregisterActiveRequest(jobId: string, controller: AbortController) {
  const controllers = activePoeRequests.get(jobId)
  if (!controllers) return
  controllers.delete(controller)
  if (controllers.size === 0) activePoeRequests.delete(jobId)
}

function safeNetworkMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    if (error.code === "ERR_CANCELED") return "Poe request cancelled"
    if (error.code === "ECONNABORTED") return "Poe request timed out"
    return "Poe network request failed"
  }
  return "Poe request failed"
}
