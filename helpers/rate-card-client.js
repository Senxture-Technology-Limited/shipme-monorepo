
const { strapiClient } = require("./strapi-client")

function normalizeId(value) {
  return typeof value === 'string' ? value.trim() : value;
}

module.exports = {
  async listAssignedRateCardCollectionByCustomer(customerAcctNo, userType) {
    return strapiClient.post(`/rate-card-collection/all/assigned`, { query: { source_type: 'customer', source_id: normalizeId(customerAcctNo) } }, userType);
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
  async assignRateCardToCustomer({customerAcctNo, collectionId, userType}) {
    return strapiClient.post(`/rate-card-collection/assign`, {
      source_type: 'customer',
      source_id: normalizeId(customerAcctNo),
      collection_id: normalizeId(collectionId),
    }, userType);
  },
  async unassignRateCardCollection({customerAcctNo, collectionId}, userType) {
    return strapiClient.post(`/rate-card-collection/unassign`, {
      source_type: 'customer',
      source_id: normalizeId(customerAcctNo),
      collection_id: normalizeId(collectionId),
    }, userType);
  },
}