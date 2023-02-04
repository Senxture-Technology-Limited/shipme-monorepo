import ups from "../../../vendor/ups"
import dhl from "../../../vendor/dhl"

/**
 * rating service
 */

export default () => ({
  quote,
  getFuelCharges,
});

/**
  * @param data {
  *  service: string, // service code
  * 
  *  fromCountryCode: string, // from country code (alpha 2)
  *  fromPostalCode: string, // from postal code
  *  fromStateProvinceCode: string, // from state/province code
  *  fromCity: string, // from city
  * 
  *  toCountryCode: string, // to country code (alpha 2)
  *  toPostalCode: string, // to postal code
  *  toStateProvinceCode: string, // to state/province code
  *  toCity: string, // to city
  * 
  *  packages: [ { weight: number, length: number, width: number, height: number, quantity: integer } ]
  *  signatureType: string, // signature type
  *  declaredValue: string, // declared value
  *  dutyAndTaxPayer: string, // duty and tax payer
  * }
  * @returns [ credential rating ]
  */
async function quote(req) {
  try {
    let [vendor, service] = req.service.split(';')
    req.service = service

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

    if (!credentialList || credentialList.length <= 0) {
      return []
    }

    return await Promise.all(credentialList.map((credential) => {
      return getVendor(credential.vendor).quote(credential, req).then(rating => {
        rating['now'] = new Date();
        return rating
      }).catch(e => {
        console.log("QuoteRate with credential throws exception: ", e)
      });
    }).filter(rate => !!rate));
  } catch (err) {
    console.log("QuoteRate throws exception: ", err)
    return err;
  }
}

function getFuelCharges() {
  return ups().getFuelCharges()
}

function getVendor(vendor): Vendor {
  switch (vendor) {
    case "ups":
      return ups();
    case "dhl":
      return dhl();
  }

  // TODO : handle no such vendor
}