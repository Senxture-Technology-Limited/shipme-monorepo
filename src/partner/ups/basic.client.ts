import axios from 'axios';

export default {
  async paperlessPushImage(credential, reqBody) {
    let url = strapi.config.get('url.ups.base', '') + "/rest/PaperlessDocumentAPI";
    return this.post(credential, reqBody, url);
  },
  async uploadPaperlessDocument(credential, reqBody) {
    let url = strapi.config.get('url.ups.base', '') + "/rest/PaperlessDocumentAPI";
    return this.post(credential, reqBody, url);
  },
  async pickup(credential, reqBody) {
    let url = strapi.config.get('url.ups.base', '') + "/ship/v1707/pickups";
    return this.post(credential, reqBody, url);;
  },
  async shipping(credential, reqBody) {
    let url = strapi.config.get('url.ups.base', '') + "/ship/v1807/shipments?additionaladdressvalidation=city";
    return this.post(credential, reqBody, url);;
  },
  async rating(credential, reqBody) {
    let url = strapi.config.get('url.ups.base', '') + "/ship/v2205/rating/Rate";
    return this.post(credential, reqBody, url);
  },
  async track(credential, upsOrderID) {
    let url = strapi.config.get('url.ups.base', '') + `/track/v1/details/${upsOrderID}`;
    return this.get(credential, url);
  },

  async get(credential, url) {
    // set content-type header and data as json in args parameter
    let config = {
      headers: {
        "Content-Type": "application/json",
        "AccessLicenseNumber": credential.access_key,
        "Username": credential.username,
        "Password": credential.password,
        "transId": `${Date.now()}`, // TODO : TBC, An identifier unique to the request.
        "transactionSrc": `${Date.now()}`, // TODO : TBC, Identifies the client/source application that is calling
      }
    }

    return await axios.get(url, config)
  },
  async post(credential, reqBody, url) {
    // set content-type header and data as json in args parameter
    let config = {
      headers: {
        "Content-Type": "application/json",
        "AccessLicenseNumber": credential.access_key,
        "Username": credential.username,
        "Password": credential.password,
        "transId": `${Date.now()}`, // TODO : TBC, An identifier unique to the request.
        "transactionSrc": `${Date.now()}`, // TODO : TBC, Identifies the client/source application that is calling
      }
    }

    return axios.post(url, reqBody, config)
  },
}