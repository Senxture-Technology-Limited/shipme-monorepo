package enum

type RateCardAssignmentCol string

var (
	RateCardAssignmentColId RateCardAssignmentCol = "id"
	RateCardAssignmentColSourceType RateCardAssignmentCol = "source_type"
	RateCardAssignmentColSourceId RateCardAssignmentCol = "source_id"
	RateCardAssignmentColRateCardCollectionId RateCardAssignmentCol = "rate_card_collection_id"
	RateCardAssignmentColCreatedAt RateCardAssignmentCol = "created_at"
	RateCardAssignmentColUpdatedAt RateCardAssignmentCol = "updated_at"
	RateCardAssignmentColPublishedAt RateCardAssignmentCol = "published_at"
	RateCardAssignmentColCreatedById RateCardAssignmentCol = "created_by_id"
	RateCardAssignmentColUpdatedById RateCardAssignmentCol = "updated_by_id"
)

var (
	_RateCardAssignmentColMap = map[RateCardAssignmentCol]bool{
		RateCardAssignmentColId: true,
		RateCardAssignmentColSourceType: true,
		RateCardAssignmentColSourceId: true,
		RateCardAssignmentColRateCardCollectionId: true,
		RateCardAssignmentColCreatedAt: true,
		RateCardAssignmentColUpdatedAt: true,
		RateCardAssignmentColPublishedAt: true,
		RateCardAssignmentColCreatedById: true,
		RateCardAssignmentColUpdatedById: true,
	}
)

func (enum RateCardAssignmentCol) IsValid() bool {
	return _RateCardAssignmentColMap[enum]
}
