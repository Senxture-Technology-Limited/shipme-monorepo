import PartnerRequestResponseDAO from "../../../api/dao/services/PartnerRequestResponseDAO";
import ShipmentOrderDAO from "../../../api/dao/services/ShipmentOrderDAO";
import { ORDER_STATUS, PARTNER, PARTNER_VERSION, SOURCE, SOURCE_TYPE, TND_PAY_BY } from "../../../helpers/constants";
import downloader from "../../../helpers/downloader";
import { Channel, ShipmentOrderDocument, ShipmentOrderResult } from "../../../helpers/model";
import uploader from "../../../helpers/uploader";
import { K5V1BaseClient } from "./base";
import BigNumber from 'bignumber.js';

export class K5V1ShipmentClient {
  protected baseClient: K5V1BaseClient;

  constructor(params: { baseClient: K5V1BaseClient }) {
    this.baseClient = params.baseClient;
  }

  async ship(params: { credential: any, channel: Channel, order: any }): Promise<ShipmentOrderResult> {
    const { credential, channel, order } = params;
    let req = await this.getDefaultReq({ channel, order })

    await this.addShipperToReq({ order, channel, req });
    await this.addReceiverToReq({ order, req });
    await this.addPackagesToReq({ order, req })
    await this.addCommercialInvoiceToReq({ order, req })
    await this.addSignatureToReq({ order, req })
    await this.addTaxAndDutyToReq({ order, req })
    await this.addVatEoriToReq({ order, req })
    // TODO: direct delivery
    // TODO: label format
    // TODO: OMG confirm where is the ups copy etc.
    // TODO: OMG 電池

    const result = await this.sendReq({ credential, order, req: { OrderType: "4", OrderDatas: [req] } })

    // TODO: OMG pickup, and set prn into result
    // TODO: OMG update track?
    return result
  }

  /* Internal */

  async getDefaultReq(params: { channel: Channel, order: any }): Promise<Record<string, any>> {
    const { channel, order } = params;
    return {
      CustomerNumber: `${order.id}`,
      ChannelCode: channel.code,
      CountryCode: order.receiver_country_a2,
      GoodsType: "WPX",
      Note: (order.shipme_acct_no || "") + " - " + order.billing_weight,
      FeePayData: { FeePayType: "PP" },
      FeeInfo: {
        Description: order.spec_good_desc,
      },
    }
  }

  async addShipperToReq({ order, channel, req }) {
    const shipFromAddress = [order.shipper_addr, order.shipper_addr_2, order.shipper_street].filter(line => line).join(", ")
    req["Sender"] = {
      "Name": order.shipper_name,
      "Company": order.shipper_company_name || channel?.companyName,
      "Addres": shipFromAddress,
      "Mobile": order.shipper_phone_extension + order.shipper_phone_no,
      "Post": order.shipper_postcode,
      "Province": order.shipper_spcode,
      "City": order.shipper_city || order.shipper_country_a2,
      "Email": order.shipper_email,
    }
  }

  async addReceiverToReq({ order, req }) {
    let data = {
      "Name": order.receiver_name,
      "Company": order.receiver_company_name,
      "Tel": `${order.receiver_phone_extension || ""}${order.receiver_phone_no}`,
      "Mobile": order.receiver_mobile_no,
      "Province": order.receiver_spcode,
      "City": order.receiver_city || order.receiver_country_a2,
      "Post": order.receiver_postcode,
      "Email": order.receiver_email,
    }

    let i = 1
    for (const addr of [order.shipper_addr, order.shipper_addr_2, order.shipper_street].filter(line => line)) {
      data[`Addres${i}`] = addr;
      i++;
    }

    req["Recipient"] = data;
  }

  async addCommercialInvoiceToReq({ order, req }) {
    if (order.invoice?.type != "required") return

    let feeInfo = req.FeeInfo || {}
    feeInfo["IsPaperLess"] = "1"
    feeInfo["ExportType"] = "SALE"; // TODO: OMG, confirm allowed export type

    let orderItemList = []
    order.invoice?.products?.forEach((product) => {
      orderItemList.push({
        "Cnname": product.desc,
        "Enname": product.desc,
        "Price": product.unit_value,
        "Num": product.no_of_unit,
        "Money": order.invoice?.ccy,
        "Unit": product.unit_measurement,
        "CustomsCode": product.hs_code,
        "Origin": product.origin_country_a2,
      })
    })

    req.FeeInfo = feeInfo
    req["OrderItems"] = orderItemList
  }

