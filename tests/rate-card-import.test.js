const assert = require("assert")
const XLSX = require("xlsx")
const {
  RateCardImportValidationError,
  extractRateTables,
  mergeExtractedRateTables,
  normalizePackageType,
  parseAndValidateExtractionPlan,
  parseWeight,
  validateExtractedRateTable,
} = require("../dist/src/api/svc/services/rate-card-import-parser")
const {
  listWorkbookSheetNames,
  parseAndValidateAiRateCards,
  splitWorkbookIntoWorksheets,
  validateRateSheetSelection,
} = require("../dist/src/api/svc/services/rate-card-ai-output-parser")

assert.deepStrictEqual(parseWeight(0.5), { weight_from: 0.5, weight_till: 0.5 })
assert.deepStrictEqual(parseWeight("1-2"), { weight_from: 1, weight_till: 2 })
assert.deepStrictEqual(parseWeight(">2"), { weight_from: 2, weight_till: null })
assert.deepStrictEqual(parseWeight("1,000 >"), { weight_from: 1000, weight_till: null })
assert.strictEqual(normalizePackageType("Envelope"), "FEDEX_ENVELOPE")
assert.strictEqual(normalizePackageType("Pak"), "FEDEX_PAK")
assert.strictEqual(normalizePackageType("Package"), null)
assert.strictEqual(normalizePackageType("YOUR_PACKAGING"), null)
assert.strictEqual(normalizePackageType(undefined), null)

const planInput = {
  version: 1,
  tables: [{
    sheet: "Rates",
    range: "A2:B3",
    header_row: 1,
    vendor: "ups",
    service: "65",
    direction: "export",
    currency: "HKD",
    weight_unit: "KG",
    weight_column: "A",
    destination_columns: [{ column: "B", code: "1", type: "zone" }],
  }],
  ignored_sheets: [{ sheet: "Terms", reason: "terms only" }],
}
const plan = parseAndValidateExtractionPlan(`\`\`\`json\n${JSON.stringify(planInput)}\n\`\`\``)
assert.strictEqual(plan.tables[0].package_type, null)
assert.strictEqual(plan.tables[0].weight_unit, "KGS")

const workbook = XLSX.utils.book_new()
XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet([
  ["Weight", "Zone 1"],
  [0.5, 20],
  ["1-2", 30],
  ["3-4", 40],
  ["1,000 >", 50],
]), "Rates")
XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet([["Terms and conditions"]]), "Terms")
const sectionPlanInput = JSON.parse(JSON.stringify(planInput))
sectionPlanInput.tables.push({
  ...sectionPlanInput.tables[0],
  range: "A4:B5",
  package_type: "Package",
})
const sectionPlan = parseAndValidateExtractionPlan(sectionPlanInput)
const workbookBuffer = XLSX.write(workbook, { type: "buffer", bookType: "xlsx" })
const tables = extractRateTables(workbookBuffer, sectionPlan)
assert.strictEqual(tables.length, 1)
assert.deepStrictEqual(
  tables[0].rates.map(({ weight_from, weight_till, price_amt }) => ({ weight_from, weight_till, price_amt })),
  [
    { weight_from: 0.5, weight_till: 0.5, price_amt: 20 },
    { weight_from: 1, weight_till: 2, price_amt: 30 },
    { weight_from: 3, weight_till: 4, price_amt: 40 },
    { weight_from: 1000, weight_till: null, price_amt: 50 },
  ],
)

const duplicatePlan = JSON.parse(JSON.stringify(planInput))
duplicatePlan.tables.push({
  ...duplicatePlan.tables[0],
  package_type: "Package",
})
const duplicateExtractionPlan = parseAndValidateExtractionPlan(duplicatePlan)
assert.throws(
  () => extractRateTables(workbookBuffer, duplicateExtractionPlan),
  (error) => error instanceof RateCardImportValidationError && error.message.includes("duplicated"),
)

assert.throws(
  () => parseWeight("not-a-weight"),
  (error) => error instanceof RateCardImportValidationError && error.message.includes("invalid weight value"),
)

