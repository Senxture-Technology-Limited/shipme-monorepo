import ups from "../../../vendor/ups"
import dhl from "../../../vendor/dhl"

/**
 * rating service
 */

export default () => ({
    quote: async (ctx) => {
        try {
            // fetching data
            const credentialList = await strapi.entityService.findMany(
                "api::credential.credential",
                {
                    fields: ["id", "display_name", "vendor", "username", "password", "access_key", "account_no"],
                    publicationState: "live"
                },
            );
            
            return await Promise.all(credentialList.map((credential) => {
              return getVendor(credential.vendor).quote(credential, ctx.request.body).catch(e => {
                console.log("QuoteRate with credential throws exception: ", e)
              });
            }).filter(rate => !!rate));
        } catch (err) {
            console.log("QuoteRate throws exception: ", err)
            return err;
        }
    },
});

const getVendor = (vendor): Vendor => {
  switch(vendor) {
    case "ups":
      return ups();
    case "dhl":
      return dhl();
  }

  // TODO : handle no such vendor
}