
import { ADDITIONAL_SERVICE, COMMERCIAL_INVOICE_TYPE, EU_COUNTRY_A2_LIST, FEDEX_ERROR_CODE, ORDER_STATUS, PARTNER, PARTNER_VERSION, SIGNATURE_TYPE, SOURCE, SOURCE_TYPE, TND_PAY_BY } from "../../../helpers/constants";
import { ShipmentOrderDocument, ShipmentOrderResult } from "../../../helpers/model";
import { CREDENTIAL_TYPE, FedexV1BaseClient, getFedexCredential } from "./base";
import { fedexShipDate } from "./rating";
import moment from "moment";
import { FedexV1DocumentClient } from "./document";
import BigNumber from "bignumber.js";
import PartnerRequestResponseDAO from "../../../api/dao/services/PartnerRequestResponseDAO";
import ShipmentOrderDAO from "../../../api/dao/services/ShipmentOrderDAO";
import downloader from "../../../helpers/downloader";
import uploader from "../../../helpers/uploader";
import measureUnitSvc from "../../../api/svc/services/measure-unit-svc";
import FileSvc from "../../../api/svc/services/FileSvc";

class UnitUtils {
  isMetric: boolean;
  weightUnit: string;
  dimensionUnit: string;
}

const FEDEX_CURRENCY_CODE_MAP: Record<string, string> = {
  GBP: "UKL",
  JPY: "JPE",
  SGD: "SID",
}

export function toFedexCurrencyCode(ccy?: string): string | undefined {
  if (!ccy) return ccy
  const code = ccy.trim().toUpperCase()
  return FEDEX_CURRENCY_CODE_MAP[code] || code
}

export class FedexV1ShipmentClient {
  protected baseClient: FedexV1BaseClient;
  protected documentClient: FedexV1DocumentClient;

  constructor(params: { baseClient: FedexV1BaseClient }) {
    this.baseClient = params.baseClient;
    this.documentClient = new FedexV1DocumentClient({ baseClient: params.baseClient });
  }

  async cancel({ credential, order }) {
    if (!order?.track_no) throw new Error("Missing shipment id")
    const fedexCredential = getFedexCredential(credential, false)
    const reqBody = {
      accountNumber: { value: fedexCredential.acctNo },
      emailShipment: false,
      senderCountryCode: order.shipper_country_a2 || "HK",
      deletionControl: "DELETE_ALL_PACKAGES",
      trackingNumber: order.track_no,
    }
    console.log('fedex call cancel', order.track_no)
    const resp = await this.baseClient.put({
      credential: fedexCredential,
      reqBody,
      path: "/ship/v1/shipments/cancel",
      credentialType: CREDENTIAL_TYPE.GENERAL,
      shouldSave: { source: SOURCE.ORDER, source_type: SOURCE_TYPE.ORDER, source_id: order.order_id },
    })
    if (!resp || resp.status >= 300 || resp.data?.output?.cancelledShipment === false) {
      const errors = resp?.data?.errors
      const message = (Array.isArray(errors) && (FEDEX_ERROR_CODE[errors[0]?.code] || errors[0]?.message))
        || resp?.data?.output?.message
        || "FedEx cancellation failed"
      throw new Error(message)
    }
    console.log('fedex call cancel')
    return resp.data
  }

