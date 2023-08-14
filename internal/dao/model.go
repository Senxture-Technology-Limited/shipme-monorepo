package dao

import (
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
