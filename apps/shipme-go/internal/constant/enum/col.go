package enum

type Col string

var (
	ColCustomer_id Col = "id"
	ColCustomer_acctNo Col = "acct_no"
	ColCustomer_company Col = "company"
	ColCustomer_registeredAt Col = "registered_at"
	ColCustomer_manager Col = "manager"
	ColCustomer_paymentTermInDays Col = "payment_term_in_days"
	ColCustomer_contactJsonListStr Col = "contact_json_list_str"
	ColCustomer_addressJsonStr Col = "address_json_str"
	ColCustomer_status Col = "status"
	ColCustomer_discount Col = "discount"
	ColCustomer_remarks Col = "remarks"
	ColCustomer_paymentSchedule Col = "payment_schedule"
	ColCustomer_byAcc Col = "by_acc"
	ColCustomer_creditLimit Col = "credit_limit"
	ColCustomer_createdAt Col = "created_at"
	ColCustomer_updatedAt Col = "updated_at"
	ColCustomer_deletedAt Col = "deleted_at"
	ColCustomer_version Col = "version"
	ColCommon_version Col = "version"
	ColCommon_createdAt Col = "created_at"
	ColCommon_updatedAt Col = "updated_at"
	ColCommon_deletedAt Col = "deleted_at"
	ColDiscountAssignment_id Col = "id"
	ColDiscountAssignment_vendor Col = "vendor"
	ColDiscountAssignment_sourceId Col = "source_id"
	ColDiscountAssignment_sourceType Col = "source_type"
	ColDiscountAssignment_targetType Col = "target_type"
	ColDiscountAssignment_targetId Col = "target_id"
	ColDiscountAssignment_discountType Col = "discount_type"
	ColDiscountAssignment_discount Col = "discount"
	ColDiscountAssignment_createdAt Col = "created_at"
	ColDiscountAssignment_updatedAt Col = "updated_at"
	ColDiscountAssignment_publishedAt Col = "published_at"
	ColDiscountAssignment_createdById Col = "created_by_id"
	ColDiscountAssignment_updatedById Col = "updated_by_id"
	ColRateCardGroupAssignment_id Col = "id"
	ColRateCardGroupAssignment_sourceType Col = "source_type"
	ColRateCardGroupAssignment_sourceId Col = "source_id"
	ColRateCardGroupAssignment_groupId Col = "group_id"
	ColRateCardGroupAssignment_createdAt Col = "created_at"
	ColRateCardGroupAssignment_updatedAt Col = "updated_at"
	ColRateCardGroupAssignment_publishedAt Col = "published_at"
	ColRateCardGroupAssignment_createdById Col = "created_by_id"
	ColRateCardGroupAssignment_updatedById Col = "updated_by_id"
	ColRateCardGroupMember_id Col = "id"
	ColRateCardGroupMember_groupId Col = "group_id"
	ColRateCardGroupMember_collectionId Col = "collection_id"
	ColRateCardGroupMember_membership Col = "membership"
	ColRateCardGroupMember_createdAt Col = "created_at"
	ColRateCardGroupMember_updatedAt Col = "updated_at"
	ColRateCardGroupMember_publishedAt Col = "published_at"
	ColRateCardGroupMember_createdById Col = "created_by_id"
	ColRateCardGroupMember_updatedById Col = "updated_by_id"
	ColRateCard_id Col = "id"
	ColRateCard_userTier Col = "user_tier"
	ColRateCard_vendorService Col = "vendor_service"
	ColRateCard_weightFrom Col = "weight_from"
	ColRateCard_priceAmt Col = "price_amt"
	ColRateCard_weightUnit Col = "weight_unit"
	ColRateCard_priceCcy Col = "price_ccy"
	ColRateCard_toCode Col = "to_code"
	ColRateCard_toCodeType Col = "to_code_type"
	ColRateCard_vendor Col = "vendor"
	ColRateCard_deliveryType Col = "delivery_type"
	ColRateCard_weightTill Col = "weight_till"
	ColRateCard_collectionId Col = "collection_id"
	ColRateCard_createdAt Col = "created_at"
	ColRateCard_updatedAt Col = "updated_at"
	ColRateCard_publishedAt Col = "published_at"
	ColRateCard_createdById Col = "created_by_id"
	ColRateCard_updatedById Col = "updated_by_id"
	ColRateCardCollection_id Col = "id"
	ColRateCardCollection_collectionId Col = "collection_id"
	ColRateCardCollection_name Col = "name"
	ColRateCardCollection_vendor Col = "vendor"
	ColRateCardCollection_vendorService Col = "vendor_service"
	ColRateCardCollection_deliveryType Col = "delivery_type"
	ColRateCardCollection_public Col = "public"
	ColRateCardCollection_createdAt Col = "created_at"
	ColRateCardCollection_updatedAt Col = "updated_at"
	ColRateCardCollection_publishedAt Col = "published_at"
	ColRateCardCollection_createdById Col = "created_by_id"
	ColRateCardCollection_updatedById Col = "updated_by_id"
	ColShipmentOrder_id Col = "id"
	ColShipmentOrder_trackNo Col = "track_no"
)

