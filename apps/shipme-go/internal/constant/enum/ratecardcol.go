package enum

type RateCardCol string

var (
	RateCardColId RateCardCol = "id"
	RateCardColUserTier RateCardCol = "user_tier"
	RateCardColVendorService RateCardCol = "vendor_service"
	RateCardColWeightFrom RateCardCol = "weight_from"
	RateCardColPriceAmt RateCardCol = "price_amt"
	RateCardColWeightUnit RateCardCol = "weight_unit"
	RateCardColPriceCcy RateCardCol = "price_ccy"
	RateCardColToCode RateCardCol = "to_code"
	RateCardColToCodeType RateCardCol = "to_code_type"
	RateCardColVendor RateCardCol = "vendor"
	RateCardColDeliveryType RateCardCol = "delivery_type"
	RateCardColWeightTill RateCardCol = "weight_till"
	RateCardColCollectionId RateCardCol = "collection_id"
	RateCardColCreatedAt RateCardCol = "created_at"
	RateCardColUpdatedAt RateCardCol = "updated_at"
	RateCardColPublishedAt RateCardCol = "published_at"
	RateCardColCreatedById RateCardCol = "created_by_id"
	RateCardColUpdatedById RateCardCol = "updated_by_id"
)

var (
	_RateCardColMap = map[RateCardCol]bool{
		RateCardColId: true,
		RateCardColUserTier: true,
		RateCardColVendorService: true,
		RateCardColWeightFrom: true,
		RateCardColPriceAmt: true,
		RateCardColWeightUnit: true,
		RateCardColPriceCcy: true,
		RateCardColToCode: true,
		RateCardColToCodeType: true,
		RateCardColVendor: true,
		RateCardColDeliveryType: true,
		RateCardColWeightTill: true,
		RateCardColCollectionId: true,
		RateCardColCreatedAt: true,
		RateCardColUpdatedAt: true,
		RateCardColPublishedAt: true,
		RateCardColCreatedById: true,
		RateCardColUpdatedById: true,
	}
)

func (enum RateCardCol) IsValid() bool {
	return _RateCardColMap[enum]
}
