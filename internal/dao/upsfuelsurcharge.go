package dao

import (
	"fmt"
	"strings"
)

func (dao *DaoImpl) GetLatestUPSFuelSurcharge() (surcharge *UPSFuelSurcharge, err error) {
	surcharge = &UPSFuelSurcharge{}

	err = dao.db.Get(surcharge, fmt.Sprintf(
		"SELECT %s FROM %s ORDER BY date DESC LIMIT 1",
		strings.Join(surcharge.FullFieldList(), ", "), surcharge.TableName(),
	))
	if err != nil {
		return nil, fmt.Errorf("dao.db.Get: %w", err)
	}

	return surcharge, nil
}
