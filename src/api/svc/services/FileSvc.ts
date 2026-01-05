
import AWS from 'aws-sdk';
import url from 'url';
import fs from 'fs';
import { v4 as uuid } from 'uuid';
import fileDao from '../../dao/services/file-dao';

export default {
  downloadFileB64ByIdList,
  downloadFileB64ById,
  downloadAndWriteFileById,
  getFileById,
}

async function downloadFileB64ByIdList(fileIdList: string[]) {
  const fileDOList = await fileDao.all({ filter: { id: { $in: fileIdList } } })
  const promiseList = fileDOList.map(file => downloadFileFromS3WithFile(file));
  return await Promise.all(promiseList);
}

async function downloadFileFromS3WithFile(file) {
  const s3File = await downloadFileFromS3(file)
  return { fileId: file.id, data: s3File.Body.toString('base64') };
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
  const dirPath = `./.tmp/file/${uuid()}`;
  const filePath = `${dirPath}/${file.name}.pdf`;
  if (!fs.existsSync(dirPath)) fs.mkdirSync(dirPath, { recursive: true });
  fs.writeFileSync(filePath, s3File.Body as Buffer as NodeJS.ArrayBufferView);

  return {
    reader: fs.createReadStream(filePath),
    cleaner: () => { fs.unlinkSync(filePath) },
  }
}

async function getFileById(fileId) {
  return await strapi.entityService.findOne("plugin::upload.file", fileId);
}

/* Internal */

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