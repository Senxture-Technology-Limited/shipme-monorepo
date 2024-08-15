import { DAO } from "./dao";
import { VendorCountryPssDO } from "./models";

class VendorCountryPssDAO extends DAO<VendorCountryPssDO> {
  constructor() {
    super("api::dao.vendor-country-pss")
  }
}

export default new VendorCountryPssDAO;