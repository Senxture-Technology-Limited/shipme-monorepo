export default ({ env }) => ({
  ups: {
    base: env('UPS_BASE_URL'),
  },
  dhl: {
    base: env('DHL_BASE_URL'),
  },
});
