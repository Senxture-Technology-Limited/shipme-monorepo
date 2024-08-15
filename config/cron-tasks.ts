import moment from "moment";
import OrderDAO from "../src/dao/OrderDAO";
import { Pagination } from "../src/dao/common";
import ups from "../src/partner/ups/ups";
import BigNumber from "bignumber.js";

export default {
  // Reference: https://docs.strapi.io/dev-docs/configurations/cron

  fetchFuelSurchargeList: {
    task: async ({ strapi }) => { await strapi.service("api::cron.cron").fetchFuelSurchargeList(); },
    options: {
      rule: "0 0 0 * * *", // Every day at 00:00:00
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