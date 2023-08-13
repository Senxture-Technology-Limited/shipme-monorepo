import getConfig from 'next/config';
const { goClient } = require("./go-client")

const { publicRuntimeConfig } = getConfig();
const baseUrl = `${publicRuntimeConfig.goApiUrl}`;

module.exports = {
  async getCustomerList(query, page, size) {
    return goClient.post(`${baseUrl}/user/v1/customer/list`, { query: query, pagination: { page, size } }, 'admin');
  },
  async batchCreateCustomer(customerList) {
    return goClient.post(`${baseUrl}/user/v1/customer/batch-create`, { batch: customerList });
  }
}