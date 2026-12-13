const assert = require("assert")
const axios = require("axios")
const moment = require("moment-timezone")

process.env.SENDGRID_API_KEY = process.env.SENDGRID_API_KEY || "SG.test-sendgrid-api-key"

// Every carrier URL points at an unresolvable .invalid host, and the axios adapter below answers
// requests in memory, so no test here can reach FedEx, UPS or DHL.
const CONFIG = {
  "url.sendgrid.apiKey": "SG.test-sendgrid-api-key",
  "vendor.fedex.base_url": "https://fedex.invalid",
  "vendor.fedex.test_base_url": "https://fedex-test.invalid",
  "vendor.fedex.is_test": false,
  "url.ups.base": "https://ups.invalid",
  "url.dhl.base": "https://dhl.invalid",
}

let tables = {}
let requests = []
let carrierReplies = {}

function matches(record, where) {
  return Object.entries(where || {}).every(([key, value]) => record[key] == value)
}

function table(uid) {
  if (!tables[uid]) tables[uid] = []
  return tables[uid]
}

function insert(uid, data) {
  const rows = table(uid)
  const row = { id: rows.length + 1, ...data }
  rows.push(row)
  return { ...row }
}

function update(uid, where, data) {
  const row = table(uid).find((r) => matches(r, where))
  if (!row) return null
  Object.assign(row, data)
  return { ...row }
}

global.strapi = {
  config: {
    get(key, fallback) {
      return key in CONFIG ? CONFIG[key] : (fallback ?? "")
    },
  },
  entityService: {
    async create(uid, { data }) { return insert(uid, data) },
    async update(uid, id, { data }) { return update(uid, { id }, data) },
    async findOne(uid, id) { return table(uid).find((r) => r.id == id) || null },
    async findMany(uid) { return [...table(uid)] },
  },
  query(uid) {
    return {
      async findOne({ where }) { return table(uid).find((r) => matches(r, where)) || null },
      async findMany({ where } = {}) { return table(uid).filter((r) => matches(r, where)) },
      async create({ data }) { return insert(uid, data) },
      async update({ where, data }) { return update(uid, where, data) },
    }
  },
}

axios.defaults.adapter = async (config) => {
  const url = new URL(config.url)
  if (!url.hostname.endsWith(".invalid")) throw new Error(`Blocked request to a real host: ${config.url}`)

  const data = typeof config.data == "string" ? safeJson(config.data) : config.data
  const req = { method: config.method.toUpperCase(), url: config.url, path: url.pathname, headers: config.headers, data }
  requests.push(req)

  if (url.pathname.endsWith("/oauth/token")) return reply(config, 200, { access_token: "fake-token", expires_in: "14400", issued_at: `${Date.now()}` })

  const handler = carrierReplies[`${req.method} ${url.pathname}`]
  if (!handler) throw new Error(`No fake reply for ${req.method} ${config.url}`)
  const [status, body] = handler(req)
  if (status >= 200 && status < 300) return reply(config, status, body)

  const error = new Error(`Request failed with status code ${status}`)
  error.isAxiosError = true
  error.response = { status, headers: {}, data: body, config }
  throw error
}

function reply(config, status, data) {
  return { status, statusText: `${status}`, headers: {}, data, config, request: {} }
}

function safeJson(text) {
  try { return JSON.parse(text) } catch (e) { return text }
}

const { getTimezoneByCountry } = require("../dist/src/helpers/utils")
const pickupSvc = require("../dist/src/api/svc/services/pickup-svc").default

const ORDER_UID = "api::dao.shipment-order"
const DETAIL_UID = "api::shipment-order-detail.shipment-order-detail"
const CREDENTIAL_UID = "api::credential.credential"

const SHIPPER_TZ = "America/Los_Angeles"
const tomorrow = moment.tz(SHIPPER_TZ).add(1, "day").format("YYYYMMDD")

