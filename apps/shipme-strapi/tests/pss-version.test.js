const assert = require("assert")

process.env.SENDGRID_API_KEY = process.env.SENDGRID_API_KEY || "SG.test-sendgrid-api-key"

const VERSION_UID = "api::dao.vendor-country-pss-version"
const PSS_UID = "api::dao.vendor-country-pss"
const store = { [VERSION_UID]: [], [PSS_UID]: [] }
const TABLE_UID = { vendor_country_pss_versions: VERSION_UID, vendor_country_psses: PSS_UID }
let nextId = 1

function matches(record, where = {}) {
  return Object.entries(where).every(([key, condition]) => {
    const value = record[key]
    if (condition && typeof condition === "object" && !(condition instanceof Date)) {
      if ("$null" in condition) return condition.$null ? value == null : value != null
      if ("$lte" in condition) return value <= condition.$lte
      if ("$in" in condition) return condition.$in.includes(value)
      throw new Error(`unsupported condition ${JSON.stringify(condition)}`)
    }
    return value === condition
  })
}

function sortBy(list, orderBy = []) {
  return [...list].sort((a, b) => {
    for (const order of orderBy) {
      const [column, direction] = Object.entries(order)[0]
      if (a[column] === b[column]) continue
      return (a[column] < b[column] ? -1 : 1) * (direction === "desc" ? -1 : 1)
    }
    return 0
  })
}

function query(uid) {
  return {
    async findOne({ where, orderBy }) {
      return sortBy(store[uid].filter((r) => matches(r, where)), orderBy)[0] || null
    },
    async findMany({ where }) {
      return store[uid].filter((r) => matches(r, where))
    },
    async update({ where, data }) {
      const record = store[uid].find((r) => matches(r, where))
      Object.assign(record, data)
      return record
    },
  }
}

// Minimal knex stand-in for the createVersion transaction.
function trx(table) {
  const uid = TABLE_UID[table]
  let where = {}
  const builder = {
    where(w) { where = w; return builder },
    forUpdate() { return builder },
    async select() { return store[uid].filter((r) => matches(r, where)) },
    async first() { return store[uid].find((r) => matches(r, where)) },
    async insert(data) {
      for (const row of Array.isArray(data) ? data : [data]) store[uid].push({ id: nextId++, ...row })
    },
  }
  return builder
}

global.strapi = {
  config: { get: () => "" },
  query,
  db: {
    query,
    connection: {
      async transaction(fn) {
        const snapshot = { [VERSION_UID]: [...store[VERSION_UID]], [PSS_UID]: [...store[PSS_UID]] }
        try {
          return await fn(trx)
        } catch (err) {
          Object.assign(store, snapshot)
          throw err
        }
      },
    },
  },
}

const pss = require("../dist/src/api/svc/services/pss-svc")
const pssSvc = pss.default
const { PSS_COUNTRY_ALPHA_2_LIST } = require("../dist/src/helpers/pss-country")
const moment = require("moment-timezone")

function addVersion(fields, pssValue) {
  const version = { id: nextId++, vendor: "ups", service: "65", delivery_type: "export", cancelled_at: null, ...fields }
  store[VERSION_UID].push(version)
  for (const country of PSS_COUNTRY_ALPHA_2_LIST) {
    store[PSS_UID].push({ id: nextId++, version_id: version.id, vendor: version.vendor, service: version.service, delivery_type: version.delivery_type, country_alpha_2: country, pss: pssValue })
  }
  return version
}

function fullRows(value) {
  return PSS_COUNTRY_ALPHA_2_LIST.map((country, i) => ({ country_alpha_2: country, pss: value, line: i + 2 }))
}

function dayOffset(days) {
  return moment().tz(pss.PSS_TIMEZONE).add(days, "day").format("YYYY-MM-DD")
}

