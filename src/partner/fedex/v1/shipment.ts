
import measureUnit from "../../../api/measure-unit/services/measure-unit";
import { COMMERCIAL_INVOICE_TYPE } from "../../../helpers/constants";
import { ShipmentOrderResult } from "../../../helpers/model";
import { FedexV1BaseClient } from "./base";
import moment from "moment";
import { FedexV1DocumentClient } from "./document";
import BigNumber from "bignumber.js";

const WEIGHT_UNITS = new Map<string, string>([
  ["metric", "KG"],
  ["imperial", "LBS"],
])

export class FedexV1ShipmentClient {
  baseClient: FedexV1BaseClient;
  documentClient: FedexV1DocumentClient;

  constructor(params: { baseClient: FedexV1BaseClient }) {
    this.baseClient = params.baseClient;
    this.documentClient = new FedexV1DocumentClient({ baseClient: params.baseClient });
  }

  async ship({ credential, order }: { credential: any, order: any }): Promise<ShipmentOrderResult> {
    let req = this.getDefaultReq()

    // TODO: OMG unit measurement: metric (KG/CM) vs imperial (LB/IN)

    await this.addAddressToReq({ credential, order, req })
    await this.addPackagesToReq({ order, req })
    await this.addCommercialInvoiceToReq({ credential, order, req })
    await this.addSignatureToReq({ credential, order, req })
    await this.addTaxAndDutyToReq({ credential, order, req })
    // TODO: OMG vat no.
    // TODO: OMG eori
    // TODO: OMG shipper reference number
    // TODO: OMG direct delivery
    // TODO: OMG pickup

    const result = await this.sendReq({ credential, order, req })
    return result
  }

  /* Internal */

