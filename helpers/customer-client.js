import getConfig from 'next/config';
const { goClient } = require("./go-client")

const { publicRuntimeConfig } = getConfig();
const baseUrl = `${publicRuntimeConfig.goApiUrl}`;

module.exports = {
  async getCustomerList(query, page, size, userType) {
    return goClient.post(`${baseUrl}/user/v1/customer/list`, { query: query, pagination: { page, size } }, userType);
  },
  async batchCreateCustomer(customerList, userType) {
    return goClient.post(`${baseUrl}/user/v1/customer/batch-create`, { batch: customerList }, userType);
  }
}