var (
	_ColMap = map[Col]bool{
		ColCustomer_id: true,
		ColCustomer_acctNo: true,
		ColCustomer_company: true,
		ColCustomer_registeredAt: true,
		ColCustomer_manager: true,
		ColCustomer_paymentTermInDays: true,
		ColCustomer_contactJsonListStr: true,
		ColCustomer_addressJsonStr: true,
		ColCustomer_status: true,
		ColCustomer_discount: true,
		ColCustomer_remarks: true,
		ColCustomer_paymentSchedule: true,
		ColCustomer_byAcc: true,
		ColCustomer_creditLimit: true,
		ColCustomer_createdAt: true,
		ColCustomer_updatedAt: true,
		ColCustomer_deletedAt: true,
		ColCustomer_version: true,
		ColCommon_version: true,
		ColCommon_createdAt: true,
		ColCommon_updatedAt: true,
		ColCommon_deletedAt: true,
		ColDiscountAssignment_id: true,
		ColDiscountAssignment_vendor: true,
		ColDiscountAssignment_sourceId: true,
		ColDiscountAssignment_sourceType: true,
		ColDiscountAssignment_targetType: true,
		ColDiscountAssignment_targetId: true,
		ColDiscountAssignment_discountType: true,
		ColDiscountAssignment_discount: true,
		ColDiscountAssignment_createdAt: true,
		ColDiscountAssignment_updatedAt: true,
		ColDiscountAssignment_publishedAt: true,
		ColDiscountAssignment_createdById: true,
		ColDiscountAssignment_updatedById: true,
		ColRateCardGroupAssignment_id: true,
		ColRateCardGroupAssignment_sourceType: true,
		ColRateCardGroupAssignment_sourceId: true,
		ColRateCardGroupAssignment_groupId: true,
		ColRateCardGroupAssignment_createdAt: true,
		ColRateCardGroupAssignment_updatedAt: true,
		ColRateCardGroupAssignment_publishedAt: true,
		ColRateCardGroupAssignment_createdById: true,
		ColRateCardGroupAssignment_updatedById: true,
		ColRateCardGroupMember_id: true,
		ColRateCardGroupMember_groupId: true,
		ColRateCardGroupMember_collectionId: true,
		ColRateCardGroupMember_membership: true,
		ColRateCardGroupMember_createdAt: true,
		ColRateCardGroupMember_updatedAt: true,
		ColRateCardGroupMember_publishedAt: true,
		ColRateCardGroupMember_createdById: true,
		ColRateCardGroupMember_updatedById: true,
		ColRateCard_id: true,
		ColRateCard_userTier: true,
		ColRateCard_vendorService: true,
		ColRateCard_weightFrom: true,
		ColRateCard_priceAmt: true,
		ColRateCard_weightUnit: true,
		ColRateCard_priceCcy: true,
		ColRateCard_toCode: true,
		ColRateCard_toCodeType: true,
		ColRateCard_vendor: true,
		ColRateCard_deliveryType: true,
		ColRateCard_weightTill: true,
		ColRateCard_collectionId: true,
		ColRateCard_createdAt: true,
		ColRateCard_updatedAt: true,
		ColRateCard_publishedAt: true,
		ColRateCard_createdById: true,
		ColRateCard_updatedById: true,
		ColRateCardCollection_id: true,
		ColRateCardCollection_collectionId: true,
		ColRateCardCollection_name: true,
		ColRateCardCollection_vendor: true,
		ColRateCardCollection_vendorService: true,
		ColRateCardCollection_deliveryType: true,
		ColRateCardCollection_public: true,
		ColRateCardCollection_createdAt: true,
		ColRateCardCollection_updatedAt: true,
		ColRateCardCollection_publishedAt: true,
		ColRateCardCollection_createdById: true,
		ColRateCardCollection_updatedById: true,
		ColShipmentOrder_id: true,
		ColShipmentOrder_trackNo: true,
	}
)

func (enum Col) IsValid() bool {
	return _ColMap[enum]
}
