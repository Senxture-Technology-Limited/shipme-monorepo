package enum

import "testing"

func TestDbTypeIsValid(t *testing.T) {
	tests := []struct {
		name   string
		dbType DbType
		want   bool
	}{
		{name: "mysql", dbType: DbTypeMysql, want: true},
		{name: "postgres", dbType: DbTypePostgres, want: true},
		{name: "unknown", dbType: DbType("unknown"), want: false},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			if got := tt.dbType.IsValid(); got != tt.want {
				t.Fatalf("IsValid() = %v, want %v", got, tt.want)
			}
		})
	}
}
