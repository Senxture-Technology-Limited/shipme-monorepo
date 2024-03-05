
import AWS from 'aws-sdk';
import url from 'url';
import path from 'path';
import fs from 'fs';
import { v4 as uuid } from 'uuid';

export default {
  downloadFileB64ById,
  downloadAndWriteFileById,
}

async function downloadFileB64ById(fileId) {
  const file = await getFileById(fileId)
  const s3File = await downloadFileFromS3(file)
  return s3File.Body.toString('base64');
}

async function downloadAndWriteFileById(fileId) {
  const file = await getFileById(fileId)
  const s3File = await downloadFileFromS3(file)

  // Write the file to a temporary location
  const path = `./.tmp/file/${uuid()}/${file.name}.pdf`;
  fs.writeFileSync(path, s3File.Body as Buffer);

  return {
    reader: fs.createReadStream(path),
    cleaner: () => { fs.unlinkSync(path) },
  }
}

/* Internal */

async function getFileById(fileId) {
  return await strapi.entityService.findOne("plugin::upload.file", fileId);
}

async function downloadFileFromS3(file) {
  const awsConfig = strapi.config.get('aws', {})

  // Initialize the Amazon S3 service
  const s3 = new AWS.S3({
    accessKeyId: awsConfig.accessKeyId,
    secretAccessKey: awsConfig.secretAccessKey,
    region: awsConfig.region,
  });

  // Specify the parameters for the S3 getObject call
  let parsedUrl = url.parse(file.url);
  let key = parsedUrl.pathname.slice(1);
  let params = {
    Bucket: awsConfig.s3.bucket,
    Key: key,
  };

  // Create a read stream from the S3 object
  return await s3.getObject(params).promise()
}