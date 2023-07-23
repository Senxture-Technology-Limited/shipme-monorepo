package dao

import (
	"context"
	"fmt"
	"shipme-go/internal/constant"
	"shipme-go/internal/util"

	"github.com/Masterminds/squirrel"
)

type VendorCountryPSSQuery struct {
	CountryAlpha2 string          `json:"country_alpha_2,omitempty"`
	Vendor        constant.Vendor `json:"vendor,omitempty"`
	Service       string          `json:"service,omitempty"`
	DeliveryType  string          `json:"delivery_type,omitempty"`
}

func (dao *DaoImpl) GetVendorCountryPSSList(
	ctx context.Context,
	query VendorCountryPSSQuery,
) ([]VendorCountryPSS, error) {
	pssList := []VendorCountryPSS{}

	queryStmt, queryArgList, err := squirrel.
		Select("*").
		From(VendorCountryPSS{}.TableName()).
		Where(util.StructToJsonMap(query)).
		ToSql()
	if err != nil {
		return nil, fmt.Errorf("squirrel.ToSql: %w", err)
	}

	err = dao.db.SelectContext(ctx, &pssList, queryStmt, queryArgList...)
	if err != nil {
		return nil, fmt.Errorf("dao.db.Get: %w", err)
	}

	return pssList, nil
}
