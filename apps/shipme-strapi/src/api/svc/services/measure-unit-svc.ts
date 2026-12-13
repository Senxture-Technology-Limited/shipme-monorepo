import BigNumber from 'bignumber.js';
import { PARTNER, UPS_UNIT } from '../../../helpers/constants';

class Unit {
  isMetric: boolean;
  weight: string;
  dimension: string;
}

export default {
  Unit,

  isMetric,
  getUnitSet,

  poundToKg,
  kgToPound,
  inchToCm,
  cmToInch,
}

function isMetric(country_alpha_2: string) {
  return !["MM", "US", "LR"].includes(country_alpha_2);
}

function getUnitSet(country_alpha_2: string, partner: string): [string, string] {
  const is = isMetric(country_alpha_2)
  switch (partner) {
    case PARTNER.UPS:
    default:
  }
  return is ? [UPS_UNIT.CM, UPS_UNIT.KG] : [UPS_UNIT.INCH, UPS_UNIT.POUND]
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