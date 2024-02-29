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
  commercialInvoiceDetail: DocumentDetail;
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