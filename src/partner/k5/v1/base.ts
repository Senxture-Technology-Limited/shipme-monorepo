import axios from 'axios';
import PartnerRequestResponseDAO from '../../../api/dao/services/PartnerRequestResponseDAO';
import { PARTNER, PARTNER_VERSION } from '../../../helpers/constants';
import { SERVICE_PACKAGE } from '../../ups/ups';

interface Credential {
  clientId: string,
  token: string,
}

export class K5V1BaseClient {
  baseUrl: string;

  constructor() {
    this.baseUrl = strapi.config.get("vendor.k5.base_url")
  }

  async post(params: { credential: Credential, reqBody: any, path: string, shouldSave?: any }) {
    let { credential, reqBody, path, shouldSave } = params;

    // set content-type header and data as json in args parameter
    const config = { headers: { "Content-Type": "application/json" } }
    const url = this.baseUrl + path;
    const request = { ...reqBody, Verify: { Clientid: credential.clientId, Token: credential.token }};

    // save request
    let partnerRequestResponseDO: any = null;
    if (!!shouldSave) {
      partnerRequestResponseDO = await PartnerRequestResponseDAO.create({
        partner: PARTNER.FEDEX,
        partner_version: PARTNER_VERSION.FEDEX.V1_OAUTH,
        url: url,
        request: { ...request, Verify: { Clientid: "[masked]", Token: "[masked]" } },
        response: null,
        source: shouldSave.source,
        source_type: shouldSave.source_type,
        source_id: shouldSave.source_id,
      })
    }

    let resp: any = null
    try {
      resp = await axios.post(url, request, config)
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

    return resp
  }

  _getPackageType(order) {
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
  }
}
