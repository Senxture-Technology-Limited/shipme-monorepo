package enum

type RateCardCollectionCol string

var (
	RateCardCollectionColId RateCardCollectionCol = "id"
	RateCardCollectionColCollectionId RateCardCollectionCol = "collection_id"
	RateCardCollectionColName RateCardCollectionCol = "name"
	RateCardCollectionColVendor RateCardCollectionCol = "vendor"
	RateCardCollectionColVendorService RateCardCollectionCol = "vendor_service"
	RateCardCollectionColDeliveryType RateCardCollectionCol = "delivery_type"
	RateCardCollectionColCreatedAt RateCardCollectionCol = "created_at"
	RateCardCollectionColUpdatedAt RateCardCollectionCol = "updated_at"
	RateCardCollectionColPublishedAt RateCardCollectionCol = "published_at"
	RateCardCollectionColCreatedById RateCardCollectionCol = "created_by_id"
	RateCardCollectionColUpdatedById RateCardCollectionCol = "updated_by_id"
)

var (
	_RateCardCollectionColMap = map[RateCardCollectionCol]bool{
		RateCardCollectionColId: true,
		RateCardCollectionColCollectionId: true,
		RateCardCollectionColName: true,
		RateCardCollectionColVendor: true,
		RateCardCollectionColVendorService: true,
		RateCardCollectionColDeliveryType: true,
		RateCardCollectionColCreatedAt: true,
		RateCardCollectionColUpdatedAt: true,
		RateCardCollectionColPublishedAt: true,
		RateCardCollectionColCreatedById: true,
		RateCardCollectionColUpdatedById: true,
	}
)

func (enum RateCardCollectionCol) IsValid() bool {
	return _RateCardCollectionColMap[enum]
}
