const BigNumber = require('bignumber.js')

export default {
  isMetric,
  poundToKg,
}

async function isMetric(country_alpha_2) {
  return !["MM", "US", "LR"].includes(country_alpha_2);
}

// pound: only accept big number
async function poundToKg(pound) {
  return pound.dividedBy(new BigNumber(2.20462262185));
}