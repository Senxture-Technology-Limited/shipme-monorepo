package enum

type DiscountTargetType string

var (
	DiscountTargetTypePss DiscountTargetType = "pss"
)

var (
	_DiscountTargetTypeMap = map[DiscountTargetType]bool{
		DiscountTargetTypePss: true,
	}
)

func (enum DiscountTargetType) IsValid() bool {
	return _DiscountTargetTypeMap[enum]
}
