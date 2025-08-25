export default ({ env }) => ({
  ups: {
    base: env('UPS_BASE_URL'),
    rating: {
      v1_basic: env('UPS_V1_BASIC_RATING_URL'),
      v2_oauth: env('UPS_V2_OAUTH_RATING_URL'),
    },
    shipping: {
      v1_basic: env('UPS_V1_BASIC_SHIPPING_URL'),
      v2_oauth: env('UPS_V2_OAUTH_SHIPPING_URL'),
    },
    upload: {
      v1_basic: env('UPS_V1_BASIC_UPLOAD_URL'),
      v2_oauth: env('UPS_V2_OAUTH_UPLOAD_URL'),
    },
    tracking: {
      v2_oauth: env('UPS_V2_OAUTH_TRACKING_URL'),
    },
  },
  dhl: {
    base: env('DHL_BASE_URL'),
    rating: {
      v1_basic: env('DHL_V1_BASIC_RATING_URL'),
    },
  },
  fedex: {
    v1_oauth: {
      base: env('FEDEX_V1_OAUTH_BASE_URL'),
    },
  },
  kld: {
    ois: {
      base: env('KLD_OIS_BASE_URL'),
    },
  },
  opencage: {
    key: env('OPENCAGE_API_KEY'),
    base: env('OPENCAGE_BASE_URL'),
  },
  webshare: {
    url: env('WEBSHARE_PROXY_URL'),
    key: env('WEBSHARE_API_KEY'),
  },
  sendgrid: {
    apiKey: env('SENDGRID_API_KEY'),
    from: env('SENDGRID_FROM_EMAIL'),
    to: env('SENDGRID_TO_EMAIL'),
  },
  core: {
    base: env('SHIPME_CORE_BASE_URL'),
  }
});
