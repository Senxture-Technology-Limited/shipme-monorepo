package dao

import (
	"context"
	"fmt"
	"shipme-go/internal/constant"
	"shipme-go/internal/util"
)

type VendorCountryPSSDAO interface {
	GetList(ctx context.Context, query VendorCountryPSSQueryForm) ([]VendorCountryPSSDO, error)
}

type VendorCountryPSSDAOImpl struct {
	DAOImpl
}

func (dao *DAOImpl) VendorCountryPSSDAO() VendorCountryPSSDAO {
	return &VendorCountryPSSDAOImpl{DAOImpl: *dao}
}

type VendorCountryPSSQueryForm struct {
	CountryAlpha2 string          `json:"country_alpha_2,omitempty"`
	Vendor        constant.Vendor `json:"vendor,omitempty"`
	Service       string          `json:"service,omitempty"`
	DeliveryType  string          `json:"delivery_type,omitempty"`
}

func (dao *VendorCountryPSSDAOImpl) GetList(ctx context.Context, query VendorCountryPSSQueryForm) ([]VendorCountryPSSDO, error) {
	pssList := []VendorCountryPSSDO{}
	result := dao.db.WithContext(ctx).Model(&VendorCountryPSSDO{}).Where(util.StructToJsonMap(query)).Find(&pssList)
	if result.Error != nil {
		return nil, fmt.Errorf("db: %w", result.Error)
	}
	return pssList, nil
}
