import ups from "../src/vendor/ups";
import { getVendor } from "../src/vendor/vendor";

export default {
  // Reference: https://docs.strapi.io/dev-docs/configurations/cron

  // Every day at 00:00:00
  "0 0 0 * * *": async ({ strapi }) => {
    // find last record
    let { lastDate } = await strapi.entityService.findMany("api::ups-fuel-surcharge.ups-fuel-surcharge", {
      fields: ["date"],
      sort: { date: 'desc' },
      limit: 1,
    })[0]

    let result = ups().getFuelCharges()
    let surcharges = result['SurchargeHistory_en']['RevenueSurchargeHistory']
    // TODO (XS-12): only get fuel charges after lastDate
    // surcharges format = [{"Field1": "2023/07/10","Field2": "28.00%"}]
    // Where Field1 is the date, Field2 is the percentage
    // Please convert Field1 (date) to integer 20230710, Field2 (percentage) to float 0.28
    // And filter away those surcharges before lastDate

    // TODO (XS-12): save all non-saved surcharges into database
    // await strapi.entityService.create("api::ups-fuel-surcharge.ups-fuel-surcharge", { data: { 
    //   date: ???,
    //   percentage: ???,
    //   country_alpha_2: 'HK',
    // } })
  },
};