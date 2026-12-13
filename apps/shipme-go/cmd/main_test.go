package main

import (
	"shipme-go/internal/constant/enum"
	"testing"
)

func TestGetDbTypeUsesConnectionSpecificValue(t *testing.T) {
	t.Setenv("SHIPME_DB_TYPE", "mysql")
	t.Setenv("SHIPME_STRAPI_DB_TYPE", "postgres")

	if got := getDbType("SHIPME_STRAPI_DB_TYPE"); got != enum.DbTypePostgres {
		t.Fatalf("getDbType() = %q, want %q", got, enum.DbTypePostgres)
	}
}

func TestGetDbTypeFallsBackToLegacyValue(t *testing.T) {
	t.Setenv("SHIPME_DB_TYPE", "mysql")
	t.Setenv("SHIPME_GO_DB_TYPE", "")

	if got := getDbType("SHIPME_GO_DB_TYPE"); got != enum.DbTypeMysql {
		t.Fatalf("getDbType() = %q, want %q", got, enum.DbTypeMysql)
	}
}
