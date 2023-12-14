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
});
