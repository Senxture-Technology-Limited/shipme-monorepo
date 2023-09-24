

export default {
  downloadById: async (ctx, next) => {
    const { id: fileId } = ctx.request.query;

    let fileB64 = await strapi.service("api::file.file").downloadFileById(fileId);

    ctx.body = fileB64;
  }
};
