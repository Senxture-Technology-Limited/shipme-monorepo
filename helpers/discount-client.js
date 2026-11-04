
const { default: BigNumber } = require("bignumber.js");
const { strapiClient } = require("./strapi-client")

module.exports = {
  async listCustomerAssignedPssDiscount(customerAcctNo, userType) {
    return strapiClient.post(`/discount/all/assigned`, {
      query: {
        source_type: 'customer', source_id: customerAcctNo, target_type: 'pss'
      }
    }, userType);
  },
  async assignPssDiscountToCustomer({ customerAcctNo, toCodeType, toCode, vendor, discount, deliveryType }, userType) {
    // toCodeType = zone / country, toCode = zone code / country code
    return strapiClient.post(`/discount/assign`, {
      source_type: 'customer',
      source_id: customerAcctNo,
      target_type: 'pss',
      target_id: `${toCodeType};${toCode};${deliveryType}`,
      vendor: vendor,
      discount: new BigNumber(discount).dividedBy(100).toNumber(),
      discount_type: 'percentage',
    }, userType);
  },
  async listCustomerAssignedQuotationPercentage(customerAcctNo, userType) {
    return strapiClient.post(`/discount/all/assigned`, {
      query: {
        source_type: 'customer', source_id: customerAcctNo, target_type: 'quotation'
      }
    }, userType);
  },
  async assignQuotationPercentageToCustomer({ customerAcctNo, percentage }, userType) {
    return strapiClient.post(`/discount/assign`, {
      source_type: 'customer',
      source_id: customerAcctNo,
      target_type: 'quotation',
      target_id: 'all',
      discount: new BigNumber(percentage).dividedBy(100).toNumber(),
      discount_type: 'percentage',
    }, userType);
  },
  async unassignDiscount({ id }, userType) {
    // toCodeType = zone / country, toCode = zone code / country code
    return strapiClient.post(`/discount/unassign`, { id: id }, userType);
  },
}