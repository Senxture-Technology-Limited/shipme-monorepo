// keep in sync with PICKUP_RULES in shipme-strapi src/api/svc/services/pickup-svc.ts
const PICKUP_RULES = {
  fedex: { windowMinutes: 120, maxDaysAhead: 1 },
  dhl: { windowMinutes: 60, maxDaysAhead: 2 },
  ups: { windowMinutes: 360, maxDaysAhead: 2 },
}

const DEFAULT_PICKUP_RULE = { windowMinutes: 360, maxDaysAhead: 1 }

export const getPickupRule = (vendor) => PICKUP_RULES[vendor] || DEFAULT_PICKUP_RULE

export const PICKUP_STATUS_DISPLAY = {
  scheduled: { label: "Scheduled", color: "green" },
  failed: { label: "Failed", color: "red" },
  cancelled: { label: "Cancelled", color: "default" },
}
