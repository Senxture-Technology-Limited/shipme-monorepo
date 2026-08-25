const assert = require("assert")

process.env.SENDGRID_API_KEY = process.env.SENDGRID_API_KEY || "SG.test-sendgrid-api-key"

global.strapi = {
  config: {
    get(key) {
      if (key === "url.sendgrid.apiKey") return "SG.test-sendgrid-api-key"
      return ""
    },
  },
  db: {
    query(uid) {
      return {
        async findOne() {
          if (uid === "api::dao.vendor-country-zone") {
            return { country_alpha_2: "GB", zone_code: "1" }
          }
          return null
        },
        async findMany() {
          return []
        },
      }
    },
  },
  entityService: {
    async findMany(uid) {
      if (uid === "api::dao.vendor-country-pss") return [{ pss: 2 }]
      return []
    },
  },
}

const shipmentOrderSvc = require("../dist/src/api/svc/services/shipment-order-svc").default
const rateCardSvc = require("../dist/src/api/svc/services/rate-card-svc").default
const RatingSvc = require("../dist/src/api/svc/services/RatingSvc").default

const quoteReq = {
  shipme_acct_no: "C1",
  shipper_country_a2: "HK",
  receiver_country_a2: "GB",
  vendor_service: "ups;65",
  packages: [{ weight: 2, length: 1, width: 1, height: 1, quantity: 1 }],
  additional: {},
}

async function run() {
  const originalMatchRateCardByCustomer = rateCardSvc.matchRateCardByCustomer
  const originalQuoteServiceRating = RatingSvc.quoteServiceRating

  try {
    rateCardSvc.matchRateCardByCustomer = async () => ({
      price_amt: 10,
      price_ccy: "HKD",
      weight_from: 1,
      weight_till: null,
      collection_type: "total",
    })
    RatingSvc.quoteServiceRating = async () => {
      throw new Error("total rate card should not request service rating")
    }

    const totalQuote = await shipmentOrderSvc.quoteFromRateCard(quoteReq, { percentage: 0.1 })
    assert.strictEqual(totalQuote.priceAmt.toNumber(), 20)
    assert.strictEqual(totalQuote.breakdown.demandSurcharge, 0)
    assert.deepStrictEqual(totalQuote.breakdown.serviceList, [])
    assert.strictEqual(totalQuote.breakdown.fuelCharge, 0)

    rateCardSvc.matchRateCardByCustomer = async () => ({
      price_amt: 10,
      price_ccy: "HKD",
      weight_from: 1,
      weight_till: null,
      collection_type: "freight",
    })
    RatingSvc.quoteServiceRating = async () => [{ amount: 3 }]

    const freightQuote = await shipmentOrderSvc.quoteFromRateCard(quoteReq, { percentage: 0.1 })
    assert.strictEqual(freightQuote.priceAmt.toNumber(), 29.7)
    assert.strictEqual(freightQuote.breakdown.base, 20)
    assert.strictEqual(freightQuote.breakdown.demandSurcharge, 4)
    assert.strictEqual(freightQuote.breakdown.fuelCharge, 2.7)

    console.log("rate-card total/freight quote checks passed")
  } finally {
    rateCardSvc.matchRateCardByCustomer = originalMatchRateCardByCustomer
    RatingSvc.quoteServiceRating = originalQuoteServiceRating
  }
}

run().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
