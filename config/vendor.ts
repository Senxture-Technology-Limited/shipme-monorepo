export default ({ env }) => ({
  ups: {
    base_url: env('UPS_BASE_URL'),
  },
  dhl: {
    base_url: env('DHL_BASE_URL'),
  },
  kld: {
    oms: {
      url: env('KLD_OMS_URL'),
      device_id: env('KLD_OMS_DEVICE_ID'),
    },
    ois: {
      url: env('KLD_OIS_URL'),
    },
  },
  fedex: {
    base_url: env('FEDEX_BASE_URL'),
    doc_base_url: env('FEDEX_DOC_BASE_URL'),
    test_base_url: env('FEDEX_TEST_BASE_URL'),
    is_test: env('FEDEX_IS_TEST') == 'true',
    etd: {
      letterhead_image_path: env('FEDEX_ETD_LETTERHEAD_IMAGE_PATH'),
      signature_image_path: env('FEDEX_ETD_SIGNATURE_IMAGE_PATH'),
    },
  },
  k5: {
    base_url: env('K5_BASE_URL'),
  },
});
