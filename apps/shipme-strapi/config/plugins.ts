// ~/strapi-aws-s3/backend/config/plugins.js

module.exports = ({ env }) => ({
  upload: {
    config: {
      provider: 'aws-s3',
      providerOptions: {
        accessKeyId: env('SHIPME_AWS_ACCESS_KEY_ID'),
        secretAccessKey: env('SHIPME_AWS_SECRET_ACCESS_KEY'),
        region: env('SHIPME_AWS_REGION'),
        params: {
          Bucket: env('SHIPME_AWS_S3_BUCKET_NAME'),
        },
      },
      actionOptions: {
        upload: {
          ACL: "private"
        },
        uploadStream: {
          ACL:  "private"
        },
        delete: {},
      },
    },
  },
});