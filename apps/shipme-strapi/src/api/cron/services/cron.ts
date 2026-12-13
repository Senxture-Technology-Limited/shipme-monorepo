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
        const existingSurcharge = await vendorFuelSurchargeDao.get({
          filter: {
            vendor: surcharge.vendor,
            date: surcharge.date,
            country_alpha_2: surcharge.country_alpha_2,
          },
        });

        if (!existingSurcharge) {
          await vendorFuelSurchargeDao.create({ data: surcharge })
          console.log(prefix + `Added Surcharge ${surcharge.date}: ${surcharge.percentage}`)
          continue;
        }

        if (existingSurcharge.percentage !== surcharge.percentage) {
          await vendorFuelSurchargeDao.updateById({
            id: existingSurcharge.id,
            data: {
              percentage: surcharge.percentage,
            },
          });
          console.log(prefix + `Updated Surcharge ${surcharge.date}: ${existingSurcharge.percentage} -> ${surcharge.percentage}`)
        }
      }
    } catch (error) {
      console.log(prefix + `Error ${vendor} ${error}`)
    }
  }

  console.log(prefix + "Completed")
}