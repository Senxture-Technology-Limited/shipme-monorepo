package enum

type CustomerCol string

var (
	CustomerColId CustomerCol = "id"
	CustomerColAcctNo CustomerCol = "acct_no"
	CustomerColCompany CustomerCol = "company"
	CustomerColRegisteredAt CustomerCol = "registered_at"
	CustomerColManager CustomerCol = "manager"
	CustomerColPaymentTermInDays CustomerCol = "payment_term_in_days"
	CustomerColContactJsonListStr CustomerCol = "contact_json_list_str"
	CustomerColAddressJsonStr CustomerCol = "address_json_str"
	CustomerColStatus CustomerCol = "status"
	CustomerColDiscount CustomerCol = "discount"
	CustomerColRemarks CustomerCol = "remarks"
	CustomerColPaymentSchedule CustomerCol = "payment_schedule"
	CustomerColByAcc CustomerCol = "by_acc"
	CustomerColCreditLimit CustomerCol = "credit_limit"
	CustomerColCreatedAt CustomerCol = "created_at"
	CustomerColUpdatedAt CustomerCol = "updated_at"
	CustomerColDeletedAt CustomerCol = "deleted_at"
	CustomerColVersion CustomerCol = "version"
)

var (
	_CustomerColMap = map[CustomerCol]bool{
		CustomerColId: true,
		CustomerColAcctNo: true,
		CustomerColCompany: true,
		CustomerColRegisteredAt: true,
		CustomerColManager: true,
		CustomerColPaymentTermInDays: true,
		CustomerColContactJsonListStr: true,
		CustomerColAddressJsonStr: true,
		CustomerColStatus: true,
		CustomerColDiscount: true,
		CustomerColRemarks: true,
		CustomerColPaymentSchedule: true,
		CustomerColByAcc: true,
		CustomerColCreditLimit: true,
		CustomerColCreatedAt: true,
		CustomerColUpdatedAt: true,
		CustomerColDeletedAt: true,
		CustomerColVersion: true,
	}
)

func (enum CustomerCol) IsValid() bool {
	return _CustomerColMap[enum]
}
