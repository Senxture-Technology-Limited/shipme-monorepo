import { VENDOR } from "../../../helpers/constants";
import { getVendor } from "../../../partner/partner";
import vendorFuelSurchargeDao from "../../dao/services/vendor-fuel-surcharge-dao";

export default {
  fetchFuelSurchargeList,
}

async function fetchFuelSurchargeList() {
  const prefix = "[CRON JOB] Fetch Fuel Surcharge -- "

  // Sleep random 1 - 300 seconds
  const sleepTime = Math.floor(Math.random() * 299000) + 1000;
  console.log(prefix + `Sleep for ${sleepTime} milliseconds`)
  await new Promise(resolve => setTimeout(resolve, sleepTime));

  for (const vendor of Object.values(VENDOR)) {
    console.log(prefix + "Start " + vendor)

    const latestSurcharge = await vendorFuelSurchargeDao.get({ filter: { vendor: vendor }, orderByList: [{ column: 'date', order: 'desc' }] })
    const fuelSurchargeList = await getVendor(vendor).fetchFuelSurchargeList();
    for (const surcharge of fuelSurchargeList) {
      if (!!latestSurcharge && surcharge.date <= latestSurcharge.date) continue;
      await vendorFuelSurchargeDao.create({ data: surcharge })
      console.log(prefix + `Added Surcharge ${surcharge.date}: ${surcharge.percentage}`)
    }
  }

  console.log(prefix + "Completed")
}