async function run() {
  // effective dates switch at 00:00 Asia/Singapore
  assert.strictEqual(pss.toPssDate("2026-11-30T15:59:59Z"), "2026-11-30")
  assert.strictEqual(pss.toPssDate("2026-12-01T00:00:00+08:00"), "2026-12-01")

  // row validation
  assert.deepStrictEqual(pss.parseRows(fullRows("1.5")).issues, [])
  assert.strictEqual(pss.parseRows(fullRows("1.5")).value.length, 251)
  const badRows = fullRows("2")
  badRows[0] = { country_alpha_2: "ZZ", pss: "1", line: 2 }
  badRows[1] = { country_alpha_2: "ae", pss: "-1", line: 3 }
  badRows[2] = { country_alpha_2: "AF", pss: "1.234", line: 4 }
  badRows[3] = { country_alpha_2: "AF", pss: "1", line: 5 }
  badRows[4] = { country_alpha_2: "AI", pss: "", line: 6 }
  const issues = pss.parseRows(badRows).issues
  assert.deepStrictEqual(issues, [
    "Line 2: unknown country code ZZ",
    "Line 3: PSS for AE must be a number of 0 or more, got \"-1\"",
    "Line 4: PSS for AF has more than 2 decimal places",
    "Line 5: duplicate country AF",
  ])
  assert.deepStrictEqual(pss.parseRows(fullRows(0)).issues, [])

  // missing and blank countries become 0 and are listed
  const sparseRows = fullRows("2").filter((row) => row.country_alpha_2 !== "AD")
  sparseRows.find((row) => row.country_alpha_2 === "GB").pss = ""
  const sparse = pss.parseRows(sparseRows)
  assert.deepStrictEqual(sparse.issues, [])
  assert.deepStrictEqual(sparse.defaultedCountryList, ["AD", "GB"])
  assert.strictEqual(sparse.value.length, 251)
  assert.strictEqual(sparse.value.find((row) => row.country_alpha_2 === "AD").pss, 0)
  assert.strictEqual(sparse.value.find((row) => row.country_alpha_2 === "GB").pss, 0)
  assert.strictEqual(sparse.value.find((row) => row.country_alpha_2 === "US").pss, 2)

  // request validation
  const pastIssues = pss.checkVersionReq({ vendor: "kld", service: "65", deliveryType: "both", effectiveAt: dayOffset(-1), rows: fullRows("1") }).issues
  assert.strictEqual(pastIssues.length, 3)
  assert.ok(pastIssues[0].startsWith("vendor must be one of"))
  assert.ok(pastIssues[1].startsWith("delivery_type must be one of"))
  assert.ok(pastIssues[2].startsWith("effective_at cannot be in the past"))
  assert.deepStrictEqual(pss.checkVersionReq({ vendor: "UPS", service: "65", deliveryType: "Export", effectiveAt: dayOffset(0), rows: fullRows("1") }).issues, [])

  // resolution by order date
  const v1 = addVersion({ version: 1, effective_at: "1970-01-01" }, 10)
  const v2 = addVersion({ version: 2, effective_at: "2026-12-01" }, 20)
  const v3 = addVersion({ version: 3, effective_at: "2026-12-01", cancelled_at: new Date() }, 30)
  const tuple = { vendor: "ups", service: "65", deliveryType: "export", countryAlpha2: "GB" }
  assert.strictEqual((await pssSvc.getCountryPss({ ...tuple, at: "2026-11-30T15:59:59Z" })).pss, 10)
  assert.strictEqual((await pssSvc.getCountryPss({ ...tuple, at: "2026-11-30T16:00:00Z" })).pss, 20)
  assert.strictEqual(await pssSvc.getCountryPss({ ...tuple, service: "07", at: "2026-12-05" }), null)

  const today = pss.toPssDate()
  assert.deepStrictEqual(pss.pickActiveVersions([v1, v2, v3], "2026-11-30").map((v) => v.id), [v1.id])
  assert.deepStrictEqual(pss.pickActiveVersions([v1, v2, v3], "2026-12-01").map((v) => v.id), [v2.id])

  // listing, preview, create and cancel
  const statusMap = Object.fromEntries((await pssSvc.listVersions({})).map((v) => [v.version, v.status]))
  assert.deepStrictEqual(statusMap, today >= "2026-12-01"
    ? { 1: "inactive", 2: "active", 3: "cancelled" }
    : { 1: "active", 2: "scheduled", 3: "cancelled" })

  const activeValue = today >= "2026-12-01" ? 20 : 10
  const template = await pssSvc.getTemplate({ vendor: "ups", service: "65", deliveryType: "export" })
  assert.strictEqual(template.rows.length, 251)
  assert.strictEqual(template.rows.find((r) => r.country_alpha_2 === "GB").pss, activeValue)
  assert.strictEqual(template.rows.find((r) => r.country_alpha_2 === "TP").country_name, "East Timor (legacy code)")
  const blankTemplate = await pssSvc.getTemplate({ vendor: "dhl", service: "Y", deliveryType: "import" })
  assert.strictEqual(blankTemplate.base_version, null)
  assert.ok(blankTemplate.rows.every((r) => r.pss === null))

  const changedRows = fullRows(String(activeValue))
  changedRows.find((r) => r.country_alpha_2 === "GB").pss = "12.5"
  const futureDate = dayOffset(30)
  const preview = await pssSvc.previewVersion({ vendor: "ups", service: "65", deliveryType: "export", effectiveAt: futureDate, rows: changedRows })
  assert.deepStrictEqual(preview.issues, [])
  assert.deepStrictEqual(preview.defaulted_list, [])
  assert.deepStrictEqual(preview.change_list, [{ country_alpha_2: "GB", country_name: "United Kingdom", from: activeValue, to: 12.5 }])

  const created = await pssSvc.createVersion({ vendor: "ups", service: "65", deliveryType: "export", effectiveAt: futureDate, rows: changedRows, remarks: " Dec peak ", uploadedBy: "ops@shipme" })
  assert.strictEqual(created.version, 4)
  assert.strictEqual(created.status, "scheduled")
  assert.strictEqual(created.country_count, 251)
  assert.strictEqual(created.uploaded_by, "ops@shipme")
  assert.strictEqual(created.remarks, "Dec peak")
  assert.strictEqual(store[PSS_UID].filter((r) => r.version_id === created.id).length, 251)
  assert.strictEqual((await pssSvc.getCountryPss({ ...tuple, at: moment.tz(futureDate, pss.PSS_TIMEZONE).toDate() })).pss, 12.5)

  const rowCountBefore = store[PSS_UID].length
  await assert.rejects(
    pssSvc.createVersion({ vendor: "ups", service: "65", deliveryType: "export", effectiveAt: futureDate, rows: changedRows }),
    (err) => err instanceof pss.PssValidationError && /Another version already takes effect/.test(err.message),
  )
  assert.strictEqual(store[PSS_UID].length, rowCountBefore)
  const takenPreview = await pssSvc.previewVersion({ vendor: "ups", service: "65", deliveryType: "export", effectiveAt: futureDate, rows: changedRows })
  assert.deepStrictEqual(takenPreview.issues, [`Version 4 already takes effect on ${futureDate}; cancel it first or pick another date`])

  await assert.rejects(pssSvc.cancelVersion({ versionId: v1.id }), /already in effect/)
  await assert.rejects(pssSvc.cancelVersion({ versionId: v3.id }), /already cancelled/)
  const cancelled = await pssSvc.cancelVersion({ versionId: created.id, cancelledBy: "ops@shipme" })
  assert.strictEqual(cancelled.status, "cancelled")
  assert.strictEqual(cancelled.cancelled_by, "ops@shipme")
  // with version 4 cancelled, that date falls back to version 2 (effective 2026-12-01)
  assert.strictEqual((await pssSvc.getCountryPss({ ...tuple, at: moment.tz(futureDate, pss.PSS_TIMEZONE).toDate() })).pss, 20)

  const recreated = await pssSvc.createVersion({ vendor: "ups", service: "65", deliveryType: "export", effectiveAt: futureDate, rows: changedRows })
  assert.strictEqual(recreated.version, 5)

  const activeRows = await pssSvc.listActiveRows()
  assert.strictEqual(activeRows.length, 251)
  assert.ok(activeRows.every((r) => r.pss === activeValue))

  console.log("pss version checks passed")
}

run().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
