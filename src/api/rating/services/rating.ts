import { ERRORS } from "../../../helpers/constants";
import { CredentialRating } from "../../../helpers/model";
import { RatingReq } from "../../../helpers/request";
import { getPartner } from "../../../partner/partner"

/**
 * rating service
 */

export default () => ({
  quote,

  quoteServiceRating,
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
async function quote({ req, isNegotiatedRateRequired }: { req: RatingReq, isNegotiatedRateRequired: boolean }): Promise<CredentialRating[]> {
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
    return getPartner(credential.partner).isSupported({
      vendor: req.vendor,
      from_country_a2: req.from?.country_a2,
      invoice_type: null,
    })
  })
  if (!credentialList || credentialList.length <= 0) {
    return []
  }

  const rateList = await Promise.all(credentialList.map((credential) => {
    return quoteByCredential(credential, req)
    // TODO: handle invalid credential / expire jwt
  }))
  const result = (rateList || []).flat().filter(rate => {
    return !!rate && (!isNegotiatedRateRequired || rate.rate?.total?.negotiatedAmount > 0)
  });
  return result
}

async function quoteByCredential(credential, req: RatingReq) {
  const rateList = await getPartner(credential.partner).quote({ credential, req })
  return Array.isArray(rateList) ? rateList : [rateList]
}

async function quoteServiceRating(req: RatingReq) {
  let credentialList = await strapi.entityService.findMany(
    "api::credential.credential",
    { filters: { blocked: false, is_without_discount: true, partner: req.vendor }, limit: 1 },
  );
  if (!credentialList || credentialList.length <= 0) {
    throw new Error(ERRORS.MISSING_CREDENTIAL_WITHOUT_DISCOUNT.message)
  }

  const credential = credentialList[0]
  if (!credential.partner) throw new Error(ERRORS.CREDENTIAL_MISSING_PARTNER.message)

  const rateList = await getPartner(credential.partner).quote({ credential, req }).then(rateList => Array.isArray(rateList) ? rateList : [rateList])
  if (rateList.length <= 0) throw new Error(ERRORS.ORDER_UNSUPPORTED_NO_RATING.message)
  const rate = rateList[0]

  let serviceRating = []
  rate?.rate?.items?.forEach((item) => {
    if (["FUEL SURCHARGE", "PEAK/DEMAND SEASON", "Fuel Surcharge", "Demand Surcharge"].includes(item?.item)) return
    if (item?.item == "NO ACCESS POINT") item.item = "DIRECT DELIVERY ONLY"
    serviceRating.push({ name: item?.item, currency: item?.currency, amount: item?.amount })
  })

  return serviceRating
}