/* Rating */

export interface RatingReq {
  shipme_acct_no: string
  from: RatingAddressReq
  to: RatingAddressReq
  package_list: RatingPackageReq[]
  vendor: string
  service: string
  signature_type: string
  declared_val: number
  duty_tax_payer: string
  is_direct_delivery_only: boolean
}

export interface RatingAddressReq {
  country_a2: string,
  postal_code: string,
  sp_code: string,
  city: string,
  is_residential?: boolean,
}

export interface RatingPackageReq {
  weight: number,
  length: number,
  width: number,
  height: number,
  quantity: number,
}