function reset() {
  tables = {}
  requests = []
  carrierReplies = {}
}

function addCredential(data) {
  return insert(CREDENTIAL_UID, { blocked: false, details: {}, ...data })
}

function addOrder({ vendor, credential, booking, service = "P" }) {
  return insert(ORDER_UID, {
    order_id: `SO-${vendor}`,
    status: "reviewed",
    review_result: "approved",
    track_no: "TRACK123",
    vendor: vendor,
    service: service,
    shipper_name: "Test Shipper",
    packages: [{ weight: 2, length: 10, width: 10, height: 10, quantity: 1 }],
    credential_rating: { credential: { id: credential.id } },
    prn: booking?.prn || null,
    pickup: {
      is_needed: true,
      shipper_country_a2: "US",
      shipper_spcode: "CA",
      shipper_city: "Los Angeles",
      shipper_postcode: "90001",
      address_line: "1 Test Street",
      company_name: "Test Co",
      phone_no: "5550100",
      pieces: [{ quantity: 1, vendor_service: "65", receiver_country_a2: "GB" }],
      total_weight: 2,
      weight_unit: "KGS",
      pickup_date: tomorrow,
      ready_time: "1000",
      close_time: "1159",
    },
    pickup_booking: booking || null,
  })
}

function getOrder(id) {
  return { ...table(ORDER_UID).find((o) => o.id == id) }
}

async function testTimezoneUsesStateAndCountryDefaults() {
  assert.strictEqual(getTimezoneByCountry("US", "CA"), "America/Los_Angeles")
  assert.strictEqual(getTimezoneByCountry("US", "NY"), "America/New_York")
  assert.strictEqual(getTimezoneByCountry("US"), "America/New_York")
  assert.strictEqual(getTimezoneByCountry("CA", "BC"), "America/Vancouver")
  assert.strictEqual(getTimezoneByCountry("AU", "WA"), "Australia/Perth")
  assert.strictEqual(getTimezoneByCountry("HK"), "Asia/Hong_Kong")
  assert.strictEqual(getTimezoneByCountry(null), "UTC")
}

async function testPickupTimeRules() {
  const now = moment.tz("2026-11-16 09:00", "YYYY-MM-DD HH:mm", "Asia/Hong_Kong")
  const pickup = (date, ready, close) => ({ shipper_country_a2: "HK", pickup_date: date, ready_time: ready, close_time: close })

  pickupSvc.validatePickupTime({ vendor: "fedex", pickup: pickup("20261117", "1000", "1159"), now })
  assert.throws(() => pickupSvc.validatePickupTime({ vendor: "fedex", pickup: pickup("20261118", "1000", "1159"), now }), /at most 1 day/)
  pickupSvc.validatePickupTime({ vendor: "dhl", pickup: pickup("20261118", "1000", "1059"), now })
  assert.throws(() => pickupSvc.validatePickupTime({ vendor: "dhl", pickup: pickup("20261119", "1000", "1059"), now }), /at most 2 day/)
  pickupSvc.validatePickupTime({ vendor: "ups", pickup: pickup("20261118", "1000", "1559"), now })
  assert.throws(() => pickupSvc.validatePickupTime({ vendor: "ups", pickup: pickup("20261118", "1000", "1500"), now }), /at least 6 hour/)
  assert.throws(() => pickupSvc.validatePickupTime({ vendor: "fedex", pickup: pickup("20261116", "0800", "1200"), now }), /in the past/)
}

async function testInitialBookingRecordsFailure() {
  reset()
  const credential = addCredential({ partner: "fedex" })
  const order = addOrder({ vendor: "fedex", credential })
  const booking = await pickupSvc.buildInitialBooking({ credential, order, result: { pickupError: "Pickup not available" } })
  assert.strictEqual(booking.status, "failed")
  assert.strictEqual(booking.prn, null)
  assert.strictEqual(booking.error, "Pickup not available")
  assert.strictEqual(requests.length, 0)
}

