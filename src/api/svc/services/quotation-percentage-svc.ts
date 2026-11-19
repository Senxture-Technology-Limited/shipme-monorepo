import BigNumber from "bignumber.js"
import { CredentialRating } from "../../../helpers/model"

export const RATE_CARD_PRICE_TYPE_PERCENTAGE = "percentage"

export default {
  isPercentageRateCard,
  getRatingTotal,
  applyPercentage,
}

function isPercentageRateCard(rateCardDO: any): boolean {
  return rateCardDO?.price_type === RATE_CARD_PRICE_TYPE_PERCENTAGE
}

function getRatingTotal(credentialRating: CredentialRating): { amount: number, currency: string } | null {
  const total = credentialRating?.rate?.total
  if (total?.negotiatedAmount > 0) return { amount: total.negotiatedAmount, currency: total.negotiatedCurrency }
  if (total?.amount > 0) return { amount: total.amount, currency: total.currency }
  return null
}

function applyPercentage(ratingAmount: number, percentage: number): BigNumber {
  const multiplier = new BigNumber(1).plus(new BigNumber(percentage).dividedBy(100))
  return new BigNumber(ratingAmount).multipliedBy(multiplier).decimalPlaces(2, BigNumber.ROUND_UP)
}
