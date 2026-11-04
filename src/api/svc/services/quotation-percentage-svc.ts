import BigNumber from "bignumber.js"
import { ERRORS } from "../../../helpers/constants"
import amount from "../../../helpers/amount"
import { CredentialRating } from "../../../helpers/model"
import discountAssignmentDao from "../../dao/services/discount-assignment-dao"

export const RATE_CARD_PRICE_TYPE_PERCENTAGE = "percentage"
export const QUOTATION_PERCENTAGE_TARGET_TYPE = "quotation"

const RATE_CARD_MISS_MESSAGE_LIST = [
  ERRORS.ORDER_UNSUPPORTED_NO_COLLECTION.message,
  ERRORS.ORDER_UNSUPPORTED_NO_RATECARD.message,
]

export default {
  isPercentageRateCard,
  isRateCardMiss,
  getCustomerQuotationPercentage,
  getRatingTotal,
  findCheapestCredentialRating,
  applyPercentage,
}

function isPercentageRateCard(rateCardDO: any): boolean {
  return rateCardDO?.price_type === RATE_CARD_PRICE_TYPE_PERCENTAGE
}

function isRateCardMiss(err: any): boolean {
  return RATE_CARD_MISS_MESSAGE_LIST.includes(err)
}

// Returns the percentage as a whole number (10 = 10%), or null when not assigned.
async function getCustomerQuotationPercentage(customerNo?: string): Promise<number | null> {
  if (!customerNo?.trim()) return null
  const assignmentDO = await discountAssignmentDao.get({
    filter: {
      source_type: "customer",
      source_id: customerNo.trim(),
      target_type: QUOTATION_PERCENTAGE_TARGET_TYPE,
    },
  })
  if (!assignmentDO) return null
  const percentage = new BigNumber(assignmentDO.discount).multipliedBy(100)
  if (!percentage.isFinite() || percentage.isLessThanOrEqualTo(0)) return null
  return percentage.toNumber()
}

function getRatingTotal(credentialRating: CredentialRating): { amount: number, currency: string } | null {
  const total = credentialRating?.rate?.total
  if (total?.negotiatedAmount > 0) return { amount: total.negotiatedAmount, currency: total.negotiatedCurrency }
  if (total?.amount > 0) return { amount: total.amount, currency: total.currency }
  return null
}

function findCheapestCredentialRating(credentialRatingList: CredentialRating[]): CredentialRating | null {
  const pricedList = (credentialRatingList || []).filter((credentialRating) => !!getRatingTotal(credentialRating))
  if (pricedList.length <= 0) return null
  return pricedList.reduce((prev, curr) => {
    const result = amount.compare({ a: getRatingTotal(prev), b: getRatingTotal(curr) })
    return result == amount.RESULT.GREATER ? curr : prev
  })
}

function applyPercentage(ratingAmount: number, percentage: number): BigNumber {
  const multiplier = new BigNumber(1).plus(new BigNumber(percentage).dividedBy(100))
  return new BigNumber(ratingAmount).multipliedBy(multiplier).decimalPlaces(2, BigNumber.ROUND_UP)
}
