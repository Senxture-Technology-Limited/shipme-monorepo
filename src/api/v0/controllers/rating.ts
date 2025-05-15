/**
 * A set of functions called "actions" for `rating`
 */

import RatingSvc from "../../svc/services/RatingSvc";

export default {
  quote,
};

async function quote(ctx, next) {
  try {
    let req = ctx.request.body
    const data = await RatingSvc.quote({ req: req, isNegotiatedRateRequired: false, isBatchCreate: false, isFreightCollect: false, isThirdParty: false, specificCredentialId: null });
    // TODO validate request

    ctx.body = data;
  } catch (err) {
    console.error("quote", err)
    ctx.badRequest(err);
  }
}
