import { DAO } from "./dao";
import { ShipmentBatchOrderDO } from "./models";

class ShipmentBatchOrderDAO extends DAO<ShipmentBatchOrderDO> {
  constructor() {
    super("api::dao.shipment-batch-order")
  }
}

export default new ShipmentBatchOrderDAO;