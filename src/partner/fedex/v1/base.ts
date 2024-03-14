import axios from 'axios';
import moment from 'moment';
import qs from 'qs';

export class FedexV1BaseClient {
  baseUrl: string;

  constructor() {
    this.baseUrl = strapi.config.get("vendor.fedex.base_url")
  }

  async get(params: { credential: any, path: string }) {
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

    const url = `${this.baseUrl}${path}`
    return axios.get(url, config)
  }

  async post(params: { credential: any, reqBody: any, path: string }) {
    const { credential, reqBody, path } = params;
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

    const url = `${this.baseUrl}${path}`
    try {
      return await axios.post(url, reqBody, config)
    } catch (e) {
      return e.response
    }
  }

  async postMultipartForm(params: { credential: any, formData: any, path: string, baseUrl?: string }) {
    const { credential, formData, path, baseUrl } = params;
    const token = await this.getJWTToken(credential)

    const config = {
      headers: { ...formData.getHeaders(), "Authorization": `Bearer ${token}` }
    }

    const url = `${baseUrl || this.baseUrl}${path}`
    return await axios.post(url, formData, config);
  }

  JWT_MAP = {}

  async getJWTToken(credential) {
    const jwtObj = await this.getJWT(credential)
    return jwtObj.token
  }

  async getJWT(credential) {
    const now = moment()
    let jwtObj = this.JWT_MAP[credential.id]

    // return if jwt is not needed to refresh
    if (!!jwtObj && jwtObj.refreshAt?.isAfter(now)) {
      return jwtObj
    }

    // TODO: get jwt from ups if not existed, or expired
    let url = this.baseUrl + '/oauth/token';
    const credentialDetails = credential.details

    const body = {
      grant_type: 'client_credentials',
      client_id: credentialDetails.client_id,
      client_secret: credentialDetails.client_secret,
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

    jwtObj = {
      token: data['access_token'],
      refreshAt: refreshAt,
    }
    this.JWT_MAP[credential.id] = jwtObj

    return jwtObj
  }
}
