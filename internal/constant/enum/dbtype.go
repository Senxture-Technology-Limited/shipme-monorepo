package enum

type DbType string

var (
	DbTypeMysql DbType = "mysql"
)

var (
	_DbTypeMap = map[DbType]bool{
		DbTypeMysql: true,
	}
)

func (enum DbType) IsValid() bool {
	return _DbTypeMap[enum]
}
