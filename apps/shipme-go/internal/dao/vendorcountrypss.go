package dao

import (
	"context"
	"fmt"
	"shipme-go/internal/constant/enum"
	"shipme-go/internal/util"
)

type VendorCountryPSSDAO interface {
	GetList(ctx context.Context, query VendorCountryPSSQueryForm) ([]VendorCountryPSSDO, error)
	GetListByVersionIDs(ctx context.Context, versionIDList []int) ([]VendorCountryPSSDO, error)
}

type VendorCountryPSSDAOImpl struct {
	conn Connection
}

func NewVendorCountryPSSDAO(conn Connection) VendorCountryPSSDAO {
	return &VendorCountryPSSDAOImpl{conn: conn}
}

type VendorCountryPSSQueryForm struct {
	CountryAlpha2 string      `json:"country_alpha_2,omitempty"`
	Vendor        enum.Vendor `json:"vendor,omitempty"`
	Service       string      `json:"service,omitempty"`
	DeliveryType  string      `json:"delivery_type,omitempty"`
}

func (dao *VendorCountryPSSDAOImpl) GetList(ctx context.Context, query VendorCountryPSSQueryForm) ([]VendorCountryPSSDO, error) {
	pssList := []VendorCountryPSSDO{}
	result := dao.conn.getDb(ctx, &VendorCountryPSSDO{}).Where(util.StructToJsonMap(query)).Find(&pssList)
	if result.Error != nil {
		return nil, fmt.Errorf("db: %w", result.Error)
	}
	return pssList, nil
}

func (dao *VendorCountryPSSDAOImpl) GetListByVersionIDs(ctx context.Context, versionIDList []int) ([]VendorCountryPSSDO, error) {
	pssList := []VendorCountryPSSDO{}
	if len(versionIDList) == 0 {
		return pssList, nil
	}
	result := dao.conn.getDb(ctx, &VendorCountryPSSDO{}).Where("version_id IN ?", versionIDList).Find(&pssList)
	if result.Error != nil {
		return nil, fmt.Errorf("db: %w", result.Error)
	}
	return pssList, nil
}
