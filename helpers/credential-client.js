
const { strapiClient } = require("./strapi-client");

module.exports = {
  async all(userType) {
    return strapiClient.get(`/credentials?publicationState=preview&pagination[page]=1&pagination[pageSize]=999999`, userType);
  },

  // Assignment

  async listCustomerAssignedCredential(customerAcctNo, userType) {
    return strapiClient.post(`/credential/all/assigned`, {
      query: {
        source_type: 'customer',
        source_id: customerAcctNo,
      }
    }, userType);
  },
  async listCustomerAssignedBatchCreateCredential(customerAcctNo, userType) {
    return strapiClient.post(`/credential/all/assigned`, {
      query: {
        source_type: 'customer_batch_create',
        source_id: customerAcctNo,
      }
    }, userType);
  },
  async assignCredentialToCustomerBatchCreate({ customerAcctNo, credentialId }, userType) {
    return strapiClient.post(`/credential/assign`, {
      source_type: 'customer_batch_create',
      source_id: customerAcctNo,
      credential_id: credentialId,
    }, userType);
  },
  async assignCredentialToCustomer({ customerAcctNo, credentialId }, userType) {
    return strapiClient.post(`/credential/assign`, {
      source_type: 'customer',
      source_id: customerAcctNo,
      credential_id: credentialId,
    }, userType);
  },
  async unassignCredential({ assignmentId }, userType) {
    // toCodeType = zone / country, toCode = zone code / country code
    return strapiClient.post(`/credential/unassign`, { id: assignmentId }, userType);
  },
}