/* Request */

export interface RatingReq {
  from: RatingAddressReq,
  to: RatingAddressReq,
  package_list: RatingPackageReq[],
  service: string,
  signature_type: string,
  declared_val: number,
  duty_tax_payer: string,
}

export interface RatingAddressReq {
  country_a2: string,
  postal_code: string,
  sp_code: string,
  city: string,
}

export interface RatingPackageReq {
  weight: number,
  length: number,
  width: number,
  height: number,
  quantity: number,
}
