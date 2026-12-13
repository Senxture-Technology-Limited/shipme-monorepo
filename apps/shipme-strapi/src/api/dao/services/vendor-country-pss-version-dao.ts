import { DAO } from "./dao";
import { VendorCountryPssVersionDO } from "./models";

class VendorCountryPssVersionDAO extends DAO<VendorCountryPssVersionDO> {
  constructor() {
    super("api::dao.vendor-country-pss-version")
  }
}

export default new VendorCountryPssVersionDAO;
