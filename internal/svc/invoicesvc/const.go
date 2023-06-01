package invoicesvc

// CSV Input File Index
const (
	CSVIndexShipperAcctNo      = 1
	CSVIndexInvoiceDate        = 4
	CSVIndexInvoiceNumber      = 5
	CSVIndexExportImport       = 6
	CSVIndexCurrency           = 9
	CSVIndexTotalAmount        = 10
	CSVIndexShipDate           = 11
	CSVIndexShipmentNo         = 13
	CSVIndexRef                = 15
	CSVIndexActualWeight       = 26
	CSVIndexBillableWeight     = 28
	CSVIndexZone               = 33
	CSVIndexChargedType        = 43
	CSVIndexChargedTitle       = 45
	CSVIndexBasicTierDiscount  = 51
	CSVIndexNetCharges         = 52
	CSVIndexShipperContact     = 66
	CSVIndexShipperCompanyName = 67
	CSVIndexFrom               = 73
	CSVIndexDestination        = 81
)

const (
	CSVChargedTypeFRT = "FRT"
	CSVChargedTypeINF = "INF"
)

const (
	InvoiceTemplateSheet = "Template"
	InvoiceUPSSheet      = "UPS"

	InvoiceTemplateSheetID = 0
	InvoiceUPSSheetID      = 1

	InvoicePageSheet = "Page"
)

const (
	ExcelCellLogo = "J1"

	ExcelCellInvoiceDate       = "C6"
	ExcelCellAccountNo         = "C7"
	ExcelCellInvoiceNo         = "C8"
	ExcelCellTotalAmount       = "C9"
	ExcelCellTotalAmountBottom = "C64"

	ExcelCellCompany      = "A12"
	ExcelCellName         = "A13"
	ExcelCellAddressLine1 = "A14"
	ExcelCellAddressLine2 = "A15"
	ExcelCellAddressLine3 = "A16"

	ExcelCellInvoiceDueDate = "C67"

	ExcelCellPage = "I16"
)

// Others
const (
	ExcelShipmentNeedsRows  = 8
	ExcelShipmentStartRowNo = 20

	ExcelShipmentDateRow        = 1
	ExcelShipmentShipmentNoRow  = 2
	ExcelShipmentZoneRow        = 3
	ExcelShipmentWeightRow      = 4
	ExcelShipmentServiceRow     = 5
	ExcelShipmentDestinationRow = 6
	ExcelShipmentRemarksRow     = 7

	ExcelShipmentFreightCostRow         = 1
	ExcelShipmentFuelCostRow            = 2
	ExcelShipmentPeakSeasonSurchargeRow = 3
	ExcelShipmentAdditional1Row         = 4
	ExcelShipmentAdditional2Row         = 5
	ExcelShipmentAdditional3Row         = 6
	ExcelShipmentTotalCostRow           = 7

	ExcelShipmentTotalHiddenRow = 1

	ExcelShipmentFormulaWeightRow  = 1
	ExcelShipmentFormulaZoneRow    = 2
	ExcelShipmentFormulaServiceRow = 3
	ExcelShipmentFormulaTotalRow   = 4

	ExcelShipmentDetailsHeaderColumn = "A"
	ExcelShipmentDetailsValueColumn  = "C"
	ExcelShipmentAmountHeaderColumn  = "G"
	ExcelShipmentAmountValueColumn   = "K"

	ExcelShipmentFuelHeaderColumn = "N"
	ExcelShipmentFuelValueColumn  = "O"

	ExcelShipmentTotalHiddenHeaderColumn = "X"
	ExcelShipmentTotalHiddenValueColumn  = "Y"

	ExcelShipmentFormulaHeaderColumn = "AA"
	ExcelShipmentFormulaValueColumn  = "AB"
)

const (
	ExcelShipmentPerPage = 4
)

const (
	UPSServiceKeywordSaver     = "saver"
	UPSServiceKeywordExpress   = "express"
	UPSServiceKeywordExpedited = "expedited"

	UPSChargeKeywordFuel   = "fuel"
	UPSChargeKeywordDemand = "demand"
)