async function testFedexScheduleAgainThenCancel() {
  reset()
  const credential = addCredential({ partner: "fedex", partner_version: "v1_oauth", account_no: "FDX1", details: { client_id: "id", client_secret: "secret" } })
  const order = addOrder({ vendor: "fedex", credential, booking: { status: "cancelled", prn: null, history: [] } })
  carrierReplies["POST /pickup/v1/pickups"] = () => [200, { output: { location: "LOSA", pickupConfirmationCode: "1234" } }]
  carrierReplies["PUT /pickup/v1/pickups/cancel"] = () => [200, { output: { pickupConfirmationCode: "1234" } }]

  const booked = await pickupSvc.reschedulePickup({ order: getOrder(order.id), userId: "admin1", pickupDate: tomorrow, readyTime: "1000", closeTime: "1159" })
  assert.strictEqual(booked.status, "scheduled")
  assert.strictEqual(booked.prn, "LOSA1234")
  assert.strictEqual(getOrder(order.id).prn, "LOSA1234")

  const bookReq = requests.find((r) => r.path == "/pickup/v1/pickups")
  const expectedReady = moment.tz(`${tomorrow}1000`, "YYYYMMDDHHmm", SHIPPER_TZ).format("YYYY-MM-DDTHH:mm:ssZ")
  assert.strictEqual(bookReq.data.originDetail.readyDateTimestamp, expectedReady)
  assert.strictEqual(bookReq.data.originDetail.customerCloseTime, "11:59:00")
  assert.strictEqual(bookReq.data.originDetail.pickupDateType, "FUTURE_DAY")
  assert.strictEqual(bookReq.data.associatedAccountNumber.value, "FDX1")

  const cancelled = await pickupSvc.cancelPickup({ order: getOrder(order.id), userId: "admin1" })
  assert.strictEqual(cancelled.status, "cancelled")
  assert.strictEqual(getOrder(order.id).prn, null)
  assert.strictEqual(cancelled.history.length, 2)

  const cancelReq = requests.find((r) => r.path == "/pickup/v1/pickups/cancel")
  assert.strictEqual(cancelReq.method, "PUT")
  assert.strictEqual(cancelReq.data.pickupConfirmationCode, "1234")
  assert.strictEqual(cancelReq.data.location, "LOSA")
  assert.strictEqual(cancelReq.data.scheduledDate, moment(tomorrow, "YYYYMMDD").format("YYYY-MM-DD"))
}

async function testCarrierRejectionMarksFailed() {
  reset()
  const credential = addCredential({ partner: "fedex", partner_version: "v1_oauth", details: { client_id: "id", client_secret: "secret" } })
  const order = addOrder({ vendor: "fedex", credential, booking: { status: "failed", prn: null, history: [] } })
  carrierReplies["POST /pickup/v1/pickups"] = () => [400, { errors: [{ code: "PICKUP.NOT.AVAILABLE", message: "Pickup not available" }] }]

  await assert.rejects(
    () => pickupSvc.reschedulePickup({ order: getOrder(order.id), userId: "admin1", pickupDate: tomorrow, readyTime: "1000", closeTime: "1159" }),
    /Schedule pickup failed: Pickup not available/,
  )
  const saved = getOrder(order.id).pickup_booking
  assert.strictEqual(saved.status, "failed")
  assert.strictEqual(saved.error, "Pickup not available")
}

