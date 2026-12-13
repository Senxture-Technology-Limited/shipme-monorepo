package dao

import (
	"context"
	"fmt"
	"shipme-go/internal/util"
	"time"
)

type VendorCountryZoneDO struct {
	ID            string `gorm:"column:id"`
	Vendor        string `gorm:"column:vendor"`
	ZoneCode      string `gorm:"column:zone_code"`
	DeliveryType  string `gorm:"column:delivery_type"`
	CountryAlpha2 string `gorm:"column:country_alpha_2"`

	CreatedAt   *time.Time `gorm:"column:created_at"`
	UpdatedAt   *time.Time `gorm:"column:updated_at"`
	PublishedAt *time.Time `gorm:"column:published_at"`
	CreatedByID *string    `gorm:"column:created_by_id"`
	UpdatedByID *string    `gorm:"column:updated_by_id"`
}

func (do VendorCountryZoneDO) TableName() string {
	return "vendor_country_zones"
}

type VendorCountryZoneDAO interface {
	GetList(ctx context.Context, query VendorCountryZoneQueryForm) ([]VendorCountryZoneDO, error)
}

type VendorCountryZoneDAOImpl struct {
	conn Connection
}

func NewVendorCountryZoneDAO(conn Connection) VendorCountryZoneDAO {
	return &VendorCountryZoneDAOImpl{conn: conn}
}

type VendorCountryZoneQueryForm struct {
	Vendor        string `json:"vendor,omitempty"`
	DeliveryType  string `json:"delivery_type,omitempty"`
	CountryAlpha2 string `json:"country_alpha_2,omitempty"`
}

func (dao *VendorCountryZoneDAOImpl) GetList(ctx context.Context, query VendorCountryZoneQueryForm) ([]VendorCountryZoneDO, error) {
	zoneList := []VendorCountryZoneDO{}
	result := dao.conn.getDb(ctx, &VendorCountryZoneDO{}).Where(util.StructToJsonMap(query)).Find(&zoneList)
	if result.Error != nil {
		return nil, fmt.Errorf("db: %w", result.Error)
	}
	return zoneList, nil
}
