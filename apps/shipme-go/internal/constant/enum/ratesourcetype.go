package enum

type RateSourceType string

var (
	RateSourceTypeCustomer RateSourceType = "customer"
)

var (
	_RateSourceTypeMap = map[RateSourceType]bool{
		RateSourceTypeCustomer: true,
	}
)

func (enum RateSourceType) IsValid() bool {
	return _RateSourceTypeMap[enum]
}
