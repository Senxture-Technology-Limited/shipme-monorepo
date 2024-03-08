import base64 from '../../helpers/base64';
import { BaseClient, Token, TokenMap, TokenMapWithLock } from '../base.client';

import axios from 'axios';
import crypto from 'crypto';
import moment from "moment";
import qs from 'qs';
import { ERRORS, ORDER_STATUS, PARTNER, PARTNER_VERSION, SOURCE_TYPE, TND_PAY_BY, TRACKING_STATUS, VENDOR } from '../../helpers/constants';
import { Channel, ShipmentOrderDocument, ShipmentOrderResult } from '../../helpers/model';
import { SERVICE_PACKAGE } from '../ups/ups';
import BigNumber from 'bignumber.js';
import PartnerRequestResponseDAO from '../../api/dao/services/PartnerRequestResponseDAO';
import uploader from '../../helpers/uploader';
import ShipmentOrderDAO from '../../api/dao/services/ShipmentOrderDAO';
import downloader from '../../helpers/downloader';

// Reference: https://help.intelink.net.cn/#/help?systemCode=POS.OIS.C
export default () => ({
  shipping,

  listOptions,
});

/* Public Methods */

async function shipping({ credential, channel, order }: { credential: any, channel: Channel, order: any }): Promise<ShipmentOrderResult> {
  const url = _getBaseUrl() + "/ois/order/createOrder";

  let shipper_phone_extension = order.shipper_phone_country_code || ""
  let receiver_phone_extension = order.receiver_phone_country_code || ""

  const shipFromAddress = [order.shipper_addr, order.shipper_addr_2, order.shipper_street].filter(line => line).join(", ")
  const shipToAddress = [order.receiver_addr, order.receiver_addr_2, order.receiver_street].filter(line => line).join(", ")
  const refNo = (order.shipme_acct_no || "") + " - " + order.billing_weight;

  let packageCode = SERVICE_PACKAGE.has(order.service) ? SERVICE_PACKAGE.get(order.service) : "02"; // default 02 package
  switch (packageCode) {
    case "02":
      packageCode = "PAK"
      break
    case "30":
      packageCode = "WPX"
      break
  }
  if (order.is_document) packageCode = "DOC"

  let packageList = []
  let quantity = new BigNumber(0)
  let weight = new BigNumber(0)
  order?.packages?.forEach((pkg) => {
    for (let i = 0; i < pkg.quantity; i++) {
      packageList.push({
        "actual": pkg.weight,
        "length": pkg.length,
        "width": pkg.width,
        "height": pkg.height,
      })
      quantity = quantity.plus(1)
      weight = weight.plus(pkg.weight)
    }
  })

  let oisInvoiceList = []
  if (order.invoice?.type == "required" || order.vendor == VENDOR.DHL) {
    order.invoice?.products?.forEach((product) => {
      oisInvoiceList.push({
        descrName: product.desc,
        eDescrNamee: product.desc,
        qty: product.no_of_unit,
        price: product.unit_value,
        unit: product.unit_measurement,
        importHsCode: product.hs_code,
        hsCode: product.hs_code,
        origin: product.origin_country_a2,
        uses: order.invoice?.export_reason,
      })
    })
  }

  let body = {
    platformType: "ZYXT", // default platform
    packageType: packageCode,
    isReturnsign: "", // default N, N_不退回，Y_退回 
    referenceno: refNo,
    referenceno2: order.shipper_ref_no,
    refno: refNo,
    hubInCode: channel?.code,
    pcs: quantity.toNumber(),
    weig: weight.toNumber(),
    goodsType: "普货", // TODO: TBC
    remark: "remark", // TODO: OMG mark remark
    reName: order.receiver_name,
    reCompany: order.receiver_company_name,
    reTel: receiver_phone_extension + order.receiver_phone_no,
    reAddr: shipToAddress,
    reCountry: order.receiver_country_a2,
    reCountryCode: order.receiver_country_a2,
    reState: order.receiver_spcode,
    reCity: order.receiver_city || order.receiver_country_a2,
    reZip: order.receiver_postcode,
    reEmail: order.receiver_email,
    sdName: order.shipper_name,
    sdCompany: order.shipper_company_name || channel?.companyName,
    sdAddr: shipFromAddress,
    sdTel: shipper_phone_extension + order.shipper_phone_no,
    sdCountry: order.shipper_country_a2,
    sdState: order.shipper_spcode,
    sdCity: order.shipper_city || order.shipper_country_a2,
    sdZip: order.shipper_postcode,
    sdEmail: order.shipper_email,
    decValueCur: "HKD",
    pieces: packageList,
    contents: order.spec_good_desc,
    ccPayment: "PP", // PP_寄付/CC_到付/TP_第三方付
    cctaxPayment: "PP" // PP_寄付/CC_到付/TP_第三方付
  }

  // handle commercial invoice
  if (!!oisInvoiceList && oisInvoiceList.length > 0) body["oisInvoices"] = oisInvoiceList

  // handle tax and duty
  let tnd_pay_by = order.tax_and_duty?.pay_by?.trim()
  let tnd_pay_by_acct = order.tax_and_duty?.pay_by_acct?.trim()
  const isPayByConsignee = tnd_pay_by == TND_PAY_BY.CONSIGNEE
  const isPayByThirdParty = tnd_pay_by == TND_PAY_BY.THIRD_PARTY
  const isTndPayByAcctExists = !!tnd_pay_by_acct && tnd_pay_by_acct != ""
  if (isPayByConsignee) {
    body.cctaxPayment = "CC"
    if (isTndPayByAcctExists) body["cctaxAccountNo"] = tnd_pay_by_acct
  } else if (isPayByThirdParty) {
    body.cctaxPayment = "TP"
    body["cctaxAccountNo"] = tnd_pay_by_acct
    body["threecctaxcompany"] = order.tax_and_duty?.third_party_company
    body["threecctaxcountrycode"] = order.tax_and_duty?.third_party_country_a2
    body["threecctaxzip"] = order.tax_and_duty?.third_party_postcode
  }

  const bodyStr = JSON.stringify(body)

  // Send request to partner
  let partnerRequestResponseDO = await PartnerRequestResponseDAO.create({
    partner: PARTNER.KLD,
    partner_version: PARTNER_VERSION.KLD.V1,
    url: url,
    request: body,
    response: null,
    source_type: SOURCE_TYPE.ORDER,
    source_id: order.order_id,
  })

  const result = await _post({ credential: credential, bodyStr: bodyStr, url: url })
  const resp = result.data
  partnerRequestResponseDO = await PartnerRequestResponseDAO.updateById({
    id: partnerRequestResponseDO.id, params: {
      response: {
        status: result?.status,
        headers: result?.headers,
        data: result?.data,
      }
    }
  })

  // handle error case
  if (resp.result_code != 0) {
    await ShipmentOrderDAO.updateById({ id: order.id, params: { status: ORDER_STATUS.PENDING_SUBMIT, display_err: { order: resp?.message } } })
    throw resp?.message
  }

  // handle & parse response
  const kldRespBody = partnerRequestResponseDO.response?.data?.body || {}
  const trackNo = kldRespBody?.airwayBillNumber

  // TODO: should download and save those pdf instead
  let documentList: ShipmentOrderDocument[] = []
  if (!!kldRespBody.copyLabel && kldRespBody.copyLabel.length >= 1) {
    documentList.push({ type: 'copy', format: 'pdf', url: kldRespBody.copyLabel[0] })
  }
  if (!!kldRespBody.mergeLabelUrl) {
    documentList.push({ type: 'label', format: 'pdf', url: kldRespBody.mergeLabelUrl })
  } else if (!!kldRespBody.labelUrl) {
    documentList.push({ type: 'label', format: 'pdf', url: kldRespBody.labelUrl })
  }
  if (!!kldRespBody.invoiceUrl) {
    documentList.push({ type: 'invoice', format: 'pdf', url: kldRespBody.invoiceUrl })
  }
  if (documentList.length > 0) {
    documentList = await Promise.all(documentList?.map(async (document): Promise<ShipmentOrderDocument> => {
      const tempPath = await downloader.downloadPdf(document.url)
      const uploadedFile = await uploader.upload(tempPath, "upload")
      return {
        type: document.type?.toLowerCase(),
        format: document.format?.toLowerCase(),
        file: uploadedFile,
      }
    }))
  }

  return {
    orderId: order.order_id,
    trackNo: trackNo,
    documentList: documentList,
  }
}

