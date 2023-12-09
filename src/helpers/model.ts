

/* Credential */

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

  channel: any // mainly for KLD, since there are several channels under 1 credential
}

export interface Rating {
  total: RatingAmount
  base?: RatingAmount
  transportation?: Amount
  items?: RatingItem[]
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

/* Tracking */

export interface TrackResult {
  trackNo: string
  status: string
  description: string
  packageCount: number
  activityList: TrackActivity[]
  raw: any // raw result from vendor
}

export interface TrackActivity {
  unixMillis: number
  description: string
  vendorStatus: any
  address: TrackAddress
}

export interface TrackAddress {
  city: string
  spCode: string // State / Province Code
  countryA2: string
}
