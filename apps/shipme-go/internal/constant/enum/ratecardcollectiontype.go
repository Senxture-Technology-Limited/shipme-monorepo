package enum

type RateCardCollectionType string

var (
	RateCardCollectionTypeTotal   RateCardCollectionType = "total"
	RateCardCollectionTypeFreight RateCardCollectionType = "freight"
)

var (
	_RateCardCollectionTypeMap = map[RateCardCollectionType]bool{
		RateCardCollectionTypeTotal:   true,
		RateCardCollectionTypeFreight: true,
	}
)

func (enum RateCardCollectionType) IsValid() bool {
	return _RateCardCollectionTypeMap[enum]
}
