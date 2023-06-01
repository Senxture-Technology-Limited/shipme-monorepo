package model

type HandleInvoiceGenerationReq struct {
	InvoiceMap        map[string]Invoice  `json:"invoiceMap"`
	CustomerMap       map[string]Customer `json:"customerMap"`
	FuelSurchargeList []FuelSurcharge     `json:"fuelSurchargeList"`
}
