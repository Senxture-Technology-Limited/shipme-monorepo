package customersvc

import (
	"context"
	"fmt"
	"shipme-go/internal/dao"
	"shipme-go/internal/model"
)

type CustomerSvc struct {
	db dao.DAO
}

func New(db dao.DAO) *CustomerSvc {
	return &CustomerSvc{db: db}
}

func (svc *CustomerSvc) CreateOrUpdateCustomer(ctx context.Context, req model.CustomerCreationReq) (result *model.Result, err error) {
	// TODO: consider create customer's account, manager's account

	// create customer
	contactList := []dao.CustomerContactDO{}
	for _, contact := range req.ContactList {
		contactList = append(contactList, dao.CustomerContactDO{
			ContactName: contact.ContactName,
			PhoneNo:     contact.PhoneNo,
			Email:       contact.Email,
		})
	}
	address := dao.CustomerAddressDO{
		Line1: req.Address.Line1,
		Line2: req.Address.Line2,
		Line3: req.Address.Line3,
	}
	customer, err := svc.db.CustomerDAO().Create(ctx, dao.CustomerCreateForm{
		AccountID:         "",
		CustomerNo:        req.CustomerNo,
		Company:           req.Company,
		RegisteredAt:      *req.RegisteredAt,
		Manager:           req.Manager,
		PaymentTermInDays: req.PaymentTermInDays,
		Status:            req.Status,
		ContactList:       contactList,
		Address:           address,

		// For remarks purpose
		Remarks:         req.Remarks,
		PaymentSchedule: req.PaymentSchedule,
		ByAcc:           req.ByAcc,
		CreditLimit:     req.CreditLimit,
	})
	if err != nil {
		return nil, fmt.Errorf("create customer: %w", err)
	}

	return &model.Result{RespCode: model.RespCodeSuccess, Data: customer}, nil
}
