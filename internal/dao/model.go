package dao

import (
	"encoding/json"
	"shipme-go/internal/constant"
	"time"
)

type AccountDO struct {
	ID                  int                     `gorm:"id"`
	AcctNo              *string                 `gorm:"acct_no"` // shipme account number
	Username            *string                 `gorm:"username"`
	Email               *string                 `gorm:"email"`
	Provider            *string                 `gorm:"provider"`
	Password            *string                 `gorm:"password"`
	ResetPasswordToken  *string                 `gorm:"reset_password_token"`
	ConfirmationToken   *string                 `gorm:"confirmation_token"`
	Confirmed           *bool                   `gorm:"confirmed"`
	Blocked             *bool                   `gorm:"blocked"`
	CreatedAt           *time.Time              `gorm:"created_at"`
	UpdatedAt           *time.Time              `gorm:"updated_at"`
	CreatedByID         *int                    `gorm:"created_by_id"`
	UpdatedByID         *int                    `gorm:"updated_by_id"`
	UserType            *string                 `gorm:"user_type"`
	Name                *string                 `gorm:"name"`
	UserTier            *string                 `gorm:"user_tier"`
	OrderAutoApprove    *bool                   `gorm:"order_auto_approve"`
	Config              *map[string]interface{} `gorm:"config"`
	ExportToAddressID   *string                 `gorm:"export_to_address_id"`
	ExportFromAddressID *string                 `gorm:"export_from_address_id"`
}

func (do AccountDO) TableName() string {
	return "up_users"
}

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

type UPSFuelSurchargeDO struct {
	ID            string  `gorm:"id"`
	Date          int     `gorm:"date"`
	Percentage    float64 `gorm:"percentage"`
	CountryAlpha2 string  `gorm:"country_alpha_2"`

	CreatedAt   *time.Time `gorm:"created_at"`
	UpdatedAt   *time.Time `gorm:"updated_at"`
	PublishedAt *time.Time `gorm:"published_at"`
	CreatedByID *string    `gorm:"created_by_id"`
	UpdatedByID *string    `gorm:"updated_by_id"`
}

func (do UPSFuelSurchargeDO) TableName() string {
	return "ups_fuel_surcharges"
}

type VendorCountryPSSDO struct {
	ID            string  `gorm:"id"`
	CountryAlpha2 string  `gorm:"country_alpha_2"`
	Vendor        string  `gorm:"vendor"`
	Service       string  `gorm:"service"`
	DeliveryType  string  `gorm:"delivery_type"`
	PSS           float64 `gorm:"pss"`

	CreatedAt   *time.Time `gorm:"created_at"`
	UpdatedAt   *time.Time `gorm:"updated_at"`
	PublishedAt *time.Time `gorm:"published_at"`
	CreatedByID *string    `gorm:"created_by_id"`
	UpdatedByID *string    `gorm:"updated_by_id"`
}

func (do VendorCountryPSSDO) TableName() string {
	return "vendor_country_psses"
}
