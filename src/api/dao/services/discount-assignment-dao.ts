import { DAO } from "./dao";
import { DiscountAssignmentDO } from "./models";

class DiscountAssignmentDAO extends DAO<DiscountAssignmentDO> {
  constructor() {
    super("api::dao.discount-assignment")
  }
}

export default new DiscountAssignmentDAO;