async function testGuardsStopBeforeCallingCarrier() {
  reset()
  const credential = addCredential({ partner: "fedex" })
  const scheduled = addOrder({ vendor: "fedex", credential, booking: { status: "scheduled", prn: "LOSA1", history: [] } })
  await assert.rejects(
    () => pickupSvc.reschedulePickup({ order: getOrder(scheduled.id), userId: "admin1", pickupDate: tomorrow, readyTime: "1000", closeTime: "1159" }),
    /cancel it first/,
  )

  const failed = addOrder({ vendor: "fedex", credential, booking: { status: "failed", prn: null, history: [] } })
  await assert.rejects(() => pickupSvc.cancelPickup({ order: getOrder(failed.id), userId: "admin1" }), /no scheduled pickup/)

  const tooShort = addOrder({ vendor: "fedex", credential, booking: { status: "failed", prn: null, history: [] } })
  await assert.rejects(
    () => pickupSvc.reschedulePickup({ order: getOrder(tooShort.id), userId: "admin1", pickupDate: tomorrow, readyTime: "1000", closeTime: "1030" }),
    /at least 2 hour/,
  )

  const kldCredential = addCredential({ partner: "kld" })
  const kld = addOrder({ vendor: "dhl", credential: kldCredential, booking: { status: "failed", prn: null, history: [] } })
  await assert.rejects(() => pickupSvc.cancelPickup({ order: getOrder(kld.id), userId: "admin1" }), /cannot be managed/)

  assert.strictEqual(requests.length, 0)
}

async function testDhlScheduleAgainThenCancel() {
  reset()
  const credential = addCredential({ partner: "dhl", partner_version: "v1_basic", account_no: "DHL1", username: "u", password: "p", display_name: "Shipme DHL" })
  const order = addOrder({ vendor: "dhl", credential, booking: { status: "cancelled", prn: null, history: [] } })
  carrierReplies["POST /pickups"] = () => [201, { dispatchConfirmationNumbers: ["PRG201"] }]
  carrierReplies["DELETE /pickups/PRG201"] = () => [200, {}]

  const booked = await pickupSvc.reschedulePickup({ order: getOrder(order.id), userId: "admin1", pickupDate: tomorrow, readyTime: "1000", closeTime: "1059" })
  assert.strictEqual(booked.prn, "PRG201")

  const bookReq = requests.find((r) => r.path == "/pickups")
  const expectedPlanned = moment.tz(`${tomorrow}1000`, "YYYYMMDDHHmm", SHIPPER_TZ).format("YYYY-MM-DDTHH:mm:ss [GMT]Z")
  assert.strictEqual(bookReq.data.plannedPickupDateAndTime, expectedPlanned)
  assert.strictEqual(bookReq.data.shipmentDetails[0].shipmentTrackingNumber, "TRACK123")
  assert.strictEqual(bookReq.data.accounts[0].number, "DHL1")

  await pickupSvc.cancelPickup({ order: getOrder(order.id), userId: "admin1", reason: "Customer request" })
  const cancelReq = requests.find((r) => r.method == "DELETE")
  const cancelUrl = new URL(cancelReq.url)
  assert.strictEqual(cancelUrl.pathname, "/pickups/PRG201")
  assert.strictEqual(cancelUrl.searchParams.get("reason"), "Customer request")
  assert.strictEqual(cancelUrl.searchParams.get("requestorName"), "Shipme DHL")
  assert.strictEqual(getOrder(order.id).pickup_booking.status, "cancelled")
}

async function testUpsCancel() {
  reset()
  const basic = addCredential({ partner: "ups", partner_version: "v1_basic" })
  const basicOrder = addOrder({ vendor: "ups", credential: basic, booking: { status: "scheduled", prn: "UPS1", history: [] } })
  await assert.rejects(() => pickupSvc.cancelPickup({ order: getOrder(basicOrder.id), userId: "admin1" }), /UPS OAuth credential/)
  assert.strictEqual(requests.length, 0)

  const oauth = addCredential({ partner: "ups", partner_version: "v2_oauth", details: { client_id: "id", client_secret: "secret" } })
  const oauthOrder = addOrder({ vendor: "ups", credential: oauth, booking: { status: "scheduled", prn: "UPS2", credential_id: oauth.id, history: [] } })
  carrierReplies["DELETE /api/shipments/v2409/pickup/02"] = () => [200, { PickupCancelResponse: { Response: { ResponseStatus: { Code: "1" } } } }]

  const cancelled = await pickupSvc.cancelPickup({ order: getOrder(oauthOrder.id), userId: "admin1" })
  assert.strictEqual(cancelled.status, "cancelled")
  const cancelReq = requests.find((r) => r.method == "DELETE")
  assert.strictEqual(cancelReq.headers.Prn, "UPS2")
}

