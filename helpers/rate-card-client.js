
const { strapiClient } = require("./strapi-client")

module.exports = {
  async listAssignedRateCardCollectionByCustomer(customerAcctNo, userType) {
    return strapiClient.post(`/rate-card-collection/all/assigned`, { query: { source_type: 'customer', source_id: customerAcctNo } }, userType);
  },
  async listAllRateCardCollection(userType) {
    return strapiClient.post(`/rate-card-collection/all`, {}, userType);
  },
  async listRateCardCollection(query, page, size, userType) {
    return strapiClient.post(`/rate-card-collection/list`, { query: query, pagination: { page, size } }, userType);
  },
  async listAllRateCardByCollectionId(collectionId, userType) {
    return strapiClient.post(`/rate-card/all`, { query: { collection_id: collectionId } }, userType)
  },
  async assignRateCardToCustomer({customerAcctNo, collectionId, priority, userType}) {
    return strapiClient.post(`/rate-card-collection/assign`, {
      source_type: 'customer',
      source_id: customerAcctNo,
      collection_id: collectionId,
      priority: priority,
    }, userType);
  }
}