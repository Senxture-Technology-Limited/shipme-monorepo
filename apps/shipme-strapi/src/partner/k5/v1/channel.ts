import { Channel, ShipmentOrderResult } from "../../../helpers/model";
import { K5V1BaseClient } from "./base";


export class K5V1ChannelClient {
  protected baseClient: K5V1BaseClient;

  constructor(params: { baseClient: K5V1BaseClient }) {
    this.baseClient = params.baseClient;
  }

  async listChannel(params: { credential: any }): Promise<Channel[]> {
    const { credential } = params;
    const resp = await this.baseClient.post({
      credential,
      reqBody: {},
      path: "/PostInterfaceService?method=searchStartChannel",
      shouldSave: false,
    })
    if (resp?.status != 200) {
      console.error("k5 list channel", resp?.status, resp?.data)
      return []
    }
    const result = resp?.data || {}
    if (result?.statusCode != "success") {
      console.error("k5 list channel", resp?.data)
      throw new Error(result?.message)
    }
    const list = result.returnDatas || []
    if (!Array.isArray(list)) {
      console.error("k5 list channel invalid list", resp?.data)
      throw new Error("unexpected k5 response")
    }

    return list.filter((item) => {
      return item.status == "1"
    }).map((item) => {
      return {
        code: item.code,
        displayName: item.cnname,
        companyName: item.enname,
      }
    })
  }
}
