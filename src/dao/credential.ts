
export default {
  async getCredentialByVendor(vendor: string): Promise<any> {
    const credentialList = await strapi.entityService.findMany("api::credential.credential", {
      filters: { is_public: true, partner: vendor },
      limit: 1,
    })
    return credentialList[0]
  },
}