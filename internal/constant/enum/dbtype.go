package enum

type DbType string

var (
	DbTypeMysql    DbType = "mysql"
	DbTypePostgres DbType = "postgres"
)

var (
	_DbTypeMap = map[DbType]bool{
		DbTypeMysql:    true,
		DbTypePostgres: true,
	}
)

func (enum DbType) IsValid() bool {
	return _DbTypeMap[enum]
}
