const assert = require("assert")

process.env.SENDGRID_API_KEY = process.env.SENDGRID_API_KEY || "SG.test-sendgrid-api-key"

let nextOrderId = 1
let orders = []
let events = []

function matches(record, where) {
  return Object.entries(where || {}).every(([key, value]) => record[key] == value)
}

global.strapi = {
  config: {
    get(key) {
      if (key === "url.sendgrid.apiKey") return "SG.test-sendgrid-api-key"
      return ""
    },
  },
  entityService: {
    async create(uid, { data }) {
      events.push(`create:${uid}`)
      if (uid === "api::dao.shipment-order") {
        const order = { ...data, id: nextOrderId++ }
        orders.push(order)
        return { ...order }
      }
      return { ...data, id: 1 }
    },
    async update(uid, id, { data }) {
      events.push(`update:${uid}`)
      const index = orders.findIndex((order) => order.id == id)
      orders[index] = { ...orders[index], ...data }
      return { ...orders[index] }
    },
    async findOne(uid, id) {
      if (uid === "plugin::users-permissions.user") return { id, order_auto_approve: false }
      return orders.find((order) => order.id == id)
    },
    async findMany() {
      return []
    },
  },
  query(uid) {
    return {
      async findOne({ where }) {
        if (uid === "api::dao.shipment-order") {
          return orders.find((order) => matches(order, where)) || null
        }
        return null
      },
      async update({ where, data }) {
        const index = orders.findIndex((order) => matches(order, where))
        orders[index] = { ...orders[index], ...data }
        return { ...orders[index] }
      },
    }
  },
}

const shipmentOrderSvc = require("../dist/src/api/svc/services/shipment-order-svc").default
const shipmentSvc = require("../dist/src/api/svc/services/shipment-svc").default
const RatingSvc = require("../dist/src/api/svc/services/RatingSvc").default
const fuelChargeSvc = require("../dist/src/api/svc/services/fuel-charge-svc").default

const orderReq = {
  shipme_acct_no: "C1",
  shipper_country_a2: "HK",
  shipper_postcode: "0000",
  shipper_city: "Hong Kong",
  receiver_country_a2: "GB",
  receiver_postcode: "SW1A 1AA",
  receiver_city: "London",
  vendor_service: "ups;65",
  packages: [{ weight: 2, length: 1, width: 1, height: 1, quantity: 1 }],
  tax_and_duty: { pay_by: "shipper" },
  additional: {},
}

async function testPlaceOrderIsSavedBeforeQuotation() {
  orders = []
  events = []
  nextOrderId = 1

  const originalQuote = RatingSvc.quote
  const originalConsoleError = console.error
  RatingSvc.quote = async () => {
    events.push("quote")
    throw new Error("Vendor quotation failed")
  }
  console.error = () => {}

  try {
    const order = await shipmentOrderSvc.create({ ...orderReq }, "user", "7", false)
    assert.strictEqual(order.id, 1)
    assert.strictEqual(order.status, "pending_submit")
    assert.strictEqual(order.display_err.quotation, "Vendor quotation failed")
    assert.ok(events.indexOf("create:api::dao.shipment-order") < events.indexOf("quote"))
  } finally {
    RatingSvc.quote = originalQuote
    console.error = originalConsoleError
  }
}

async function testDraftQuoteReusesTheSameOrder() {
  orders = []
  events = []
  nextOrderId = 1

  const originalGetLatestFuelCharge = fuelChargeSvc.getLatestFuelCharge
  fuelChargeSvc.getLatestFuelCharge = async () => {
    events.push("quote")
    throw new Error("Rate card quotation failed")
  }

  const user = { id: 7, role: { name: "Authenticated" } }
  try {
    const first = await shipmentSvc.quoteAndSaveDraft({
      orderReq: { ...orderReq },
      user,
    })
    assert.strictEqual(first.order.id, 1)
    assert.strictEqual(first.order.status, "draft")
    assert.strictEqual(first.quotation.error.message, "Rate card quotation failed")
    assert.ok(events.indexOf("create:api::dao.shipment-order") < events.indexOf("quote"))

    const second = await shipmentSvc.quoteAndSaveDraft({
      draftId: first.order.id,
      orderReq: { ...orderReq, receiver_city: "Manchester" },
      user,
    })
    assert.strictEqual(second.order.id, first.order.id)
    assert.strictEqual(orders.length, 1)
    assert.strictEqual(second.order.receiver_city, "Manchester")
  } finally {
    fuelChargeSvc.getLatestFuelCharge = originalGetLatestFuelCharge
  }
}

async function testSaveDraftKeepsPartialOrderWithoutQuote() {
  orders = []
  events = []
  nextOrderId = 1

  const user = { id: 7 }
  const first = await shipmentSvc.saveDraftOrder({
    orderReq: { shipper_city: "Hong Kong" },
    user,
  })
  assert.strictEqual(first.status, "draft")
  assert.strictEqual(first.shipper_city, "Hong Kong")
  assert.deepStrictEqual(first.packages, [])
  assert.strictEqual(Number(first.total_weight), 0)
  assert.ok(!events.includes("quote"))

  const second = await shipmentSvc.saveDraftOrder({
    draftId: first.id,
    orderReq: { shipper_city: "Kowloon", packages: [{ weight: 1, quantity: 2 }] },
    user,
  })
  assert.strictEqual(second.id, first.id)
  assert.strictEqual(second.status, "draft")
  assert.strictEqual(second.shipper_city, "Kowloon")
  assert.strictEqual(orders.length, 1)
  assert.strictEqual(Number(second.total_weight), 2)

  orders = [{ id: 9, user_id: "7", status: "pending", order_id: "SO9" }]
  await assert.rejects(() => shipmentSvc.saveDraftOrder({
    draftId: 9,
    orderReq: { shipper_city: "Hong Kong" },
    user,
  }))
}

async function run() {
  await testPlaceOrderIsSavedBeforeQuotation()
  await testDraftQuoteReusesTheSameOrder()
  await testSaveDraftKeepsPartialOrderWithoutQuote()
  console.log("shipment order draft checks passed")
}

run().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
