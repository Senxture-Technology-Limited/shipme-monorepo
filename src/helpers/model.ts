

export interface CredentialRating {
  credential: Credential,
  rate: Rating,
  billing: RatingBilling,
  now: Date,
}

export interface Credential {
  id: number
  partner: string
  partner_version: string
  display_name: string
  account_no: string

  channel: string | null // mainly for KLD, since there are several channels under 1 credential
}

export interface Rating {
  total: RatingAmount
  base: RatingAmount
  transportation: Amount
  items: RatingItem[]
}

export interface RatingAmount {
  currency: string | null
  amount: number | null
  negotiatedAmount: number | null
  negotiatedCurrency: string | null
}

export interface Amount {
  currency: string | null
  amount: number | null
}

export interface RatingItem {
  code: string
  item: string
  currency: string
  amount: number
}

export interface RatingBilling {
  weight: number,
  weightUnit: string,
}
