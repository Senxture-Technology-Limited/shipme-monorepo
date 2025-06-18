export const PARTNER = {
  UPS: 'ups',
  DHL: 'dhl',
  FEDEX: 'fedex',
  KLD: 'kld',
  K5: 'k5',
}

export const VENDOR = {
  UPS: 'ups',
  DHL: 'dhl',
  FEDEX: 'fedex',
}

export const PARTNER_VERSION = {
  UPS: {
    V1_BASIC: 'v1_basic',
    V2_OAUTH: 'v2_oauth',
  },
  DHL: {
    V1_BASIC: 'v1_basic',
  },
  FEDEX: {
    V1_OAUTH: 'v1_oauth',
  },
  KLD: {
    V1: 'v1',
  },
  K5: {
    V1: 'v1',
  },
}

export const PARTNER_MAP = {
  ups: {
    logo: './assets/images/partners/ups_logo.png',
    name: 'UPS',
    service_map: {
      '65': {
        name: 'Saver',
        upsCopySymbol: '1P',
        default: true,
      },
      '08': {
        name: 'Expedited',
        upsCopySymbol: '2',
      },
      '07': {
        name: 'Express',
        upsCopySymbol: '1',
      },
      '96': {
        name: 'Worldwide Express Freight',
        upsCopySymbol: '1P',
      },
    },
    api_version_map: {
      v1_basic: 'v1 - Basic',
      v2_oauth: 'v2 - OAuth',
    },
    zone_map: {
      '1': 'Zone 1',
      '2': 'Zone 2',
      '3': 'Zone 3',
      '4': 'Zone 4',
      '5': 'Zone 5',
      '6': 'Zone 6',
      '7': 'Zone 7',
      '8': 'Zone 8',
      '9': 'Zone 9',
      '10': 'Zone 10',
    },
  },
  dhl: {
    logo: './assets/images/partners/dhl_logo.png',
    name: 'DHL',
    service_map: {
      'P': {
        name: 'Express Worldwide nondoc',
        default: true,
      },
    },
    api_version_map: {
      v1_basic: 'v1 - Basic',
    },
    zone_map: {
      '1': 'Zone 1',
      '2': 'Zone 2',
      '3': 'Zone 3',
      '4': 'Zone 4',
      '5': 'Zone 5',
      '6': 'Zone 6',
      '7': 'Zone 7',
      '8': 'Zone 8',
      '9': 'Zone 9',
      '10': 'Zone 10',
    },
  },
  fedex: {
    logo: './assets/images/partners/fedex_logo.png',
    name: 'FedEx',
    api_version_map: {
      v1_oauth: 'v1 - OAuth',
    },
    service_map: {
      'FEDEX_INTERNATIONAL_PRIORITY': {
        name: 'FedEx International Priority®',
        default: true,
      },
      'INTERNATIONAL_ECONOMY': {
        name: 'FedEx International Economy®',
      },
      'FEDEX_INTERNATIONAL_CONNECT_PLUS': {
        name: 'FedEx International Connect Plus®️',
      },
      'INTERNATIONAL_PRIORITY_FREIGHT': {
        name: 'FedEx® International Priority Freight',
      },
      'INTERNATIONAL_ECONOMY_FREIGHT': {
        name: 'FedEx International Economy® Freight',
      },
    },
  },
}

export const VENDOR_SERVICE_CHARGE_MAP = {
  ups: {
    '541': "DIRECT DELIVERY ONLY",
    '121': "SIGNATURE REQUIRED",
    '378': "DUTY & TAX SURCHARGE",
    '270': "RESIDENTIAL DELIVERY",
  },
  dhl: {
    'SA': "SIGNATURE REQUIRED",
    'SD': "SIGNATURE REQUIRED",
    'DD': "DUTY & TAX SURCHARGE",
    'TK': "RESIDENTIAL DELIVERY",
  },
  fedex: {
    'SIGNATURE_OPTION': "SIGNATURE REQUIRED",
    'RESIDENTIAL_DELIVERY': "RESIDENTIAL DELIVERY",
  },
}

export const ORDER_STATUS = {
  PENDING_SUBMIT: 'pending_submit',
  PENDING: 'pending',
  REVIEWED: 'reviewed',
}

export const TRACKING_STATUS = {
  PENDING_PICKUP: { // waiting for pickup
    code: "pending_pickup",
    track_after_mins: 15,
  },
  DELIVERED: { // completed
    code: "delivered",
  },
  RETURNED: { // returned to shipper
    code: "returned",
  },
  PROCESSING: {
    code: 'processing',
    track_after_mins: 120,
  },
  ERROR: { // some errors occured
    code: "error",
  },
}

export const ONGOING_TRACKING_STATUS_CODE_LIST = [
  TRACKING_STATUS.PENDING_PICKUP.code,
  TRACKING_STATUS.PROCESSING.code,
]

export const FINALIZED_TRACKING_STATUS_CODE_LIST = [
  TRACKING_STATUS.DELIVERED.code,
  TRACKING_STATUS.RETURNED.code,
]

export const SIGNATURE_TYPE = {
  NOT_REQUIRED: "",
  REQUIRED: "1",
  ADULT_REQUIRED: "2",
}

// source
export const SOURCE = {
  ORDER: "order",
}

// the action type of the source
export const SOURCE_TYPE = {
  ORDER: "order",
  PICKUP: "pickup",
  DOCUMENT_AWB: "document_awb",
  DOCUMENT_INVOICE: "document_invoice",
  DOCUMENT_COPY: "document_copy",
}

export const TRANSPORTATION_PAY_BY = {
  SHIPPER: "shipper",
  RECEIVER: "receiver",
  THIRD_PARTY: "third_party",
  FREIGHT_COLLECT: "freight_collect",
}

