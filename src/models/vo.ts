/* View Objects */

import moment from "moment";

export interface AddressSpCityVO {
  sp_code: string,
  city: string,
}

export interface ServiceQuotationVO {
  service: VendorServiceVO;
  weight: {
    billable: number;
    actual: number;
    dimension: number;
  };
  price: number;
  breakdown: {
    base: number;
    pss: number;
    fuel: number;
    service_list: ServiceChargeVO[];
  };
  unit: {
    weight: string;
    currency: string;
  };
  additional: {
    tax_and_duty: { type: string };
    from_country_a2: string;
    to_country_a2: string;
    zone: string;
    delivery_type: string;
    collection_type: "total" | "freight";
  };
  tint: TintVO;
}

export interface ServiceChargeVO {
  code?: string;
  name: string;
  price: number;
  currency: string;
}

export interface TintVO {
  daysFrom: number;
  daysTo: number;
  date: string; // yyyymmdd
  expiredAt?: moment.Moment;
}

export interface VendorFuelSurchargeVO {
  vendor: string;
  date: number;
  percentage: number;
  country_alpha_2: string;
}

export interface VendorRatingVO {
  service_list: ServiceChargeVO[];
  tint: TintVO;
  billable_weight?: number;
}

export interface VendorServiceVO {
  vendor: string;
  service: string;
}
