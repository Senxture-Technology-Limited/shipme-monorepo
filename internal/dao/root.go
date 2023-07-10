package dao

import "errors"

type Dao interface {
	// UPS Fuel Surcharge
	GetLatestUPSFuelSurcharge() (*UPSFuelSurcharge, error)
}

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
