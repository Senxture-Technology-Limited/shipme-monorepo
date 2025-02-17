import { DAO } from "./dao";
import { QuotationHistoryDO } from "./models";

class QuotationHistoryDAO extends DAO<QuotationHistoryDO> {
  constructor() {
    super("api::dao.quotation-history")
  }
}

export default new QuotationHistoryDAO;