export const TND_PAY_BY = {
  SHIPPER: "shipper",
  CONSIGNEE: "consignee",
  THIRD_PARTY: "third_party",
}

export const COMMERCIAL_INVOICE_TYPE = {
  REQUIRED: "required",
  SELF_UPLOAD: "self_upload",
}

export const ADDITIONAL_SERVICE = {
  LITHIUM_CELLS: {
    NOT_APPLICABLE: "",
    PI966_SECTION_II: "pi966_2",
    PI967_SECTION_II: "pi967_2",
  }
}

/* UPS */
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

export const UPS_COPY = {
  services: {
    "65": { display: "Express Saver", symbol: "1P" },
    "08": { display: "Expedited", symbol: "2" },
    "07": { display: "Express", symbol: "1" },
    "96": { display: "Worldwide Express Freight", symbol: "1P" },
  }
}

export const UPS_UNIT = {
  KG: "KGS",
  POUND: "LBS",
  CM: "CM",
  INCH: "IN",
}

/* DHL */
export const DHL_SERVICE_CODE = {
  SIGNATURE: 'SA',
  ADULT_SIGNATURE: 'SD',
  RESIDENTIAL_DELIVERY: 'TK',
  FUEL_SURCHARGE: 'FE',
  TAX_AND_DUTY_PAID_BY_SHIPPER: 'DD',
  RECEIVER_PAID: 'DE',
  DECLARED_VALUE: 'WO',
  PI966_SECTION_II: 'HD',
  PI967_SECTION_II: 'HV',
  PAPERLESS: 'PK',
}

export const DHL_TRACKING_STATUS = {
  SUCCESS: 'Success',
}

/* Fedex */
export const FEDEX = {
  RATE_REQUEST_TYPE: {
    OFFICIAL: 'LIST',
    ACCT_DISCOUNT: 'ACCOUNT',
  },
}

export const FEDEX_TRACKING_STATUS = {
  ORDER_CREATED: "OC",
  PICKED_UP: "PU",
  ARRIVED_AT_FEDEX_LOCATION: "AR",
  DEPARTED_FEDEX_LOCATION: "DP",
  IN_TRANSIT: "IT",
  DELIVERED: "DL",
  AT_FEDEX_FACILITY: "AF",
  NET_HOLIDAY: "NH",
  SHIPMENT_CANCELLED: "CA",
  DELIVERY_EXCEPTION: "DE",
}

/* Result */

export class Result<T> {
  data: T;
  error: ResultError;

  constructor({ data, error }: { data: T, error: ResultError }) {
    this.data = data
    this.error = error
  }
}

/* Errors */

export interface ResultError {
  code: string,
  message: string,
  meta: any,
}

export const ERRORS = {
  // Common (00)
  UNEXPECTED_ERROR: { code: "0001", message: "[0001] Please contact admin.", explaination: "unexpected error happens, please find developer" },
  SYSTEM_DB_DUPLICATED: { code: "0002", message: "[0002] Please contact admin.", explaination: "duplicated db records" },
  INVALID_REQUEST: { code: "0003", message: "[0003] Invalid Request", explaination: "invalid request" },

  // Credential (01)
  MISSING_CREDENTIAL_WITHOUT_DISCOUNT: { code: "0101", message: "[0101] Please contact admin.", explaination: "missing credential without discount" },
  CREDENTIAL_MISSING_PARTNER: { code: "0102", message: "[0102] Please contact admin.", explaination: "credential is missing 'partner'" },
  CREDENTIAL_INVALID: { code: '0103', message: "[0103] Please contact admin.", explaination: "credential is invalid" },
  CREDENTIAL_NOT_FOUND: { code: '0104', message: "[0104] Please contact admin.", explaination: "credential not found" },
  CREDENTIAL_JUST_BLOCKED: { code: '0105', message: "[0105] Please retry again.", explaination: "credential is just blocked" },

  // Vendor (02)
  VENDOR_INVALID_RESP: { code: "0201", message: "[0201] Please contact admin.", explaination: "vendor returned invalid response" },
  OIS_TOKEN_ACK_FALSE: { code: "0202", message: "[0202] Please contact admin.", explaination: "OIS auth token return ack false" },
  OIS_INVALID_RESP: { code: "0203", message: "[0203] Please contact admin.", explaination: "OIS invalid response" },

  // Tracking (03)
  TRACKING_NOT_FOUND: { code: "0301", message: "[0301] Tracking Not Found", explaination: "tracking not found" },

  // Order (04)
  ORDER_UNSUPPORTED_NO_COLLECTION: { code: "0401", message: "[0401] Unsupported Order", explaination: "missing public / assigned rate card" },
  ORDER_UNSUPPORTED_NO_RATECARD: { code: "0402", message: "[0402] Unsupported Order", explaination: "order weight / zone is not supported by rate card" },
  ORDER_UNSUPPORTED_MISSING_PSS: { code: "0403", message: "[0403] Unsupported Order", explaination: "missing PSS" },
  ORDER_UNSUPPORTED_NO_RATING: { code: "0404", message: "[0404] Unsupported Order", explaination: "no valid credential rating" },
  ORDER_UNSUPPORTED_COUNTRY: { code: "0405", message: "[0405] Unsupported Country", explaination: "unsupported country" },

  // Batch Order (05)
  BATCH_ORDER_NOT_FOUND: { code: "0501", message: "[0501] Batch Order Not Found", explaination: "batch order not found" },
  BATCH_ORDER_MISSING_CUSTOMER_NO: { code: "0502", message: "[0502] Missing Customer No.", explaination: "batch order must include customer no." },
  BATCH_ORDER_MISSING_CREDENTIAL: { code: "0503", message: "[0503] Missing Credential", explaination: "batch order must assign credentials" },
}