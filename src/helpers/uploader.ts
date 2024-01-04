const { v4: uuid } = require('uuid')

export default {
  async uploadBase64(base64: string) {
    const buffer = Buffer.from(base64, 'base64');
    const fileName = `${uuid()}.txt`;

    // Create a virtual file object that can be used by Strapi's upload service
    const file = {
      path: buffer,
      name: fileName,
      type: 'text/plain', // Manually set the MIME type to 'application/pdf'
      size: buffer.length,
    };

    // Mimic the structure of the file upload to use the upload service
    const { optimize } = strapi.plugins.upload.services['image-manipulation'];
    const { upload } = strapi.plugins.upload.services.upload;
    const enhancedFile = await optimize(file);
    const uploadedFile = await upload(enhancedFile, {}); // Second argument can be additional data
    console.log("OMG", JSON.stringify(uploadedFile))

    // Return the uploaded file info
    return uploadedFile;
  }
}