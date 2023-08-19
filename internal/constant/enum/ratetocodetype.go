package enum

type RateToCodeType string

var (
	RateToCodeTypeCountryAlpha2 RateToCodeType = "country_alpha_2"
	RateToCodeTypeZone RateToCodeType = "zone"
)

var (
	_RateToCodeTypeMap = map[RateToCodeType]bool{
		RateToCodeTypeCountryAlpha2: true,
		RateToCodeTypeZone: true,
	}
)

func (enum RateToCodeType) IsValid() bool {
	return _RateToCodeTypeMap[enum]
}
