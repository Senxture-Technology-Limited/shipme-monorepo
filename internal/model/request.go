package model

import (
	"shipme-go/internal/constant"
	"time"
)

type InvoiceGenerationReq struct {
	InvoiceMap                   map[string]Invoice  `json:"invoiceMap"`
	CustomerMap                  map[string]Customer `json:"customerMap"`
	PeakSeasonDiscountPercentage float64             `json:"peakSeasonDiscountPercentage"`
	OverrideShipmeAcct           string              `json:"overrideShipmeAcct"`
}

type CustomerCreationReq struct {
	ManagerNo string `json:"manager_no"`

	CustomerNo        string               `json:"customer_no"`
	Company           string               `json:"company"`
	RegisteredAt      time.Time            `json:"registered_at"`
	PaymentTermInDays int                  `json:"payment_term_in_days"`
	ContactList       []CustomerContactReq `json:"contact_list"`
	AddressJsonStr    string
	Status            constant.CustomerStatus

	// For remarks purpose
	Remarks         string
	PaymentSchedule string
	ByAcc           string
	CreditLimit     string
}

type CustomerContactReq struct {
	ContactName string `json:"contact_name"`
	PhoneNo     string `json:"phone_no"`
	Email       string `json:"email"`
}

type CustomerAddressReq struct {
	Line1 string `json:"line_1"`
	Line2 string `json:"line_2"`
	Line3 string `json:"line_3"`
}

type CustomerBatchCreationReq struct {
	Batch []CustomerCreationReq `json:"batch"`
}
