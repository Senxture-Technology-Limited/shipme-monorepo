import axios from 'axios';
import moment from 'moment';
import qs from 'qs';
import PartnerRequestResponseDAO from '../../../api/dao/services/PartnerRequestResponseDAO';
import { PARTNER, PARTNER_VERSION } from '../../../helpers/constants';

export interface FedexCredential {
  key: string,
  acctNo: string,
  clientId: string,
  clientSecret: string,
  isTest: boolean,
  company: string,
}

export function getFedexCredential(credential: any, isTest: boolean): FedexCredential {
  const details = credential.details
  let c = !!isTest ? {
    key: `test_${credential.id}`,
    acctNo: details.test_account_no,
    clientId: details.test_client_id,
    clientSecret: details.test_client_secret,
  } : {
    key: credential.id,
    acctNo: credential.account_no,
    clientId: details.client_id,
    clientSecret: details.client_secret,
  }

  return {
    ...c,
    isTest: isTest,
    company: details.display_name,
  }
}

export class FedexV1BaseClient {
  baseUrl: string;
  testBaseUrl: string;

  constructor() {
    this.baseUrl = strapi.config.get("vendor.fedex.base_url")
    this.testBaseUrl = strapi.config.get("vendor.fedex.test_base_url")
  }

  async get(params: { credential: FedexCredential, path: string }) {
    const { credential, path } = params
    const token = await this.getJWTToken(credential)

    // set content-type header and data as json in args parameter
    const config = {
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${token}`,
        "transId": `${Date.now()}`, // TODO : TBC, An identifier unique to the request.
        "transactionSrc": `${Date.now()}`, // TODO : TBC, Identifies the client/source application that is calling
      }
    }

    const url = `${this.getBaseUrl(credential.isTest)}${path}`
    return axios.get(url, config)
  }

  async post(params: { credential: FedexCredential, reqBody: any, path: string, shouldSave?: any }) {
    let { credential, reqBody, path, shouldSave } = params;
    const token = await this.getJWTToken(credential)

    // set content-type header and data as json in args parameter
    const config = {
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${token}`,
        "transId": `${Date.now()}`, // TODO : TBC, An identifier unique to the request.
        "transactionSrc": `${Date.now()}`, // TODO : TBC, Identifies the client/source application that is calling
      }
    }

    const url = `${this.getBaseUrl(credential.isTest)}${path}`

    let partnerRequestResponseDO: any = null;

    // save request
    if (!!shouldSave) {
      partnerRequestResponseDO = await PartnerRequestResponseDAO.create({
        partner: PARTNER.FEDEX,
        partner_version: PARTNER_VERSION.FEDEX.V1_OAUTH,
        url: url,
        request: reqBody,
        response: null,
        source: shouldSave.source,
        source_type: shouldSave.source_type,
        source_id: shouldSave.source_id,
      })
      reqBody = partnerRequestResponseDO.request
    }

    let resp: any = null
    try {
      resp = await axios.post(url, reqBody, config)
    } catch (e) {
      resp = e.response
    }

    // save response
    if (!!shouldSave) {
      partnerRequestResponseDO = await PartnerRequestResponseDAO.updateById({
        id: partnerRequestResponseDO.id,
        params: { response: { status: resp?.status, headers: resp?.headers, data: resp.data } }
      })
    }

    if (resp.status != 200) throw resp

    return resp
  }

  async postMultipartForm(params: { credential: FedexCredential, formData: any, path: string, baseUrl?: string }) {
    const { credential, formData, path, baseUrl } = params;
    const token = await this.getJWTToken(credential)

    const config = {
      headers: { ...formData.getHeaders(), "Authorization": `Bearer ${token}` }
    }

    const url = `${baseUrl || this.getBaseUrl(credential.isTest)}${path}`
    return await axios.post(url, formData, config);
  }

  /* Internal */

  getBaseUrl(isTest: boolean) {
    return !!isTest ? this.testBaseUrl : this.baseUrl
  }

  JWT_MAP = {}

  async getJWTToken(credential: FedexCredential) {
    const jwtObj = await this.getJWT(credential)
    return jwtObj.token
  }

  async getJWT(credential: FedexCredential) {
    const now = moment()
    let jwtObj = this.JWT_MAP[credential.key]

    // return if jwt is not needed to refresh
    if (!!jwtObj && jwtObj.refreshAt?.isAfter(now)) {
      return jwtObj
    }

    return await this.refreshJWT(credential)
  }

  async refreshJWT(credential: FedexCredential) {
    // TODO: get jwt from ups if not existed, or expired
    let url = this.getBaseUrl(credential.isTest) + '/oauth/token';

    const body = {
      grant_type: 'client_credentials',
      client_id: credential.clientId,
      client_secret: credential.clientSecret,
    }
    const config = { headers: { "Content-Type": "application/x-www-form-urlencoded" } }
    const resp = await axios.post(url, decodeURIComponent(qs.stringify(body)), config)

    // TODO: validate resp

    let data = resp.data
    let refreshAt = moment().add(10800, 'seconds') // default 3 hours
    try {
      const issuedAt = moment()
      if (issuedAt.isAfter(moment().add(5, 'minutes'))) throw new Error("invalid issued_at")
      const expiresIn = parseInt(data['expires_in']) - 30 * 60 // 30 minutes earlier
      refreshAt = issuedAt.add(expiresIn, 'seconds')
    } catch (e) {
      console.error("invalid response from ups oauth", data, moment())
    }

    const jwtObj = { token: data['access_token'], refreshAt: refreshAt }
    this.JWT_MAP[credential.key] = jwtObj

    return jwtObj
  }
}
