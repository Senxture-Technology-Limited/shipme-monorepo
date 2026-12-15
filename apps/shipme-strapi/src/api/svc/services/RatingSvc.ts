import { ERRORS } from "../../../helpers/constants";
import { CredentialRating } from "../../../helpers/model";
import { RatingReq } from "../../../helpers/request";
import { getPartner } from "../../../partner/partner"
import credentialAssignmentDao from "../../dao/services/credential-assignment-dao";

/**
 * rating service
 */

export default {
  quote,

  quoteServiceRating,
};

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
async function quote(params: { req: RatingReq, isNegotiatedRateRequired: boolean, isBatchCreate: boolean, isFreightCollect: boolean, isThirdParty: boolean, specificCredentialId: string, includeSpotQuote?: boolean }): Promise<CredentialRating[]> {
  const { req, isNegotiatedRateRequired, isBatchCreate, isFreightCollect, isThirdParty, specificCredentialId, includeSpotQuote } = params;
  let filters = { blocked: false }

  if (!!specificCredentialId) {
    filters["id"] = specificCredentialId
  } else if (isBatchCreate) {
    if (!req.shipme_acct_no) throw ERRORS.BATCH_ORDER_MISSING_CUSTOMER_NO.message

    const assignmentList = await credentialAssignmentDao.all(
      { filter: { source_type: 'customer_batch_create', source_id: req.shipme_acct_no } }
    )

    let credentialIdSet = new Set();
    for (const assignment of assignmentList) {
      try { credentialIdSet.add(parseInt(assignment.credential_id)); } catch { }
    }

    if (credentialIdSet.size <= 0) throw ERRORS.BATCH_ORDER_MISSING_CREDENTIAL.message

    filters["id"] = { $in: [...credentialIdSet] }
  } else if (req.shipme_acct_no) {
    const assignmentList = await credentialAssignmentDao.all(
      { filter: { source_type: 'customer', source_id: req.shipme_acct_no } }
    )
    let credentialIdSet = new Set();
    for (const assignment of assignmentList) {
      try { credentialIdSet.add(parseInt(assignment.credential_id)); } catch { }
    }

    if (credentialIdSet.size > 0) {
      filters["id"] = { $in: [...credentialIdSet] }
    } else {
      filters["is_public"] = true
    }
  }
  if (!specificCredentialId) {
    if (!!isFreightCollect) { filters["is_freight_collect"] = true }
    if (!!isThirdParty) { filters["is_third_party"] = true }
  }

  // fetching corresponding credentials
  let credentialList = await strapi.entityService.findMany(
    "api::credential.credential",
    { filters: filters },
  );
  credentialList = credentialList.filter((credential) => {
    return getPartner(credential.partner).isSupported(req)
  })
  if (!credentialList || credentialList.length <= 0) {
    return []
  }

  // one credential throwing must not fail the whole quote.
  // Auth failures are already blocked inside partner.quote and come back as [].
  const rateList = await Promise.all(credentialList.map(async (credential) => {
    try {
      return await quoteByCredential(credential, req, !!includeSpotQuote)
      // TODO: handle invalid credential / expire jwt
    } catch (e) {
      return []
    }
  }))
  const result = (rateList || []).flat().filter(rate => {
    return !!rate && (!isNegotiatedRateRequired || rate.rate?.total?.negotiatedAmount > 0)
  });
  return result
}

async function quoteByCredential(credential, req: RatingReq, includeSpotQuote: boolean) {
  const partner = getPartner(credential.partner)
  const isSpotQuote = includeSpotQuote && !!credential.is_spot_quote
  if (includeSpotQuote) {
    console.log("[spot quote] credential", { credential_id: credential.id, account_no: credential.account_no, is_spot_quote: !!credential.is_spot_quote, action: isSpotQuote ? "calling spot quote" : "skipped, Spot Quote switch is off" })
  }
  const [rateList, spotRateList] = await Promise.all([
    partner.quote({ credential, req }),
    isSpotQuote ? partner.spotQuote({ credential, req }) : Promise.resolve([]),
  ])
  const normalizedRateList = Array.isArray(rateList) ? rateList : [rateList]
  // an empty normal rating may mean the credential was just blocked, so its spot rating is dropped too.
  if (normalizedRateList.filter(rate => !!rate).length <= 0) return []
  return [...normalizedRateList, ...(spotRateList || [])]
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
  if (rateList.length <= 0) {
    throw new Error(ERRORS.ORDER_UNSUPPORTED_NO_RATING.message)
  }
  const rate = rateList[0]

  let serviceRating = []
  rate?.rate?.items?.forEach((item) => {
    if (["fuel surcharge", "peak/demand season", "demand surcharge", "surge fee commercial"].includes(item?.item?.toLowerCase())) return
    if (credential.partner == "dhl" && ["EXPRESS WORLDWIDE"].includes(item?.item)) return
    if (item?.item == "NO ACCESS POINT") item.item = "DIRECT DELIVERY ONLY"
    serviceRating.push({ name: item?.item, currency: item?.currency, amount: item?.amount })
  })

  return serviceRating
}