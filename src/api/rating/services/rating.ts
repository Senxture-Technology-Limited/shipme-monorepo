import ups from "../../../vendor/ups"
import dhl from "../../../vendor/dhl"

/**
 * rating service
 */

export default () => ({
    quote: async (ctx) => {
        try {
            let req = ctx.request.body
            let [vendor, service] = req.service.split(';')
            req.service = service
            console.log(vendor, service)

            // fetching corresponding credentials
            const credentialList = await strapi.entityService.findMany(
                "api::credential.credential",
                {
                    fields: ["id", "display_name", "vendor", "username", "password", "access_key", "account_no"],
                    filters: {
                      vendor: vendor
                    },
                    publicationState: "live"
                },
            );
            console.log(credentialList)

            if (!credentialList || credentialList.length <= 0) {
              return []
            }
            
            return await Promise.all(credentialList.map((credential) => {
              return getVendor(credential.vendor).quote(credential, req).catch(e => {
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