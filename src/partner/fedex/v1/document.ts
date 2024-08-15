import FileSvc from "../../../api/svc/services/FileSvc";
import { CREDENTIAL_TYPE, FedexV1BaseClient, getFedexCredential } from "./base";
import FormData from 'form-data';


export class FedexV1DocumentClient {
  protected baseUrl: string;
  protected baseClient: FedexV1BaseClient;

  constructor(params: { baseClient: FedexV1BaseClient }) {
    this.baseUrl = strapi.config.get("vendor.fedex.doc_base_url");
    this.baseClient = params.baseClient;
  }

  async upload(params: { credential: any, fileId: number, document: Document }) {
    const { credential, fileId, document } = params;
    const { reader, cleaner } = await FileSvc.downloadAndWriteFileById(fileId)

    try {
      const formData = new FormData();
      formData.append('attachment', reader);
      formData.append('document', JSON.stringify(document));

      const fedexCredential = getFedexCredential(credential, false)
      const resp = await this.baseClient.postMultipartForm({
        credential: fedexCredential,
        formData: formData,
        baseUrl: this.baseUrl,
        path: "/documents/v1/etds/upload",
        credentialType: CREDENTIAL_TYPE.GENERAL,
      })

      return { id: resp.data?.output?.meta?.docId }
    } finally {
      cleaner();
    }
  }
}

/* Internal */

export interface Document {
  workflowName: string,
  carrierCode: string,
  name: string,
  contentType: string,
  meta: DocumentMeta,
}

export interface DocumentMeta {
  shipDocumentType: string,
  formCode?: string,
  trackingNumber?: string,
  shipmentDate?: string,
  originLocationCode?: string,
  originCountryCode: string,
  destinationLocationCode?: string,
  destinationCountryCode: string,
}