  async ship({ credential, order }: { credential: any, order: any }): Promise<ShipmentOrderResult> {
    let req = this.getDefaultReq()

    const unitUtils = new UnitUtils()
    unitUtils.isMetric = measureUnitSvc.isMetric(order.shipper_country_a2)
    unitUtils.weightUnit = unitUtils.isMetric ? 'KG' : 'LB'
    unitUtils.dimensionUnit = unitUtils.isMetric ? 'CM' : 'IN'

    await this.addAccountToReq({ credential, req });
    await this.addServiceToReq({ order, req });
    await this.addSpotQuoteToReq({ order, req });
    await this.addPackagingTypeToReq({ order, req });
    await this.addAddressToReq({ order, req })
    await this.addPackagesAndReferenceToReq({ order, req, unitUtils })
    await this.addCommercialInvoiceToReq({ credential, order, req, unitUtils })
    await this.addAdditionalLithiumCellsToReq({ order, req })
    await this.addSignatureToReq({ order, req })
    await this.addTaxAndDutyToReq({ credential, order, req })
    await this.addUsEeiToReq({ credential, order, req })
    await this.addLocationToReq({ order , req })
    await this.addVatToReq({ order, req })
    await this.addEoriToReq({ order, req })
    await this.addIossToReq({ order, req })
    // TODO: direct delivery
    // TODO: label format
    // TODO: confirm where is the fedex copy, seems only have copy with pdf but nope for zpl
    // TODO: 電池

    const result = await this.sendReq({ credential, order, req })

    // TODO: pickup, and set prn into result
    // TODO: update track?
    return result
  }

  /* Internal */

  protected async addAccountToReq(params: { credential: any, req: ShipmentReq }) {
    const { credential, req } = params;
    req.accountNumber.value = credential.account_no;
  }

  protected async addServiceToReq(params: { order: any, req: ShipmentReq }) {
    const { order, req } = params;
    req.requestedShipment.serviceType = order.service;
  }

  protected async addSpotQuoteToReq(params: { order: any, req: ShipmentReq }) {
    const { order, req } = params;
    const quoteId = order.credential_rating?.spot_quote?.quote_id;
    if (!quoteId) return;
    req.requestedShipment.variationOptions = [{ id: "GLOBAL-SPOT-IDENTIFIER", values: [`${quoteId}`] }];
  }

  protected async addPackagingTypeToReq(params: { order: any, req: ShipmentReq }) {
    const { order, req } = params;
    const packageType = order.additional?.package_type;
    if (packageType && packageType !== "YOUR_PACKAGING") {
      req.requestedShipment.packagingType = packageType;
    }
  }

  protected async addAddressToReq(params: { order: any, req: ShipmentReq }) {
    const { order, req } = params;

    const shipper_phone_extension = order.shipper_phone_country_code || ""
    const receiver_phone_extension = order.receiver_phone_country_code || ""

    req.requestedShipment.shipper = {
      address: {
        streetLines: [order.shipper_addr, order.shipper_addr_2, order.shipper_street].filter(line => line),
        city: order.shipper_city || order.shipper_country_a2,
        stateOrProvinceCode: order.shipper_spcode,
        postalCode: order.shipper_postcode,
        countryCode: order.shipper_country_a2,
        residential: !!order.shipper_is_residential,
      },
      contact: {
        personName: order.shipper_name,
        phoneNumber: shipper_phone_extension + order.shipper_phone_no,
        companyName: order.shipper_company_name,
        emailAddress: order.shipper_email,
      }
    }

    req.requestedShipment.recipients.push({
      address: {
        streetLines: [order.receiver_addr, order.receiver_addr_2, order.receiver_street].filter(line => line),
        city: order.receiver_city,
        stateOrProvinceCode: order.receiver_spcode,
        postalCode: order.receiver_postcode,
        countryCode: order.receiver_country_a2,
        residential: !!order.receiver_is_residential,
      },
      contact: {
        personName: order.receiver_name,
        phoneNumber: receiver_phone_extension + order.receiver_phone_no,
        companyName: order.receiver_company_name,
        emailAddress: order.receiver_email,
      }
    })
  }

