
const { goClient } = require("./go-client")

module.exports = {
  async create(customer, userType) {
    return goClient.post(`/user/v1/customer/create`, customer, userType)
  },
  async batchCreateCustomer(customerList, userType) {
    return goClient.post(`/user/v1/customer/batch-create`, { batch: customerList }, userType);
  },
  async getCustomerList(query, page, size, userType) {
    return goClient.post(`/user/v1/customer/list`, { query: query, pagination: { page, size } }, userType);
  },
  async getById(id, userType) {
    return goClient.get(`/user/v1/customer/get/${id}`, userType)
  },
  async getByAcctNo(acctNo, userType) {
    return goClient.get(`/user/v1/customer/get?acct_no=${acctNo}`, userType)
  },
  async update(customer, userType) {
    return goClient.post(`/user/v1/customer/update`, customer, userType)
  },
}