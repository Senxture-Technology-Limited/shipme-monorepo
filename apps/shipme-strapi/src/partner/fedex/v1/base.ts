import axios from 'axios';
import moment from 'moment';
import qs from 'qs';
import PartnerRequestResponseDAO from '../../../api/dao/services/PartnerRequestResponseDAO';
import { PARTNER, PARTNER_VERSION } from '../../../helpers/constants';
import { AuthError } from '../../../helpers/auth-error';

export const CREDENTIAL_TYPE = {
  GENERAL: "",
  TRACK: "track",
}

export interface FedexCredential {
  key: string,
  acctNo: string,
  clientId: string,
  clientSecret: string,
  isTest: boolean,
  company: string,
  trackClientId: string,
  trackClientSecret: string,
  etdImageIdList: string[],
}

export function getFedexCredential(credential: any, isTest: boolean): FedexCredential {
  if (!credential) return credential;

  const details = credential?.details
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
    trackClientId: details.track_client_id,
    trackClientSecret: details.track_client_secret,
    etdImageIdList: details.etd_image_id_list || [],
  }
}

export class FedexV1BaseClient {
  baseUrl: string;
  testBaseUrl: string;

  constructor() {
    this.baseUrl = strapi.config.get("vendor.fedex.base_url")
    this.testBaseUrl = strapi.config.get("vendor.fedex.test_base_url")
  }

  async get(params: { credential: FedexCredential, path: string, credentialType: string }) {
    try {
      const { credential, path, credentialType } = params
      const url = `${this.getBaseUrl(credential.isTest)}${path}`
      return await this.requestWithTokenRetry(credential, credentialType, (token) => {
        const config = {
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${token}`,
            "transId": `${Date.now()}`, // TODO : TBC, An identifier unique to the request.
            "transactionSrc": `${Date.now()}`, // TODO : TBC, Identifies the client/source application that is calling
          }
        }
        return axios.get(url, config)
      })
    } catch (e) {
      //  invalid capability vs invalid secret. Anything else still throws as-is.
      throwIfFedexAuthFailure(e)
      throw e
    }
  }

  async post(params: { credential: FedexCredential, reqBody: any, path: string, credentialType: string, shouldSave?: any }) {
    let { credential, reqBody, path, shouldSave, credentialType } = params;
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
      resp = await this.requestWithTokenRetry(credential, credentialType, (token) => {
        const config = {
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${token}`,
            "transId": `${Date.now()}`, // TODO : TBC, An identifier unique to the request.
            "transactionSrc": `${Date.now()}`, // TODO : TBC, Identifies the client/source application that is calling
          }
        }
        return axios.post(url, reqBody, config)
      })
    } catch (e) {
      // do not swallow auth failures into a normal response.
      throwIfFedexAuthFailure(e)
      resp = e.response
    }

    // save response
    if (!!shouldSave) {
      partnerRequestResponseDO = await PartnerRequestResponseDAO.updateById({
        id: partnerRequestResponseDO.id,
        params: { response: { status: resp?.status, headers: resp?.headers, data: resp.data } }
      })
    }