  protected async addPackagesAndReferenceToReq(params: { order: any, req: ShipmentReq, unitUtils: UnitUtils }) {
    const { order, req, unitUtils } = params;

    let referenceList: CustomerReference[] = [];
    if (!!order.shipper_ref_no) referenceList.push({ customerReferenceType: "CUSTOMER_REFERENCE", value: order.shipper_ref_no });
    referenceList.push({
      customerReferenceType: "INVOICE_NUMBER",
      value: `${order.shipme_acct_no || ""} - ${order.billing_weight}`,
    })

    let packages: PackageLineItem[] = []
    order.packages.forEach((pkg, i) => {
      const pkgWeight = unitUtils.isMetric ? pkg.weight : Number(measureUnitSvc.kgToPound(new BigNumber(pkg.weight)).toFixed(2))
      const pkgLength = unitUtils.isMetric ? pkg.length : Number(measureUnitSvc.cmToInch(new BigNumber(pkg.length)).toFixed(2))
      const pkgWidth = unitUtils.isMetric ? pkg.width : Number(measureUnitSvc.cmToInch(new BigNumber(pkg.width)).toFixed(2))
      const pkgHeight = unitUtils.isMetric ? pkg.height : Number(measureUnitSvc.cmToInch(new BigNumber(pkg.height)).toFixed(2))

      packages.push({
        "sequenceNumber": `${i}`,
        "customerReferences": referenceList,
        "weight": { "units": unitUtils.weightUnit, "value": pkgWeight },
        "dimensions": { "length": pkgLength, "width": pkgWidth, "height": pkgHeight, "units": unitUtils.dimensionUnit },
        "groupPackageCount": pkg.quantity,
        "packageSpecialServices": { "specialServiceTypes": [] },
      })
    })
    req.requestedShipment.requestedPackageLineItems = packages;
  }

