package dao

import (
	"context"
	"fmt"

	"gorm.io/gorm"
)

type AccountDAO interface {
	GetByAcctNo(ctx context.Context, acctNo string) (*AccountDO, error)
}

type AccountDAOImpl struct {
	DAOImpl
}

func (dao *DAOImpl) AccountDAO() AccountDAO {
	return &AccountDAOImpl{DAOImpl: *dao}
}

func (dao *AccountDAOImpl) GetByAcctNo(ctx context.Context, acctNo string) (*AccountDO, error) {
	var account AccountDO
	result := dao.db.WithContext(ctx).Model(&AccountDO{}).First("acct_no=?", acctNo)
	err := result.Error
	if err == gorm.ErrRecordNotFound {
		return nil, nil
	}
	if err != nil {
		return nil, fmt.Errorf("gorm: %w", err)
	}

	return &account, nil
}
