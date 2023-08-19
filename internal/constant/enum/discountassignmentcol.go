package enum

type DiscountAssignmentCol string

var (
	DiscountAssignmentColId DiscountAssignmentCol = "id"
	DiscountAssignmentColVendor DiscountAssignmentCol = "vendor"
	DiscountAssignmentColSourceId DiscountAssignmentCol = "source_id"
	DiscountAssignmentColSourceType DiscountAssignmentCol = "source_type"
	DiscountAssignmentColTargetType DiscountAssignmentCol = "target_type"
	DiscountAssignmentColTargetId DiscountAssignmentCol = "target_id"
	DiscountAssignmentColDiscountType DiscountAssignmentCol = "discount_type"
	DiscountAssignmentColDiscount DiscountAssignmentCol = "discount"
	DiscountAssignmentColCreatedAt DiscountAssignmentCol = "created_at"
	DiscountAssignmentColUpdatedAt DiscountAssignmentCol = "updated_at"
	DiscountAssignmentColPublishedAt DiscountAssignmentCol = "published_at"
	DiscountAssignmentColCreatedById DiscountAssignmentCol = "created_by_id"
	DiscountAssignmentColUpdatedById DiscountAssignmentCol = "updated_by_id"
)

var (
	_DiscountAssignmentColMap = map[DiscountAssignmentCol]bool{
		DiscountAssignmentColId: true,
		DiscountAssignmentColVendor: true,
		DiscountAssignmentColSourceId: true,
		DiscountAssignmentColSourceType: true,
		DiscountAssignmentColTargetType: true,
		DiscountAssignmentColTargetId: true,
		DiscountAssignmentColDiscountType: true,
		DiscountAssignmentColDiscount: true,
		DiscountAssignmentColCreatedAt: true,
		DiscountAssignmentColUpdatedAt: true,
		DiscountAssignmentColPublishedAt: true,
		DiscountAssignmentColCreatedById: true,
		DiscountAssignmentColUpdatedById: true,
	}
)

func (enum DiscountAssignmentCol) IsValid() bool {
	return _DiscountAssignmentColMap[enum]
}
