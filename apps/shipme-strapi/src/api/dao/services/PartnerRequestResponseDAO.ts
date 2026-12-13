
interface CreatePartnerRequestResponseParams {
  partner: string,
  partner_version: string,
  url: string,
  request: any,
  response: any,
  source: string,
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

const MODEL = "api::dao.partner-request-response"

export default {
  async create({ partner, partner_version, url, request, response, source, source_type, source_id }: CreatePartnerRequestResponseParams) {
    const result = await strapi.entityService.create(MODEL, {
      data: {
        partner: partner,
        partner_version: partner_version,
        url: url,
        request: request,
        source: source,
        source_type: source_type,
        source_id: source_id,
      },
    });
    return result
  },
  async updateById({ id, params }: { id: number, params: UpdatePartnerRequestResponseParams }) {
    const result = await strapi.entityService.update(MODEL, id, { data: params });
    return result
  },
  async findRecent({ partner, source, source_type, source_id, limit = 5 }: { partner: string, source: string, source_type: string, source_id: string, limit?: number }) {
    return await strapi.query(MODEL).findMany({
      where: { partner, source, source_type, source_id },
      orderBy: { createdAt: 'desc' },
      limit,
    })
  },
}