  protected async addCommercialInvoiceToReq(params: { credential: any, order: any, req: ShipmentReq, unitUtils: UnitUtils }) {
    const { credential, order, req, unitUtils } = params;
    const invoice = order.invoice || {}
    const currency = toFedexCurrencyCode(invoice.ccy)

    // set customs clearance even not required commercial invoice
    let totalCustomsValue = new BigNumber(0)
    let commodityList = []
    for (let product of (invoice.products || [])) {
      const totalValue = new BigNumber(product.unit_value).times(product.no_of_unit).toNumber();
      totalCustomsValue = totalCustomsValue.plus(totalValue);
      const productWeight = unitUtils.isMetric ? product.weight : Number(measureUnitSvc.kgToPound(new BigNumber(product.weight)).toFixed(2))
      commodityList.push({
        "unitPrice": { "amount": product.unit_value, "currency": currency },
        "numberOfPieces": 1,
        "quantity": `${product.no_of_unit}`,
        "quantityUnits": `${product.unit_measurement}`,
        "customsValue": { "amount": totalValue, "currency": currency },
        "countryOfManufacture": product.origin_country_a2,
        "harmonizedCode": product.hs_code,
        "description": product.desc,
        "name": product.desc,
        "weight": { "units": unitUtils.weightUnit, "value": productWeight },
      })
    }

    req.requestedShipment.customsClearanceDetail = {
      "dutiesPayment": {
        "paymentType": "RECIPIENT"
      },
      "totalCustomsValue": {
        "amount": totalCustomsValue.toNumber(),
        "currency": currency,
      },
      commodities: commodityList,
    }

    // purpose of shipment:
    let purposeOfShipment = ""
    switch (order.invoice?.export_reason) {
      case "GIFT":
        purposeOfShipment = "GIFT"
        break;
      case "PERSONAL EFFECTS":
        purposeOfShipment = "PERSONAL_EFFECTS"
        break;
      case "REPAIR":
      case "RETURN":
        purposeOfShipment = "REPAIR_AND_RETURN"
        break;
      case "SAMPLE":
        purposeOfShipment = "SAMPLE"
        break;
      case "SALE":
        purposeOfShipment = "SOLD"
        break;
      case "NOT SOLD":
      default:
        purposeOfShipment = "NOT_SOLD"
        break;
    }
    if (!!purposeOfShipment && purposeOfShipment != "") {
      req.requestedShipment.customsClearanceDetail.commercialInvoice = {
        shipmentPurpose: purposeOfShipment
      }
    }

    if (!!order.additional?.upload) {
      const uploadList = order.additional?.upload;
      let attachedDocument = false
      for (const upload of uploadList) {
        const fileId = upload.upload_file_id;
        if (!fileId) continue;
        const documentReq = {
          "workflowName": "ETDPreshipment",
          "carrierCode": "FDXE",
          "name": `${fileId}.pdf`,
          "contentType": "application/pdf",
          "meta": {
            "shipDocumentType": getUploadDocumentType(upload.type),
            "originCountryCode": `${order.shipper_country_a2}`,
            "destinationCountryCode": `${order.receiver_country_a2}`,
          }
        }
        const document = await this.documentClient.upload({ order: order, credential: credential, fileId: fileId, document: documentReq })
        req.requestedShipment.shipmentSpecialServices.etdDetail.attachedDocuments.push({
          "documentType": upload.type,
          "documentId": document.id,
        })
        attachedDocument = true
      }
      if (attachedDocument && !req.requestedShipment.shipmentSpecialServices.specialServiceTypes.includes("ELECTRONIC_TRADE_DOCUMENTS")) {
        req.requestedShipment.shipmentSpecialServices.specialServiceTypes.push("ELECTRONIC_TRADE_DOCUMENTS");
      }
    }

    switch (order.invoice?.type) {
      case COMMERCIAL_INVOICE_TYPE.REQUIRED:
        req.requestedShipment.shippingDocumentSpecification.shippingDocumentTypes.push("COMMERCIAL_INVOICE");
        req.requestedShipment.shipmentSpecialServices.specialServiceTypes.push("ELECTRONIC_TRADE_DOCUMENTS");
        req.requestedShipment.shipmentSpecialServices.etdDetail.requestedDocumentTypes.push("COMMERCIAL_INVOICE")
        req.requestedShipment.shippingDocumentSpecification.commercialInvoiceDetail = {
          "documentFormat": { "docType": "PDF", "stockType": "PAPER_LETTER" },
          "customerImageUsages": [
            { "id": "IMAGE_1", "type": "LETTER_HEAD" },
            { "id": "IMAGE_2", "type": "SIGNATURE" },
          ]
        }
        break;
      case COMMERCIAL_INVOICE_TYPE.SELF_UPLOAD:
        req.requestedShipment.shipmentSpecialServices.specialServiceTypes.push("ELECTRONIC_TRADE_DOCUMENTS");
        const fileId = order.invoice?.upload_file_id;
        const documentReq = {
          "workflowName": "ETDPreshipment",
          "carrierCode": "FDXE",
          "name": `${fileId}.pdf`,
          "contentType": "application/pdf",
          "meta": {
            "shipDocumentType": "COMMERCIAL_INVOICE",
            "originCountryCode": `${order.shipper_country_a2}`,
            "destinationCountryCode": `${order.receiver_country_a2}`,
          }
        }
        const document = await this.documentClient.upload({ order: order, credential: credential, fileId: fileId, document: documentReq })
        req.requestedShipment.shipmentSpecialServices.etdDetail.attachedDocuments.push({
          "documentType": "COMMERCIAL_INVOICE",
          "documentId": document.id,
        })
        req.requestedShipment.shipmentSpecialServices.etdDetail.requestedDocumentTypes.push("COMMERCIAL_INVOICE")
        break;
    }
  }

  protected async addSignatureToReq(params: { order: any, req: ShipmentReq }) {
    const { order, req } = params;
    let signatureOption = ""

    switch (order.signature_type) {
      case SIGNATURE_TYPE.REQUIRED:
        signatureOption = "DIRECT"
        break;
      case SIGNATURE_TYPE.ADULT_REQUIRED:
        signatureOption = "ADULT"
        break;
      case SIGNATURE_TYPE.NOT_REQUIRED:
      default:
        return;
    }

    req.requestedShipment.requestedPackageLineItems = (req.requestedShipment.requestedPackageLineItems || []).map(pkg => {
      pkg.packageSpecialServices.specialServiceTypes.push("SIGNATURE_OPTION");
      pkg.packageSpecialServices.signatureOptionType = signatureOption;
      return pkg
    })
  }

