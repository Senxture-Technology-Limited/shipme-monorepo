import axios from 'axios';
import moment from 'moment';
import { VENDOR } from '../../../helpers/constants';
import { VendorFuelSurchargeVO } from '../../../models/vo';
import BigNumber from 'bignumber.js';
import { HttpsProxyAgent } from 'https-proxy-agent';

export class FedexFuelScrapper {
  async fetchFuelSurchargeList(): Promise<VendorFuelSurchargeVO[]> {
    const proxyAgent = new HttpsProxyAgent({
      host: '38.154.227.167',
      port: 5868,
      auth: 'fapzdozc:3cgryehmdv2d',
    });

    const url = 'https://www.fedex.com/etc/services/dynamic.express_weekly.apac.dd%20MMMM,%20yyyy.en_hk.false.13.jsonp';
    const resp = await axios.get(url, {
      headers: {
        'Accept': 'application/json',
        'Accept-Encoding': 'gzip, deflate, br, zstd',
        'Accept-Language': 'zh-HK,zh;q=0.9,en-HK;q=0.8,en;q=0.7,ja-JP;q=0.6,ja;q=0.5,zh-TW;q=0.4,en-US;q=0.3',
        'Cache-Control': 'max-age=0',
        'Connection': 'keep-alive',
        'User-Agent': 'PostmanRuntime/7.43.2',
      },
      httpsAgent: proxyAgent,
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
