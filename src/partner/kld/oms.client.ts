import axios from 'axios';
import { RatingReq } from '../../helpers/request';
import measureUnit from '../../api/measure-unit/services/measure-unit';
const crypto = require('crypto');
const qs = require('qs');
const { v4: uuid } = require('uuid')
const BigNumber = require("bignumber.js")

interface Credential {
  app_id: string
  app_secret: string
}

const RESP_CODE = {
  INVALID_SIGNATURE: 104
}

export default {
  async rating({ credential, req }: { credential: Credential, req: RatingReq }) {
    let weight = (req.package_list || []).reduce((sum, pkg) => {
      let total = new BigNumber(pkg.weight)
      total = total.multipliedBy(pkg.quantity)
      return sum.plus(total)
    }, new BigNumber(0))
    const is_metric = await measureUnit.isMetric(req?.from?.country_a2)
    if (!is_metric) {
      weight = measureUnit.poundToKg(weight)
    }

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
    if (result?.status != 200) {
      console.error("[Invalid Response From KLD OMS] status != 200:", result?.status, body, url)
      throw new Error("Invalid Response From KLD OMS")
    }

    const data = result?.data || {}
    switch (data.result_code) {
      case RESP_CODE.INVALID_SIGNATURE:
        console.error("[Invalid Response From KLD OMS] Invalid Signature:", body)
        break;
    }

    // TODO: parse result
    return JSON.parse(data.body)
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

    let body = {
      appid: credential.app_id,
      appSecret: credential.app_secret,
      command: 'getQuotes',
      version: '1.4',
      encrypt_type: 0,
      device_id: strapi.config.get('vendor.kld.oms.device_id', ''),
      isEncoded: false,
      reqUuid: uuid(), // TODO: TBC
      body: JSON.stringify(req)
    }
    let url = strapi.config.get('vendor.kld.oms.url', '') + "/platformOutsideInterfaces/apis/common/getQuotes/1.0";
    body['sign'] = await this.sign({ body });
    const result = await this.post({ body, url });
    if (result?.status != 200) {
      console.error("[Invalid Response From KLD OMS] status != 200:", result?.status, body, url)
      throw new Error("Invalid Response From KLD OMS")
    }

    const data = result?.data || {}
    switch (data.result_code) {
      case RESP_CODE.INVALID_SIGNATURE:
        console.error("[Invalid Response From KLD OMS] Invalid Signature:", body)
        break;
    }

    // TODO: parse result
    return JSON.parse(data.body)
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