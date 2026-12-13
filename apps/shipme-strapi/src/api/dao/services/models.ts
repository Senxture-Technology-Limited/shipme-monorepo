import { DO } from "./dao";

export interface CredentialDO extends DO {
  vendor: string;
  username: string;
  password: string;
  access_key: string;
  display_name: string;
  account_no: string;
  blocked: boolean;
  remarks: string;
  is_public: boolean;
  partner_version: string;
  details: any;
  partner: string;
  vendor_version: string;
  is_without_discount: boolean;
  priority?: number;
}

export interface CredentialAssignmentDO extends DO {
  source_id: string;
  source_type: string;
  credential_id: string;
}

export interface CustomerDO extends DO {
  customer_id: string;
  acct_no: string;
  company: string;
  registered_at: Date;
  manager: string;
  payment_term_in_days: number;
  contact_json_list_str: string;
  address_json_str: string;
  status: string;
  discount:string;
  remarks: string;
  payment_schedule: string;
  by_acc: string;
  credit_limit: string;
}

export interface DiscountAssignmentDO extends DO {
  discount_type: string;
  source_id: string;
  source_type: string;
  discount: number;
  target_type: string;
  target_id: string;
  vendor: string;
}

export interface FileDO {
}

export interface FuelSurchargeDO extends DO {
  date: number;
  percentage: number;
  country_alpha_2: string;
}

export interface QuotationHistoryDO extends DO {
  customer_no: string;
  request: any;
  result: any;
  credential_rating: any;
}

export interface ShipmentBatchOrderDO extends DO {
  user_id: string;
  meta: {
    shipment_order_id_list: string[];
  };
}

export interface ShipmentOrderDO extends DO {
  batch_id: number;
  order_id: string;
  user_id: string;
  shipme_acct_no: string;

  shipper_country_a2: string;
  shipper_addr: string;
  shipper_name: string;
  shipper_company_name: string;
  shipper_phone_no: string;
  shipper_email: string;
  shipper_postcode: string;
  shipper_spcode: string;
  shipper_city: string;
  shipper_street: string;
  shipper_addr_2: string;
  shipper_phone_country_code: string;
  shipper_is_residential: boolean;

  receiver_country_a2: string;
  receiver_addr: string;
  receiver_street: string;
  receiver_city: string;
  receiver_postcode: string;
  receiver_name: string;
  receiver_company_name: string;
  receiver_phone_no: string;
  receiver_email: string;
  receiver_spcode: string;
  receiver_addr_2: string;
  receiver_phone_country_code: string;
  receiver_is_residential: boolean;

  packages: any;

  vendor: string;
  service: string;
  spec_good_desc: string;
  hs_code: string;
  declared_val_amt: number;
  declared_val_ccy: string;
  ioss_no: string;
  tnd_pay_by: string;
  tax_and_duty: any;
  signature_type: string;
  is_direct_delivery_only: boolean;
  shipper_ref_no: string;
  status: string;
  remarks: string;
  available_pick_up_at: Date;
  price_amt: number;
  total_weight: number;
  credential_rating: any;
  
  review_result: string;
  review_reason: string;
  billing_weight: number;
  quotation_amt: number;
  quotation_ccy: string;
  quotation_percentage: number;
  invoice: any;
  pickup: any;
  tnd_pay_by_acct: string;
  price_ccy: string;
  revenue_in_price_ccy: number;
  
  tracking_status: string;
  tracking_latest_desc: string;
  to_track_at: number;
  track_no: string;
  track_count: number;
  prn: string;
  document_list: any[];
  display_err: any;
  additional: any;
}

export interface ShipmentOrderDetailDO extends DO {
  order_id: string;
  vendor_req: any;
  vendor_resp: any;
  vendor_err: any;
  pickup_req: any;
  pickup_resp: any;
  pickup_err: any;
  invoice_req: any;
  invoice_resp: any;
  invoice_err: any;
  invoice_linkage_req: any;
  invoice_linkage_resp: any;
  invoice_linkage_err: any;
  tracking: any;
  tracking_warning: any;
  tax_and_duty: any;
}

export interface UserDO extends DO {
  username: string;
  email: string;
  provider: string;
  confirmed: boolean;
  blocked: boolean;
  role: any;
  created_at: Date;
  updated_at: Date;
  resetPasswordToken: string;
  resetPasswordTokenExpires: Date;
}

export interface VendorCountryPssDO extends DO {
  country_alpha_2: string;
  vendor: string;
  service: string;
  delivery_type: string;
  pss: number;
  version_id: number;
}

export interface VendorCountryPssVersionDO extends DO {
  vendor: string;
  service: string;
  delivery_type: string;
  version: number;
  effective_at: string; // YYYY-MM-DD, effective from 00:00 in PSS_TIMEZONE
  remarks: string;
  country_count: number;
  uploaded_by: string;
  cancelled_at: Date;
  cancelled_by: string;
}

export interface VendorCountryZoneDO extends DO {
  vendor: string;
  zone_code: string;
  delivery_type: string;
  country_alpha_2: string;
}

export interface VendorFuelSurchargeDO extends DO {
  vendor: string;
  date: number;
  percentage: number;
  country_alpha_2: string;
}
