package dao

import "errors"

/*
 * Errors
 */

var (
	ErrInvalidDbType   = errors.New("invalid db type")
	ErrInvalidDbTx     = errors.New("invalid db transaction")
	ErrCreationFailure = errors.New("creation failure")
)
