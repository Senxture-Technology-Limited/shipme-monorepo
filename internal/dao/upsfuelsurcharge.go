package dao

import (
	"context"
	"fmt"
)

func (dao *DaoImpl) GetLatestUPSFuelSurcharge(ctx context.Context) (*UPSFuelSurcharge, error) {
	surcharge := UPSFuelSurcharge{}

	err := dao.db.GetContext(ctx, &surcharge, fmt.Sprintf(
		"SELECT * FROM %s ORDER BY date DESC LIMIT 1",
		surcharge.TableName(),
	))
	if err != nil {
		return nil, fmt.Errorf("dao.db.Get: %w", err)
	}

	return &surcharge, nil
}

func (dao *DaoImpl) GetFuelSurchargeList(ctx context.Context) ([]UPSFuelSurcharge, error) {
	surchargeList := []UPSFuelSurcharge{}

	query := fmt.Sprintf("SELECT * FROM %s ORDER BY date DESC", (&UPSFuelSurcharge{}).TableName())
	err := dao.db.SelectContext(ctx, &surchargeList, query)
	if err != nil {
		return nil, fmt.Errorf("dao.db.QueryContext: %w", err)
	}

	return surchargeList, nil
}
