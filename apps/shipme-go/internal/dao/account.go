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
	conn Connection
}

func NewAccountDAO(conn Connection) AccountDAO {
	return &AccountDAOImpl{conn: conn}
}

func (dao *AccountDAOImpl) GetByAcctNo(ctx context.Context, acctNo string) (*AccountDO, error) {
	var account AccountDO
	result := dao.conn.getDb(ctx, &AccountDO{}).First("acct_no=?", acctNo)
	err := result.Error
	if err == gorm.ErrRecordNotFound {
		return nil, nil
	}
	if err != nil {
		return nil, fmt.Errorf("gorm: %w", err)
	}

	return &account, nil
}
