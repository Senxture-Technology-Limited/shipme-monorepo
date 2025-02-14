import { DAO } from "./dao";
import { QuotationDO } from "./models";

class QuotationDAO extends DAO<QuotationDO> {
  constructor() {
    super("api::dao.quotation")
  }
}

export default new QuotationDAO;