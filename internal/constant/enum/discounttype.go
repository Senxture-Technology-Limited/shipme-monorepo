package enum

type DiscountType string

var (
	DiscountTypePercentage DiscountType = "percentage"
	DiscountTypeFixed DiscountType = "fixed"
)

var (
	_DiscountTypeMap = map[DiscountType]bool{
		DiscountTypePercentage: true,
		DiscountTypeFixed: true,
	}
)

func (enum DiscountType) IsValid() bool {
	return _DiscountTypeMap[enum]
}