    return resp
  }

  async put(params: { credential: FedexCredential, reqBody: any, path: string, credentialType: string, shouldSave?: any }) {
    let { credential, reqBody, path, shouldSave, credentialType } = params;
    const url = `${this.getBaseUrl(credential.isTest)}${path}`

    let partnerRequestResponseDO: any = null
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
      resp = await this.requestWithTokenRetry(credential, credentialType, (token) => {
        const config = {
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${token}`,
            "transId": `${Date.now()}`,
            "transactionSrc": `${Date.now()}`,
          }
        }
        return axios.put(url, reqBody, config)
      })
    } catch (e) {
      throwIfFedexAuthFailure(e)
      resp = e.response
    }

    if (!!shouldSave) {
      await PartnerRequestResponseDAO.updateById({
        id: partnerRequestResponseDO.id,
        params: { response: { status: resp?.status, headers: resp?.headers, data: resp?.data } }
      })
    }

    return resp
  }

  async postMultipartForm(params: { credential: FedexCredential, formData: any, path: string, credentialType: string, baseUrl?: string }) {
    const { credential, formData, path, baseUrl, credentialType } = params;
    const url = `${baseUrl || this.getBaseUrl(credential.isTest)}${path}`
    try {
      return await this.requestWithTokenRetry(credential, credentialType, (token) => {
        const config = {
          headers: { ...formData.getHeaders(), "Authorization": `Bearer ${token}` }
        }
        return axios.post(url, formData, config)
      })
    } catch (e) {
      // document upload uses the same auth classification.
      throwIfFedexAuthFailure(e)
      throw e
    }
  }

  /* Internal */

  getBaseUrl(isTest: boolean) {
    return !!isTest ? this.testBaseUrl : this.baseUrl
  }

  JWT_MAP = {}

  getClientCredentials(credential: FedexCredential, credentialType: string) {
    if (credentialType === CREDENTIAL_TYPE.TRACK) {
      return { clientId: credential.trackClientId, clientSecret: credential.trackClientSecret }
    }
    return { clientId: credential.clientId, clientSecret: credential.clientSecret }
  }

  getJwtCacheKey(credential: FedexCredential, credentialType: string) {
    const { clientId } = this.getClientCredentials(credential, credentialType)
    return `${credentialType};${credential.key};${clientId || ''}`
  }

  // Retry once with a freshly fetched JWT on 401/403 so a stale or early-revoked token does not block the credential.
  async requestWithTokenRetry<T>(credential: FedexCredential, credentialType: string, fn: (token: string) => Promise<T>): Promise<T> {
    const token = await this.getJWTToken(credential, credentialType)
    try {
      return await fn(token)
    } catch (e) {
      const status = e?.response?.status
      if (status === 401 || status === 403) {
        delete this.JWT_MAP[this.getJwtCacheKey(credential, credentialType)]
        const freshJwt = await this.refreshJWT(credential, credentialType)
        return await fn(freshJwt.token)
      }
      throw e
    }
  }

  async getJWTToken(credential: FedexCredential, credentialType: string) {
    const jwtObj = await this.getJWT(credential, credentialType)
    return jwtObj.token
  }

  async getJWT(credential: FedexCredential, credentialType: string) {
    const now = moment()
    let jwtObj = this.JWT_MAP[this.getJwtCacheKey(credential, credentialType)]

    // return if jwt is not needed to refresh
    if (!!jwtObj && jwtObj.refreshAt?.isAfter(now)) {
      return jwtObj
    }

    return await this.refreshJWT(credential, credentialType)
  }

  async refreshJWT(credential: FedexCredential, credentialType: string) {
    let url = this.getBaseUrl(credential.isTest) + '/oauth/token';
    const { clientId, clientSecret } = this.getClientCredentials(credential, credentialType);

    const body = {
      grant_type: 'client_credentials',
      client_id: clientId,
      client_secret: clientSecret,
    }
    const config = { headers: { "Content-Type": "application/x-www-form-urlencoded" } }
    let resp
    try {
      resp = await axios.post(url, decodeURIComponent(qs.stringify(body)), config)
    } catch (e) {
      //  a rejected OAuth token is an invalid secret.
      throwIfFedexAuthFailure(e)
      throw e
    }

    // TODO: validate resp

    let data = resp.data
    let refreshAt = moment().add(30 * 60, 'seconds') // safe 30m default for 1h FedEx tokens
    try {
      const parsedExpiresIn = parseInt(data['expires_in'])
      if (!Number.isFinite(parsedExpiresIn) || parsedExpiresIn <= 0) throw new Error("invalid expires_in")
      const expiresIn = Math.max(parsedExpiresIn - 30 * 60, 60) // 30 minutes earlier, at least 60s
      refreshAt = moment().add(expiresIn, 'seconds')
    } catch (e) {
      console.error("invalid response from fedex oauth", data, moment())
    }

    const jwtObj = { token: data['access_token'], refreshAt: refreshAt }
    this.JWT_MAP[this.getJwtCacheKey(credential, credentialType)] = jwtObj

    return jwtObj
  }
}

// ACCOUNT.NUMBER.MISMATCH / ACCOUNT.NUMBER.INVALID means the secret works but this account cannot ship.
// 401/403 on the token or the API means the secret itself is invalid.
const BLOCKED_ACCOUNT_ERROR_CODES = ['ACCOUNT.NUMBER.MISMATCH', 'ACCOUNT.NUMBER.INVALID']

function throwIfFedexAuthFailure(e) {
  const errors = e?.response?.data?.errors || []
  if (errors.some((err) => BLOCKED_ACCOUNT_ERROR_CODES.includes(err.code))) {
    throw new AuthError("invalid_capability", "Credential is blocked", e)
  }
  if (e?.response?.status === 401 || e?.response?.status === 403) {
    throw new AuthError("invalid_secret", "Credential details are invalid", e)
  }
}
