import { DAO } from "./dao";
import { ShipmentOrderDetailDO } from "./models";

class ShipmentOrderDetailDAO extends DAO<ShipmentOrderDetailDO> {
  constructor() {
    super("api::shipment-order-detail.shipment-order-detail")
  }
}

export default new ShipmentOrderDetailDAO;