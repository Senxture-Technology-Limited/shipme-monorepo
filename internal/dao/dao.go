package dao

import (
	"fmt"
	"shipme-go/internal/constant"

	"gorm.io/driver/mysql"
	"gorm.io/gorm"
)

type DAO interface {
	BeginTx() (DAO, error)
	CommitTx() error
	RollbackTx() error

	AccountDAO() AccountDAO
	CustomerDAO() CustomerDAO
	UPSFuelSurchargeDAO() UPSFuelSurchargeDAO
	VendorCountryPSSDAO() VendorCountryPSSDAO
}

type Config struct {
	DbType   constant.DbType
	DbSource string
}

type DAOImpl struct {
	db   *gorm.DB
	isTx bool
}

func New(config Config) (dao DAO, err error) {
	switch config.DbType {
	case constant.DbTypeMySQL:
		dao, err = SetupMySQL(config)
		if err != nil {
			return nil, fmt.Errorf("setup mysql: %w", err)
		}
	default:
		return nil, ErrInvalidDbType
	}

	return dao, nil
}

func SetupMySQL(config Config) (dao DAO, err error) {
	dataSource := fmt.Sprintf(config.DbSource)
	db, err := gorm.Open(mysql.Open(dataSource), &gorm.Config{})
	if err != nil {
		return nil, fmt.Errorf("sqlx.Open: %w", err)
	}

	sqlDB, err := db.DB()
	if err != nil {
		return nil, fmt.Errorf("db.DB: %w", err)
	}
	err = sqlDB.Ping()
	if err != nil {
		return nil, fmt.Errorf("db.DB.Ping: %w", err)
	}

	return &DAOImpl{db: db}, nil
}

func (dao *DAOImpl) Copy() *DAOImpl {
	return &DAOImpl{db: dao.db}
}

func (dao *DAOImpl) BeginTx() (DAO, error) {
	tx := dao.Copy()
	tx.db = dao.db.Begin()
	if err := tx.db.Error; err != nil {
		return nil, fmt.Errorf("gorm begin: %w", err)
	}
	tx.isTx = true
	return tx, nil
}

func (dao *DAOImpl) CommitTx() error {
	if !dao.isTx {
		return fmt.Errorf("commit non-transaction dao: %w", ErrInvalidDbTx)
	}

	result := dao.db.Commit()
	if err := result.Error; err != nil {
		return fmt.Errorf("gorm commit: %w", err)
	}

	return nil
}

func (dao *DAOImpl) RollbackTx() error {
	if !dao.isTx {
		return fmt.Errorf("rollback non-transaction dao: %w", ErrInvalidDbTx)
	}

	result := dao.db.Rollback()
	if err := result.Error; err != nil {
		return fmt.Errorf("gorm rollback: %w", err)
	}

	return nil
}

type PageForm struct {
	Page int
	Size int
}

func (form *PageForm) GetOffset() int {
	return (form.Page - 1) * form.Size
}

type OrderByForm struct {
	Column string
	IsDesc bool
}
