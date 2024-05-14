/* View Objects */

export interface QuotationVO {
  service: VendorServiceVO;
  billableWeight: number;
  price: number;
  breakdown: {
    base: number;
    pss: number;
    fuel: number;
    serviceList: ServiceChargeVO[];
  };
  unit: {
    weight: string;
    currency: string;
  };
}

export interface VendorServiceVO {
  vendor: string;
  service: string;
}

export interface ServiceChargeVO {
  name: string;
  price: number;
  currency: string;
}
