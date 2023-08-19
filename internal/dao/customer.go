package dao

import (
	"context"
	"encoding/json"
	"fmt"
	"shipme-go/internal/constant/enum"
	"time"

	"github.com/google/uuid"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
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
	Version   int        `gorm:"column:version"`    // optimistic lock purpose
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

type CustomerUpdateMap map[enum.CustomerCol]interface{} // TODO: validate value data type matches

/* Table DAO */

type CustomerDAO interface {
	Create(ctx context.Context, create CustomerCreateForm) (*CustomerDO, error)

	Get(ctx context.Context, queryList []QueryForm[enum.CustomerCol], orderByList []OrderByForm) (*CustomerDO, error)
	GetByID(ctx context.Context, id string) (*CustomerDO, error)
	GetByAcctNo(ctx context.Context, acctNo string) (*CustomerDO, error)

	List(ctx context.Context, queryList []QueryForm[enum.CustomerCol], orderByList []OrderByForm, page *PageForm) (list []CustomerDO, total int64, err error)

	Count(ctx context.Context, queryList []QueryForm[enum.CustomerCol]) (total int64, err error)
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

func (dao *CustomerDAOImpl) Get(ctx context.Context, queryList []QueryForm[enum.CustomerCol], orderByList []OrderByForm) (*CustomerDO, error) {
	var (
		customer CustomerDO
		err      error
	)

	result := dao.conn.getDb(ctx, &CustomerDO{})
	if len(queryList) > 0 {
		stmt, args := ParseQueryFormList(queryList)
		result = result.Where(stmt, args)
	}
	for _, orderBy := range orderByList {
		result = result.Order(clause.OrderByColumn{Column: clause.Column{Name: orderBy.Column}, Desc: orderBy.IsDesc})
	}

	err = result.First(&customer).Error
	if err == gorm.ErrRecordNotFound {
		return nil, nil
	} else if err != nil {
		return nil, fmt.Errorf("gorm: %w", err)
	}

	return &customer, nil
}

func (dao *CustomerDAOImpl) GetByID(ctx context.Context, id string) (*CustomerDO, error) {
	return dao.Get(ctx, []QueryForm[enum.CustomerCol]{{Column: enum.CustomerColId, Operator: enum.QueryOperatorTypeEqual, Value: id}}, nil)
}

func (dao *CustomerDAOImpl) GetByAcctNo(ctx context.Context, acctNo string) (*CustomerDO, error) {
	return dao.Get(ctx, []QueryForm[enum.CustomerCol]{{Column: enum.CustomerColAcctNo, Operator: enum.QueryOperatorTypeEqual, Value: acctNo}}, nil)
}

func (dao *CustomerDAOImpl) List(ctx context.Context, query []QueryForm[enum.CustomerCol], orderByList []OrderByForm, page *PageForm) ([]CustomerDO, int64, error) {
	customerList := []CustomerDO{}
	result := dao.conn.getDb(ctx, &CustomerDO{})
	// TODO: apply query form

	total, err := dao.Count(ctx, query)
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

func (dao *CustomerDAOImpl) Count(ctx context.Context, queryList []QueryForm[enum.CustomerCol]) (int64, error) {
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

func (dao *CustomerDAOImpl) Update(ctx context.Context, queryList []QueryForm[enum.CustomerCol], update CustomerUpdateMap) (rowsAffected int64, err error) {
	update[enum.CustomerColVersion] = gorm.Expr("version + ?", 1)
	result := dao.conn.getDb(ctx, &CustomerDO{})
	if len(queryList) > 0 {
		stmt, args := ParseQueryFormList(queryList)
		result = result.Where(stmt, args)
	}
	result = result.Updates(update)
	err = result.Error
	if err == gorm.ErrRecordNotFound {
		return 0, nil
	} else if err != nil {
		return 0, fmt.Errorf("gorm: %w", err)
	}

	return result.RowsAffected, nil
}

func (dao *CustomerDAOImpl) UpdateOne(ctx context.Context, queryList []QueryForm[enum.CustomerCol], update CustomerUpdateMap) (updated *CustomerDO, err error) {
	count, err := dao.Count(ctx, queryList)
	if err != nil {
		return nil, fmt.Errorf("count: %w", err)
	} else if count > 1 {
		return nil, ErrUpdateMultiple
	} else if count <= 0 {
		return nil, ErrUpdateNotFound
	}

	rowsAffected, err := dao.Update(ctx, queryList, update)
	if err != nil {
		return nil, fmt.Errorf("update: %w", err)
	} else if rowsAffected != count {
		return nil, fmt.Errorf("rows affected (%d) != count (%d): %w", rowsAffected, count, ErrUnexpected)
	}

	updated, err = dao.Get(ctx, queryList, nil)
	if err != nil {
		return nil, fmt.Errorf("get updated: %w", err)
	} else if updated == nil {
		return nil, fmt.Errorf("updated not found: %w", ErrUnexpected)
	}

	return updated, nil
}

func (dao *CustomerDAOImpl) UpdateOneByIDWithLock(ctx context.Context, id string, version int64, update CustomerUpdateMap) (updated *CustomerDO, err error) {
	return dao.UpdateOne(ctx, []QueryForm[enum.CustomerCol]{{Column: enum.CustomerColId, Value: version}}, update)
}
