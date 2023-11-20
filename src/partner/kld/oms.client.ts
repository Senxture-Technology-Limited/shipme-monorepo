import axios from 'axios';
import { RatingReq } from '../../helpers/request';
import measureUnit from '../../api/measure-unit/services/measure-unit';
const crypto = require('crypto');
const qs = require('qs');
const { v4: uuid } = require('uuid')
const BigNumber = require("bignumber.js")

const RESP_CODE = {
  INVALID_SIGNATURE: 104
}

export default {
  async rating({ credential, req }: { credential: any, req: RatingReq }) {
    let weight = (req.package_list || []).reduce((sum, pkg) => {
      let total = new BigNumber(pkg.weight)
      total = total.multipliedBy(pkg.quantity)
      return sum.plus(total)
    }, new BigNumber(0))
    const is_metric = await measureUnit.isMetric(req?.from?.country_a2)
    if (!is_metric) {
      weight = measureUnit.poundToKg(weight)
    }

    credential = credential?.details || {}
    let body = {
      appid: credential.app_id,
      appSecret: credential.app_secret,
      command: 'getQuotes',
      version: '1.4',
      encrypt_type: 0,
      device_id: strapi.config.get('vendor.kld.oms.device_id', ''),
      isEncoded: false,
      reqUuid: uuid(), // TODO: TBC
      body: JSON.stringify({
        destNo: req.to?.country_a2,
        weight: weight.toNumber(),
      })
    }
    let url = strapi.config.get('vendor.kld.oms.url', '') + "/platformOutsideInterfaces/apis/common/getQuotes/1.0";
    body['sign'] = await this.sign({ body });
    const result = await this.post({ body, url });
    const resp = result?.data || {}
    if (!!resp?.body) resp.body = JSON.parse(resp.body)
    return resp
  },
  async shipping({ credential, req }) {
    let weight = (req.package_list || []).reduce((sum, pkg) => {
      let total = new BigNumber(pkg.weight)
      total = total.multipliedBy(pkg.quantity)
      return sum.plus(total)
    }, new BigNumber(0))
    const is_metric = await measureUnit.isMetric(req?.from?.country_a2)
    if (!is_metric) {
      weight = measureUnit.poundToKg(weight)
    }

    credential = credential?.details || {}
    let body = {
      appid: credential.app_id,
      appSecret: credential.app_secret,
      command: 'singlePushOrder',
      version: '1.4',
      encrypt_type: 0,
      device_id: strapi.config.get('vendor.kld.oms.device_id', ''),
      isEncoded: false,
      reqUuid: "7f68dd41-4536-4612-9adf-a717bcdc55bf",
      // reqUuid: uuid(), // TODO: TBC
      body: JSON.stringify(req)
    }
    let url = strapi.config.get('vendor.kld.oms.url', '') + "/platformOutsideInterfaces/apis/common/singlePushOrder/1.0";
    body['sign'] = await this.sign({ body });
    console.log("OMG req", body)
    const result = await this.post({ body, url });
    const resp = result?.data || {}
    if (!!resp?.body) resp.body = JSON.parse(resp.body)
    console.log("OMG resp", resp)
    return resp
  },

  /* Internal */

  async sign({ body }) {
    let plaintext = `${body.appid}${body.body}${body.command}${body.device_id}${body.encrypt_type}${body.version}${body.appSecret}`
    return crypto.createHash('md5').update(plaintext, 'utf8').digest('hex').substring(8, 24);
  },

  async post({ body, url }) {
    const config = { headers: { "Content-Type": "application/x-www-form-urlencoded" } }
    const data = decodeURIComponent(qs.stringify(body))
    return axios.post(url, data, config)
  },
}