async function listOptions({ credential, tableNameList }: { credential: any, tableNameList: string[] }) {
  const url = _getBaseUrl() + "/ois/order/getOptionsList";
  const bodyStr = JSON.stringify(tableNameList);
  const result = await _post({ credential: credential, bodyStr: bodyStr, url: url })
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

    return { token: resp?.token, expiredAt: moment().add(5, "minutes") }
  },
})

async function _sign({ credential, headers, bodyStr }: { credential: any, headers: any, bodyStr: string }) {
  const nonce = 'slnkda';
  const version = '1.0';
  const now = moment();

  // get cached token (or refresh)
  const token = await _tokenMap.getTokenWithLock({ credential: credential })

  // compose token
  const ts = now.valueOf();
  const composedToken = '{"nonce":"' + nonce + '","timestamp":' + ts + ',"token":"' + token.token + '"}'
  const sanitizedToken = base64.strToBase64(composedToken)?.replace(/a/g, '-')?.replace(/c/g, '#')?.replace(/x/g, '^')?.replace(/M/g, '$');

  // sign
  const paramsMap = {
    body1: bodyStr,
    nonce: nonce,
    timestamp: ts.toString(),
    token: token.token,
    version: version,
  };
  let pinStr: string = "";
  Object.keys(paramsMap).sort().forEach((key, index) => { pinStr += (index > 0 ? "&" : "") + key + "=" + paramsMap[key]; });
  const plaintext: string = base64.strToBase64(pinStr) + credential.details?.ois?.app_secret;
  const sign: string = crypto.createHash('md5').update(plaintext, 'utf8').digest('hex').toUpperCase();

  // update headers
  headers.token = sanitizedToken;
  headers.sign = sign;
  headers.version = version;
}

async function _post({ credential, bodyStr, url, isRetry = false }: { credential: any, bodyStr: string, url: string, isRetry?: boolean }): Promise<any> {
  let headers = { "Content-Type": "application/x-www-form-urlencoded" }
  await _sign({ credential: credential, headers: headers, bodyStr: bodyStr })

  const config = { headers: headers }
  const data = decodeURIComponent(qs.stringify({ body1: bodyStr }))

  const result = await axios.post(url, data, config).catch(e => e.response)
  const resp = result.data
  if (!isRetry && (resp.result_code == 1004 || resp.result_code == 1005)) {
    // 1004 / 1005: token expired, need to refresh token and retry (only retry 1 time)
    await _tokenMap.refreshTokenWithLock({ credential: credential })
    return _post({ credential: credential, bodyStr: bodyStr, url: url, isRetry: true })
  }
  // TODO: consider error case, currently handled by caller

  return result
}
