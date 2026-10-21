export const HK_POSTAL_CODE = "0000"

export function invalidUsCaPostalMessage(countryA2) {
  if (countryA2 === "US") return "Invalid US ZIP"
  if (countryA2 === "CA") return "Invalid CA Postal code"
  return "Invalid US ZIP / CA Postal code"
}

const US_POSTAL = /^\d{5}(-\d{4})?$/
const CA_POSTAL = /^[ABCEGHJ-NPRSTVXY]\d[ABCEGHJ-NPRSTV-Z] ?\d[ABCEGHJ-NPRSTV-Z]\d$/i

export function postalPlaceholder(countryA2) {
  if (countryA2 === "US") return "e.g. 12345 or 12345-6789, or N/A if not applicable"
  if (countryA2 === "CA") return "e.g. A1A 1A1 or A1A1A1, or N/A if not applicable"
  return "input 'N/A' if not applicable"
}

export function isUsOrCa(countryA2) {
  return countryA2 === "US" || countryA2 === "CA"
}

export function isValidUsCaPostal(countryA2, postalCode) {
  const postal = (postalCode || "").trim()
  if (countryA2 === "US") return US_POSTAL.test(postal)
  if (countryA2 === "CA") return CA_POSTAL.test(postal)
  return true
}
