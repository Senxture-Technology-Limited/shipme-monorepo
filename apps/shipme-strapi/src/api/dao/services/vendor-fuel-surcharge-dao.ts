import { DAO } from "./dao";
import { VendorFuelSurchargeDO } from "./models";

class VendorFuelSurchargeDAO extends DAO<VendorFuelSurchargeDO> {
  constructor() {
    super("api::dao.vendor-fuel-surcharge")
  }
}

export default new VendorFuelSurchargeDAO;