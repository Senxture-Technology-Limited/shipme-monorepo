package customersvc

import (
	"context"
	"encoding/json"
	"fmt"
	"shipme-go/internal/constant/enum"
	"shipme-go/internal/dao"
	"shipme-go/internal/model"
	"shipme-go/internal/util/logger"
	"strings"
)

type CustomerSvc struct {
	db  dao.Connection
	log logger.Logger
}

func New(db dao.Connection, log logger.Logger) *CustomerSvc {
	return &CustomerSvc{db: db, log: log}
}

func (svc *CustomerSvc) BatchCreateCustomer(ctx context.Context, req model.CustomerBatchCreationReq) (result *model.Result, err error) {
	// begin transaction
	tx, err := svc.db.BeginTx(ctx)
	if err != nil {
		return nil, fmt.Errorf("begin tx: %w", err)
	}
	defer tx.RollbackTx()

	// batch create customers
	txSvc := New(tx, svc.log)
	for _, customerReq := range req.Batch {
		result, err := txSvc.createCustomer(ctx, customerReq)
		if err != nil {
			svc.log.Error("failed to create customer (acct_no: %s): %v", customerReq.AcctNo, err)
			return nil, fmt.Errorf("create customer: %w", err)
		}
		if result.RespCode != model.RespCodeSuccess {
			return result, nil
		}
	}

	// commit transaction
	err = tx.CommitTx()
	if err != nil {
		return nil, fmt.Errorf("commit tx: %w", err)
	}

	return &model.Result{RespCode: model.RespCodeSuccess}, nil
}

func (svc *CustomerSvc) CreateCustomer(ctx context.Context, req model.CustomerCreationReq) (result *model.Result, err error) {
	return svc.createCustomer(ctx, req)
}