  protected async addAdditionalLithiumCellsToReq(params: { order: any, req: ShipmentReq }) {
    const { order, req } = params;
    const batteryDetails = getLithiumBatteryDetails(order.additional);
    if (batteryDetails.length <= 0) return;

    req.requestedShipment.requestedPackageLineItems = (req.requestedShipment.requestedPackageLineItems || []).map(pkg => {
      if (!pkg.packageSpecialServices.specialServiceTypes.includes("BATTERY")) {
        pkg.packageSpecialServices.specialServiceTypes.push("BATTERY");
      }
      pkg.packageSpecialServices.batteryDetails = batteryDetails;
      return pkg;
    })
  }

  protected async addTaxAndDutyToReq(params: { credential: any, order: any, req: ShipmentReq }) {
    const { order, req } = params;

    const tnd_pay_by = order.tax_and_duty?.pay_by?.trim()
    const tnd_pay_by_acct = order.tax_and_duty?.pay_by_acct?.trim()

    if (!!tnd_pay_by_acct && tnd_pay_by_acct != "") {
      req.requestedShipment.customsClearanceDetail.dutiesPayment.payor = {
        responsibleParty: { accountNumber: { value: tnd_pay_by_acct } },
      }
    }

    switch (tnd_pay_by) {
      case TND_PAY_BY.SHIPPER:
        req.requestedShipment.customsClearanceDetail.dutiesPayment.paymentType = "SENDER"
        break;
      case TND_PAY_BY.CONSIGNEE:
        req.requestedShipment.customsClearanceDetail.dutiesPayment.paymentType = "RECIPIENT"
        break;
      case TND_PAY_BY.THIRD_PARTY:
        req.requestedShipment.customsClearanceDetail.dutiesPayment.paymentType = "THIRD_PARTY"
        break;
    }
  }

  protected async addUsEeiToReq(params: { credential: any, order: any, req: ShipmentReq }) {
    const { order, req } = params;

    // FedEx requires a shipper TIN for US exports; no real one is collected yet
    if (order.shipper_country_a2 == "US") {
      req.requestedShipment.shipper.tins = [{ tinType: "PERSONAL_NATIONAL", number: "123567" }]
    }
    if (!!order.additional?.eei_no) {
      req.requestedShipment.customsClearanceDetail.exportDetail = {
        destinationControlDetail: {
          statementTypes: order.additional?.eei_statement_type,
        },
        exportComplianceStatement: order.additional?.eei_no,
      }
    } else {
      req.requestedShipment.customsClearanceDetail.exportDetail = {
        b13AFilingOption: "NOT_REQUIRED",
        exportComplianceStatement: "NO_EEI_30_37_A",
      }
    }
  }

  protected async addEoriToReq(params: { order: any, req: ShipmentReq }) {
    const { order, req } = params;
    if (!order.invoice?.eori) { return; }

    let tins = req.requestedShipment.recipients[0].tins || []
    tins.push({ tinType: "BUSINESS_NATIONAL", number: order.invoice?.eori })
    req.requestedShipment.recipients[0].tins = tins
  }

  protected async addVatToReq(params: { order: any, req: ShipmentReq }) {
    const { order, req } = params;
    if (!order.invoice?.vat) { return; }

    let tins = req.requestedShipment.recipients[0].tins || []
    tins.push({ tinType: "BUSINESS_NATIONAL", number: order.invoice?.vat })
    req.requestedShipment.recipients[0].tins = tins
  }

  protected async addLocationToReq(params: { order: any, req: ShipmentReq }) {
    const { order, req } = params;
    const locationId = order.additional?.service_point
    if (!locationId) { return; }

    req.requestedShipment.shipmentSpecialServices.specialServiceTypes.push("HOLD_AT_LOCATION");
    req.requestedShipment.shipmentSpecialServices.holdAtLocationDetail = {
      locationId: locationId,
    }
  }

  protected async addIossToReq(params: { order: any, req: ShipmentReq }) {
    const { order, req } = params;
    const iossNo = `${order.ioss_no || ""}`.replace(/\s/g, "").replace(/^IOSS/i, "").toUpperCase()
    if (!iossNo) { return; }
    if (!EU_COUNTRY_A2_LIST.includes(order.receiver_country_a2)) { return; }

    // FedEx prints only the first shipper TIN on the commercial invoice
    let tins = req.requestedShipment.shipper.tins || []
    tins.unshift({ tinType: "BUSINESS_UNION", number: iossNo })
    req.requestedShipment.shipper.tins = tins
  }

