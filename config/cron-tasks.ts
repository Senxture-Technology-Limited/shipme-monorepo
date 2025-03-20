import moment from "moment";
import OrderDAO from "../src/dao/OrderDAO";
import { Pagination } from "../src/dao/common";
import vendorFuelSurchargeDao from "../src/api/dao/services/vendor-fuel-surcharge-dao";
import { VENDOR } from "../src/helpers/constants";

export default {
  // Reference: https://docs.strapi.io/dev-docs/configurations/cron

  fetchFuelSurchargeList: {
    task: async ({ strapi }) => {
      // Sleep random 1 - 300 seconds
      const sleepTime = Math.floor(Math.random() * 299000) + 1000;
      console.log(`Fetch Fuel Surcharge Sleep for ${sleepTime} milliseconds`)
      await new Promise(resolve => setTimeout(resolve, sleepTime));

      await strapi.service("api::cron.cron").fetchFuelSurchargeList();
    },
    options: {
      rule: "0 0 0 * * *", // Every day at 21:34:00
    },
  },
  trackOrder: {
    task: async ({ strapi }) => {
      console.log("[CRON JOB] Track Order -- Start")

      const orderList = await OrderDAO.listOrder({
        filters: { to_track_at: { $lte: moment().valueOf() } },
        pagination: new Pagination({ page: 1, size: 30, sortBy: "createdAt", sortOrder: "desc" }),
        withDetails: true,
      });
      (orderList || []).forEach((order) => {
        strapi.service('api::svc.shipment-order-svc').trackAndUpdateOrder({ credential: null, order: order, detail: order.details })
      })
      console.log(`[CRON JOB] Track Order -- Completed (${(orderList || [])?.length})`)
    },
    options: {
      rule: "0 * * * * *", // Every minutes
    },
  },
};