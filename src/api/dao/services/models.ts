import { DO } from "./dao";

export interface FuelSurchargeDO extends DO {
  date: number;
  percentage: number;
  country_alpha_2: string;
}
