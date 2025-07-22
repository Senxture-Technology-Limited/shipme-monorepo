import { DAO } from "./dao";
import { CustomerDO } from "./models";

class CustomerDAO extends DAO<CustomerDO> {
  constructor() {
    super("api::dao.customer")
  }
}

export default new CustomerDAO;