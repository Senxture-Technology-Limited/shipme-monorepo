import axios from 'axios';
import { RatingReq } from '../../helpers/request';
const crypto = require('crypto');
const qs = require('qs');
const { v4: uuid } = require('uuid')

interface Credential {
  app_id: string
  app_secret: string
}

const RESP_CODE = {
  INVALID_SIGNATURE: 104
}

export default {
  async rating({ credential, req }: { credential: Credential, req: RatingReq }) {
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
    let resp = {}
    try {
      resp = JSON.parse(data.body)
    } catch (e) {
      console.error("[Invalid Response From KLD OMS] body not json:", e)
      throw new Error("Invalid Response From KLD OMS")
    }

    if (data.result_code != 0) {
      switch (resp['resultCode']) {
        case RESP_CODE.INVALID_SIGNATURE:
          console.error("[Invalid Response From KLD OMS] Invalid Signature:", body)
          break;
      }
      return
    }

    // TODO: parse result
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