  protected async sendReq(params: { credential: any, order: any, req: ShipmentReq }): Promise<ShipmentOrderResult> {
    const { credential, order, req } = params;
    const path = "/ship/v1/shipments"

    // send request
    const fedexCredential = getFedexCredential(credential, false)
    const resp = await this.baseClient.post({
      credential: fedexCredential, reqBody: req, path: path, credentialType: CREDENTIAL_TYPE.GENERAL,
      shouldSave: { source: SOURCE.ORDER, source_type: SOURCE_TYPE.ORDER, source_id: order.order_id },
    })

    if (resp.status != 200) {
      let display_err = resp.data?.detail || resp.data?.message
      if (!display_err && Array.isArray(resp.data?.errors)) display_err = FEDEX_ERROR_CODE[resp.data?.errors[0].code] || resp.data?.errors[0].code
      await ShipmentOrderDAO.updateById({
        id: order.id, params: {
          status: ORDER_STATUS.PENDING_SUBMIT,
          display_err: { order: display_err },
        }
      })
      throw resp
    }

    // parse response and return result
    const shipment = (resp?.data?.output?.transactionShipments || [])[0];
    const trackNo = shipment.masterTrackingNumber;
    const documentList = await this.uploadShipmentDocuments({ order })

    return {
      orderId: order.order_id,
      trackNo: trackNo,

      documentList: documentList,
    }
  }

  async uploadShipmentDocuments(params: { order: any }): Promise<ShipmentOrderDocument[]> {
    const { order } = params
    const existing = order?.document_list || []
    const records = await PartnerRequestResponseDAO.findRecent({
      partner: PARTNER.FEDEX,
      source: SOURCE.ORDER,
      source_type: SOURCE_TYPE.ORDER,
      source_id: order.order_id,
    })
    const shipment = (records || [])
      .map((record) => (record?.response?.data?.output?.transactionShipments || [])[0])
      .find((item) => !!item)
    if (!shipment) return existing

    const missing = fedexDocumentRefs(shipment).filter((document) => !hasUploadedFile(existing, document.type))
    const additionalMissing = (order.additional?.upload || []).filter((upload) => {
      return !(existing || []).some((document) => document?.file?.id == upload.upload_file_id)
    })
    if (missing.length === 0 && additionalMissing.length === 0) return existing

    const uploaded = await Promise.all(missing.map(async (document): Promise<ShipmentOrderDocument> => {
      const tempPath = await downloader.downloadPdf(document.url)
      const uploadedFile = await uploader.upload(tempPath, "upload")
      return {
        type: document.type?.toLowerCase(),
        format: document.format?.toLowerCase(),
        file: uploadedFile,
      }
    }))
    const additional = []
    for (const upload of additionalMissing) {
      const fileInfo = await FileSvc.getFileById(upload.upload_file_id);
      additional.push({ type: upload.type, format: fileInfo.ext.replace(/^\./, ''), file: fileInfo });
    }
    const missingTypes = new Set(missing.map((document) => document.type))
    const kept = existing.filter((document) => !missingTypes.has(document?.type))
    return [...kept, ...uploaded, ...additional]
  }

