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
            return { country_alpha_2: "US", zone_code: "5" }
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
    async findMany() {
      return []
    },
  },
}

const shipmentOrderSvc = require("../dist/src/api/svc/services/shipment-order-svc").default
const rateCardSvc = require("../dist/src/api/svc/services/rate-card-svc").default
const RatingSvc = require("../dist/src/api/svc/services/RatingSvc").default
const pssSvc = require("../dist/src/api/svc/services/pss-svc").default

const quoteReq = {
  shipme_acct_no: "00A388",
  shipper_country_a2: "HK",
  receiver_country_a2: "US",
  vendor_service: "ups;65",
  packages: [{ weight: 20, length: 102, width: 95, height: 7, quantity: 1 }],
  additional: {},
}

async function run() {
  const originalMatchRateCardByCustomer = rateCardSvc.matchRateCardByCustomer
  const originalQuoteServiceRating = RatingSvc.quoteServiceRating
  const originalGetCountryPss = pssSvc.getCountryPss

  try {
    pssSvc.getCountryPss = async () => ({ pss: 0 })
    let matchedWeight = null
    rateCardSvc.matchRateCardByCustomer = async ({ weight }) => {
      matchedWeight = weight
      return {
        price_amt: 10,
        price_ccy: "HKD",
        weight_from: 1,
        weight_till: 100,
        collection_type: "freight",
      }
    }
    RatingSvc.quoteServiceRating = async () => [
      { amount: 160, name: "SHIPPER PAYS DUTY TAX" },
      { amount: 20, name: "INTERNATIONAL PROCESSING FEE" },
      { amount: 527, name: "LARGE PACKAGE" },
    ]

    const withoutCarrier = await shipmentOrderSvc.quoteFromRateCard(quoteReq, { percentage: 0.4975 })
    assert.strictEqual(matchedWeight, 20)
    assert.strictEqual(withoutCarrier.billableWeight.toNumber(), 20)

    const withCarrier = await shipmentOrderSvc.quoteFromRateCard(
      quoteReq,
      { percentage: 0.4975 },
      { billing: { weight: 40, weightUnit: "KG" } },
    )
    assert.strictEqual(matchedWeight, 40)
    assert.strictEqual(withCarrier.billableWeight.toNumber(), 40)
    assert.ok(withCarrier.priceAmt.toNumber() > withoutCarrier.priceAmt.toNumber())

    const withLbs = await shipmentOrderSvc.quoteFromRateCard(
      quoteReq,
      { percentage: 0.4975 },
      { billing: { weight: 88.1849, weightUnit: "LBS" } },
    )
    assert.strictEqual(matchedWeight, 40)
    assert.strictEqual(withLbs.billableWeight.toNumber(), 40)

    console.log("shipment-order billable weight checks passed")
  } finally {
    rateCardSvc.matchRateCardByCustomer = originalMatchRateCardByCustomer
    RatingSvc.quoteServiceRating = originalQuoteServiceRating
    pssSvc.getCountryPss = originalGetCountryPss
  }
}

run().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
