import BigNumber from 'bignumber.js';

export default {
  isMetric,

  poundToKg,
  kgToPound,
  inchToCm,
  cmToInch,
  inchCubeToCmCube,
}

async function isMetric(country_alpha_2: string) {
  return !["MM", "US", "LR"].includes(country_alpha_2);
}

// pound: only accept big number
function poundToKg(pound: BigNumber) {
  return pound.dividedBy(new BigNumber(2.20462262185));
}

// kg: only accept big number
function kgToPound(kg: BigNumber) {
  return kg.multipliedBy(new BigNumber(2.20462262185));
}

// inch: only accept big number
function inchToCm(inch: BigNumber) {
  return inch.multipliedBy(new BigNumber(2.54));
}

// cm: only accept big number
function cmToInch(cm: BigNumber) {
  return cm.dividedBy(new BigNumber(2.54));
}

// inch cube: only accept big number
function inchCubeToCmCube(inchCube: BigNumber) {
  return inchCube.multipliedBy(new BigNumber(16.387064));
}