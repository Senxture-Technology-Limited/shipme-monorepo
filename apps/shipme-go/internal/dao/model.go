package dao

import (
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
	return "vendor_fuel_surcharges"
}

type VendorCountryPSSDO struct {
	ID            string  `gorm:"column:id"`
	CountryAlpha2 string  `gorm:"column:country_alpha_2"`
	Vendor        string  `gorm:"column:vendor"`
	Service       string  `gorm:"column:service"`
	DeliveryType  string  `gorm:"column:delivery_type"`
	PSS           float64 `gorm:"column:pss"`
	VersionID     *int    `gorm:"column:version_id"`

	CreatedAt   *time.Time `gorm:"column:created_at"`
	UpdatedAt   *time.Time `gorm:"column:updated_at"`
	PublishedAt *time.Time `gorm:"column:published_at"`
	CreatedByID *string    `gorm:"column:created_by_id"`
	UpdatedByID *string    `gorm:"column:updated_by_id"`
}

func (do VendorCountryPSSDO) TableName() string {
	return "vendor_country_psses"
}
