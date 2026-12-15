/* Rating */

export interface RatingReq {
  shipme_acct_no: string
  order_id?: string
  from: RatingAddressReq
  to: RatingAddressReq
  package_list: RatingPackageReq[]
  vendor: string
  service: string
  signature_type: string
  declared_val: number
  tax_and_duty: any
  is_direct_delivery_only: boolean
  package_type?: string
  invoice: {
    type: string
  };
  additional: {
    is_document?: boolean
    lithium_cells: string
    pi966: {
      is_required: boolean
      packages: number
    }
    pi967: {
      is_required: boolean
      packages: number
    }
  };
  flag?: {
    is_tint_required?: boolean;
    is_service_required?: boolean;
  };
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
