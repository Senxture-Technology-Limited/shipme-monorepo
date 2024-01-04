
interface CreatePartnerRequestResponseParams {
  partner: string,
  partner_version: string,
  url: string,
  request: any,
  response: any,
  source_type: string,
  source_id: string
}

interface UpdatePartnerRequestResponseParams {
  partner?: string,
  partner_version?: string,
  url?: string,
  request?: any,
  response?: any,
  source_type?: string,
  source_id?: string
}

export default {
  async create({ partner, partner_version, url, request, response, source_type, source_id }: CreatePartnerRequestResponseParams) {
    const result = await strapi.entityService.create("api::dao.vendor-request-response", {
      partner: partner,
      partner_version: partner_version,
      url: url,
      request: request,
      response: response,
      source_type: source_type,
      source_id: source_id,
    });
    return result
  },
  async updateById({ id, params }: { id: number, params: UpdatePartnerRequestResponseParams }) {
    const result = await strapi.entityService.update("api::dao.vendor-request-response", id, { data: params });
    return result
  },
}
