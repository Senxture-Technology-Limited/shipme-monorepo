import { VENDOR } from "../../../helpers/constants";
import { getVendor } from "../../../partner/partner";
import vendorFuelSurchargeDao from "../../dao/services/vendor-fuel-surcharge-dao";

export default {
  fetchFuelSurchargeList,
}

async function fetchFuelSurchargeList() {
  const prefix = "[CRON JOB] Fetch Fuel Surcharge -- "

  for (const vendor of Object.values(VENDOR)) {
    console.log(prefix + "Start " + vendor)
    try {
      const latestSurcharge = await vendorFuelSurchargeDao.get({ filter: { vendor: vendor }, orderByList: [{ column: 'date', order: 'desc' }] })
      console.log(prefix + `Latest Surcharge ${latestSurcharge?.date}`)
      const fuelSurchargeList = await getVendor(vendor).fetchFuelSurchargeList();
      console.log(prefix + `Fuel Surcharge List ${fuelSurchargeList.length}`)
      for (const surcharge of fuelSurchargeList) {
        if (!!latestSurcharge && surcharge.date <= latestSurcharge.date) continue;
        await vendorFuelSurchargeDao.create({ data: surcharge })
        console.log(prefix + `Added Surcharge ${surcharge.date}: ${surcharge.percentage}`)
      }
    } catch (error) {
      console.log(prefix + `Error ${vendor} ${error}`)
    }
  }

  console.log(prefix + "Completed")
}