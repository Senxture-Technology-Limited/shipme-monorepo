import axios from 'axios';
import moment from 'moment';

export default {
  async paperlessPushImage(credential, reqBody) {
    let url = strapi.config.get('url.ups.base', '') + "/paperlessdocuments/v1/image";
    return this.post(credential, reqBody, url);
  },
  async uploadPaperlessDocument(credential, reqBody) {
    let url = strapi.config.get('url.ups.base', '') + "/api/paperlessdocuments/v1/upload";
    return this.post(credential, reqBody, url);
  },
  async pickup(credential, reqBody) {
    let url = strapi.config.get('url.ups.base', '') + "/api/pickupcreation/v1/pickup";
    return this.post(credential, reqBody, url);;
  },
  async shipping(credential, reqBody) {
    let url = strapi.config.get('url.ups.base', '') + "/api/shipments/v1/ship";
    return this.post(credential, reqBody, url);;
  },
  async rating(credential, reqBody) {
    let url = strapi.config.get('url.ups.base', '') + "/api/rating/v1/Rate";
    return this.post(credential, reqBody, url)
  },
  async track(credential, upsOrderID) {
    let url = strapi.config.get('url.ups.base', '') + `/api/track/v1/details/${upsOrderID}`;
    return this.get(credential, url);
  },

  async get(credential, url) {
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

    return axios.get(url, config)
  },
  async post(credential, reqBody, url) {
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

    return axios.post(url, reqBody, config)
  },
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