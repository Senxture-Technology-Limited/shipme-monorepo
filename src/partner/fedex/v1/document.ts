import file from "../../../api/file/services/file";
import { FedexV1BaseClient } from "./base";
import FormData from 'form-data';


export class FedexV1DocumentClient {
  protected baseClient: FedexV1BaseClient;

  constructor(params: { baseClient: FedexV1BaseClient }) {
    this.baseClient = params.baseClient;
  }

  async upload(params: { credential: any, fileId: number }) {
    const { credential, fileId } = params;
    const { reader, cleaner } = await file.downloadAndWriteFileById(fileId)

    try {
      const formData = new FormData();
      formData.append('attachment', reader);
      formData.append('document', "");

      const resp = await this.baseClient.postMultipartForm({
        credential: credential,
        formData: formData,
        path: "/documents/v1/etds/upload",
      })

      const document = resp.data?.output?.meta
      return {
        id: document.docId,
      }
    } finally {
      cleaner();
    }
  }
}