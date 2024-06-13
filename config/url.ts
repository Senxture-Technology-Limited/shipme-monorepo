export default ({ env }) => ({
  ups: {
    base: env('UPS_BASE_URL'),
    rating: {
      v1_basic: env('UPS_V1_BASIC_RATING_URL'),
      v2_oauth: env('UPS_V2_OAUTH_RATING_URL'),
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
});
