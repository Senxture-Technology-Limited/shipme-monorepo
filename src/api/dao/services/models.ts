import { DO } from "./dao";

export interface DiscountAssignmentDO extends DO {
  discount_type: string;
  source_id: string;
  source_type: string;
  discount: number;
  target_type: string;
  target_id: string;
  vendor: string;
}

export interface FuelSurchargeDO extends DO {
  date: number;
  percentage: number;
  country_alpha_2: string;
}

export interface RateCardAssignmentDO extends DO {
  source_type: string;
  source_id: string;
  rate_card_collection_id: string;
}

export interface VendorCountryPssDO extends DO {
  country_alpha_2: string;
  vendor: string;
  service: string;
  delivery_type: string;
  pss: number;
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
