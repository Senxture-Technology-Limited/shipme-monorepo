package model

import (
	"encoding/json"
	"shipme-go/internal/constant"
	"shipme-go/internal/dao"
	"time"
)

type Resp struct {
	Code      string                 `json:"code"`
	Message   string                 `json:"message"`
	Data      map[string]interface{} `json:"data"`
	ErrorList []string               `json:"error_list"`
}

type Translation struct {
	Key    string `json:"key"`    // exchange exact content by key
	Params string `json:"params"` // dynamic variable that applies to content exchanged by key
}

type PaginationResp struct {
	Page  int   `json:"page"`
	Size  int   `json:"size"`
	Total int64 `json:"total"`
}

type CustomerResp struct {
	ID                string                  `json:"id"`
	AcctNo            string                  `json:"acct_no"`
	Company           string                  `json:"company"`
	RegisteredAt      time.Time               `json:"registered_at"`
	Manager           string                  `json:"manager"`              // TODO: consider link with manager's account id
	PaymentTermInDays int                     `json:"payment_term_in_days"` // x days after invoice issued
	ContactList       []CustomerContactResp   `json:"contact_list"`
	Address           CustomerAddressResp     `json:"address"`
	Status            constant.CustomerStatus `json:"status"`
	Discount          string                  `json:"discount"`

	// For remarks purpose
	Remarks         string `json:"remarks"`
	PaymentSchedule string `json:"payment_schedule"`
	ByAcc           string `json:"by_acc"`
	CreditLimit     string `json:"credit_limit"`

	CreatedAt time.Time `json:"created_at"`
	UpdatedAt time.Time `json:"updated_at"`
}

func ParseDAOToCustomerResp(customer *dao.CustomerDO) (resp *CustomerResp) {
	var (
		contactList = []CustomerContactResp{}
		address     = CustomerAddressResp{}
	)

	json.Unmarshal([]byte(customer.ContactJsonListStr), &contactList)
	json.Unmarshal([]byte(customer.AddressJsonStr), &address)

	return &CustomerResp{
		ID:                customer.ID,
		AcctNo:            customer.AcctNo,
		Company:           customer.Company,
		RegisteredAt:      customer.RegisteredAt,
		Manager:           customer.Manager,
		PaymentTermInDays: customer.PaymentTermInDays,
		ContactList:       contactList,
		Address:           address,
		Status:            customer.Status,
		Discount:          customer.Discount,
		Remarks:           customer.Remarks,
		PaymentSchedule:   customer.PaymentSchedule,
		ByAcc:             customer.ByAcc,
		CreditLimit:       customer.CreditLimit,
		CreatedAt:         customer.CreatedAt,
		UpdatedAt:         customer.UpdatedAt,
	}
}

func ParseDAOToCustomerListResp(customerList []dao.CustomerDO, pagination PaginationResp) (resp *CustomerListResp) {
	resp = &CustomerListResp{
		Pagination: pagination,
	}
	for _, customer := range customerList {
		resp.List = append(resp.List, *ParseDAOToCustomerResp(&customer))
	}

	return resp
}

type CustomerListResp struct {
	Pagination PaginationResp `json:"pagination"`
	List       []CustomerResp `json:"list"`
}

type CustomerContactResp struct {
	ContactName string `json:"contact_name" validate:"required"`
	PhoneNo     string `json:"phone_no"`
	Email       string `json:"email"`
}

type CustomerAddressResp struct {
	Line1 string `json:"line_1" validate:"required"`
	Line2 string `json:"line_2"`
	Line3 string `json:"line_3"`
	Line4 string `json:"line_4"`
}
