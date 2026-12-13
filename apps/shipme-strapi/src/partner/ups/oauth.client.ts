import axios from 'axios';
import moment from 'moment';
import { AuthError } from '../../helpers/auth-error';

export default {
  async paperlessPushImage(credential, reqBody) {
    let url = strapi.config.get('url.ups.base', '') + "/api/paperlessdocuments/v2/image";
    delete reqBody.UPSSecurity
    return post(credential, reqBody, url, { "ShipperNumber": credential.account_no });
  },
  async uploadPaperlessDocument(credential, reqBody) {
    let url = strapi.config.get('url.ups.upload.v2_oauth', '')
    delete reqBody.UPSSecurity
    return post(credential, reqBody, url, { "ShipperNumber": credential.account_no });
  },
  pickupUrl() {
    return strapi.config.get('url.ups.base', '') + "/api/pickupcreation/v1/pickup";
  },
  async pickup(credential, reqBody) {
    return post(credential, reqBody, this.pickupUrl());;
  },
  cancelPickupUrl() {
    return strapi.config.get('url.ups.base', '') + "/api/shipments/v2409/pickup/02"; // 02 = cancel by PRN
  },
  async cancelPickup(credential, prn) {
    return _delete(credential, this.cancelPickupUrl(), { "Prn": prn });
  },
  async shipping(credential, reqBody) {
    let url = strapi.config.get('url.ups.shipping.v2_oauth', '')
    return post(credential, reqBody, url);;
  },
  async rating(credential, reqBody) {
    let url = strapi.config.get('url.ups.rating.v2_oauth', '')
    return post(credential, reqBody, url)
  },
  async voidShipment(credential, shipmentId) {
    const shippingUrl = strapi.config.get('url.ups.shipping.v2_oauth', '')
    const origin = new URL(shippingUrl).origin
    let url = `${origin}/api/shipments/v1/void/cancel/${encodeURIComponent(shipmentId)}`
    console.log('ups call cancel', shipmentId, url)
    return del(credential, url);
  },
  async track(credential, upsOrderID) {
    let url = strapi.config.get('url.ups.tracking.v2_oauth', '') + `/${upsOrderID}`;
    return get(credential, url);
  },
  async tint(credential, reqBody): Promise<any> {
    let url = strapi.config.get('url.ups.base', '') + "/api/shipments/v1/transittimes";
    return post(credential, reqBody, url);
  },
}


async function get(credential, url) {
  try {
    const token = await getJWTToken(credential)

    // set content-type header and data as json in args parameter
    let config = {
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${token}`,
        "transId": `${Date.now()}`, // TODO : TBC, An identifier unique to the request.
        "transactionSrc": `${Date.now()}`, // TODO : TBC, Identifies the client/source application that is calling
      }
    }

    return await axios.get(url, config)
  } catch (e) {
    handleError(e)
    throw e
  }
}

async function del(credential, url) {
  try {
    const token = await getJWTToken(credential)
    let config = {
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${token}`,
        "transId": `${Date.now()}`,
        "transactionSrc": `${Date.now()}`,
      }
    }
    return await axios.delete(url, config)
  } catch (e) {
    handleError(e)
    throw e
  }
}

async function post(credential, reqBody, url, headers = {}) {
  try {
    const token = await getJWTToken(credential)

    // set content-type header and data as json in args parameter
    let config = {
      headers: {
        ...headers,
        "Content-Type": "application/json",
        "Authorization": `Bearer ${token}`,
        "transId": `${Date.now()}`, // TODO : TBC, An identifier unique to the request.
        "transactionSrc": `${Date.now()}`, // TODO : TBC, Identifies the client/source application that is calling
      }
    }

    const resp = await axios.post(url, reqBody, config)
    return resp
  } catch (e) {
    handleError(e)
    throw e
  }
}

async function _delete(credential, url, headers = {}) {
  try {
    const token = await getJWTToken(credential)
    return await axios.delete(url, {
      headers: {
        ...headers,
        "Authorization": `Bearer ${token}`,
        "transId": `${Date.now()}`,
        "transactionSrc": `${Date.now()}`,
      }
    })
  } catch (e) {
    handleError(e)
    throw e
  }
}

function handleError(e) {
  // invalid capability. The secret was accepted, but UPS rejected the account for payment.
  if (e?.response?.headers?.apierrorcode == "111580") { //  111580 Missing or Invalid account number for Payment Details. (= account is blocked)
    throw new AuthError("invalid_capability", "Credential is blocked", e)
  }
  // invalid secret. OAuth or the API rejected the client id / secret.
  if (e?.response?.status === 401 || e?.response?.status === 403) {
    throw new AuthError("invalid_secret", "Credential details are invalid", e)
  }
}

let JWT_MAP = {}

async function getJWTToken(credential) {
  const jwtObj = await getJWT(credential)
  return jwtObj.token
}

async function getJWT(credential) {
  const now = moment()
  let jwtObj = JWT_MAP[credential.id]

  // return if jwt is not needed to refresh
  if (!!jwtObj && jwtObj.refreshAt?.isAfter(now)) {
    return jwtObj
  }

  // TODO: get jwt from ups if not existed, or expired
  let url = strapi.config.get('url.ups.base', '') + "/security/v1/oauth/token";
  const credentialDetails = credential.details
  const resp = await axios({
    method: 'post',
    url: url,
    data: 'grant_type=client_credentials',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    auth: {
      username: credentialDetails.client_id,
      password: credentialDetails.client_secret,
    },
  })

  // TODO: validate resp

  let data = resp.data
  let refreshAt = moment().add(10800, 'seconds') // default 3 hours
  try {
    const issuedAt = moment(parseInt(data['issued_at']))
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
  JWT_MAP[credential.id] = jwtObj

  return jwtObj
}