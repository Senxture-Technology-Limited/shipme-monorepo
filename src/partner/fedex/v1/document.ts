import PartnerRequestResponseDAO from "../../../api/dao/services/PartnerRequestResponseDAO";
import FileSvc from "../../../api/svc/services/FileSvc";
import { SOURCE, SOURCE_TYPE } from "../../../helpers/constants";
import { CREDENTIAL_TYPE, FedexV1BaseClient, getFedexCredential } from "./base";
import FormData from 'form-data';
import fs from 'fs';

export class FedexV1DocumentClient {
  protected baseUrl: string;
  protected baseClient: FedexV1BaseClient;

  constructor(params: { baseClient: FedexV1BaseClient }) {
    this.baseUrl = strapi.config.get("vendor.fedex.doc_base_url");
    this.baseClient = params.baseClient;
  }

  async upload(params: { order: any, credential: any, fileId: number, document: Document }) {
    const { order, credential, fileId, document } = params;
    const { reader, cleaner } = await FileSvc.downloadAndWriteFileById(fileId)

    try {
      const formData = new FormData();
      formData.append('attachment', reader);
      formData.append('document', JSON.stringify(document));

      // save request
      let partnerRequestResponseDO: any = null;
      partnerRequestResponseDO = await PartnerRequestResponseDAO.create({
        partner: credential.partner,
        partner_version: credential.partner_version,
        url: this.baseUrl + "/documents/v1/etds/upload",
        request: {
          document: JSON.stringify(document),
          attachment: `[attached ${fileId}]`,
        },
        response: null,
        source: SOURCE.ORDER,
        source_type: SOURCE_TYPE.DOCUMENT,
        source_id: order.order_id,
      })

      const fedexCredential = getFedexCredential(credential, false)
      const resp = await this.baseClient.postMultipartForm({
        credential: fedexCredential,
        formData: formData,
        baseUrl: this.baseUrl,
        path: "/documents/v1/etds/upload",
        credentialType: CREDENTIAL_TYPE.GENERAL,
      })

      partnerRequestResponseDO = await PartnerRequestResponseDAO.updateById({
        id: partnerRequestResponseDO.id,
        params: { response: { status: resp?.status, headers: resp?.headers, data: resp.data } }
      })

      return { id: resp.data?.output?.meta?.docId }
    } catch(e) {
      console.error('Failed to upload document', JSON.stringify(e.response?.data))
      throw e;
    } finally {
      cleaner();
    }
  }

  async uploadImage(params: { credential: any, path: string, document: ImageDocument }) {
    const { credential, path, document } = params;
    const reader = fs.createReadStream(path);

    const formData = new FormData();
    const documentJson = JSON.stringify(document);
    formData.append('document', documentJson);
    formData.append('attachment', reader);

    const fedexCredential = getFedexCredential(credential, false)
    try {
      const resp = await this.baseClient.postMultipartForm({
        credential: fedexCredential,
        formData: formData,
        baseUrl: this.baseUrl,
        path: "/documents/v1/lhsimages/upload",
        credentialType: CREDENTIAL_TYPE.GENERAL,
      })
      return { id: resp.data?.output?.meta?.imageIndex }
    } catch (e) {
      console.error('Failed to upload image', e.response?.data?.errors)
    }
  }
}

/* Internal */

export interface ImageDocument {
  document: {
    referenceId: string,
    name: string,
    contentType: string,
    meta: { imageType: string, imageIndex: string },
  },
  rules: { workflowName: string },
}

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