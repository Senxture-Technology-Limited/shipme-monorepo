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
}

type CustomerDAOImpl struct {
	DAOImpl
}

func (dao *DAOImpl) CustomerDAO() CustomerDAO {
	return &CustomerDAOImpl{DAOImpl: *dao}
}

type CustomerCreateForm struct {
	AccountID          string
	CustomerNo         string
	Company            string
	RegisteredAt       time.Time
	ManagerAccountID   string
	PaymentTermInDays  int
	ContactJsonListStr string
	AddressJsonStr     string
	Status             constant.CustomerStatus

	// For remarks purpose
	Remarks         string
	PaymentSchedule string
	ByAcc           string
	CreditLimit     string
}

func (dao *CustomerDAOImpl) Create(ctx context.Context, form CustomerCreateForm) (*CustomerDO, error) {
	customerID := uuid.New().String()
	result := dao.db.WithContext(ctx).Model(&CustomerDO{}).Create(CustomerDO{
		ID:                 customerID,
		AccountID:          form.AccountID,
		CustomerNo:         form.CustomerNo,
		Company:            form.Company,
		RegisteredAt:       form.RegisteredAt,
		ManagerAccountID:   form.ManagerAccountID,
		PaymentTermInDays:  form.PaymentTermInDays,
		ContactJsonListStr: form.ContactJsonListStr,
		AddressJsonStr:     form.AddressJsonStr,
		Status:             form.Status,
		Remarks:            form.Remarks,
		PaymentSchedule:    form.PaymentSchedule,
		ByAcc:              form.ByAcc,
		CreditLimit:        form.CreditLimit,
		CreatedAt:          time.Now(),
		UpdatedAt:          time.Now(),
	})
	if err := result.Error; err != nil {
		return nil, fmt.Errorf("gorm create: %w", err)
	}

	customer, err := dao.GetByID(ctx, customerID)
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
	result := dao.db.WithContext(ctx).Model(&CustomerDO{}).First("id=?", id)
	err := result.Error
	if err == gorm.ErrRecordNotFound {
		return nil, nil
	}
	if err != nil {
		return nil, fmt.Errorf("gorm: %w", err)
	}

	return &customer, nil
}
