const { v4: uuid } = require('uuid')
const path = require('path')
const mime = require('mime-types')
const promisify = require('util').promisify
const fs = require('fs')
const _ = require('lodash')
const mkdirAsync = promisify(fs.mkdir);

export default {
  async uploadBase64Txt(base64: string) {
    const filePath = `./.tmp/${uuid()}.txt`;
    const dirPath = path.dirname(filePath);
    await mkdirAsync(dirPath, { recursive: true });

    const buffer = Buffer.from(base64, 'base64');
    const writeFileAsync = promisify(fs.writeFile);
    await writeFileAsync(filePath, buffer);

    return await this.upload(filePath, 'upload')
  },
  async upload(filePath, saveAs) {
    const stats = await this.getFileDetails(filePath)
    const fileName = path.parse(filePath).base

    const res = await strapi.plugins.upload.services.upload.upload({
      data: { path: saveAs },
      files: {
        path: filePath,
        name: fileName,
        type: mime.lookup(filePath),
        size: stats.size,
      },
    })

    const result = _.first(res)
    await this.deleteFile(filePath)
    return result
  },
  async uploadBuffer(buffer, ext) {
    const filePath = `./.tmp/${uuid()}.${ext}`;
    const dirPath = path.dirname(filePath);
    await mkdirAsync(dirPath, { recursive: true });

    const writeFileAsync = promisify(fs.writeFile);
    await writeFileAsync(filePath, buffer);

    return await this.upload(filePath, 'upload')
  },

  /* Internal */
  getFileDetails(filePath) {
    return new Promise((resolve, reject) => {
      fs.stat(filePath, (err, stats) => {
        if (err) reject(err.message)
        resolve(stats)
      })
    })
  },
  deleteFile(filePath) {
    return new Promise((resolve, reject) => {
      fs.unlink(filePath, (err) => {
        if (err) reject(err.message)
        resolve('deleted')
      })
    })
  },
}