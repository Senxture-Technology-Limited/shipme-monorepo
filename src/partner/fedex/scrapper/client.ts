import { VendorFuelSurchargeVO } from "../../../models/vo";
import { FedexFuelScrapper } from "./fuel";

export class FedexScrapperClient {
  protected fuelScrapper: FedexFuelScrapper;

  constructor() { 
    this.fuelScrapper = new FedexFuelScrapper();
  }

  async fetchFuelSurchargeList(): Promise<VendorFuelSurchargeVO[]> {
    return this.fuelScrapper.fetchFuelSurchargeList();
  }
}

export default new FedexScrapperClient();