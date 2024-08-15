import { DAO } from "./dao";
import { ShipmentOrderDO } from "./models";

class ShipmentOrderDAO extends DAO<ShipmentOrderDO> {
  constructor() {
    super("api::dao.shipment-order")
  }
}

export default new ShipmentOrderDAO;