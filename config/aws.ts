export default ({ env }) => ({
  accessKeyId: env('SHIPME_AWS_ACCESS_KEY_ID'),
  secretAccessKey: env('SHIPME_AWS_SECRET_ACCESS_KEY'),
  region: env('SHIPME_AWS_REGION'),
  s3: {
    bucket: env('SHIPME_AWS_S3_BUCKET_NAME'),
  },
});
