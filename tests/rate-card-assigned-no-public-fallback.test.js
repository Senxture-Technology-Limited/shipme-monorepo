const assert = require("assert")

global.strapi = {
  db: {
    query(uid) {
      return {
        async findMany({ where }) {
          if (uid === "api::dao.rate-card-group-member") {
            const rows = [
              { group_id: "assigned-group", collection_id: "assigned-ups" },
              { group_id: "public-group", collection_id: "public-fedex" },
            ]
            return rows.filter((row) => matchesWhere(row, where))
          }
          if (uid === "api::dao.rate-card-group") {
            const rows = [
              { group_id: "assigned-group", is_draft: false },
              { group_id: "public-group", is_draft: false },
            ]
            return rows.filter((row) => matchesWhere(row, where))
          }
          if (uid === "api::dao.rate-card-collection") {
            const rows = [
              {
                collection_id: "assigned-ups",
                vendor: "ups",
                vendor_service: "65",
                delivery_type: "export",
                collection_type: "freight",
                public: false,
                package_type: null,
              },
              {
                collection_id: "public-fedex",
                vendor: "fedex",
                vendor_service: "FEDEX_INTERNATIONAL_PRIORITY",
                delivery_type: "export",
                collection_type: "freight",
                public: true,
                package_type: null,
              },
            ]
            return rows.filter((row) => matchesWhere(row, where))
          }
          return []
        },
      }
    },
  },
}

const assignmentDao = require("../dist/src/api/dao/services/rate-card-assignment-dao").default
const rateCardSvc = require("../dist/src/api/svc/services/rate-card-svc").default

async function run() {
  const originalAll = assignmentDao.all

  try {
    assignmentDao.all = async () => [{
      source_type: "customer",
      source_id: "C1",
      rate_card_collection_id: "assigned-ups",
    }]

    const assignedMatch = await rateCardSvc.matchRateCardCollectionByCustomer({
      customerNo: "C1",
      vendor: "ups",
      service: "65",
      isExport: true,
    })
    assert.strictEqual(assignedMatch.collection_id, "assigned-ups")

    const missingAssignedService = await rateCardSvc.matchRateCardCollectionByCustomer({
      customerNo: "C1",
      vendor: "fedex",
      service: "FEDEX_INTERNATIONAL_PRIORITY",
      isExport: true,
    })
    assert.strictEqual(missingAssignedService, null)

    assignmentDao.all = async () => []
    const publicMatch = await rateCardSvc.matchRateCardCollectionByCustomer({
      customerNo: "C2",
      vendor: "fedex",
      service: "FEDEX_INTERNATIONAL_PRIORITY",
      isExport: true,
    })
    assert.strictEqual(publicMatch.collection_id, "public-fedex")

    console.log("rate-card assigned no-public-fallback checks passed")
  } finally {
    assignmentDao.all = originalAll
  }
}

function matchesWhere(row, where) {
  return Object.entries(where || {}).every(([key, expected]) => {
    const value = row[key]
    if (expected && typeof expected === "object" && "$in" in expected) {
      return expected.$in.includes(value)
    }
    if (expected && typeof expected === "object" && "$null" in expected) {
      return expected.$null ? value == null : value != null
    }
    return value === expected
  })
}

run().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
