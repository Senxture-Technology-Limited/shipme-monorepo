import base64 from '../../helpers/base64';
import { BaseClient, Token, TokenMap, TokenMapWithLock } from '../base.client';

import axios from 'axios';
import crypto from 'crypto';
import moment from "moment";
import qs from 'qs';
import { ERRORS } from '../../helpers/constants';
import { RatingReq } from '../../helpers/request';
import { CredentialRating, ShipmentOrderResult } from '../../helpers/model';
import CredentialDAO from '../../api/dao/services/CredentialDAO';
import { ObjectWithLock } from '../../helpers/lock';

// Reference: https://help.intelink.net.cn/#/help?systemCode=POS.OIS.C
export default () => ({
  shipping,
});

/* Public Methods */

async function shipping({ credential, channel, order }: { credential: any, channel: string, order: any }): Promise<ShipmentOrderResult> {
  const url = _getBaseUrl() + "/ois/order/createOrder";

  // TODO: OMG parse submit order
  const body = {
    "platformType": "ZYXT",
    "businessBigType": 1,
    "packType": "WPX",
    "taxType": 0,
    "isReturnsign": "",
    "referencenoOrigin": "QWE1",
    "cocustomType": "1",
    "referenceno": "TEST20230321x001",
    "refno": "refno0000001",
    "hubInCode": "香港UPS-M7",
    "pcs": 3,
    "weig": 2,
    "goodsType": "PH",
    "codCharge": 9,
    "codChargeCur": "USD",
    "remark": "remark",
    "reName": "AYAO",
    "reCompany": "",
    "reTel": "1234567890",
    "reAddr": "5353 E SLAUSON AVE",
    "reAddr2": "reAddr2",
    "reAddr3": "reAddr3",
    "reCountry": "US",
    "reCountryCode": "US",
    "reState": "NY",
    "reCity": "NEWYORK",
    "reDistrict": "reDistrict",
    "reArea": "reDistrict",
    "reHouseNo": "reHouseNo",
    "reZip": "10010",
    "reEmail": "123@qq.com",
    "decValueCur": "USD",
    "oisInvoices": [{
      "descrName": "中文1",
      "eDescrNamee": "yw1111",
      "qty": 1,
      "price": 3,
      "unit": "PCS",
      "importHsCode": "importHsCode111",
      "hsCode": "hsCode111",
      "origin": "CN",
      "uses": "yongtu",
      "material": "caizhi",
      "brand": "pingpai",
      "sku": "s111111",
      "transactionUrl": "www.baidu.com",
      "remark": "oisInvoices.remark",
      "nWeig": 11,
      "gWeig": "11",
      "unitWeig": 11,
      "include": "baohan",
      "pcs": 1,
      "childJobno": "001",
      "pcslength": 1,
      "pcswidth": 2,
      "pcsheight": 3,
      "pcsActual": 4,
      "pcsgweig": 5
    }, {
      "descrName": "中文1",
      "eDescrNamee": "yw1111",
      "qty": 1,
      "price": 3,
      "unit": "PCS",
      "importHsCode": "importHsCode222",
      "hsCode": "hsCode222",
      "origin": "CN",
      "uses": "yongtu",
      "material": "caizhi",
      "brand": "pingpai",
      "sku": "s111111",
      "transactionUrl": "www.baidu.com",
      "remark": "oisInvoices.remark",
      "nWeig": 11,
      "gWeig": "11",
      "unitWeig": 11,
      "include": "baohan",
      "pcs": 1,
      "childJobno": "001",
      "pcslength": 1,
      "pcswidth": 2,
      "pcsheight": 3,
      "pcsActual": 4,
      "pcsgweig": 5
    }],
    "pieces": [{
      "actual": 11,
      "length": 11,
      "width": 11,
      "height": 11,
      "remark": "pieces.remark"
    }, {
      "actual": 22,
      "length": 22,
      "width": 22,
      "height": 22,
      "remark": "pieces.remark"
    }],
    "taxNoList": [],
    "sdName": "sdName",
    "sdCompany": "sdCompany",
    "sdAddr": "sd123456",
    "sdTel": "sd1234567899",
    "sdCountry": "sdUS",
    "sdState": "sdNY",
    "sdCity": "sdNEWYURK",
    "sdZip": "sd10010",
    "sdEmail": "sd123@QQ.COM",
    "buyerId": "buyerId",
    "sellerNick": "sellerNick",
    "labelUrl": "WWW.BAIDU.COM",
    "insurance": 0,
    "insuranceCur": "USD",
    "ccPayment": "PP",
    "ccCharge": 1,
    "ccChargeCur": "USD",
    "extra1": "",
    "extra2": "",
    "extra3": "extra3",
    "extra4": "extra4",
    "extra5": "extra5"
  }

  const result = await _post({ credential: credential, body: body, url })

  throw new Error("OMG not implemented")
}

