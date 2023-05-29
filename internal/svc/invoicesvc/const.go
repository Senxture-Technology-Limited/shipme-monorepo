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
