import moment from "moment";
import OrderDAO from "../src/dao/OrderDAO";
import { Pagination } from "../src/dao/common";
import sendgrid from "../src/api/sendgrid/services/sendgrid";
import { processNextRateCardImportJob } from "../src/api/svc/services/rate-card-import-worker";

export default {
  // Reference: https://docs.strapi.io/dev-docs/configurations/cron

  processRateCardImport: {
    task: async ({ strapi }) => {
      await processNextRateCardImportJob(strapi)
    },
    options: {
      rule: "*/10 * * * * *",
    },
  },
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
  // followUpProcessingOrder: {
  //   task: async ({ strapi }) => {
  //     console.log(`[CRON JOB] Follow Up Processing Order -- Start`)
  //     const orderList = await strapi.service("api::dao.shipment-order-dao").all({
  //       filter: {
  //         tracking_status: "processing",
  //         createdAt: { $lte: moment().subtract(3, "days").valueOf() }
  //       },
  //     });

  //     const detailList = await strapi.service("api::dao.shipment-order-detail-dao").all({
  //       filter: {order_id: { $in: orderList.map(order => order.order_id) }},
  //     });
  //     const detailMap = detailList.reduce((acc, detail) => { acc[detail.order_id] = detail; return acc }, {});

  //     // send email to customer & admin
  //     for (let order of orderList) {
  //       const detail = detailMap[order.order_id]
  //       order = {  ...detail, ...order }

  //       const customer = await strapi.service("api::dao.customer-dao").get({ filter: { acct_no: order.shipme_acct_no } })
  //       const contactList = JSON.parse(customer.contact_json_list_str)
  //       const contact = contactList.length > 0 ? contactList[0] : null

  //       const isExport = await strapi.service("api::svc.shipment-order-svc").isExportOrder(order)
  //       let to = isExport ? order.shipper_email : order.receiver_email
  //       to = to || contact?.email
  //       let name = isExport ? order.shipper_company_name : order.receiver_company_name
  //       name = name || contact?.name

  //       const daysAgo = moment().diff(moment(order.createdAt), "days")
        
  //       await strapi.service("api::sendgrid.sendgrid").sendFollowUpProcessingOrderEmail({ to: to, name: name, order: order, daysAgo: daysAgo })
  //     }
  //     console.log(`[CRON JOB] Follow Up Processing Order -- Completed (${(orderList || [])?.length})`)
  //   },
  //   options: {
  //     rule: "0 30 9 * * *", // Every day at 09:30:00
  //   },
  // },
};
