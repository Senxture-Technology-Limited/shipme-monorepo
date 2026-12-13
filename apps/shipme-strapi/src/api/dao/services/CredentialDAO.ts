const MODEL = "api::credential.credential"

export default {
  async getCredentialByVendor(vendor: string, filters?: any): Promise<any> {
    const credentialList = await strapi.entityService.findMany("api::credential.credential", {
      filters: { ...filters, is_public: true, blocked: false, partner: vendor },
      limit: 1,
    })
    return credentialList[0]
  },
  async getById({ id }: { id: number }) {
    return await strapi.entityService.findOne(MODEL, id);
  },
}