async function testDeletingOrderCancelsPickup() {
  reset()
  const fedex = addCredential({ partner: "fedex", partner_version: "v1_oauth", details: { client_id: "id", client_secret: "secret" } })
  const scheduledRef = { location: "LOSA", confirmation_code: "1234", scheduled_date: "2026-11-18" }
  const order = addOrder({ vendor: "fedex", credential: fedex, booking: { status: "scheduled", prn: "LOSA1234", ref: scheduledRef, history: [] } })
  carrierReplies["PUT /pickup/v1/pickups/cancel"] = () => [200, { output: { pickupConfirmationCode: "1234" } }]

  const cancelled = await pickupSvc.cancelPickupForDeletedOrder({ order: getOrder(order.id), userId: "admin1" })
  assert.strictEqual(cancelled.status, "cancelled")
  assert.strictEqual(requests.filter((r) => r.path == "/pickup/v1/pickups/cancel").length, 1)

  const rejected = addOrder({ vendor: "fedex", credential: fedex, booking: { status: "scheduled", prn: "LOSA9", ref: { ...scheduledRef, confirmation_code: "9" }, history: [] } })
  carrierReplies["PUT /pickup/v1/pickups/cancel"] = () => [400, { errors: [{ message: "Pickup already dispatched" }] }]
  await assert.rejects(() => pickupSvc.cancelPickupForDeletedOrder({ order: getOrder(rejected.id), userId: "admin1" }), /Pickup already dispatched/)
  assert.strictEqual(getOrder(rejected.id).pickup_booking.status, "scheduled")

  requests = []
  const failed = addOrder({ vendor: "fedex", credential: fedex, booking: { status: "failed", prn: null, history: [] } })
  assert.strictEqual(await pickupSvc.cancelPickupForDeletedOrder({ order: getOrder(failed.id), userId: "admin1" }), null)

  const upsBasic = addCredential({ partner: "ups", partner_version: "v1_basic" })
  const ups = addOrder({ vendor: "ups", credential: upsBasic, booking: { status: "scheduled", prn: "UPS1", history: [] } })
  assert.strictEqual(await pickupSvc.cancelPickupForDeletedOrder({ order: getOrder(ups.id), userId: "admin1" }), null)

  const kld = addOrder({ vendor: "dhl", credential: addCredential({ partner: "kld" }), booking: { status: "scheduled", prn: "K1", history: [] } })
  assert.strictEqual(await pickupSvc.cancelPickupForDeletedOrder({ order: getOrder(kld.id), userId: "admin1" }), null)
  assert.strictEqual(requests.length, 0)
}

async function testNoRealHostWasCalled() {
  for (const req of requests) assert.ok(new URL(req.url).hostname.endsWith(".invalid"), req.url)
}

async function run() {
  const originalConsoleError = console.error
  console.error = () => {}
  try {
    await testTimezoneUsesStateAndCountryDefaults()
    await testPickupTimeRules()
    await testInitialBookingRecordsFailure()
    await testFedexScheduleAgainThenCancel()
    await testCarrierRejectionMarksFailed()
    await testGuardsStopBeforeCallingCarrier()
    await testDhlScheduleAgainThenCancel()
    await testUpsCancel()
    await testDeletingOrderCancelsPickup()
    await testNoRealHostWasCalled()
  } finally {
    console.error = originalConsoleError
  }
  console.log("pickup checks passed")
}

run().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
