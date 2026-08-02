import { PARTNER_MAP } from "../../../helpers/constants"

export type SheetNameIdentity = {
  vendor: string | null
  service: string | null
  direction: "import" | "export" | null
}

const DIRECTION_TOKENS: Record<string, "import" | "export"> = {
  IMPORT: "import",
  EXPORT: "export",
}
const SERVICE_NAME_STOP_TOKENS = new Set(["DOC", "NONDOC"])

export function parseSheetNameIdentity(sheetName: string): SheetNameIdentity {
  const tokenSet = new Set(tokenize(sheetName))
  const vendor = parseVendor(tokenSet)
  return {
    vendor,
    service: vendor ? parseService(vendor, tokenSet) : null,
    direction: parseDirection(tokenSet),
  }
}

function tokenize(value: string): string[] {
  return value.toUpperCase().split(/[^A-Z0-9]+/).filter(Boolean)
}

function parseDirection(tokenSet: Set<string>): "import" | "export" | null {
  const matches = [...new Set(
    [...tokenSet]
      .filter((token) => DIRECTION_TOKENS[token])
      .map((token) => DIRECTION_TOKENS[token]),
  )]
  return matches.length === 1 ? matches[0] : null
}

function parseVendor(tokenSet: Set<string>): string | null {
  const matches = Object.keys(PARTNER_MAP)
    .filter((vendor) => tokenSet.has(vendor.toUpperCase()))
  return matches.length === 1 ? matches[0] : null
}

function parseService(vendor: string, tokenSet: Set<string>): string | null {
  const serviceMap = (PARTNER_MAP as any)[vendor]?.service_map || {}
  const vendorInitial = vendor[0]?.toUpperCase() || ""
  const candidates = Object.entries(serviceMap)
    .map(([code, service]: [string, any]) => {
      const nameTokens = tokenize(String(service?.name || ""))
        .filter((token) => token !== vendor.toUpperCase() && !SERVICE_NAME_STOP_TOKENS.has(token))
      const initials = nameTokens.map((token) => token[0]).join("")
      return {
        code,
        nameTokens,
        initials,
        initialAliases: [initials, `${vendorInitial}${initials}`],
      }
    })
    .filter((candidate) => candidate.nameTokens.length > 0)

  const fullMatches = candidates.filter((candidate) => (
    candidate.nameTokens.every((token) => tokenSet.has(token))
  ))
  const matches = fullMatches.length > 0
    ? fullMatches
    : candidates.filter((candidate) => (
      candidate.initials.length >= 2
      && candidate.initialAliases.some((initials) => tokenSet.has(initials))
    ))
  if (matches.length === 0) return null

  const bestTokenCount = Math.max(...matches.map((match) => match.nameTokens.length))
  const distinctCodes = [...new Set(
    matches
      .filter((match) => match.nameTokens.length === bestTokenCount)
      .map((match) => match.code),
  )]
  return distinctCodes.length === 1 ? distinctCodes[0] : null
}
