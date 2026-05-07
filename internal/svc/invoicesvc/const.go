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

	ExcelCellInvoiceDate = "C4"
	ExcelCellAccountNo   = "C5"
	ExcelCellInvoiceNo   = "C6"
	ExcelCellTotalAmount = "C7"

	ExcelCellCompany      = "A10"
	ExcelCellName         = "A11"
	ExcelCellAddressLine1 = "A12"
	ExcelCellAddressLine2 = "A13"
	ExcelCellAddressLine3 = "A14"

	ExcelCellTotalAmountBottomCol = "C"
	ExcelCellTotalAmountBottomRow = 62
	ExcelCellInvoiceDueDate       = "C65"

	ExcelCellPage = "I14"
)

// Others
const (
	ExcelShipmentNeedsRows  = 8
	ExcelShipmentStartRowNo = 18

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

	ExcelShipmentTotalHiddenRow     = 1
	ExcelShipmentTotalCellHiddenRow = 2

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

	UPSChargeKeywordFuel              = "fuel"
	UPSChargeKeywordDemand            = "demand"
	UPSChargeKeywordSurgeFee          = "surge fee"
	UPSChargeKeywordSurgeEmergencyFee = "surge emergency fee"
)

type UPSService struct {
	Code     string
	ExcelVal string
}

var (
	UPSServiceSaver     = UPSService{Code: "65", ExcelVal: "UPSSaver"}
	UPSServiceExpedited = UPSService{Code: "08", ExcelVal: "UPSExpedited"}
	UPSServiceExpress   = UPSService{Code: "07", ExcelVal: "UPSExpress"}
)
