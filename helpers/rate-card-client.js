
const { strapiClient } = require("./strapi-client")

module.exports = {
  async listRateCardCollection(query, page, size, userType) {
    return strapiClient.post(`/rate-card-collection/list`, { query: query, pagination: { page, size } }, userType);
  },
  async listAllRateCardByCollectionId(collectionId, userType) {
    return strapiClient.post(`/rate-card/all`, { query: { collection_id: collectionId } }, userType)
  },
  async deleteRateCardCollection(collectionId) {
    return strapiClient.post(`/rate-card/collection/delete/${collectionId}`, userType)
  }
}