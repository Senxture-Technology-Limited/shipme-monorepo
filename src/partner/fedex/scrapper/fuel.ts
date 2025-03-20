import axios from 'axios';
import moment from 'moment';
import { VENDOR } from '../../../helpers/constants';
import { VendorFuelSurchargeVO } from '../../../models/vo';
import BigNumber from 'bignumber.js';

export class FedexFuelScrapper {
  async fetchFuelSurchargeList(): Promise<VendorFuelSurchargeVO[]> {
    const url = 'https://www.fedex.com/etc/services/dynamic.express_weekly.apac.dd%20MMMM,%20yyyy.en_hk.false.13.jsonp';
    const resp = await axios.get(url, {
      headers: {
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8,application/signed-exchange;v=b3;q=0.7',
        'Accept-Encoding': 'gzip, deflate, br, zstd',
        'Accept-Language': 'zh-HK,zh;q=0.9,en-HK;q=0.8,en;q=0.7,ja-JP;q=0.6,ja;q=0.5,zh-TW;q=0.4,en-US;q=0.3',
        'Cache-Control': 'max-age=0',
        'Connection': 'keep-alive',
        'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/134.0.0.0 Safari/537.36',
      },
    })
    console.log("OMG 1", resp.data)
    console.log("OMG 2", resp.headers)
    console.log("OMG 3", resp.status)
    const fuelSurchargeList: VendorFuelSurchargeVO[] = [];
    (resp.data?.data || []).forEach(item => {
      const percentage = (new BigNumber(item.surcharge.replaceAll("%", ""))).dividedBy(new BigNumber(100)).toNumber();
      const date = Number(moment(item.week.split(" - ")[0], 'DD MMM, YYYY').format('YYYYMMDD'));

      fuelSurchargeList.push({
        vendor: VENDOR.FEDEX,
        date: date,
        percentage: percentage,
        country_alpha_2: 'HK'
      })
    })
    return fuelSurchargeList;
  }
}
