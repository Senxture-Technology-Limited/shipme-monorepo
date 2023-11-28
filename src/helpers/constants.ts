export const PARTNER = {
  UPS: 'ups',
  DHL: 'dhl',
  FEDEX: 'fedex',
  KLD: 'kld',
}

export const VENDOR = {
  UPS: 'ups',
  DHL: 'dhl',
  FEDEX: 'fedex',
}

export const TRACKING_STATUS = {
  DELIVERED: "delivered", // completed
  RETURNED: "returned", // returned to shipper
  PROCESSING: 'processing', // processing

  // list
  FINALIZED_LIST: ['delivered', 'returned']
}

// UPS
export const UPS_TRACKING_STATUS = {
  DELIVERED: 'D',
  IN_TRANSIT: 'I',
  BILLING_INFO_RECEIVED: 'M',
  BILLING_INFO_VOIDED: 'MV',
  PICKUP: 'P',
  EXCEPTION: 'X', // TODO: TBC how to handle
  RETURNED: 'RS',
  DELIVERED_ORIGIN_CFS: 'DO', // Freight Only
  DELIVERED_DESTINATION_CFS: 'DD', // Freight Only
  WAREHOUSING: 'W', // Freight Only
  NOT_AVAILABLE: 'NA',
  OUT_FOR_DELIVERY: 'O',

  // list
  FINALIZED_LIST: ['D', 'RS', 'DD']
}

// Errors
export const ERRORS = {
  // Common (00)

  // Credential (01)
  MISSING_CREDENTIAL_WITHOUT_DISCOUNT: { code: "0101", message: "[0101] Unexpected Error" },
  CREDENTIAL_MISSING_PARTNER: { code: "0102", message: "[0102] Unexpected Error" },
}