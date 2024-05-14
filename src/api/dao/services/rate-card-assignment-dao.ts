import { DAO } from "./dao";
import { RateCardAssignmentDO } from "./models";

class RateCardAssignmentDAO extends DAO<RateCardAssignmentDO> {
  constructor() {
    super("api::dao.rate-card-assignment")
  }
}

export default new RateCardAssignmentDAO;