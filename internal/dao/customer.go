package dao

import (
	"context"
	"fmt"
	"shipme-go/internal/constant"
	"time"

	"github.com/google/uuid"
	"gorm.io/gorm"
)

type CustomerDAO interface {
	Create(ctx context.Context, form CustomerCreateForm) (*CustomerDO, error)
	GetByID(ctx context.Context, id string) (*CustomerDO, error)
	GetByAcctNo(ctx context.Context, acctNo string) (*CustomerDO, error)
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
