import ups from "../../../vendor/ups"
import { getVendor } from "../../../vendor/vendor"

/**
 * rating service
 */

export default () => ({
  quote,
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
async function quote({ req, isNegotiatedRateRequired }) {
  let filters = {
    vendor: req.vendor,
    blocked: false,
  }

  if (req.shipme_acct_no) {
    const assignmentList = await strapi.entityService.findMany(
      "api::credential-assignment.credential-assignment",
      { filters: { source_type: 'customer', source_id: req.shipme_acct_no } },
    )
    let credentialIdSet = new Set();
    for (const assignment of assignmentList) {
      try {
        credentialIdSet.add(parseInt(assignment.credential_id))
      } catch { }
    }

    filters['$or'] = [
      { is_public: true },
      { id: { $in: [...credentialIdSet] } },
    ]
  }

  // fetching corresponding credentials
  const credentialList = await strapi.entityService.findMany(
    "api::credential.credential",
    {
      fields: ["id", "display_name", "vendor", "username", "password", "access_key", "account_no"],
      filters: filters,
      publicationState: "live"
    },
  );

  if (!credentialList || credentialList.length <= 0) {
    return []
  }

  const firstRate = await quoteByCredential(credentialList[0], req)
  const rates = await Promise.all(credentialList.slice(1).map((credential) => {
    return quoteByCredential(credential, req)
  }))
  return [firstRate, ...rates].filter(rate => {
    return !!rate && (!isNegotiatedRateRequired || rate.rate?.total?.negotiatedAmount > 0)
  });
}

async function quoteByCredential(credential, req) {
  return getVendor(credential.vendor).quote(credential, req).then(rating => {
    rating['now'] = new Date();
    return rating
  })
}