const representativeWorkbook = XLSX.utils.book_new()
XLSX.utils.book_append_sheet(representativeWorkbook, XLSX.utils.aoa_to_sheet([
  [],
  [null, null, null, "US", "CA"],
  [],
  [null, "Zone 1", "Zone 2"],
  [0.5, 10, 20, 30, 40],
  [1, 11, 21, 31, 41],
  [],
  ["2-10", 12, 22],
  ["10 >", 13, 23],
]), "UPS Export Rates")
XLSX.utils.book_append_sheet(representativeWorkbook, XLSX.utils.aoa_to_sheet([
  [],
  [],
  [],
  [null, "Zone 1", null, "Zone 1", null, "Zone 1"],
  [0.5, 100, null, 110, null, 120],
]), "FedEx Export Rates")
XLSX.utils.book_append_sheet(
  representativeWorkbook,
  XLSX.utils.aoa_to_sheet([["Zone definitions are intentionally ignored"]]),
  "Zone Definitions",
)
const representativePlan = parseAndValidateExtractionPlan({
  version: 1,
  tables: [
    {
      sheet: "UPS Export Rates",
      range: "A5:C6",
      header_row: 4,
      vendor: "ups",
      service: "65",
      direction: "export",
      package_type: null,
      currency: "HKD",
      weight_unit: "KGS",
      weight_column: "A",
      destination_columns: [
        { column: "B", code: "1", type: "zone" },
        { column: "C", code: "2", type: "zone" },
      ],
    },
    {
      sheet: "UPS Export Rates",
      range: "A5:E6",
      header_row: 2,
      vendor: "ups",
      service: "65",
      direction: "export",
      package_type: null,
      currency: "HKD",
      weight_unit: "KGS",
      weight_column: "A",
      destination_columns: [
        { column: "D", code: "US", type: "country_alpha_2" },
        { column: "E", code: "CA", type: "country_alpha_2" },
      ],
    },
    {
      sheet: "UPS Export Rates",
      range: "A8:C9",
      header_row: 4,
      vendor: "ups",
      service: "65",
      direction: "export",
      package_type: null,
      currency: "HKD",
      weight_unit: "KGS",
      weight_column: "A",
      destination_columns: [
        { column: "B", code: "1", type: "zone" },
        { column: "C", code: "2", type: "zone" },
      ],
    },
    ...[
      ["B", "Envelope"],
      ["D", "Pak"],
      ["F", "Package"],
    ].map(([column, packageType]) => ({
      sheet: "FedEx Export Rates",
      range: `A5:${column}5`,
      header_row: 4,
      vendor: "fedex",
      service: "FEDEX_INTERNATIONAL_PRIORITY",
      direction: "export",
      package_type: packageType,
      currency: "HKD",
      weight_unit: "KGS",
      weight_column: "A",
      destination_columns: [{ column, code: "1", type: "zone" }],
    })),
  ],
  ignored_sheets: [{ sheet: "Zone Definitions", reason: "zone definitions are not rates" }],
})
const representativeTables = extractRateTables(
  XLSX.write(representativeWorkbook, { type: "buffer", bookType: "xlsx" }),
  representativePlan,
)
assert.strictEqual(representativeTables.length, 4)
assert.strictEqual(representativeTables.find((table) => table.vendor === "ups").rates.length, 12)
assert.deepStrictEqual(
  representativeTables
    .filter((table) => table.vendor === "fedex")
    .map((table) => table.package_type)
    .sort(),
  [null, "FEDEX_ENVELOPE", "FEDEX_PAK"].sort(),
)

