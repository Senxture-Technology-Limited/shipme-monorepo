package enum

type DiscountSourceType string

var (
	DiscountSourceTypeCustomer DiscountSourceType = "customer"
)

var (
	_DiscountSourceTypeMap = map[DiscountSourceType]bool{
		DiscountSourceTypeCustomer: true,
	}
)

func (enum DiscountSourceType) IsValid() bool {
	return _DiscountSourceTypeMap[enum]
}
