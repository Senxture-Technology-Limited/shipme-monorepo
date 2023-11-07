import BigNumber from "bignumber.js";

export default {
  // Validator
  isMetricCountry: (code_alpha2) => {
    return !["MM", "US", "LR"].includes(code_alpha2.toUpperCase())
  },

  // Converter
  lbToKg: (lb) => {
    return new BigNumber(lb).times(0.45359237).toNumber();
  },
  kgToLb: (kg) => {
    return new BigNumber(kg).times(2.20462262).toNumber();
  },
  cmToIn: (cm) => {
    return new BigNumber(cm).dividedBy(2.54).toNumber();
  },
  inToCm: (inch) => {
    return new BigNumber(inch).times(2.54).toNumber();
  },
}