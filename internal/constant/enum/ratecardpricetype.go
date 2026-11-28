package enum

type RateCardPriceType string

var (
	RateCardPriceTypePercentage RateCardPriceType = "percentage"
)

var (
	_RateCardPriceTypeMap = map[RateCardPriceType]bool{
		RateCardPriceTypePercentage: true,
	}
)

func (enum RateCardPriceType) IsValid() bool {
	return _RateCardPriceTypeMap[enum]
}
