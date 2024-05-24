import { ERRORS } from "../../../helpers/constants";
import shipmentSvc from "../../svc/services/shipment-svc";

export default {
  shipmentQuote,
};

/* Shipment */

async function shipmentQuote(ctx, next) {
  let req = ctx.request.body
  if (!Array.isArray(req)) {
    ctx.badRequest(ERRORS.INVALID_REQUEST.message)
    return
  }
  try {
    ctx.body = await shipmentSvc.quoteByRateCardInBatch({ reqList: req });
  } catch (e) {
    ctx.badRequest(e)
  }
  await next();
}
