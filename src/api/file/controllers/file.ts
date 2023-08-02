

export default {
  downloadById: async (ctx, next) => {
    const { id: fileId } = ctx.request.query;

    let fileB64 = await strapi.service("api::file.file").downloadFileById(fileId);
    let buffer = Buffer.from(fileB64, 'base64');

    // Set the correct headers for file download
    ctx.set('Content-Type', 'application/octet-stream');
    ctx.set('Content-Disposition', 'attachment; filename=your-download-file-name');

    // ctx.body = fileB64;
    ctx.body = buffer;
  }
};
