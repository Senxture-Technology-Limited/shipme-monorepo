
export const VENDOR_MAP = {
  ups: {
    logo: '/images/partners/ups_logo.png',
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
    logo: '/images/partners/dhl_logo.png',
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
    logo: '/images/partners/fedex_logo.jpeg',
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
    package_type_map: {
      YOUR_PACKAGING: { name: 'Your Packaging (自用包裝)' },
      FEDEX_ENVELOPE: { name: 'FedEx Envelope (信封)' },
      FEDEX_PAK: { name: 'FedEx Pak (文件袋)' },
    },
    additional_document: {
      "CERTIFICATE_OF_ORIGIN": {
        label: 'Certificate of Origin',
        value: "CERTIFICATE_OF_ORIGIN",
      },
      "NET_RATE_SHEET": {
        label: 'Net Rate Sheet',
        value: "NET_RATE_SHEET",
      },
      "COMMERCIAL_INVOICE": {
        label: 'Commercial Invoice',
        value: "COMMERCIAL_INVOICE",
      },
      "ETD_LABEL": {
        label: 'ETD Label',
        value: "ETD_LABEL",
      },
      "USMCA_CERTIFICATION_OF_ORIGIN": {
        label: 'USMCA Certification of Origin',
        value: "USMCA_CERTIFICATION_OF_ORIGIN",
      },
      "PRO_FORMA_INVOICE": {
        label: 'Pro Forma Invoice',
        value: "PRO_FORMA_INVOICE",
      },
      "USMCA_COMMERCIAL_INVOICE_CERTIFICATION_OF_ORIGIN": {
        label: 'USMCA Commercial Invoice Certification of Origin',
        value: "USMCA_COMMERCIAL_INVOICE_CERTIFICATION_OF_ORIGIN",
      },
      "OTHER": {
        label: 'Other',
        value: "OTHER",
      },
    }
  },
  kld: {
    name: 'KLD',
    api_version_map: {
      v1: 'v1 - OMS (Quote), OIS (Order)',
    },
  },
  k5: {
    name: 'K5',
    api_version_map: {
      v1: 'v1',
    },
  },
}

const getVendorServiceMapFromVendorMap = () => {
  let vendorServiceMap = {};

  Object.entries(VENDOR_MAP).forEach(([vendor, vendorMap]) => {
    Object.entries(vendorMap.service_map || {}).forEach(([service, serviceMap]) => {
      vendorServiceMap[`${vendor};${service}`] = { ...serviceMap, vendor: vendor }
    })
  })

  return vendorServiceMap
}
export const VENDOR_SERVICE_MAP = getVendorServiceMapFromVendorMap();
