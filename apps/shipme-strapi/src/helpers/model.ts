import { TintVO } from "../models/vo"

/* Credential */

export interface CredentialRating {
  credential: Credential,
  channel?: Channel,
  rate: Rating,
  billing: RatingBilling,
  tint?: TintVO,
  now: Date,
  spot_quote?: SpotQuote,
}

export interface SpotQuote {
  quote_id: string
  quote_date?: string
  valid_till?: string
}

export interface Credential {
  id: number
  partner: string
  partner_version: string
  display_name: string
  account_no: string
  details: any
  cache: any
}

export interface Channel {
  code: string
  displayName: string
  companyName: string
}

/* Rating */

export interface Rating {
  total: RatingAmount
  base?: RatingAmount
  items?: RatingItem[]
}

export interface RatingAmount {
  currency: string
  amount: number
  negotiatedAmount: number
  negotiatedCurrency: string
  negotiatedAmountInHkd?: number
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

/* Pickup */

export interface PickupResult {
  prn: string
}

/* Location */

export interface LocationReq {
  street_lines?: string[]
  city?: string
  state_or_province_code?: string
  postal_code?: string
  country_code: string
  residential?: boolean
}

export interface LocationResponse {
  transactionId: string
  output: LocationOutput
}

export interface LocationOutput {
  totalResults: number
  resultsReturned: number
  matchedAddress: MatchedAddress
  matchedAddressGeoCoord: GeoCoordinates
  locationDetailList: LocationResult[]
  lockerAvailabilityCode: number
  lockerAvailabilityMessage: string
}

export interface MatchedAddress {
  city: string
  stateOrProvinceCode: string
  postalCode: string
  countryCode: string
  residential: boolean
}

export interface GeoCoordinates {
  latitude: number
  longitude: number
}

export interface LocationResult {
  distance: Distance
  contactAndAddress: ContactAndAddress
  locationId: string
  storeHours: StoreHours[]
  carrierDetailList: CarrierDetail[]
  geoPositionalCoordinates: GeoCoordinates
  locationType: string
  locationAttributeTypes: string[]
  lockerAvailability: boolean
  packageMaximumLimits?: PackageMaximumLimits
  locationCapabilities?: LocationCapability[]
}

export interface Distance {
  units: string
  value: number
}

export interface ContactAndAddress {
  contact: Contact
  address: Address
  addressAncillaryDetail?: AddressAncillaryDetail
}

export interface Contact {
  companyName?: string
  phoneNumber: string
  emailAddress?: string
  faxNumber?: string
}

export interface Address {
  streetLines: string[]
  city: string
  stateOrProvinceCode: string
  postalCode: string
  countryCode: string
  residential: boolean
}

export interface AddressAncillaryDetail {
  displayName?: string
  locationInCity?: string
  locationInProperty?: string
  building?: string
  suite?: string
}

export interface StoreHours {
  dayOfWeek: string
  operationalHoursType: string
  operationalHours?: OperationalHours
  exceptionalHoursType?: string
  exceptionalHours?: ExceptionalHours[]
}

export interface OperationalHours {
  begins: string
  ends: string
}

export interface ExceptionalHours {
  begins: string
  ends: string
}

export interface CarrierDetail {
  carrierCodeType: string
  latestDropoffDetails: LatestDropoffDetail[]
  serviceCategory?: string
}

export interface LatestDropoffDetail {
  dayOfWeek: string
  operationTime?: string
  exceptionalTime?: string
}

export interface PackageMaximumLimits {
  weight: Weight
  dimensions: Dimension
}

export interface LocationCapability {
  carrierCode: string
  transferOfPossessionType: string
  serviceCategory?: string
  daysOfWeek: string[]
}

/* Shipment Order */

export interface ShipmentOrderResult {
  orderId: string,
  trackNo: string,
  prn?: string, // pickup request number

  billingWeight?: Weight,
  negotiatedCharge?: Amount,

  documentList: ShipmentOrderDocument[],
}

export interface ShipmentOrderDocument {
  type: string,
  format: string,
  url?: string,
  file?: any,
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


/* Common */

export interface Weight {
  value: number
  unit: string
}

export interface Dimension {
  length: number
  width: number
  height: number
  unit: string
}

export interface Amount {
  currency: string
  amount: number
}
