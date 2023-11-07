module.exports = {
  TRACKING_STATUS: {
    DELIVERED: "delivered", // completed
    RETURNED: "returned", // returned to shipper
    PROCESSING: 'processing', // processing

    // list
    FINALIZED_LIST: ['delivered', 'returned']
  },

  // UPS
  UPS_TRACKING_STATUS: {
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
  },
};