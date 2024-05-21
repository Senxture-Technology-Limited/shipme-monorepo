import { DAO } from "./dao";
import { FuelSurchargeDO } from "./models";

class VendorFuelSurchargeDAO extends DAO<FuelSurchargeDO> {
  constructor() {
    super("api::dao.vendor-fuel-surcharge")
  }
}

export default new VendorFuelSurchargeDAO;