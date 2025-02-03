import axios from 'axios';
import { RatingReq } from '../../helpers/request';
import { Channel, CredentialRating } from '../../helpers/model';
import { BaseClient } from '../base.client';
import { ERRORS } from '../../helpers/constants';
import measureUnitSvc from '../../api/svc/services/measure-unit-svc';
import amount from '../../helpers/amount';
const crypto = require('crypto');
const qs = require('qs');
const { v4: uuid } = require('uuid')
const BigNumber = require("bignumber.js")

const RESP_CODE = {
  INVALID_SIGNATURE: 104
}


// Reference: work document
export default () => ({
  listChannel,
  rating,
  shipping,
});

/* Public Method */

async function listChannel({ credential }: { credential: any }): Promise<Channel[]> {
  const url = _getBaseUrl() + "/platformOutsideInterfaces/apis/common/getQuotes/1.0";
  const result = await _post({ credential, command: 'getQuotes', body: { destNo: 'GB', weight: 24 }, url });
  const resp = result?.data || {}
  const rateList = JSON.parse(resp?.body)
  if (resp.result_code != 0) {
    console.error("kld oms list channel, result code != 0, result: ", resp)
    throw new Error(rateList?.message || result?.data?.message)
  }
  return rateList?.map((rate) => {
    return {
      code: rate.transType,
      displayName: rate.transTypeName,
      companyName: rate.companyName,
    }
  })?.filter(channel => !!channel) || []
}

async function rating({ credential, req }: { credential: any, req: RatingReq }): Promise<CredentialRating[]> {
  const isMetric = await measureUnitSvc.isMetric(req.from.country_a2)
  const dimensionDivider = 5000

  // calculate weight and replace package weight by dimension weight if dimension weight is larger
  let weight = (req.package_list || []).reduce((sum, pkg) => {
    let dimensionWeight = new BigNumber(pkg.height).multipliedBy(pkg.width).multipliedBy(pkg.length).dividedBy(dimensionDivider)
    let pkgWeight = new BigNumber(pkg.weight)
    if (!isMetric) {
      dimensionWeight = dimensionWeight.multipliedBy(2.54).multipliedBy(2.54).multipliedBy(2.54)
      pkgWeight = pkgWeight.multipliedBy(0.45359237)
    }
    let total = dimensionWeight.isGreaterThan(pkgWeight) ? dimensionWeight : pkgWeight
    total = total.multipliedBy(pkg.quantity)
    return sum.plus(total)
  }, new BigNumber(0))
  const is_metric = await measureUnitSvc.isMetric(req?.from?.country_a2)
  if (!is_metric) {
    weight = measureUnitSvc.poundToKg(weight)
  }

  // quote rate
  const url = _getBaseUrl() + "/platformOutsideInterfaces/apis/common/getQuotes/1.0";
  const result = await _post({ credential, command: 'getQuotes', body: { weight: weight.toNumber(), destNo: req.to?.country_a2 }, url });
  const resp = result?.data
  if (resp == '') throw new Error(ERRORS.CREDENTIAL_INVALID.message);
  if (resp?.result_code != 0) {
    console.error("kld oms quote, result code != 0, result: ", result)
    throw new Error(JSON.parse(resp?.body)?.message || result?.data?.message)
  }

  const respBody = !!resp?.body ? JSON.parse(resp.body) : {}
  if (!Array.isArray(respBody)) {
    // TODO: handle error
  }
  let channel_list = []
  credential?.details?.channel_list?.forEach((channel) => {
    if (channel.from_country_a2 != req?.from?.country_a2) return
    if (channel.vendor_service != `${req?.vendor};${req?.service}`) return
    channel_list.push(channel.channel)
  })

  return respBody.filter((rate) => {
    return channel_list.includes(rate.transType)
  }).map((rate) => {
    const total = new BigNumber(rate.totalCharge)
    const base = new BigNumber(rate.transportCharge)

    let items = []
    if (!!rate.fuelCharge && rate.fuelCharge > 0) items.push({
      code: null,
      item: "FUEL CHARGE",
      currency: rate.currency,
      amount: rate.fuelCharge,
    })
    if (!!rate.extraCharge && rate.extraCharge > 0) items.push({
      code: null,
      item: "EXTRA CHARGE",
      currency: rate.currency,
      amount: rate.extraCharge,
    })

    return {
      credential: {
        id: credential.id,
        partner: credential.partner,
        partner_version: credential.partner_version,
        display_name: credential.display_name,
        account_no: credential.account_no,
      },
      channel: {
        code: rate.transType,
        displayName: rate.transTypeName,
        companyName: rate.companyName,
      },
      rate: {
        total: {
          currency: rate.currency,
          amount: total,
          negotiatedAmount: total,
          negotiatedCurrency: rate.currency,
          negotiatedAmountInHkd: amount.convert({ amount: new BigNumber(total), fromCurrency: rate.currency, toCurrency: "HKD" }).toNumber(),
        },
        base: {
          currency: rate.currency,
          amount: base,
          negotiatedAmount: base,
          negotiatedCurrency: rate.currency,
        },
        items: items,
      },
      billing: {
        weight: rate.weight,
        weightUnit: "KG",
      },
      rateAmount: total,
      rateCurrency: rate.currency, // TODO: consider import case
      now: new Date(),
    }
  })
}

async function shipping({ credential, req }) {
  let weight = (req.package_list || []).reduce((sum, pkg) => {
    let total = new BigNumber(pkg.weight)
    total = total.multipliedBy(pkg.quantity)
    return sum.plus(total)
  }, new BigNumber(0))
  const is_metric = await measureUnitSvc.isMetric(req?.from?.country_a2)
  if (!is_metric) {
    weight = measureUnitSvc.poundToKg(weight)
  }

  const url = _getBaseUrl() + "/platformOutsideInterfaces/apis/common/singlePushOrder/1.0";
  const result = await _post({ credential, command: 'singlePushOrder', body: req, url });
  const resp = result?.data || {}
  if (!!resp?.body) resp.body = JSON.parse(resp.body)
  return resp
}

/* Internal */

let _baseUrl: string;
function _getBaseUrl() {
  if (!_baseUrl) _baseUrl = strapi.config.get('vendor.kld.oms.url', '')
  return _baseUrl
}

function _getSecretsFromCredential({ credential }) {
  return {
    appId: credential?.details?.oms?.app_id,
    appSecret: credential?.details?.oms?.app_secret
  }
}

async function _sign({ body }) {
  let plaintext = `${body.appid}${body.body}${body.command}${body.device_id}${body.encrypt_type}${body.version}${body.appSecret}`
  return crypto.createHash('md5').update(plaintext, 'utf8').digest('hex').substring(8, 24);
}

async function _post({ credential, command, body, url }) {
  const config = { headers: { "Content-Type": "application/x-www-form-urlencoded" } }

  const { appId, appSecret } = _getSecretsFromCredential({ credential: credential })
  let req = {
    appid: appId,
    appSecret: appSecret,
    command: command,
    version: '1.4',
    encrypt_type: 0,
    device_id: strapi.config.get('vendor.kld.oms.device_id', ''),
    isEncoded: false,
    reqUuid: uuid(), // TODO: TBC
    body: JSON.stringify(body),
  }
  req['sign'] = await _sign({ body: req });

  const data = decodeURIComponent(qs.stringify(req))
  return axios.post(url, data, config)
}

