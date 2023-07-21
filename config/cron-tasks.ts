import ups from "../src/vendor/ups";
import { getVendor } from "../src/vendor/vendor";
const BigNumber = require("bignumber.js")

export default {
	// Reference: https://docs.strapi.io/dev-docs/configurations/cron

	// Every day at 00:00:00
	"0 0 0 * * *": async ({ strapi }) => {
	//"0 * * ? * *": async ({ strapi }) => {	// For testing: Every minte at 00 second
		// find last record
		let { date:lastDate } = await strapi.entityService.findMany("api::ups-fuel-surcharge.ups-fuel-surcharge", {
			fields: ["date"],
			sort: { date: "desc" },
			limit: 1
		})[0];
		console.log(lastDate);

		let result = ups().getFuelCharges();
		let surcharges = result["SurchargeHistory_en"]["RevenueSurchargeHistory"];
		console.log(surcharges);
		// TODO (XS-12): only get fuel charges after lastDate
		// surcharges format = [{"Field1": "2023/07/10","Field2": "28.00%"}]
		// Where Field1 is the date, Field2 is the percentage
		// Please convert Field1 (date) to integer 20230710, Field2 (percentage) to float 0.28
		// And filter away those surcharges before lastDate
		// TODO (XS-12): save all non-saved surcharges into database
		// await strapi.entityService.create("api::ups-fuel-surcharge.ups-fuel-surcharge", { data: { 
		//   date: ???,
		//   percentage: ???,
		//   country_alpha_2: "HK",
		// } })

		// For each surcharge, convert date to int format yyyymmdd
		// Then check the date is later than or equal to the last date in the database. If yes, then put the value into the database
		// !* How to perform unit test on this part? How to test if no record in db? How would you test if the cron is working (ran the server but no response)? While running the service, how can I call strapi.entityService.create?
		for (const surcharge of surcharges) {
			const date_numType = Number(surcharge["Field1"].replaceAll("/",""));
			if (date_numType >= lastDate) {
				// https://stackoverflow.com/questions/1458633/how-to-deal-with-floating-point-number-precision-in-javascript
				// https://github.com/MikeMcl/bignumber.js
				const percent_floatType = (new BigNumber(surcharge["Field2"].replaceAll("%",""))).dividedBy(new BigNumber(100)).toNumber();
				await strapi.entityService.create("api::ups-fuel-surcharge.ups-fuel-surcharge", { data: { 
					date: date_numType,
					percentage: percent_floatType,
					country_alpha_2: "HK"
				} });
				console.log(date_numType,percent_floatType);
			}
		}
	},
};