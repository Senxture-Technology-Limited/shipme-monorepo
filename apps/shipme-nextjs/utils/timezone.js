import moment from "moment-timezone";

// keep in sync with shipme-strapi src/helpers/utils.ts
const STATE_TIMEZONES = {
  US: {
    "America/New_York": ["CT", "DC", "DE", "FL", "GA", "IN", "KY", "MA", "MD", "ME", "MI", "NC", "NH", "NJ", "NY", "OH", "PA", "RI", "SC", "VA", "VT", "WV"],
    "America/Chicago": ["AL", "AR", "IA", "IL", "KS", "LA", "MN", "MO", "MS", "ND", "NE", "OK", "SD", "TN", "TX", "WI"],
    "America/Denver": ["CO", "ID", "MT", "NM", "UT", "WY"],
    "America/Phoenix": ["AZ"],
    "America/Los_Angeles": ["CA", "NV", "OR", "WA"],
    "America/Anchorage": ["AK"],
    "Pacific/Honolulu": ["HI"],
  },
  CA: {
    "America/Vancouver": ["BC"],
    "America/Edmonton": ["AB", "NT"],
    "America/Regina": ["SK"],
    "America/Winnipeg": ["MB"],
    "America/Toronto": ["ON", "QC"],
    "America/Halifax": ["NS", "PE"],
    "America/Moncton": ["NB"],
    "America/St_Johns": ["NL"],
    "America/Whitehorse": ["YT"],
    "America/Iqaluit": ["NU"],
  },
  AU: {
    "Australia/Sydney": ["NSW", "ACT"],
    "Australia/Melbourne": ["VIC"],
    "Australia/Brisbane": ["QLD"],
    "Australia/Adelaide": ["SA"],
    "Australia/Perth": ["WA"],
    "Australia/Hobart": ["TAS"],
    "Australia/Darwin": ["NT"],
  },
}

// moment lists zones alphabetically, so the first zone can be far from where most shippers are (US -> America/Adak)
const COUNTRY_DEFAULT_TIMEZONES = {
  US: "America/New_York",
  CA: "America/Toronto",
  AU: "Australia/Sydney",
  BR: "America/Sao_Paulo",
  RU: "Europe/Moscow",
  MX: "America/Mexico_City",
  PT: "Europe/Lisbon",
  ES: "Europe/Madrid",
  CL: "America/Santiago",
  MN: "Asia/Ulaanbaatar",
  PG: "Pacific/Port_Moresby",
  GL: "America/Nuuk",
}

export const getTimezoneByCountry = (countryCode, stateCode) => {
  if (!countryCode) return "UTC"
  const country = countryCode.toUpperCase().trim()
  const state = `${stateCode || ""}`.toUpperCase().trim()

  const stateZones = STATE_TIMEZONES[country] || {}
  const stateZone = Object.keys(stateZones).find((zone) => stateZones[zone].includes(state))
  if (stateZone) return stateZone

  if (COUNTRY_DEFAULT_TIMEZONES[country]) return COUNTRY_DEFAULT_TIMEZONES[country]
  const timezones = moment.tz.zonesForCountry(country) || []
  return timezones[0] || "UTC"
}
