export const HK_POSTAL_CODE = "0000"

const POSTAL_RULES = {
  US: {
    pattern: /^\d{5}(-\d{4})?$/,
    message: "Invalid US ZIP",
    placeholder: "e.g. 12345 or 12345-6789",
  },
  CA: {
    pattern: /^[ABCEGHJ-NPRSTVXY]\d[ABCEGHJ-NPRSTV-Z] ?\d[ABCEGHJ-NPRSTV-Z]\d$/i,
    message: "Invalid CA Postal code",
    placeholder: "e.g. A1A 1A1 or A1A1A1",
  },
}

export function invalidPostalMessage(countryA2) {
  return POSTAL_RULES[countryA2]?.message || "Invalid US ZIP / CA Postal code"
}

export function postalPlaceholder(countryA2) {
  return POSTAL_RULES[countryA2]?.placeholder || "input 'N/A' if not applicable"
}

export function isPostalCodeValid(countryA2, postalCode) {
  const rule = POSTAL_RULES[countryA2]
  if (!rule) return true
  const postal = (postalCode || "").trim()
  if (!postal || postal == "N/A") return false
  return rule.pattern.test(postal)
}
