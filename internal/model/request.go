package model

import (
	"shipme-go/internal/dao"
	"time"
)

type InvoiceGenerationReq struct {
	InvoiceMap         map[string]Invoice `json:"invoiceMap"`
	OverrideShipmeAcct string             `json:"overrideShipmeAcct"`
}

type CustomerCreationReq struct {
	Manager string `json:"manager" validate:"required"`

	AcctNo            string               `json:"acct_no" validate:"required"`
	Company           string               `json:"company" validate:"required"`
	RegisteredAt      *time.Time           `json:"registered_at" validate:"required"`
	PaymentTermInDays int                  `json:"payment_term_in_days" validate:"required,gt=0"`
	ContactList       []CustomerContactReq `json:"contact_list"`
	Address           CustomerAddressReq   `json:"address"`
	Status            string               `json:"status"`
	Discount          string               `json:"discount"`

	// For remarks purpose
	Remarks         string `json:"remarks"`
	PaymentSchedule string `json:"payment_schedule"`
	ByAcc           string `json:"by_acc"`
	CreditLimit     string `json:"credit_limit"`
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
	Line4 string `json:"line_4"`
}

type CustomerBatchCreationReq struct {
	Batch []CustomerCreationReq `json:"batch" validate:"required,min=1,dive,required"`
}

type CustomerListReq struct {
	Pagination PaginationReq `json:"pagination" validate:"required"`
}

type CustomerQueryReq struct {
	AcctNo *string `json:"acct_no" form:"acct_no"`
}

type PaginationReq struct {
	Page int `json:"page" validate:"required,min=1"`
	Size int `json:"size" validate:"required,min=1"`
}

func (req *PaginationReq) ToDAOForm() *dao.PageForm {
	return &dao.PageForm{Page: req.Page, Size: req.Size}
}

type CustomerUpdateReq struct {
	ID string `json:"id" validate:"required"`

	AcctNo            *string               `json:"acct_no"`
	Company           *string               `json:"company"`
	RegisteredAt      *time.Time            `json:"registered_at"`
	PaymentTermInDays *int                  `json:"payment_term_in_days"`
	Manager           *string               `json:"manager"`
	ContactList       *[]CustomerContactReq `json:"contact_list"`
	Address           *CustomerAddressReq   `json:"address"`
	Status            *string               `json:"status"`
	Discount          *string               `json:"discount"`
	Remarks           *string               `json:"remarks"`
	PaymentSchedule   *string               `json:"payment_schedule"`
	ByAcc             *string               `json:"by_acc"`
	CreditLimit       *string               `json:"credit_limit"`
}