  async addPackagesToReq({ order, req }) {
    let volumeList = [];
    let totalWeight = new BigNumber(0)
    let totalQuantity = new BigNumber(0)
    order?.packages?.forEach((pkg) => {
      volumeList.push({
        "Number": pkg.quantity,
        "Weight": pkg.weight,
        "Length": pkg.length,
        "Width": pkg.width,
        "Height": pkg.height,
      })
      let pkgWeight = new BigNumber(pkg.weight)
      let pkgQuantity = new BigNumber(pkg.quantity)

      totalWeight = totalWeight.plus(pkgWeight.multipliedBy(pkgQuantity))
      totalQuantity = totalQuantity.plus(pkgQuantity)
    })
    req["Volumes"] = volumeList
    req["TotalWeight"] = totalWeight.toNumber() 
    req["Number"] = totalQuantity.toNumber()
  }

  async addSignatureToReq({ order, req }) {
    // order.FeeInfo["SignatureOption"] = 
  }

  async addTaxAndDutyToReq(params: { order, req }) {
    const { order, req } = params;
    let tnd_pay_by = order.tax_and_duty?.pay_by?.trim()
    let tnd_pay_by_acct = order.tax_and_duty?.pay_by_acct?.trim()
    const isPayByConsignee = tnd_pay_by == TND_PAY_BY.CONSIGNEE
    const isPayByThirdParty = tnd_pay_by == TND_PAY_BY.THIRD_PARTY
    const isTndPayByAcctExists = !!tnd_pay_by_acct && tnd_pay_by_acct != ""

    const tnd = {}

    if (isPayByConsignee) {
      tnd["TaxPayType"] = "CC"
      if (isTndPayByAcctExists) req["TaxPayAccountNumer"] = tnd_pay_by_acct
    } else if (isPayByThirdParty) {
      tnd["TaxPayType"] = "TP"
      tnd["TaxPayAccountNumber"] = tnd_pay_by_acct
      tnd["TaxPayCountryCode"] = order.tax_and_duty?.third_party_country_a2
      tnd["TaxPayPostCode"] = order.tax_and_duty?.third_party_postcode
    } else {
      tnd["TaxPayType"] = "PP"
    }

    req["TaxPayData"] = tnd
  }

  async addVatEoriToReq({ order, req }) {
    if (!!order.invoice?.eori && order.invoice?.eori != "") {
      req["EoriNumber"] = order.invoice?.eori
    }

    if (!!order.invoice?.vat_number && order.invoice?.vat_number != "") {
      req["VatNumber"] = order.invoice?.vat_number
      // TODO: OMG
      // req["VatCorpName"] = order.invoice?.vat_corp_name
      // req["VatCorpAddress"] = order.invoice?.vat_corp_address
    }
    return req
  }

  protected async sendReq(params: { credential: any, order: any, req: any }): Promise<ShipmentOrderResult> {
    const { credential, order, req } = params;
    const path = "/ship/v1/shipments"

    // TODO: OMG
    console.log("OMG", JSON.stringify(req))
    return null

    const k5Credential = this.baseClient._getCredential(credential)
    const resp = await this.baseClient.post({
      credential: k5Credential, reqBody: req, path: path,
      shouldSave: { source: SOURCE.ORDER, source_type: SOURCE_TYPE.ORDER, source_id: order.order_id },
    })

    if (resp.status != 200) {
      let display_err = resp.data?.detail || resp.data?.message
      if (!display_err && Array.isArray(resp.data?.errors)) display_err = resp.data?.errors[0].code
      await ShipmentOrderDAO.updateById({
        id: order.id, params: {
          status: ORDER_STATUS.PENDING_SUBMIT,
          display_err: { order: display_err },
        }
      })
      throw resp
    }

    // parse response and return result
    const shipment = (resp?.data?.returnDatas || [])[0];
    const trackNo = shipment.trackNumber;

    let documentList = []
    const documentTypeMap = { "COMMERCIAL_INVOICE": "invoice", "MERGED_LABEL_DOCUMENTS": "label", "LABEL": "label" }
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
    if (documentList.length > 0) {
      documentList = await Promise.all(documentList?.map(async (document): Promise<ShipmentOrderDocument> => {
        const tempPath = await downloader.downloadPdf(document.url)
        const uploadedFile = await uploader.upload(tempPath, "upload")
        return {
          type: document.type?.toLowerCase(),
          format: document.format?.toLowerCase(),
          file: uploadedFile,
        }
      }))
    }

    return {
      orderId: order.order_id,
      trackNo: trackNo,

      documentList: documentList,
    }
  }
}
