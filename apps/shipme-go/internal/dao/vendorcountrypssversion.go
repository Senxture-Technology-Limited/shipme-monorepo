package dao

import (
	"context"
	"fmt"
	"time"
)

// Date is a SQL DATE as YYYY-MM-DD, whichever driver type (time.Time, []byte or string) it arrives as.
type Date string

func (d *Date) Scan(value any) error {
	switch v := value.(type) {
	case nil:
		*d = ""
	case time.Time:
		*d = Date(v.Format("2006-01-02"))
	case []byte:
		*d = Date(firstN(string(v), 10))
	case string:
		*d = Date(firstN(v, 10))
	default:
		return fmt.Errorf("scan date: unsupported type %T", value)
	}
	return nil
}

func firstN(s string, n int) string {
	if len(s) > n {
		return s[:n]
	}
	return s
}

// VendorCountryPSSVersionDO is one uploaded PSS sheet of a (vendor, service, delivery type).
// It takes effect at 00:00 UTC+8 on EffectiveAt.
type VendorCountryPSSVersionDO struct {
	ID           int        `gorm:"column:id"`
	Vendor       string     `gorm:"column:vendor"`
	Service      string     `gorm:"column:service"`
	DeliveryType string     `gorm:"column:delivery_type"`
	Version      int        `gorm:"column:version"`
	EffectiveAt  Date       `gorm:"column:effective_at"`
	CancelledAt  *time.Time `gorm:"column:cancelled_at"`

	CreatedAt *time.Time `gorm:"column:created_at"`
	UpdatedAt *time.Time `gorm:"column:updated_at"`
}

func (do VendorCountryPSSVersionDO) TableName() string {
	return "vendor_country_pss_versions"
}

type VendorCountryPSSVersionDAO interface {
	ListNotCancelled(ctx context.Context) ([]VendorCountryPSSVersionDO, error)
}

type VendorCountryPSSVersionDAOImpl struct {
	conn Connection
}

func NewVendorCountryPSSVersionDAO(conn Connection) VendorCountryPSSVersionDAO {
	return &VendorCountryPSSVersionDAOImpl{conn: conn}
}

func (dao *VendorCountryPSSVersionDAOImpl) ListNotCancelled(ctx context.Context) ([]VendorCountryPSSVersionDO, error) {
	versionList := []VendorCountryPSSVersionDO{}
	result := dao.conn.getDb(ctx, &VendorCountryPSSVersionDO{}).Where("cancelled_at IS NULL").Find(&versionList)
	if result.Error != nil {
		return nil, fmt.Errorf("db: %w", result.Error)
	}
	return versionList, nil
}
