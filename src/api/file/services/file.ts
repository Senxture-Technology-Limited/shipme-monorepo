
const AWS = require('aws-sdk');
const url = require('url');

export default {
  downloadFileById,
}

async function downloadFileById(fileId) {
  const fileRecord = await strapi.entityService.findOne("plugin::upload.file", fileId);
  const awsConfig = strapi.config.get('aws', {})

  // Initialize the Amazon S3 service
  const s3 = new AWS.S3({
    accessKeyId: awsConfig.accessKeyId,
    secretAccessKey: awsConfig.secretAccessKey,
    region: awsConfig.region,
  });

  // Specify the parameters for the S3 getObject call
  let parsedUrl = url.parse(fileRecord.url);
  let key = parsedUrl.pathname.slice(1);
  let params = {
    Bucket: awsConfig.s3.bucket,
    Key: key,
  };

  // Create a read stream from the S3 object
  let file = await s3.getObject(params).promise();
  return file.Body.toString('base64');
}