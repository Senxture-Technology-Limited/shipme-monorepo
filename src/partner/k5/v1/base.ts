import axios from 'axios';
import PartnerRequestResponseDAO from '../../../api/dao/services/PartnerRequestResponseDAO';
import { PARTNER, PARTNER_VERSION } from '../../../helpers/constants';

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
    reqBody["Verify"] = { "Clientid": credential.clientId, "Token": credential.token }

    // save request
    let partnerRequestResponseDO: any = null;
    if (!!shouldSave) {
      partnerRequestResponseDO = await PartnerRequestResponseDAO.create({
        partner: PARTNER.FEDEX,
        partner_version: PARTNER_VERSION.FEDEX.V1_OAUTH,
        url: url,
        request: { ...reqBody, Verify: { Clientid: "[masked]", Token: "[masked]" } },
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

    return resp
  }
}
