import { DO } from "./dao";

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