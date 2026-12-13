
/* Quotation, quote from rate card */

export interface BatchQuotationReq extends QuotationReq {
  service_list: ShipmentServiceReq[];
}

export interface QuotationReq {
  customer_no: string;
  from: ShipmentAddressReq;
  to: ShipmentAddressReq;
  package_list: ShipmentPackageReq[];
  service: ShipmentServiceReq;
  tax_and_duty: ShipmentTaxAndDutyReq;
  additional: ShipmentAdditionalReq;
  package_type?: string;
  flag: {
    is_tint_required: boolean;
    is_service_required: boolean;
  }
}

/* Shipment */

export interface ShipmentAdditionalReq {
  lithium_cells: string;
  pi966: {
    is_required: boolean;
    packages: number;
  };
  pi967: {
    is_required: boolean;
    packages: number;
  };
  is_direct_delivery_only: boolean;
  signature_type: string;
  declared_val: number;
}

export interface ShipmentAddressReq {
  country_a2: string,
  postal_code: string,
  sp_code: string,
  city: string,
  is_residential?: boolean,
}

// weight: kg
// length, width, height: cm
export interface ShipmentPackageReq {
  weight: number,
  length: number,
  width: number,
  height: number,
  quantity: number,
}

export interface ShipmentServiceReq {
  vendor: string;
  service: string;
}

export interface ShipmentTaxAndDutyReq {
  type: string;
}
