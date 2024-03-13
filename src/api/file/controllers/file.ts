import file from "../services/file";


export default {
  downloadById: async (ctx, next) => {
    const { id: fileId } = ctx.request.query;

    let fileB64 = await file.downloadFileB64ById(fileId);

    ctx.body = fileB64;
  }
};
