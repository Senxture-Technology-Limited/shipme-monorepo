package dao

import "errors"

/*
 * Errors
 */

var (
	// Common
	ErrInvalidDbType = errors.New("invalid db type")
	ErrInvalidDbTx   = errors.New("invalid db transaction")
	ErrUnexpected    = errors.New("unexpected error")

	// Create
	ErrCreationFailure = errors.New("creation failure")

	// Update
	ErrUpdateMultiple = errors.New("update multiple records")
	ErrUpdateNotFound = errors.New("update record not found")
)
