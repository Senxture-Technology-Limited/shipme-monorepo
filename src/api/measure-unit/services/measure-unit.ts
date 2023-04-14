
export default {
  isMetric,
}

async function isMetric(country_alpha_2) {
  return !["MM", "US", "LR"].includes(country_alpha_2);
}