  protected getDefaultReq(): ShipmentReq {
    return {
      "requestedShipment": {
        "shipDatestamp": fedexShipDate(),
        "shipper": {
          "address": { "streetLines": [], "city": "", "stateOrProvinceCode": "", "postalCode": "", "countryCode": "", "residential": false },
          "contact": { "personName": "", "phoneNumber": "", "companyName": "", "emailAddress": "" }
        },
        "recipients": [],
        "pickupType": "CONTACT_FEDEX_TO_SCHEDULE",
        "serviceType": "",
        "packagingType": "YOUR_PACKAGING",
        "shippingChargesPayment": { "paymentType": "SENDER" },
        "shipmentSpecialServices": {
          "etdDetail": { "attachedDocuments": [], "requestedDocumentTypes": [] },
          "specialServiceTypes": [],
        },
        "expressFreightDetail": {
          "bookingConfirmationNumber": "",
          "shippersLoadAndCount": 2,
          "packingListEnclosed": true
        },
        "labelSpecification": {
          "labelFormatType": "COMMON2D",
          "imageType": "PDF",
          "labelStockType": "STOCK_4X6"
        },
        "customsClearanceDetail": {
          "dutiesPayment": { "paymentType": "RECIPIENT" },
          "commodities": [],
          "totalCustomsValue": { "amount": 0, "currency": "" },
        },
        "shippingDocumentSpecification": { "shippingDocumentTypes": [] },
        "requestedPackageLineItems": []
      },
      "labelResponseOptions": "URL_ONLY",
      "accountNumber": { "value": "" },
      "shipAction": "CONFIRM",
      "processingOptionType": "ALLOW_ASYNCHRONOUS"
    }
  }
}

/* Models */

interface ShipmentReq {
  requestedShipment: RequestedShipment;
  labelResponseOptions: string;
  accountNumber: ValueWrapper<string>;
  shipAction: string;
  processingOptionType: string;
}

interface RequestedShipment {
  shipDatestamp: string; // The actual date should be a string in the format "YYYY-MM-DD"
  shipper: Shipper;
  recipients: Recipient[];
  pickupType: string;
  serviceType: string;
  packagingType: string;
  shippingChargesPayment: PaymentType;
  shipmentSpecialServices: SpecialServices;
  expressFreightDetail: ExpressFreightDetail;
  labelSpecification: LabelSpecification;
  customsClearanceDetail: CustomsClearanceDetail;
  shippingDocumentSpecification: ShippingDocumentSpecification;
  requestedPackageLineItems: PackageLineItem[];
  variationOptions?: { id: string, values: string[] }[];
}

interface Shipper {
  address: Address;
  contact: Contact;
  tins?: Tin[];
}

interface Recipient {
  address: Address;
  contact: Contact;
  tins?: Tin[];
}

interface Tin {
  tinType: string;
  number: string;
}

interface Address {
  streetLines: string[];
  city: string;
  stateOrProvinceCode: string;
  postalCode: string;
  countryCode: string;
  residential: boolean;
}

interface Contact {
  personName: string;
  phoneNumber: string;
  companyName: string;
  emailAddress: string;
}

interface PaymentType {
  paymentType: string;
}

interface SpecialServices {
  specialServiceTypes: string[];
  etdDetail: EtdDetail;
  holdAtLocationDetail?: HoldAtLocationDetail;
}
interface HoldAtLocationDetail {
  locationId: string;
}

interface EtdDetail {
  attachedDocuments: EtdAttachedDocument[];
  requestedDocumentTypes: string[];
}

interface EtdAttachedDocument {
  documentType: string;
  documentId: string;
}

interface ExpressFreightDetail {
  bookingConfirmationNumber: string;
  shippersLoadAndCount: number;
  packingListEnclosed: boolean;
}

interface LabelSpecification {
  labelFormatType: string;
  imageType: string;
  labelStockType: string;
}

interface CustomsClearanceDetail {
  dutiesPayment: DutiesPayment;
  commodities: Commodity[];
  totalCustomsValue: AmountWrapper<number>;
  commercialInvoice?: CommercialInvoice;
  exportDetail?: {
    destinationControlDetail?: any;
    b13AFilingOption?: string;
    exportComplianceStatement?: string;
    permitNumber?: string;
  };
  shipmentPurpose?: string;
}

interface DutiesPayment {
  payor?: Payor;
  paymentType: string;
}

interface Payor {
  responsibleParty: ResponsibleParty;
}

interface ResponsibleParty {
  accountNumber: ValueWrapper<string>
}

interface CommercialInvoice {
  freightCharge?: AmountWrapper<number>;
  taxesOrMiscellaneousCharge?: AmountWrapper<number>;
  termsOfSale?: string;
  shipmentPurpose?: string;
}

