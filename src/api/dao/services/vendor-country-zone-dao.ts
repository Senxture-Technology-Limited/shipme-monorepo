import { DAO } from "./dao";
import { VendorCountryZoneDO } from "./models";

class VendorCountryZoneDAO extends DAO<VendorCountryZoneDO> {
  constructor() {
    super("api::dao.vendor-country-zone")
  }
}

export default new VendorCountryZoneDAO;