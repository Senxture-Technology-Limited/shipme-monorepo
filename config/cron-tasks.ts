import moment from "moment";
import OrderDAO from "../src/dao/OrderDAO";
import order from "../src/dao/OrderDAO";
import { Pagination } from "../src/dao/common";
import ups from "../src/partner/ups/ups";
const BigNumber = require("bignumber.js")

export default {
  // Reference: https://docs.strapi.io/dev-docs/configurations/cron

  fetchUpsFuelSurcharge: {
    task: async ({ strapi }) => {
      console.log("[CRON JOB] Fetch UPS Fuel Surcharge -- Start")

      // find the last surcharge record
      let surchargeList = await strapi.entityService.findMany("api::ups-fuel-surcharge.ups-fuel-surcharge", {
        fields: ["date"],
        sort: { date: "desc" },
        limit: 1
      });
      if (!surchargeList || surchargeList.length === 0) surchargeList = [{ date: 0 }]; // default to 0 if no record found
      let { date: lastDate } = surchargeList[0];

      // get surcharges from UPS
      let result = await ups().getFuelCharges();
      let surcharges = result["FuelSurchargeResponse"]["SurchargeHistory_en"]["RevenueSurchargeHistory"];

      // save surcharges that later than the last surcharge record
      for (const surcharge of surcharges) {
        const dateInNum = Number(surcharge["Field1"].replaceAll("/", ""));
        if (dateInNum <= lastDate) {
          continue;
        }

        const percentage = (new BigNumber(surcharge["Field2"].replaceAll("%", ""))).dividedBy(new BigNumber(100)).toNumber();
        await strapi.entityService.create("api::ups-fuel-surcharge.ups-fuel-surcharge", {
          data: {
            date: dateInNum,
            percentage: percentage,
            country_alpha_2: "HK"
          }
        });
        console.log(`[CRON JOB] Fetch UPS Fuel Surcharge -- Added Surcharge ${dateInNum}: ${percentage}`)
      }

      console.log("[CRON JOB] Fetch UPS Fuel Surcharge -- Completed")
    },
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
      })
      console.log(`[CRON JOB] Track Order -- To Track ${(orderList || [])?.length} Orders`)

      const orderService = await strapi.service('api::shipment-order.shipment-order');
      (orderList || []).forEach((order) => {
        orderService.trackAndUpdateOrder({ credential: null, order: order, detail: order.details })
      })
      console.log("[CRON JOB] Track Order -- Completed")
    },
    options: {
      rule: "0 * * * * *", // Every minutes
    },
  },
};