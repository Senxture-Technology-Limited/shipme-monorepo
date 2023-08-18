package dao

import (
	"encoding/json"
	"shipme-go/internal/constant"
	"time"
)

type AccountDO struct {
	ID                  int                     `gorm:"column:id"`
	AcctNo              *string                 `gorm:"column:acct_no"` // shipme account number
	Username            *string                 `gorm:"column:username"`
	Email               *string                 `gorm:"column:email"`
	Provider            *string                 `gorm:"column:provider"`
	Password            *string                 `gorm:"column:password"`
	ResetPasswordToken  *string                 `gorm:"column:reset_password_token"`
	ConfirmationToken   *string                 `gorm:"column:confirmation_token"`
	Confirmed           *bool                   `gorm:"column:confirmed"`
	Blocked             *bool                   `gorm:"column:blocked"`
	CreatedAt           *time.Time              `gorm:"column:created_at"`
	UpdatedAt           *time.Time              `gorm:"column:updated_at"`
	CreatedByID         *int                    `gorm:"column:created_by_id"`
	UpdatedByID         *int                    `gorm:"column:updated_by_id"`
	UserType            *string                 `gorm:"column:user_type"`
	Name                *string                 `gorm:"column:name"`
	UserTier            *string                 `gorm:"column:user_tier"`
	OrderAutoApprove    *bool                   `gorm:"column:order_auto_approve"`
	Config              *map[string]interface{} `gorm:"column:config"`
	ExportToAddressID   *string                 `gorm:"column:export_to_address_id"`
	ExportFromAddressID *string                 `gorm:"column:export_from_address_id"`
}

func (do AccountDO) TableName() string {
	return "up_users"
}

type CustomerDO struct {
	ID                 string                  `gorm:"column:id"`
	AcctNo             string                  `gorm:"column:acct_no"`
	Company            string                  `gorm:"column:company"`
	RegisteredAt       time.Time               `gorm:"column:registered_at"`
	Manager            string                  `gorm:"column:manager"`              // TODO: consider link with manager's account id
	PaymentTermInDays  int                     `gorm:"column:payment_term_in_days"` // x days after invoice issued
	ContactJsonListStr string                  `gorm:"column:contact_json_list_str"`
	AddressJsonStr     string                  `gorm:"column:address_json_str"`
	Status             constant.CustomerStatus `gorm:"column:status"`

	// TBC
	Discount string `gorm:"discount"`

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

type UPSFuelSurchargeDO struct {
	ID            string  `gorm:"column:id"`
	Date          int     `gorm:"column:date"`
	Percentage    float64 `gorm:"column:percentage"`
	CountryAlpha2 string  `gorm:"column:country_alpha_2"`

	CreatedAt   *time.Time `gorm:"column:created_at"`
	UpdatedAt   *time.Time `gorm:"column:updated_at"`
	PublishedAt *time.Time `gorm:"column:published_at"`
	CreatedByID *string    `gorm:"column:created_by_id"`
	UpdatedByID *string    `gorm:"column:updated_by_id"`
}

func (do UPSFuelSurchargeDO) TableName() string {
	return "ups_fuel_surcharges"
}

type VendorCountryPSSDO struct {
	ID            string  `gorm:"column:id"`
	CountryAlpha2 string  `gorm:"column:country_alpha_2"`
	Vendor        string  `gorm:"column:vendor"`
	Service       string  `gorm:"column:service"`
	DeliveryType  string  `gorm:"column:delivery_type"`
	PSS           float64 `gorm:"column:pss"`

	CreatedAt   *time.Time `gorm:"column:created_at"`
	UpdatedAt   *time.Time `gorm:"column:updated_at"`
	PublishedAt *time.Time `gorm:"column:published_at"`
	CreatedByID *string    `gorm:"column:created_by_id"`
	UpdatedByID *string    `gorm:"column:updated_by_id"`
}

func (do VendorCountryPSSDO) TableName() string {
	return "vendor_country_psses"
}
