import { RatingReq } from "../../../helpers/request";
import { getPartner } from "../../../partner/partner"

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
async function quote({ req, isNegotiatedRateRequired }: { req: RatingReq, isNegotiatedRateRequired: boolean }) {
  let filters = {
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

    if (credentialIdSet.size > 0) {
      filters["id"] = { $in: [...credentialIdSet] }
    } else {
      filters["is_public"] = true
    }
  }

  // fetching corresponding credentials
  let credentialList = await strapi.entityService.findMany(
    "api::credential.credential",
    { filters: filters },
  );
  credentialList = credentialList.filter((credential) => {
    console.log("OMG partner", credential.partner)
    return getPartner(credential.partner).isSupported({
      vendor: req.vendor,
      from_country_a2: req.from?.country_a2,
      invoice_type: null,
    })
  })
  if (!credentialList || credentialList.length <= 0) {
    return []
  }

  const rateList = await Promise.all(credentialList.map((credential) => { return quoteByCredential(credential, req) }))
  const result = (rateList || []).flat().filter(rate => {
    return !!rate && (!isNegotiatedRateRequired || rate.rate?.total?.negotiatedAmount > 0)
  });
  return result
}

async function quoteByCredential(credential, req: RatingReq) {
  const rateList = await getPartner(credential.partner).quote({ credential, req }).then(rating => {
    return rating
  })
  return Array.isArray(rateList) ? rateList : [rateList]
}
