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
    async findMany() {
      return []
    },
  },
}

const shipmentOrderSvc = require("../dist/src/api/svc/services/shipment-order-svc").default
const rateCardSvc = require("../dist/src/api/svc/services/rate-card-svc").default
const RatingSvc = require("../dist/src/api/svc/services/RatingSvc").default
const partnerModule = require("../dist/src/partner/partner")
const vendorCountryZoneDao = require("../dist/src/api/dao/services/vendor-country-zone-dao").default
const shipmentSvc = require("../dist/src/api/svc/services/shipment-svc").default
const pssSvc = require("../dist/src/api/svc/services/pss-svc").default

const quoteReq = {
  shipme_acct_no: "C1",
  shipper_country_a2: "HK",
  receiver_country_a2: "GB",
  vendor_service: "ups;65",
  packages: [{ weight: 2, length: 1, width: 1, height: 1, quantity: 1 }],
  additional: {},
}

const v1QuoteReq = {
  customer_no: "C1",
  from: { country_a2: "HK" },
  to: { country_a2: "GB" },
  service: { vendor: "ups", service: "65" },
  package_list: [{ weight: 2, length: 1, width: 1, height: 1, quantity: 1 }],
  package_type: null,
  tax_and_duty: { type: "shipper" },
  additional: {},
  flag: { is_service_required: true },
}

async function run() {
  const originalMatchRateCardByCustomer = rateCardSvc.matchRateCardByCustomer
  const originalQuoteServiceRating = RatingSvc.quoteServiceRating
  const originalGetPartner = partnerModule.getPartner
  const originalGetVendorCountryZone = vendorCountryZoneDao.get
  const originalEntityServiceFindMany = global.strapi.entityService.findMany
  const originalGetCountryPss = pssSvc.getCountryPss

  try {
    pssSvc.getCountryPss = async () => ({ pss: 2 })
    rateCardSvc.matchRateCardByCustomer = async () => ({
      price_amt: 200,
      price_ccy: "HKD",
      weight_from: 1,
      weight_till: 10,
      collection_type: "total",
    })
    RatingSvc.quoteServiceRating = async () => [{ amount: 20 }]

    const totalQuote = await shipmentOrderSvc.quoteFromRateCard(quoteReq, { percentage: 0.3 })
    assert.strictEqual(totalQuote.priceAmt.toNumber(), 426)
    assert.strictEqual(totalQuote.breakdown.base, 307.7)
    assert.strictEqual(totalQuote.breakdown.demandSurcharge, 0)
    assert.deepStrictEqual(totalQuote.breakdown.serviceList, [{ amount: 20 }])
    assert.strictEqual(totalQuote.breakdown.fuelCharge, 98.3)

    vendorCountryZoneDao.get = async () => ({ country_alpha_2: "GB", zone_code: "1" })
    partnerModule.getPartner = async () => ({
      quote: async () => [{
        rate: {
          items: [{ code: "SERVICE", item: "SERVICE FEE", currency: "HKD", amount: 20 }],
        },
      }],
    })
    global.strapi.entityService.findMany = async (uid) => {
      if (uid === "api::credential.credential") return [{ partner: "ups" }]
      return originalEntityServiceFindMany(uid)
    }

    const v1TotalQuote = await shipmentSvc.quoteByRateCard({
      req: v1QuoteReq,
      fuelChargeDO: { percentage: 0.3 },
    })
    assert.strictEqual(v1TotalQuote.price, 426)
    assert.strictEqual(v1TotalQuote.breakdown.base, 307.7)
    assert.strictEqual(v1TotalQuote.breakdown.pss, 0)
    assert.strictEqual(v1TotalQuote.breakdown.fuel, 98.3)
    assert.deepStrictEqual(v1TotalQuote.breakdown.service_list, [{
      code: "SERVICE",
      name: "SERVICE FEE",
      currency: "HKD",
      price: 20,
    }])

    rateCardSvc.matchRateCardByCustomer = async () => ({
      price_amt: 10,
      price_ccy: "HKD",
      weight_from: 1,
      weight_till: 10,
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
    partnerModule.getPartner = originalGetPartner
    vendorCountryZoneDao.get = originalGetVendorCountryZone
    global.strapi.entityService.findMany = originalEntityServiceFindMany
    pssSvc.getCountryPss = originalGetCountryPss
  }
}

run().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
