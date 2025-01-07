import { ShipmentOrderDO } from "../../../api/dao/services/models";
import ShipmentOrderDAO from "../../../api/dao/services/ShipmentOrderDAO";
import { ORDER_STATUS, SOURCE, SOURCE_TYPE, TND_PAY_BY } from "../../../helpers/constants";
import downloader from "../../../helpers/downloader";
import { Channel, ShipmentOrderDocument, ShipmentOrderResult } from "../../../helpers/model";
import uploader from "../../../helpers/uploader";
import { Credential, K5V1BaseClient } from "./base";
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
    return result
  }

  async downloadDocuments(params: { credential: Credential, order: ShipmentOrderDO, partnerOrderId: string }): Promise<ShipmentOrderDocument[]> {
    const { credential, order, partnerOrderId } = params;
    const awb = await this.downloadAwb({ credential, orderId: order.order_id, partnerOrderId })
    const invoice = await this.downloadInvoice({ credential, orderId: order.order_id, partnerOrderId })
    const copy = await this.downloadUpsCopy({ credential, orderId: order.order_id, partnerOrderId })
    return [
      { type: "label", format: "pdf", file: awb },
      { type: "invoice", format: "pdf", file: invoice },
      { type: "copy", format: "pdf", file: copy },
    ]
  }

  /* Internal */

  async getDefaultReq(params: { channel: Channel, order: any }): Promise<Record<string, any>> {
    const { channel, order } = params;
    return {
      CustomerNumber: `${order.id}`,
      ChannelCode: channel.code,
      CountryCode: order.receiver_country_a2,
      TotalValue: 0,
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
    const path = "/PostInterfaceService?method=createOrder"

    const k5Credential = this.baseClient._getCredential(credential)
    const resp = await this.baseClient.post({
      credential: k5Credential,
      reqBody: req,
      path: path,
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
      throw resp.data?.message || resp.data
    }
    if (resp?.data?.statusCode != "success") {
      let display_err = resp.data?.detail || resp.data?.message
      if (!display_err && Array.isArray(resp.data?.errors)) display_err = resp.data?.errors[0].code
      await ShipmentOrderDAO.updateById({
        id: order.id, params: {
          status: ORDER_STATUS.PENDING_SUBMIT,
          display_err: { order: display_err },
        }
      })
      throw resp.data?.message || resp.data
    }

    // parse response and return result
    const shipment = (resp?.data?.returnDatas || [])[0];
    if (shipment.statusCode == "error") {
      await ShipmentOrderDAO.updateById({
        id: order.id, params: {
          status: ORDER_STATUS.PENDING_SUBMIT,
          display_err: { order: shipment.message },
        }
      })
      throw shipment.message || resp.data?.message || resp.data
    }
    if (!shipment.trackNumber || !shipment.corpBillid) {
      await ShipmentOrderDAO.updateById({
        id: order.id, params: {
          status: ORDER_STATUS.PENDING_SUBMIT,
          display_err: { order: 'Please contact admin [0201]' },
        }
      })
      throw resp.data?.message || resp.data
    }

    const trackNo = shipment.trackNumber;
    const partnerOrderId = shipment.corpBillid;
    let documentList = await this.downloadDocuments({ credential: k5Credential, order: order, partnerOrderId: partnerOrderId });

    return {
      orderId: order.order_id,
      trackNo: trackNo,
      documentList: documentList,
    }
  }

  async downloadAwb(params: { credential: Credential, orderId: string, partnerOrderId: string }) {
    const { credential, orderId, partnerOrderId } = params;
    const path = `/PostInterfaceService?method=printOrderLabel`
    const resp = await this.baseClient.post({
      credential: credential,
      path: path,
      reqBody: {
        "OrderType": "2",
        "PrintPaper": "label",
        "PrintContent": "1",
        "CorpBillidDatas": [{ "CorpBillid": partnerOrderId }]
      },
      shouldSave: { source: SOURCE.ORDER, source_type: SOURCE_TYPE.DOCUMENT_AWB, source_id: orderId }
    })
    if (resp.status != 200) throw resp.data?.message || resp.data
    const url = resp.data?.url
    const filePath = await downloader.downloadPdf(url)
    return await uploader.upload(filePath, "upload")
  }

  async downloadInvoice(params: { credential: Credential, orderId: string, partnerOrderId: string }) {
    const { credential, orderId, partnerOrderId } = params;
    const path = `/PostInterfaceService?method=printOrderLabel`
    const resp = await this.baseClient.post({
      credential: credential,
      path: path,
      reqBody: {
        "OrderType": "2",
        "PrintPaper": "a4",
        "PrintContent": "2",
        "CorpBillidDatas": [{ "CorpBillid": partnerOrderId }]
      },
      shouldSave: { source: SOURCE.ORDER, source_type: SOURCE_TYPE.DOCUMENT_INVOICE, source_id: orderId }
    })
    if (resp.status != 200) throw resp.data?.message || resp.data
    const url = resp.data?.url
    const filePath = await downloader.downloadPdf(url)
    return await uploader.upload(filePath, "upload")
  }

  async downloadUpsCopy(params: { credential: Credential, orderId: string, partnerOrderId: string }) {
    const { credential, orderId, partnerOrderId } = params;
    const path = `/PostInterfaceService?method=printOrderLabel`
    const resp = await this.baseClient.post({
      credential: credential,
      path: path,
      reqBody: {
        "OrderType": "2",
        "PrintPaper": "a4",
        "PrintContent": "4",
        "CorpBillidDatas": [{ "CorpBillid": partnerOrderId }]
      },
      shouldSave: { source: SOURCE.ORDER, source_type: SOURCE_TYPE.DOCUMENT_COPY, source_id: orderId }
    })
    if (resp.status != 200) throw resp.data?.message || resp.data
    const url = resp.data?.url
    const filePath = await downloader.downloadPdf(url)
    return await uploader.upload(filePath, "upload")
  }
}
