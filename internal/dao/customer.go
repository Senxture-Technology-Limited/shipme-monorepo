package dao

import (
	"context"
	"encoding/json"
	"fmt"
	"shipme-go/internal/constant/enum"
	"time"

	"github.com/google/uuid"
	"gorm.io/gorm"
)

/* Data Object Model */

type CustomerDO struct {
	ID                 string              `gorm:"column:id"`
	AcctNo             string              `gorm:"column:acct_no"`
	Company            string              `gorm:"column:company"`
	RegisteredAt       time.Time           `gorm:"column:registered_at"`
	Manager            string              `gorm:"column:manager"`              // TODO: consider link with manager's account id
	PaymentTermInDays  int                 `gorm:"column:payment_term_in_days"` // x days after invoice issued
	ContactJsonListStr string              `gorm:"column:contact_json_list_str"`
	AddressJsonStr     string              `gorm:"column:address_json_str"`
	Status             enum.CustomerStatus `gorm:"column:status"`

	// TBC
	Discount string `gorm:"column:discount"`

	// For remarks purpose
	Remarks         string `gorm:"column:remarks"`
	PaymentSchedule string `gorm:"column:payment_schedule"`
	ByAcc           string `gorm:"column:by_acc"`
	CreditLimit     string `gorm:"column:credit_limit"`

	CreatedAt time.Time  `gorm:"column:created_at"`
	UpdatedAt time.Time  `gorm:"column:updated_at"`
	DeletedAt *time.Time `gorm:"column:deleted_at"` // soft delete purpose
	Version   int64      `gorm:"column:version"`    // optimistic lock purpose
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

type CustomerCreateForm struct {
	AcctNo            string
	Company           string
	RegisteredAt      time.Time
	Manager           string
	PaymentTermInDays int
	ContactList       []CustomerContactDO
	Address           CustomerAddressDO
	Status            enum.CustomerStatus
	Discount          string

	// For remarks purpose
	Remarks         string
	PaymentSchedule string
	ByAcc           string
	CreditLimit     string
}

/* Table DAO */

type CustomerDAO interface {
	Create(ctx context.Context, create CustomerCreateForm) (*CustomerDO, error)

	Get(ctx context.Context, queryList []QueryForm, orderByList []OrderByForm) (*CustomerDO, error)
	GetByID(ctx context.Context, id string) (*CustomerDO, error)
	GetByAcctNo(ctx context.Context, acctNo string) (*CustomerDO, error)

	List(ctx context.Context, queryList []QueryForm, orderByList []OrderByForm, page *PageForm) (list []CustomerDO, total int64, err error)

	Count(ctx context.Context, queryList []QueryForm) (total int64, err error)

	Update(ctx context.Context, queryList []QueryForm, updateList []UpdateForm) (rowsAffected int64, err error)
	UpdateOne(ctx context.Context, queryList []QueryForm, updateList []UpdateForm) (rowsAffected int64, err error)
	UpdateOneByIDWithLock(ctx context.Context, id string, version int64, updateList []UpdateForm) (rowsAffected int64, err error)
}

type CustomerDAOImpl struct {
	conn Connection
}

func NewCustomerDAO(conn Connection) CustomerDAO {
	return &CustomerDAOImpl{conn: conn}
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

func (dao *CustomerDAOImpl) Get(ctx context.Context, queryList []QueryForm, orderByList []OrderByForm) (*CustomerDO, error) {
	return get[CustomerDO](dao.conn, &CustomerDO{}, ctx, queryList, orderByList)
}

func (dao *CustomerDAOImpl) GetByID(ctx context.Context, id string) (*CustomerDO, error) {
	return dao.Get(ctx, []QueryForm{{Column: enum.ColCustomer_id, Operator: enum.QueryOperatorTypeEqual, Value: id}}, nil)
}

func (dao *CustomerDAOImpl) GetByAcctNo(ctx context.Context, acctNo string) (*CustomerDO, error) {
	return dao.Get(ctx, []QueryForm{{Column: enum.ColCustomer_acctNo, Operator: enum.QueryOperatorTypeEqual, Value: acctNo}}, nil)
}

func (dao *CustomerDAOImpl) List(ctx context.Context, queryList []QueryForm, orderByList []OrderByForm, page *PageForm) ([]CustomerDO, int64, error) {
	return list[CustomerDO](dao.conn, &CustomerDO{}, ctx, queryList, orderByList, page)
}

func (dao *CustomerDAOImpl) Count(ctx context.Context, queryList []QueryForm) (int64, error) {
	return count(dao.conn, &CustomerDO{}, ctx, queryList)
}

func (dao *CustomerDAOImpl) Update(ctx context.Context, queryList []QueryForm, updateList []UpdateForm) (rowsAffected int64, err error) {
	updateList = append(updateList, UpdateForm{Column: enum.ColCustomer_version, Value: gorm.Expr("version + ?", 1)})
	return update(dao.conn, &CustomerDO{}, ctx, queryList, updateList)
}

func (dao *CustomerDAOImpl) UpdateOne(ctx context.Context, queryList []QueryForm, updateList []UpdateForm) (rowsAffected int64, err error) {
	updateList = append(updateList, UpdateForm{Column: enum.ColCustomer_version, Value: gorm.Expr("version + ?", 1)})
	return updateOne[CustomerDO](dao.conn, &CustomerDO{}, ctx, queryList, updateList)
}

func (dao *CustomerDAOImpl) UpdateOneByIDWithLock(ctx context.Context, id string, version int64, updateList []UpdateForm) (rowsAffected int64, err error) {
	return dao.UpdateOne(ctx, []QueryForm{
		{Column: enum.ColCustomer_id, Operator: enum.QueryOperatorTypeEqual, Value: id},
		{Column: enum.ColCustomer_version, Operator: enum.QueryOperatorTypeEqual, Value: version},
	}, updateList)
}