interface Commodity {
  unitPrice: AmountWrapper<string>;
  numberOfPieces: number;
  quantity: string;
  quantityUnits: string;
  customsValue: AmountWrapper<number>;
  countryOfManufacture: string;
  harmonizedCode: string;
  description: string;
  name: string;
  weight: Weight;
}

interface Weight {
  units: string;
  value: number;
}

interface ShippingDocumentSpecification {
  shippingDocumentTypes: string[];
  commercialInvoiceDetail?: DocumentDetail;
}

interface DocumentDetail {
  documentFormat: DocumentFormat;
  customerImageUsages: {
    id: string;
    type: string;
  }[];
}

interface DocumentFormat {
  docType: string;
  stockType: string;
}

interface PackageLineItem {
  sequenceNumber: string;
  customerReferences: CustomerReference[];
  weight: Weight;
  dimensions: Dimensions;
  groupPackageCount: number;
  packageSpecialServices: PackageSpecialServices;
}

interface CustomerReference {
  customerReferenceType: string;
  value: string;
}

interface Dimensions {
  length: string;
  width: string;
  height: string;
  units: string;
}

interface PackageSpecialServices {
  specialServiceTypes: string[];
  signatureOptionType?: string;
  batteryDetails?: BatteryDetail[];
}

interface BatteryDetail {
  batteryMaterialType: string;
  batteryPackingType: string;
  batteryRegulatoryType: string;
}

// Wrapper

interface ValueWrapper<T> {
  value: T;
}

interface AmountWrapper<T> {
  amount: T;
  currency: string;
}

function fedexDocumentRefs(shipment) {
  const documentTypeMap = { "COMMERCIAL_INVOICE": "invoice", "MERGED_LABEL_DOCUMENTS": "label", "LABEL": "label" }
  let documentList = []
  let isLabelDocumentExisted = false
  for (const document of (shipment.shipmentDocuments || [])) {
    let documentType = documentTypeMap[document.contentType];
    if (!documentType) continue

    documentList.push({ type: documentType, format: document.docType, url: document.url });
    if (documentType == "label") isLabelDocumentExisted = true
  }
  if (!isLabelDocumentExisted) {
    for (const piece of (shipment.pieceResponses || [])) {
      for (const document of (piece.packageDocuments || [])) {
        let documentType = documentTypeMap[document.contentType];
        if (!!documentType) documentList.push({ type: documentType, format: document.docType, url: document.url });
      }
    }
  }
  return documentList
}

function hasUploadedFile(documentList, type) {
  return (documentList || []).some((document) => document?.type === type && document?.file?.id)
}

function getUploadDocumentType(type: string): string {
  switch (type) {
    case "ETD_LABEL":
    case "CERTIFICATE_OF_ORIGIN":
    case "COMMERCIAL_INVOICE":
    case "USMCA_CERTIFICATION_OF_ORIGIN":
    case "USMCA_COMMERCIAL_INVOICE_CERTIFICATION_OF_ORIGIN":
    case "PRO_FORMA_INVOICE":
      return type
    default:
      return "OTHER";
  }
}

function getLithiumBatteryDetails(additional: any): BatteryDetail[] {
  const lithiumCells = additional?.lithium_cells;
  const batteryDetails: BatteryDetail[] = [];

  if (additional?.pi966?.is_required || lithiumCells == ADDITIONAL_SERVICE.LITHIUM_CELLS.PI966_SECTION_II) {
    batteryDetails.push({
      batteryMaterialType: "LITHIUM_ION",
      batteryPackingType: "PACKED_WITH_EQUIPMENT",
      batteryRegulatoryType: "IATA_SECTION_II",
    })
  }

  if (additional?.pi967?.is_required || lithiumCells == ADDITIONAL_SERVICE.LITHIUM_CELLS.PI967_SECTION_II) {
    batteryDetails.push({
      batteryMaterialType: "LITHIUM_ION",
      batteryPackingType: "CONTAINED_IN_EQUIPMENT",
      batteryRegulatoryType: "IATA_SECTION_II",
    })
  }

  return batteryDetails;
}