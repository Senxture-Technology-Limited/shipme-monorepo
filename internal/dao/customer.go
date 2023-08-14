package dao

import (
	"context"
	"encoding/json"
	"fmt"
	"shipme-go/internal/constant"
	"time"

	"github.com/google/uuid"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

/* Data Object Model */

type CustomerDO struct {
	ID                 string                  `gorm:"id"`
	AcctNo             string                  `gorm:"acct_no"`
	Company            string                  `gorm:"company"`
	RegisteredAt       time.Time               `gorm:"registered_at"`
	Manager            string                  `gorm:"manager"`              // TODO: consider link with manager's account id
	PaymentTermInDays  int                     `gorm:"payment_term_in_days"` // x days after invoice issued
	ContactJsonListStr string                  `gorm:"contact_json_list_str"`
	AddressJsonStr     string                  `gorm:"address_json_str"`
	Status             constant.CustomerStatus `gorm:"status"`

	// TBC
	Discount string `gorm:"discount"`

	// For remarks purpose
	Remarks         string `gorm:"remarks"`
	PaymentSchedule string `gorm:"payment_schedule"`
	ByAcc           string `gorm:"by_acc"`
	CreditLimit     string `gorm:"credit_limit"`

	CreatedAt time.Time  `gorm:"created_at"`
	UpdatedAt time.Time  `gorm:"updated_at"`
	DeletedAt *time.Time `gorm:"deleted_at"` // soft delete purpose
	Version   int        `gorm:"version"`    // optimistic lock purpose
}

func (do CustomerDO) TableName() string {
	return "customers"
}

type CustomerContactDO struct {
	ContactName string `json:"contact_name"`
	PhoneNo     string `json:"phone_no"`
	Email       string `json:"email"`
}

func (do *CustomerDO) GetContactList() []CustomerContactDO {
	var contactList []CustomerContactDO
	if do.ContactJsonListStr == "" {
		return contactList
	}

	json.Unmarshal([]byte(do.ContactJsonListStr), &contactList)
	return contactList
}

func (do *CustomerDO) GetContactName() string {
	for _, contact := range do.GetContactList() {
		if contact.ContactName != "" {
			return contact.ContactName
		}
	}

	return ""
}

func (do *CustomerDO) SetContactList(contactList []CustomerContactDO) {
	contactJsonListStr, _ := json.Marshal(contactList)
	do.ContactJsonListStr = string(contactJsonListStr)
}

type CustomerAddressDO struct {
	Line1 string `json:"line_1"`
	Line2 string `json:"line_2"`
	Line3 string `json:"line_3"`
}

func (do *CustomerDO) GetAddress() CustomerAddressDO {
	var address CustomerAddressDO
	if do.AddressJsonStr == "" {
		return address
	}

	json.Unmarshal([]byte(do.AddressJsonStr), &address)
	return address
}

func (do *CustomerDO) SetAddress(address CustomerAddressDO) {
	addressJsonStr, _ := json.Marshal(address)
	do.AddressJsonStr = string(addressJsonStr)
}

/* DAO Form Model */

/* Table DAO */

type CustomerDAO interface {
	Create(ctx context.Context, form CustomerCreateForm) (*CustomerDO, error)
	GetByID(ctx context.Context, id string) (*CustomerDO, error)
	GetByAcctNo(ctx context.Context, acctNo string) (*CustomerDO, error)
	List(ctx context.Context, query *CustomerQueryForm, orderByList []OrderByForm, page *PageForm) (list []CustomerDO, total int64, err error)
}

type CustomerDAOImpl struct {
	conn Connection
}

func NewCustomerDAO(conn Connection) CustomerDAO {
	return &CustomerDAOImpl{conn: conn}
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

	result := dao.conn.getDb(ctx, &CustomerDO{}).Create(customerDO)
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
	result := dao.conn.getDb(ctx, &CustomerDO{}).Where("id=?", id).First(&customer)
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
	result := dao.conn.getDb(ctx, &CustomerDO{}).Where("acct_no=?", acctNo).First(&customer)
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
	result := dao.conn.getDb(ctx, &CustomerDO{})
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
	result := dao.conn.getDb(ctx, &CustomerDO{}).Count(&total)
	err := result.Error
	if err == gorm.ErrRecordNotFound {
		return 0, nil
	}
	if err != nil {
		return 0, fmt.Errorf("gorm: %w", err)
	}
	return total, nil
}
