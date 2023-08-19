package enum

type QueryOperatorType string

var (
	QueryOperatorTypeEqual QueryOperatorType = "equal"
	QueryOperatorTypeIn QueryOperatorType = "in"
	QueryOperatorTypeLt QueryOperatorType = "lt"
	QueryOperatorTypeLte QueryOperatorType = "lte"
	QueryOperatorTypeGt QueryOperatorType = "gt"
	QueryOperatorTypeGte QueryOperatorType = "gte"
)

var (
	_QueryOperatorTypeMap = map[QueryOperatorType]bool{
		QueryOperatorTypeEqual: true,
		QueryOperatorTypeIn: true,
		QueryOperatorTypeLt: true,
		QueryOperatorTypeLte: true,
		QueryOperatorTypeGt: true,
		QueryOperatorTypeGte: true,
	}
)

func (enum QueryOperatorType) IsValid() bool {
	return _QueryOperatorTypeMap[enum]
}
