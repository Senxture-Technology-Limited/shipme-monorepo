package dao

import (
	"context"
	"errors"
	"fmt"

	_ "github.com/go-sql-driver/mysql"
	"github.com/jmoiron/sqlx"
)

/*
 * Errors
 */

var (
	ErrInvalidDbType = errors.New("invalid db type")
)

/*
 * Enums
 */

type DbType string

var (
	DbTypeMySQL DbType = "mysql"
)

type Config struct {
	DbType   DbType
	DbSource string
}

type Dao interface {
	// UPS Fuel Surcharge
	GetLatestUPSFuelSurcharge(ctx context.Context) (*UPSFuelSurcharge, error)
	GetFuelSurchargeList(ctx context.Context) ([]UPSFuelSurcharge, error)

	// Vendor PSS
	GetVendorCountryPSSList(ctx context.Context, query VendorCountryPSSQuery) ([]VendorCountryPSS, error)
}

type DaoImpl struct {
	db *sqlx.DB
}

func New(config Config) (dao Dao, err error) {
	switch config.DbType {
	case DbTypeMySQL:
		dao, err = SetupMySQL(config)
		if err != nil {
			return nil, fmt.Errorf("setup mysql: %w", err)
		}
	default:
		return nil, ErrInvalidDbType
	}

	return dao, nil
}

func SetupMySQL(config Config) (dao Dao, err error) {
	dataSource := fmt.Sprintf(config.DbSource)
	db, err := sqlx.Open("mysql", dataSource)
	if err != nil {
		return nil, fmt.Errorf("sqlx.Open: %w", err)
	}

	err = db.Ping()
	if err != nil {
		return nil, fmt.Errorf("db.Ping: %w", err)
	}

	return &DaoImpl{db: db}, nil
}
