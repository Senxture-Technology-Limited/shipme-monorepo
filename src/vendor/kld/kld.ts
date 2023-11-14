import omsClient from "./oms.client";

export default () => ({
  async quote({credential, req}) {
    // switch (credential?.vendor_version) {
    //   case "v1_oms":
    //     return omsClient.rating({
    //       credential: credential.details || {},
    //       req: { weight: 1, destNo: "GB" },
    //     })
    // }

    throw Error("Invalid KLD credential")
  },
  async submitOrder(credential, order) {
    throw Error("KLD OMS submit order not yet supported")
  },
  async trackOrder(credential, trackID) {
    throw Error("KLD OMS track order not yet supported")
  },
  async trackAndUpdateOrder(credential, order) {
    throw Error("KLD OMS track & update order not yet supported")
  },
});
