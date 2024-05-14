import { DAO } from "./dao";
import { FuelSurchargeDO } from "./models";

class FuelSurchargeDAO extends DAO<FuelSurchargeDO> {
  constructor() {
    super("api::dao.ups-fuel-surcharge")
  }
}

export default new FuelSurchargeDAO;