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
