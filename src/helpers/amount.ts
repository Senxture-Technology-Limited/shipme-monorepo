import { Amount } from "./model";
import BigNumber from 'bignumber.js';

const RESULT = {
  GREATER: 1,
  LESS: -1,
  EQUAL: 0,
}

const RATE = {
  RMBHKD: 1.09
}

export default {
  RESULT: RESULT,
  RATE: RATE,

  compare({ a, b }: { a: Amount, b: Amount }): number {
    let aAmount = new BigNumber(a.amount)
    let bAmount = new BigNumber(b.amount)

    if (a.currency != b.currency) {
      bAmount = this.convert({ amount: bAmount, fromCurrency: b.currency, toCurrency: a.currency })
    }

    // TODO: OMG consider non number amount
    if (aAmount.isGreaterThan(bAmount)) return RESULT.GREATER
    if (aAmount.isLessThan(bAmount)) return RESULT.LESS
    return RESULT.EQUAL
  },

  convert({ amount, fromCurrency, toCurrency }: { amount: BigNumber, fromCurrency: string, toCurrency: string }) {
    if (fromCurrency == 'RMB' && toCurrency == 'HKD') {
      return amount.multipliedBy(RATE.RMBHKD)
    } else if (fromCurrency == 'HKD' && toCurrency == 'RMB') {
      return amount.dividedBy(RATE.RMBHKD)
    }

    // TODO: implement later, currently only support RMB to HKD
    console.error("convertting invalid currency pair")
    return amount
  }
}