const validAiOutput = {
  rate_cards: [{
    vendor: "ups",
    service: "65",
    direction: "export",
    package_type: "Package",
    currency: "HKD",
    weight_unit: "KG",
    csv: [
      {
        weight_from: 0.5,
        weight_till: 0.5,
        "zone:1": 100,
        "zone:2": 197.01999999999998,
        "country:US": 90,
      },
      {
        weight_from: 1,
        weight_till: 2,
        "zone:1": 130,
        "zone:2": 140,
        "country:US": 110,
      },
    ],
  }],
  errors: [],
}
const aiRateCards = parseAndValidateAiRateCards(JSON.stringify(validAiOutput), "UPS Rates")
assert.strictEqual(aiRateCards.length, 1)
assert.strictEqual(aiRateCards[0].package_type, null)
assert.strictEqual(aiRateCards[0].weight_unit, "KGS")
assert.strictEqual(aiRateCards[0].rates.length, 6)
assert.deepStrictEqual(aiRateCards[0].rates[0], {
  weight_from: 0.5,
  weight_till: 0.5,
  price_amt: 90,
  weight_unit: "KGS",
  price_ccy: "HKD",
  to_code: "US",
  to_code_type: "country_alpha_2",
  source_sheet: "UPS Rates",
  source_cell: "UPS Rates: rate_cards[0].csv[0].country:US",
})
assert.strictEqual(
  aiRateCards[0].rates.find((rate) => rate.to_code === "2" && rate.weight_from === 0.5).price_amt,
  197.02,
)
assert.deepStrictEqual(validateExtractedRateTable(aiRateCards[0]), aiRateCards[0])
const manualTable = JSON.parse(JSON.stringify(aiRateCards[0]))
manualTable.rates.forEach((rate) => {
  delete rate.source_sheet
  delete rate.source_cell
})
assert.deepStrictEqual(validateExtractedRateTable(manualTable), manualTable)
const conflictingTable = JSON.parse(JSON.stringify(manualTable))
conflictingTable.rates[0].price_amt += 1
const conflictingIssues = []
mergeExtractedRateTables([manualTable, conflictingTable], conflictingIssues)
const conflictingDuplicateIssues = conflictingIssues.filter((issue) => issue.includes("duplicated"))
assert.strictEqual(conflictingDuplicateIssues.length, 1)
assert.match(conflictingDuplicateIssues[0], /duplicated\. Remove one duplicate card or correct the misclassified card\./)
assert.ok(!conflictingDuplicateIssues[0].includes("unknown source"))
assert.throws(
  () => validateExtractedRateTable({ ...manualTable, currency: "hkd" }),
  (error) => error instanceof RateCardImportValidationError
    && error.message.includes("uppercase currency code"),
)
assert.deepStrictEqual(
  parseAndValidateAiRateCards('{"rate_cards":[],"errors":[]}', "Terms"),
  [],
)
assert.throws(
  () => parseAndValidateAiRateCards({
    rate_cards: [{
      vendor: "ups",
      service: "65",
      direction: "export",
      currency: "HKD",
      weight_unit: "KG",
      csv: [{ weight_from: 0.5, weight_till: 0.5, US: 90 }],
    }],
    errors: [],
  }, "UPS Rates"),
  (error) => error instanceof RateCardImportValidationError
    && error.message.includes("zone:<code> or country:<alpha-2>"),
)
assert.throws(
  () => parseAndValidateAiRateCards({
    rate_cards: [],
    errors: [{ location: "B5", value: "?", reason: "unreadable price" }],
  }, "UPS Rates"),
  (error) => error instanceof RateCardImportValidationError
    && error.message.includes("AI could not transcribe B5"),
)
const recoveredAiRateCards = parseAndValidateAiRateCards(
  `\`\`\`json\n{\"rate_cards\":[invalid]}\n\`\`\`\nCorrected:\n\`\`\`json\n${JSON.stringify(validAiOutput)}\n\`\`\``,
  "UPS Rates",
)
assert.strictEqual(recoveredAiRateCards.length, 1)

const splitWorksheets = splitWorkbookIntoWorksheets(
  XLSX.write(representativeWorkbook, { type: "buffer", bookType: "xlsx" }),
)
assert.deepStrictEqual(
  splitWorksheets.map((worksheet) => worksheet.sheetName),
  ["UPS Export Rates", "FedEx Export Rates", "Zone Definitions"],
)
splitWorksheets.forEach((worksheet) => {
  const singleSheetWorkbook = XLSX.read(Buffer.from(worksheet.workbookBase64, "base64"), { type: "buffer" })
  assert.deepStrictEqual(singleSheetWorkbook.SheetNames, [worksheet.sheetName])
})
const representativeWorkbookData = XLSX.write(
  representativeWorkbook,
  { type: "buffer", bookType: "xlsx" },
)
const workbookSheetNames = listWorkbookSheetNames(representativeWorkbookData)
assert.deepStrictEqual(
  workbookSheetNames,
  ["UPS Export Rates", "FedEx Export Rates", "Zone Definitions"],
)
assert.deepStrictEqual(
  validateRateSheetSelection(
    '```json\n{"rate_sheets":["UPS Export Rates","FedEx Export Rates"]}\n```',
    workbookSheetNames,
  ),
  ["UPS Export Rates", "FedEx Export Rates"],
)
assert.throws(
  () => validateRateSheetSelection(
    { rate_sheets: ["Missing Sheet"] },
    workbookSheetNames,
  ),
  (error) => error instanceof RateCardImportValidationError
    && error.message.includes("unknown worksheet"),
)
assert.deepStrictEqual(
  splitWorkbookIntoWorksheets(representativeWorkbookData, ["FedEx Export Rates"])
    .map((worksheet) => worksheet.sheetName),
  ["FedEx Export Rates"],
)

console.log("rate-card import helper checks passed")