/* Internal */

let _baseUrl: string;
function _getBaseUrl() {
  if (!_baseUrl) _baseUrl = strapi.config.get('vendor.kld.ois.url', '')
  return _baseUrl
}

function _getSecretsFromCredential({ credential }) {
  return {
    appKey: credential?.details?.ois?.app_key,
    appSecret: credential?.details?.ois?.app_secret,
  }
}

const _tokenMap = new TokenMapWithLock({
  exchangeTokenFunc: async ({ credential }: { credential: any }): Promise<Token> => {
    console.log("OMG exchanging token", credential.id)
    const url = _getBaseUrl() + "/ois/order/getAuth";
    const { appKey, appSecret } = _getSecretsFromCredential({ credential })
    const headers = { "Content-Type": "application/x-www-form-urlencoded" }
    const body = decodeURIComponent(qs.stringify({ appKey: appKey, appSecret: appSecret }))
    const result = await axios.post(url, body, { headers: headers })

    const resp = result.data?.body
    if (resp?.ack?.toLowerCase() != 'true') {
      console.error("kld ois return invalid ack", result.data)
      throw new Error(ERRORS.OIS_TOKEN_ACK_FALSE.message)
    }

    return { token: resp?.token }
  },
})

async function _sign({ credential, headers, bodyJsonStr }) {
  const nonce = 'slnkda';
  const version = '1.0';
  const now = moment();

  // get cached token (or refresh)
  const token = await _tokenMap.getCachedToken({ credential: credential })

  // compose token
  const ts = now.valueOf();
  const composedToken = '{"nonce":"' + nonce + '","timestamp":' + ts + ',"token":"' + token.token + '"}'
  const sanitizedToken = base64.strToBase64(composedToken)?.replace(/a/g, '-')?.replace(/c/g, '#')?.replace(/x/g, '^')?.replace(/M/g, '$');

  // sign
  const paramsMap = {
    body1: bodyJsonStr,
    nonce: nonce,
    timestamp: ts.toString(),
    token: token.token,
    version: version,
  };
  let pinStr: string = "";
  Object.keys(paramsMap).sort().forEach((key, index) => { pinStr += (index > 0 ? "&" : "") + key + "=" + paramsMap[key]; });
  const plaintext: string = base64.strToBase64(pinStr) + credential.details?.app_secret;
  const sign: string = crypto.createHash('md5').update(plaintext, 'utf8').digest('hex').toUpperCase();

  // update headers
  headers.token = sanitizedToken;
  headers.sign = sign;
  headers.version = version;
}

async function _post({ credential, body, url, isRetry = false }): Promise<any> {
  let headers = { "Content-Type": "application/x-www-form-urlencoded" }
  const bodyJsonStr = JSON.stringify(body)
  await _sign({ credential: credential, headers: headers, bodyJsonStr: bodyJsonStr })

  const config = { headers: headers }
  const data = decodeURIComponent(qs.stringify({ body1: bodyJsonStr }))

  const result = await axios.post(url, data, config)
  const resp = result.data
  if (!isRetry && (resp.result_code == 1004 || resp.result_code == 1005)) {
    // 1004 / 1005: token expired, need to refresh token and retry (only retry 1 time)
    await _tokenMap.refreshToken({ credential: credential })
    return _post({ credential: credential, body: body, url: url, isRetry: true })
  } else if (resp.result_code != 0) {
    // TODO: OMG handle failed request
  }

  return result
}
