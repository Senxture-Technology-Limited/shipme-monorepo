import { TND_PAY_BY } from "../../../helpers/constants";
import { Channel, ShipmentOrderResult } from "../../../helpers/model";
import { K5V1BaseClient } from "./base";


export class K5V1ShipmentClient {
  protected baseClient: K5V1BaseClient;

  constructor(params: { baseClient: K5V1BaseClient }) {
    this.baseClient = params.baseClient;
  }

  async ship(params: { credential: any, channel: Channel, order: any }): Promise<ShipmentOrderResult> {
    const { credential, channel, order } = params;
    let req = this.getDefaultReq({ channel, order })

    // TODO: OMG unit measurement: metric (KG/CM) vs imperial (LB/IN)

    await this.addServiceToReq({ order, req });
    await this.addAddressToReq({ order, req })
    await this.addPackagesAndReferenceToReq({ order, req })
    await this.addCommercialInvoiceToReq({ credential, order, req })
    await this.addSignatureToReq({ order, req })
    await this.addTaxAndDutyToReq({ credential, order, req })
    await this.addVatEoriToReq({ order, req })
    // TODO: OMG eori
    // TODO: OMG direct delivery
    // TODO: OMG label format
    // TODO: OMG confirm where is the fedex copy, seems only have copy with pdf but nope for zpl
    // TODO: OMG 電池

    const result = await this.sendReq({ credential, order, req: { OrderType: "4", OrderDatas: [req] } })

    // TODO: OMG pickup, and set prn into result
    // TODO: OMG update track?
    return result
  }

  /* Internal */

  getDefaultReq(params: { channel: Channel, order: any }) {
    const { channel, order } = params;
    return {
      CustomerNumber: order.order_id,
      TrackNumber: "",
      ChannelCode: channel.code,
      CountryCode: order.receiver_country_a2,
      TotalWeight: "0.54", // TODO: OMG
      TotalValue: "0", // TODO: OMG
      Number: "1", // TODO: OMG
      GoodsType: this.baseClient._getPackageType(order.service),
      Note: "手机壳", // TODO: OMG
      FeePayData: { FeePayType: "PP" },
      TaxPayData: {},
      FeeInfo: {

      },
      Buyer: {
        "FamilyName": "1",
        "FirstName": "2",
        "BirthDate": "3",
        "ReceiverPhone": "4",
        "ReceiverEmail": "5",
        "PassportSeries": "6",
        "PassportNumber": "7",
        "PassportIssueDate": "8",
        "PassportIssuedBy": "9",
        "TaxIdentificationNumber": "10"
      },
      Recipient: {
        "Name": "Jasmin Mieth",
        "Company": "Jasmin Mieth",
        "Addres1": "Unterdorfstr. 6",
        "Addres2": "Unterdorfstr. 7",
        "Tel": "01521756877",
        "Mobile": "879821445",
        "Province": "Deutschland",
        "City": "Markelfingen",
        "Post": "78315",
        "Email": "Test@163.com",
        "Fax": "01521756877"
      },
      Sender: {
        "Name": "David",
        "Company": "邮政寄件中心",
        "Addres": "Guang Dong Shen Zhen",
        "Mobile": "15888887777",
        "Tel": "0755-8899895",
        "Post": "78315",
        "Province": "Deutschland",
        "City": "Markelfingen",
        "Email": "Test@163.com",
        "Fax": "0755-98974547"
      },
      OrderItems: [
        {
          "Sku": "PK_543HD",
          "Cnname": "时尚夜光背包",
          "Enname": "Fashion night light backpack",
          "Price": "15.65",
          "SingleWeight": "1.52",
          "Num": "1",
          "Money": "USD",
          "Unit": "PCS",
          "ProductLink": "http://www.xxx.com/product/image-xx",
          "PackageNo": "1",
          "Texture": "Texture",
          "TransactionUrl": "http://www.xxx.com/product/xx";
          "Application": "Application",
          "CustomsCode": "Prodno",
          "PeihuoInfo": "时尚夜光背包XL"
        }
      ],
      Volumes: [
        {
          "Weight": "0.54",
          "Number": "1",
          "Length": "20",
          "Width": "50",
          "Height": "50",
        },
        {
          "Weight": "0.55",
          "Number": "1",
          "Length": "25",
          "Width": "55",
          "Height": "55"
        }
      ],
    }
  }

  addSignatureToReq({ order, req }) {
    order.FeeInfo["SignatureOption"] = 
  }

  addTaxAndDutyToReq({ credential, order, req }) {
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

    req.TaxPayData = tnd
  }

  addVatEoriToReq({ order, req }) {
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
}