func (svc *CustomerSvc) createCustomer(ctx context.Context, req model.CustomerCreationReq) (result *model.Result, err error) {
	// TODO: consider create customer's account, manager's account

	customer, err := dao.NewCustomerDAO(svc.db).GetByAcctNo(ctx, req.AcctNo)
	if err != nil {
		return nil, fmt.Errorf("get customer by acct no: %w", err)
	}
	if customer != nil {
		return &model.Result{RespCode: model.RespCodeCustomerExisted, ErrorList: []string{req.AcctNo}}, nil
	}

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
	customer, err = dao.NewCustomerDAO(svc.db).Create(ctx, dao.CustomerCreateForm{
		AcctNo:            req.AcctNo,
		Company:           req.Company,
		RegisteredAt:      *req.RegisteredAt,
		Manager:           req.Manager,
		PaymentTermInDays: req.PaymentTermInDays,
		Status:            enum.CustomerStatus(strings.ToLower(req.Status)),
		Discount:          req.Discount,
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

	return &model.Result{RespCode: model.RespCodeSuccess, Data: model.ParseDAOToCustomerResp(customer)}, nil
}

func (svc *CustomerSvc) ListCustomer(ctx context.Context, req model.CustomerListReq) (result *model.Result, err error) {
	customerList, total, err := dao.NewCustomerDAO(svc.db).List(
		ctx,
		nil, // TODO: handle query later
		[]dao.OrderByForm{{Column: "created_at", IsDesc: true}, {Column: "acct_no", IsDesc: true}},
		req.Pagination.ToDAOForm(),
	)
	if err != nil {
		return nil, fmt.Errorf("list customer: %w", err)
	}

	return &model.Result{
		RespCode: model.RespCodeSuccess,
		Data: model.ParseDAOToCustomerListResp(customerList, model.PaginationResp{
			Total: total,
			Page:  req.Pagination.Page,
			Size:  req.Pagination.Size,
		}),
	}, nil
}

func (svc *CustomerSvc) GetCustomerByID(ctx context.Context, customerID string) (result *model.Result, err error) {
	customer, err := dao.NewCustomerDAO(svc.db).GetByID(ctx, customerID)
	if err != nil {
		return nil, fmt.Errorf("get customer by id: %w", err)
	}
	if customer == nil {
		return &model.Result{RespCode: model.RespCodeCustomerNotFound}, nil
	}

	return &model.Result{RespCode: model.RespCodeSuccess, Data: model.ParseDAOToCustomerResp(customer)}, nil
}

func (svc *CustomerSvc) GetCustomer(ctx context.Context, req model.CustomerQueryReq) (result *model.Result, err error) {
	queryFormList := []dao.QueryForm{}
	if req.AcctNo != nil {
		queryFormList = append(
			queryFormList,
			dao.QueryForm{Column: enum.ColCustomer_acctNo, Operator: enum.QueryOperatorTypeEqual, Value: *req.AcctNo},
		)
	}

	if len(queryFormList) <= 0 {
		return &model.Result{RespCode: model.RespCodeCustomerNotFound}, nil
	}

	customer, err := dao.NewCustomerDAO(svc.db).Get(ctx, queryFormList, []dao.OrderByForm{})
	if err != nil {
		return nil, fmt.Errorf("get customer: %w", err)
	}
	if customer == nil {
		return &model.Result{RespCode: model.RespCodeCustomerNotFound}, nil
	}

	return &model.Result{RespCode: model.RespCodeSuccess, Data: model.ParseDAOToCustomerResp(customer)}, nil
}

func (svc *CustomerSvc) UpdateCustomer(ctx context.Context, req model.CustomerUpdateReq) (result *model.Result, err error) {
	customerDAO := dao.NewCustomerDAO(svc.db)

	// get current customer
	customer, err := customerDAO.GetByID(ctx, req.ID)
	if err != nil {
		return nil, fmt.Errorf("get customer: %w", err)
	}
	if customer == nil {
		return &model.Result{RespCode: model.RespCodeCustomerNotFound}, nil
	}

	// TODO check customer can be update

	// prepare update list
	updateList := []dao.UpdateForm{}
	if req.AcctNo != nil {
		updateList = append(updateList, dao.UpdateForm{Column: enum.ColCustomer_acctNo, Value: *req.AcctNo})
	}
	if req.Company != nil {
		updateList = append(updateList, dao.UpdateForm{Column: enum.ColCustomer_company, Value: *req.Company})
	}
	if req.RegisteredAt != nil {
		updateList = append(updateList, dao.UpdateForm{Column: enum.ColCustomer_registeredAt, Value: *req.RegisteredAt})
	}
	if req.Manager != nil {
		updateList = append(updateList, dao.UpdateForm{Column: enum.ColCustomer_manager, Value: *req.Manager})
	}
	if req.PaymentTermInDays != nil {
		updateList = append(updateList, dao.UpdateForm{Column: enum.ColCustomer_paymentTermInDays, Value: *req.PaymentTermInDays})
	}
	if req.Status != nil {
		updateList = append(updateList, dao.UpdateForm{Column: enum.ColCustomer_status, Value: *req.Status})
	}
	if req.Discount != nil {
		updateList = append(updateList, dao.UpdateForm{Column: enum.ColCustomer_discount, Value: *req.Discount})
	}
	if req.Remarks != nil {
		updateList = append(updateList, dao.UpdateForm{Column: enum.ColCustomer_remarks, Value: *req.Remarks})
	}
	if req.PaymentSchedule != nil {
		updateList = append(updateList, dao.UpdateForm{Column: enum.ColCustomer_paymentSchedule, Value: *req.PaymentSchedule})
	}
	if req.ByAcc != nil {
		updateList = append(updateList, dao.UpdateForm{Column: enum.ColCustomer_byAcc, Value: *req.ByAcc})
	}
	if req.CreditLimit != nil {
		updateList = append(updateList, dao.UpdateForm{Column: enum.ColCustomer_creditLimit, Value: *req.CreditLimit})
	}
	if req.ContactList != nil {
		b, _ := json.Marshal(req.ContactList)
		updateList = append(updateList, dao.UpdateForm{Column: enum.ColCustomer_contactJsonListStr, Value: string(b)})
	}
	if req.Address != nil {
		b, _ := json.Marshal(req.Address)
		updateList = append(updateList, dao.UpdateForm{Column: enum.ColCustomer_addressJsonStr, Value: string(b)})
	}

	if len(updateList) <= 0 {
		return &model.Result{RespCode: model.RespCodeInvalidReq}, nil
	}

	_, err = customerDAO.UpdateOneByIDWithLock(ctx, customer.ID, customer.Version, updateList)
	if err != nil {
		return nil, fmt.Errorf("update customer by id with lock: %w", err)
	}

	customer, err = customerDAO.GetByID(ctx, req.ID)
	if err != nil {
		return nil, fmt.Errorf("get updated customer: %w", err)
	}

	return &model.Result{RespCode: model.RespCodeSuccess, Data: model.ParseDAOToCustomerResp(customer)}, nil
}
