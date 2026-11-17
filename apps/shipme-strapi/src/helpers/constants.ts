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
      'Y': {
        name: 'Express 12:00 nondoc',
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
  DRAFT: 'draft',
  PENDING_SUBMIT: 'pending_submit',
  PENDING: 'pending',
  REVIEWED: 'reviewed',
  CANCELLED: 'cancelled',
}

export const CLOSED_ORDER_STATUSES = [ORDER_STATUS.CANCELLED]

export const PICKUP_STATUS = {
  SCHEDULED: 'scheduled',
  FAILED: 'failed',
  CANCELLED: 'cancelled',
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

export const EU_COUNTRY_A2_LIST = [
  "AT", "BE", "BG", "CY", "CZ", "DE", "DK", "EE", "ES", "FI", "FR", "GR", "HR", "HU",
  "IE", "IT", "LT", "LU", "LV", "MT", "NL", "PL", "PT", "RO", "SE", "SI", "SK",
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
  DOCUMENT: "document",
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
  NO_SIGNATURE_REQUIRED: 'SX',
  SIGNATURE: 'SA',
  ADULT_SIGNATURE: 'SD',
  RESIDENTIAL_DELIVERY: 'TK',
  FUEL_SURCHARGE: 'FF',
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

export const FEDEX_ERROR_CODE = {
  "SHIPMENT.VAGUECOMMODITYDESC.ERROR": "The description for commodity is vague.",
  "SHIPMENT.COMMODITYDESC.VAGUE.NOTALLOWED": "The description for commodity is vague.",
  "RECIPIENTCONTACT.PHONENUMBER.NOTSUPPORTED": "Convenient Delivery Options will not be provided with recipient’s landline number. Moving forward, please provide valid mobile phone number.",
  "RECIPIENTCONTACT.PHONENUMBER.INVALID": "Recipient’s phone number format is not matching with recipient's country code",
  "EXPORTDETAIL.B13AFILLINGOPTION.REQUIRED": "The Canada export declaration is required for this shipment. Please update and try again.",
  "EXPORTDETAIL.B13AFILINGOPTION.INVALID": "Canada export declaration filing option is missing or invalid. Please update and try again.",
  "EXPORTDETAIL.B13AFILLINGOPTION.CANNOTBERETURNED": "Export declaration document cannot be returned for canada export declaration. Please update and try again.",
  "SHIPMENT.CANCELEDWITHOUTPICKUP.SUCCESS": "The shipment has been successfully cancelled without pickup.",
  "SHIPMENT.CANCELEDWITHOUTPICKUP.FAILURE": "The shipment can't be cancelled.",
  "SHIPMENT.PACKAGEDIMENSION.INVALID": "The dimensions entered for this package is invalid.",
  "SHIPMENT.COUNT.INVALID": "The package count is blank or invalid.",
  "SHIPMENT.POSTALANDCOUNTRYCODE.MISMATCH": "The postal or routing code and country do not match. Please correct and try again.",
  "SHIPMENT.SHIPPERPHONENUMBER.REQUIRED": "A phone number is required.",
  "SHIPMENT.CUSTOMERREFERANCEVALUE.TOOLONG": "Customer referance value is too long.",
  "SHIPMENT.SPECIALSERVICE.NOTALLOWED": "Service not allowed with this pickup type method.",
  "SHIPMENT.GROUNDORHOMEDELIVERY.NOTENABLED": "FedEx Ship Manager is unable to process your FedEx Ground® or FedEx Home Delivery® request at this time.",
  "SHIPMENT.POSTALCODE.INVALID": "Invalid ZIP/Postal code. Please correct and try again.",
  "SHIPMENT.LOADCOUNT.INVALID": "Invalid shipper load and count.",
  "SHIPMENT.POSTALCODE.NOSERVICE": "Service is not available to this ZIP/Postal Code. Please select another service or enter an alternate ZIP/Postal Code supported by this service.",
  "SHIPMENT.SHIPPINGDOCUMENT.PROHIBITED": "A FedEx-generated document is prohibited for the shipment.",
  "SHIPMENT.SERVICETYPE.INVALID": "Invalid service type.",
  "SHIPMENT.PACKAGETYPE.INVALID": "Invalid packaging type.",
  "SHIPMENT.CURRENCYCODE.INVALID": "Currency is invalid.",
  "SHIPMENT.INCONSISTANTWEIGHTDIMENSION.ERROR": "Package weight is inconsistent with dimension units , please use only English or Metric.",
  "SHIPMENT.STATEPOSTAL.MISMATCH": "The state and postal code do not match.",
  "ADDRESS.DETAILS.REQUIRED": "Address is required.",
  "ADDRESS.MINIMUMLENGTH.REQUIRED": "Address must be at least 3 characters.",
  "CARRIAGEVALUE.EXCEEDS.CUSTOMVALUE": "The carriage value cannot exceed the customs value. The carriage value is optional.",
  "CARRIAGEVALUE.NONNUMERIC.REQUIRED": "Enter a numeric value for declared/carriage value.",
  "CITYNAME.MINIMUMLENGTH.ERROR": "City name must be at least 3 characters.",
  "COMPANYNAME.MINIMUMLENGTH.ERROR": "Company name must be at least 3 characters.",
  "CONTACT.NAME.REQUIRED": "Contact name is required.",
  "CONTACTNAME.MINIMUMLENGTH.ERROR": "Contact name must be at least 3 characters.",
  "COUNTRY.LOCATION.REQUIRED": "Select a Country/Location.",
  "COUNTRY.POSTALCODEORZIP.INVALID": "Invalid postal code/ZIP for the country selected. Please correct and try again.",
  "CURRENCY.TYPE.INVALID": "The currency type you selected is invalid. Please select another currency type.",
  "CURRENCYTYPE.CADORUSD.REQUIRED": "CAD or USD are the only currency types available. Please select CAD or USD as your currency type.",
  "CUSTOMSVALUE.NONNUMERIC.ERROR": "Enter a numeric value for customs value.",
  "CUSTOMVALUE.LIMITEXCEEDS.ERROR": "The total declared value for customs entered exceeds the limit for FedEx® International services.",
  "DECLAREDVALUE.EXCEEDS.ERROR": "Declared Value exceeds allowed limit. Please update and try again.",
  "ACCOUNT.NUMBER.INVALID": "Invalid account number.",
  "SHIPPER.POSTALSTATE.MISMATCH": "Shipper Postal-State Mismatch. Please correct and try again.",
  "ACCOUNT.AUTHORIZATION.ERROR": "Invalid Express account number.",
  "ACCOUNT.NUMBER.NOTFOUND": "Account Number not in database. Please check the number entered and try again.",
  "ACCOUNT.SERVICESPROHIBITED.ERROR": "This account is currently prohibited from shipping alcoholic beverages to this destination. Please verify that the shipment is properly declared.",
  "ACCOUNT.THIRDPARTYPAYER.UNAUTHORIZED": "The 3rd party payer account is not authorized for this specific shipment. Please use another account or contact.",
  "ACCOUNT.VIOLATION.ERROR": "This account has been identified to have previous account violations on file. Shipping has been disabled.",
  "ACCOUNTNUMBER.REGISTRATION.REQUIRED": "Please enter a valid 9-digit FedEx account number or register for a new FedEx account number.",
  "ACCOUNTPRIVILEGE.DANGEROUSGOODS.NOTELIGIBLE": "Account not eligible for dangerous goods.",
  "ACCOUNTPRIVILEGE.SHIPSMART.NOTALLOWED": "ShipSmart is only available for U.S. accounts. Please choose a different account or shipment method.",
  "CARRIAGEVALUECURRENCY.CUSTOMSVALUECURRENCY.MISMATCH": "All Currency Types in the Requested Shipment must match.Please update and try again.",
  "CITYCODE.ZIPCODE.NOTMATCH": "ZIP/Postal Code and City do not match. Please correct and try again.",
  "CITYNAME.POSTALCODE.INVALID": "Invalid city name or postal code. Please correct and try again.",
  "CODAMT.LIMIT.REQUIRED": "COD Amount must be between $1.00 and $9,999,999.99.",
  "CODFLGAMT.NOTFORNONCODSHIPMENT.VALIDATION": "COD flags/amount cannot be set for non-COD shipment.",
  "SHIPPING.DOCUMENT.REQUIRED": "Document is required to process your electronic trade document request.",
  "COMMODITY.DESCRIPTION.REQUIRED": "A commodity description is required.",
  "COMMODITYWEIGHT.GREATERTHAN.PACKAGEWEIGHT": "Total commodities weight is greater than the package weight. Please check each commodities weight entered.",
  "PACKAGECOUNT.EXCEEDS.MAXIMUM": "Number of packages exceeds maximum.",
  "COUNTRY.CODE.INVALID": "Specified country code is invalid.",
  "COUNTRY.NONDOCSHIPPING.NOTAVAILABLE": "Non-Document shipping not available for this country.",
  "SERVICETYPE.PICKUPMETHOD.UNSUPPORTED": "Service is not allowed with the pickup method.",
  "SPECIALSERVICE.NOT.SUPPORTED.DESTINATION": "Special service is not supported for the destination.",
  "COUNTRY.SELECTEDSERVICE.INVALID": "Invalid country/location for the service selected.",
  "COUNTRYOFMANUFACTURE.COMMODITY.INVALID": "Invalid country of manufacture for commodity.",
  "DECLARED.VALUE.EXCEEDSLIMIT": "The maximum declared value is USD50,000.",
  "CUSTOMERPRIVILEGE.DANGEROUSGOODS.NOTELIGIBLE": "Customer is not eligible to ship dangerous goods.",
  "CUSTOMS.DESCRIPTION.INCOMPLETE": "The description is incomplete and will not be accepted by customs. Please enter a detailed description of the contents being shipped.",
  "CUSTOMS.VALUE.INVALID": "Customs value must be numeric.",
  "COMMODITY.COUNT.EXCEEDED": "The total count of commodities can not exceed 999.",
  "DANGEROUSGOODS.DATA.INVALID": "The uploaded dangerous goods data is no longer valid for trackingnumber.Please update the dangerous goods data and re-ship.",
  "DANGEROUSGOODS.VIOLATIONS.ERROR": "Your shipment is not allowed because of dangerous goods,hazardous materials or dry ice violations that limit your shipping options.",
  "POSTALCODE.ZIPCODE.REQUIRED": "Postal code/ZIP is required",
  "SHIPMENT.DANGEROUSGOODS.NOTALLOWED": "Your shipment is not allowed because of dangerous goods, hazardous materials or dry ice violations that limit your shipping options.",
  "SHIPPINGOPTION.DRYICE.VIOLATION": "Your shipment is not allowed because of dangerous goods, hazardous materials or dry ice violations that limit your shipping options.",
  "ACCOUNTNUMBER.MINIMUMLENGTH.REQUIRED": "Enter a valid 9-digit FedEx account number.",
  "": "",
  "RECIPIENTS.ADDRESSSTATEORPROVINCECODE.MISMATCH": "State/Province code and address do not match. Please correct and try again.",
}

// Sendgrid
export const SENDGRID_TEMPLATE = {
  SHIPME_INTERNAL: 'd-c8264ff2ce1c454682f2672f4e6d65c7',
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