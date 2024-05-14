import FileSvc from "../../svc/services/FileSvc";


export default {
  downloadById: async (ctx, next) => {
    const { id: fileId } = ctx.request.query;

    let fileB64 = await FileSvc.downloadFileB64ById(fileId);

    ctx.body = fileB64;
  }
};
