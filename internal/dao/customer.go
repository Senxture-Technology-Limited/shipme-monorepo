package dao

import (
	"context"
	"fmt"
	"shipme-go/internal/constant"
	"time"

	"github.com/google/uuid"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

type CustomerDAO interface {
	Create(ctx context.Context, form CustomerCreateForm) (*CustomerDO, error)
	GetByID(ctx context.Context, id string) (*CustomerDO, error)
	GetByAcctNo(ctx context.Context, acctNo string) (*CustomerDO, error)
	List(ctx context.Context, query *CustomerQueryForm, orderByList []OrderByForm, page *PageForm) (list []CustomerDO, total int64, err error)
}

type CustomerDAOImpl struct {
	DAOImpl
}

func (dao *DAOImpl) CustomerDAO() CustomerDAO {
	return &CustomerDAOImpl{DAOImpl: *dao}
}

type CustomerCreateForm struct {
	AcctNo            string
	Company           string
	RegisteredAt      time.Time
	Manager           string
	PaymentTermInDays int
	ContactList       []CustomerContactDO
	Address           CustomerAddressDO
	Status            constant.CustomerStatus
	Discount          string

	// For remarks purpose
	Remarks         string
	PaymentSchedule string
	ByAcc           string
	CreditLimit     string
}

func (dao *CustomerDAOImpl) Create(ctx context.Context, form CustomerCreateForm) (*CustomerDO, error) {
	customerDO := CustomerDO{
		ID:                uuid.New().String(),
		AcctNo:            form.AcctNo,
		Company:           form.Company,
		RegisteredAt:      form.RegisteredAt,
		Manager:           form.Manager,
		PaymentTermInDays: form.PaymentTermInDays,
		Status:            form.Status,
		Discount:          form.Discount,
		Remarks:           form.Remarks,
		PaymentSchedule:   form.PaymentSchedule,
		ByAcc:             form.ByAcc,
		CreditLimit:       form.CreditLimit,
		CreatedAt:         time.Now(),
		UpdatedAt:         time.Now(),
	}
	customerDO.SetContactList(form.ContactList)
	customerDO.SetAddress(form.Address)

	result := dao.db.WithContext(ctx).Model(&CustomerDO{}).Create(customerDO)
	if err := result.Error; err != nil {
		return nil, fmt.Errorf("gorm create: %w", err)
	}

	customer, err := dao.GetByID(ctx, customerDO.ID)
	if err != nil {
		return nil, fmt.Errorf("dao.GetByID: %w", err)
	}
	if customer == nil {
		return nil, fmt.Errorf("created customer not found: %w", ErrCreationFailure)
	}

	return customer, err
}

func (dao *CustomerDAOImpl) GetByID(ctx context.Context, id string) (*CustomerDO, error) {
	var customer CustomerDO
	result := dao.db.WithContext(ctx).Model(&CustomerDO{}).Where("id=?", id).First(&customer)
	err := result.Error
	if err == gorm.ErrRecordNotFound {
		return nil, nil
	}
	if err != nil {
		return nil, fmt.Errorf("gorm: %w", err)
	}

	return &customer, nil
}

func (dao *CustomerDAOImpl) GetByAcctNo(ctx context.Context, acctNo string) (*CustomerDO, error) {
	var customer CustomerDO
	result := dao.db.WithContext(ctx).Model(&CustomerDO{}).Where("acct_no=?", acctNo).First(&customer)
	err := result.Error
	if err == gorm.ErrRecordNotFound {
		return nil, nil
	}
	if err != nil {
		return nil, fmt.Errorf("gorm: %w", err)
	}

	return &customer, nil
}

type CustomerQueryForm struct {
}

func (dao *CustomerDAOImpl) List(ctx context.Context, form *CustomerQueryForm, orderByList []OrderByForm, page *PageForm) ([]CustomerDO, int64, error) {
	customerList := []CustomerDO{}
	result := dao.db.WithContext(ctx).Model(&CustomerDO{})
	// TODO: apply query form

	total, err := dao.Count(ctx, form)
	if err != nil {
		return nil, 0, fmt.Errorf("count: %w", err)
	}

	for _, orderBy := range orderByList {
		result = result.Order(clause.OrderByColumn{Column: clause.Column{Name: orderBy.Column}, Desc: orderBy.IsDesc})
	}

	if page != nil {
		result = result.Limit(page.Size).Offset(page.GetOffset())
	}

	result = result.Find(&customerList)
	err = result.Error
	if err == gorm.ErrRecordNotFound {
		return nil, total, nil
	}
	if err != nil {
		return nil, total, fmt.Errorf("gorm: %w", err)
	}

	return customerList, total, nil
}

func (dao *CustomerDAOImpl) Count(ctx context.Context, form *CustomerQueryForm) (int64, error) {
	var total int64
	result := dao.db.WithContext(ctx).Model(&CustomerDO{}).Count(&total)
	err := result.Error
	if err == gorm.ErrRecordNotFound {
		return 0, nil
	}
	if err != nil {
		return 0, fmt.Errorf("gorm: %w", err)
	}
	return total, nil
}
