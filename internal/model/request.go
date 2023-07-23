package model

type HandleInvoiceGenerationReq struct {
	InvoiceMap                   map[string]Invoice  `json:"invoiceMap"`
	CustomerMap                  map[string]Customer `json:"customerMap"`
	PeakSeasonDiscountPercentage float64             `json:"peakSeasonDiscountPercentage"`
	OverrideShipmeAcct           string              `json:"overrideShipmeAcct"`
}
