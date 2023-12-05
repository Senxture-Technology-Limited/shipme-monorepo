
export default {
  ERRORS: {
    // Common (00)
  
    // Credential (01)
    MISSING_CREDENTIAL_WITHOUT_DISCOUNT: { code: "0101", message: "[0101] Unexpected Error" },
    CREDENTIAL_MISSING_PARTNER: { code: "0102", message: "[0102] Unexpected Error" },
  
    // Vendor (02)
    VENDOR_INVALID_RESP: { code: "0201", message: "[0201] Invalid Vendor Response" },
  
    // Tracking (03)
    TRACKING_NOT_FOUND: { code: "0301", message: "[0301] Tracking Not Found" },
  }
}

/* Errors */

export interface ResultError {
  code: string
  message: string
}
