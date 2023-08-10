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
	Manager string `json:"manager" validate:"required"`

	CustomerNo        string                  `json:"customer_no" validate:"required"`
	Company           string                  `json:"company" validate:"required"`
	RegisteredAt      *time.Time              `json:"registered_at" validate:"required"`
	PaymentTermInDays int                     `json:"payment_term_in_days" validate:"required,gt=0"`
	ContactList       []CustomerContactReq    `json:"contact_list" validate:"required,min=1,dive,required"`
	Address           CustomerAddressReq      `json:"address" validate:"required"`
	Status            constant.CustomerStatus `json:"status"`

	// For remarks purpose
	Remarks         string `json:"remarks"`
	PaymentSchedule string `json:"payment_schedule"`
	ByAcc           string `json:"by_acc"`
	CreditLimit     string `json:"credit_limit"`
}

type CustomerContactReq struct {
	ContactName string `json:"contact_name" validate:"required"`
	PhoneNo     string `json:"phone_no"`
	Email       string `json:"email"`
}

type CustomerAddressReq struct {
	Line1 string `json:"line_1" validate:"required"`
	Line2 string `json:"line_2"`
	Line3 string `json:"line_3"`
}

type CustomerBatchCreationReq struct {
	Batch []CustomerCreationReq `json:"batch"`
}