  protected async addAddressToReq(params: { credential: any, order: any, req: ShipmentReq }) {
    const { credential, order, req } = params;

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
        emailAddress: order.shipper_email,
      }
    })

    // TODO: OMG shipper company, email : use credential or user’s input
  }

  protected async addPackagesToReq(params: { order: any, req: ShipmentReq }) {
    const { order, req } = params;

    const isMetric = await measureUnit.isMetric(order.shipper_country_a2)
    const weightUnit = isMetric ? 'KG' : 'LB'
    const dimensionUnit = isMetric ? 'CM' : 'IN'

    let packages: PackageLineItem[] = []
    order.packages.forEach((pkg, i) => {
      packages.push({
        "sequenceNumber": `${i}`,
        "customerReferences": [], // TODO: OMG
        "weight": { "units": weightUnit, "value": pkg.weight },
        "dimensions": { "length": pkg.length, "width": pkg.width, "height": pkg.height, "units": dimensionUnit },
        "groupPackageCount": pkg.quantity,
      })
    })
    req.requestedShipment.requestedPackageLineItems = packages;
  }

  protected async addCommercialInvoiceToReq(params: { credential: any, order: any, req: ShipmentReq }) {
    const { order, req } = params;
    const invoice = order.invoice || {}

    let commodityList = []
    for (let product of (invoice.products || [])) {
      const totalValue = new BigNumber(product.unit_value).times(product.no_of_unit).toNumber();
      commodityList.push({
        "unitPrice": { "amount": product.unit_value, "currency": invoice.ccy },
        "numberOfPieces": product.no_of_unit,
        "quantity": `${product.no_of_unit}`,
        "quantityUnits": `${product.unit_measurement}`,
        "customsValue": { "amount": totalValue, "currency": invoice.ccy },
        "countryOfManufacture": product.origin_country_a2,
        "harmonizedCode": product.hs_code,
        "description": product.desc,
        "name": product.desc,
        "weight": { "units": "KG", "value": product.weight },
      })
    }

    // TODO: OMG field custom clearance detail
    // req.requestedShipment.customsClearanceDetail = {
    //   commodities: commodityList,
    // }

    switch (order.invoice?.type) {
      case COMMERCIAL_INVOICE_TYPE.REQUIRED:
        req.requestedShipment.shippingDocumentSpecification.shippingDocumentTypes.push("COMMERCIAL_INVOICE")
        req.requestedShipment.shippingDocumentSpecification.commercialInvoiceDetail = {
          "documentFormat": { "docType": "PDF", "stockType": "PAPER_LETTER" }
        }
        break;
      case COMMERCIAL_INVOICE_TYPE.SELF_UPLOAD:
        // TODO: OMG upload by document client
        // TODO: OMG add document id to request
        break;
    }

    // TODO: OMG Commercial Invoice (not required, official, upload)

  }

  protected async addSignatureToReq(params: { credential: any, order: any, req: ShipmentReq }) {
    // TODO: OMG signature (no, required, adult)
  }

  protected async addTaxAndDutyToReq(params: { credential: any, order: any, req: ShipmentReq }) {
    // TODO: OMG tax and duty (shipper, consignee, consignee with account, third party with account)
  }

  protected async sendReq(params: { credential: any, order: any, req: ShipmentReq }): Promise<ShipmentOrderResult> {
    // TODO: OMG send request to fedex
    // TODO: OMG save partner request & resposne
    // TODO: OMG parse response and return result
    return null
  }

  protected getDefaultReq(): ShipmentReq {
    return {
      "requestedShipment": {
        "shipDatestamp": moment().format("YYYY-MM-DD"),
        "shipper": {
          "address": { "streetLines": [], "city": "", "stateOrProvinceCode": "", "postalCode": "", "countryCode": "", "residential": false },
          "contact": { "personName": "", "phoneNumber": "", "companyName": "", "emailAddress": "" }
        },
        "recipients": [],
        "pickupType": "CONTACT_FEDEX_TO_SCHEDULE",
        "serviceType": "INTERNATIONAL_ECONOMY",
        "packagingType": "YOUR_PACKAGING",
        "shippingChargesPayment": { "paymentType": "SENDER" },
        "shipmentSpecialServices": { "specialServiceTypes": [] },
        "expressFreightDetail": {
          "bookingConfirmationNumber": "",
          "shippersLoadAndCount": 2,
          "packingListEnclosed": true
        },
        "labelSpecification": {
          "labelFormatType": "COMMON2D",
          "imageType": "ZPLII",
          "labelStockType": "STOCK_4X6"
        },
        "customsClearanceDetail": {
          "commercialInvoice": {
            "freightCharge": { "amount": 0, "currency": "USD" },
            "taxesOrMiscellaneousCharge": { "amount": 0, "currency": "USD" },
            "termsOfSale": "DAP"
          },
          "dutiesPayment": { "paymentType": "RECIPIENT" },
          "commodities": [
            {
              "unitPrice": { "amount": "24.000000", "currency": "USD" },
              "numberOfPieces": 120,
              "quantity": "120",
              "quantityUnits": "PCS",
              "customsValue": { "amount": 2880, "currency": "USD" },
              "countryOfManufacture": "CN",
              "harmonizedCode": "85176910",
              "description": "Calling Receiver ",
              "name": "Calling Receiver",
              "weight": { "units": "KG", "value": 1.2 }
            },
            {
              "unitPrice": { "amount": "905.000000", "currency": "USD" },
              "numberOfPieces": 1,
              "quantity": "1",
              "quantityUnits": "PCS",
              "customsValue": { "amount": 905, "currency": "USD" },
              "countryOfManufacture": "CN",
              "harmonizedCode": "",
              "description": "shipping cost ",
              "name": "shipping cost",
              "weight": { "units": "KG", "value": 2 }
            }
          ],
          "totalCustomsValue": { "amount": 3785, "currency": "USD" },
          "insuranceCharge": { "amount": 0, "currency": "USD" }
        },
        "shippingDocumentSpecification": { "shippingDocumentTypes": [] },
        "requestedPackageLineItems": [
          {
            "sequenceNumber": "1",
            "customerReferences": [
              { "customerReferenceType": "CUSTOMER_REFERENCE", "value": "testing" },
              { "customerReferenceType": "P_O_NUMBER", "value": "" }
            ],
            "weight": { "units": "KG", "value": 10.4 },
            "dimensions": { "length": "1", "width": "1", "height": "1", "units": "CM" },
            "groupPackageCount": 1
          },
          {
            "sequenceNumber": "2",
            "customerReferences": [
              { "customerReferenceType": "CUSTOMER_REFERENCE", "value": "test12346" },
              { "customerReferenceType": "P_O_NUMBER", "value": "" }
            ],
            "weight": { "units": "KG", "value": 10.4 },
            "dimensions": { "length": "1", "width": "1", "height": "1", "units": "CM" },
            "groupPackageCount": 1
          }
        ]
      },
      "labelResponseOptions": "URL_ONLY",
      "accountNumber": { "value": "{{fedex.acct.no}}" },
      "shipAction": "CONFIRM",
      "processingOptionType": "ALLOW_ASYNCHRONOUS"
    }
  }
}

/* Models */

interface ShipmentReq {
  requestedShipment: RequestedShipment;
  labelResponseOptions: string;
  accountNumber: object; // TODO: OMG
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
}

interface Shipper {
  address: Address;
  contact: Contact;
}

interface Recipient {
  address: Address;
  contact: Contact;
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
  commercialInvoice: CommercialInvoice;
  dutiesPayment: PaymentType;
  commodities: Commodity[];
  totalCustomsValue: ValueWrapper<number>;
  insuranceCharge: ValueWrapper<number>;
}

interface CommercialInvoice {
  freightCharge: ValueWrapper<number>;
  taxesOrMiscellaneousCharge: ValueWrapper<number>;
  termsOfSale: string;
}

interface Commodity {
  unitPrice: ValueWrapper<string>;
  numberOfPieces: number;
  quantity: string;
  quantityUnits: string;
  customsValue: ValueWrapper<number>;
  countryOfManufacture: string;
  harmonizedCode: string;
  description: string;
  name: string;
  weight: Weight;
}

interface ValueWrapper<T> {
  amount: T;
  currency: string;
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