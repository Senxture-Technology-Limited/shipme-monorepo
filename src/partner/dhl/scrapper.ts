import axios from "axios";
import { load } from "cheerio";
import { VendorFuelSurchargeVO } from "../../models/vo";
import { VENDOR } from "../../helpers/constants";
import moment from "moment";
import BigNumber from "bignumber.js";

export default {
  fetchFuelSurchargeList,
}

async function fetchFuelSurchargeList(): Promise<VendorFuelSurchargeVO[]> {
  const url = 'https://mydhl.express.dhl/hk/en/ship/surcharges.html#/fuel_surcharge';
  const response = await axios.get(url);
  const $ = load(response.data);

  const fuelSurchargeList: VendorFuelSurchargeVO[] = [];

  $('#fuel_surcharge tr').each((index, element) => {
    if (index >= 1 && index <= 3) {
      const columns = $(element).find('td');
      const month = $(columns[0]).text().trim();
      const surcharge = $(columns[1]).text().trim();

      const percentage = (new BigNumber(surcharge.replace("%", ""))).dividedBy(new BigNumber(100)).toNumber();
      const date = Number(moment("01 " + month, 'DD MMMM YYYY').format('YYYYMMDD'));

      fuelSurchargeList.push({
        vendor: VENDOR.DHL,
        date: date,
        percentage: percentage,
        country_alpha_2: 'HK',
      });
    }
  });

  return fuelSurchargeList
}