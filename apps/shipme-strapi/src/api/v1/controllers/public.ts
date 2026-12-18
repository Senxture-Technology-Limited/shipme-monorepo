import moment from "moment";
import { ERRORS, VENDOR } from "../../../helpers/constants";
import fuelChargeSvc from "../../svc/services/fuel-charge-svc";
import shipmentOrderSvc from "../../svc/services/shipment-order-svc";
import shipmentSvc from "../../svc/services/shipment-svc";

export default {
  ping,
  version,
  shipmentOrderQuote,
};

async function ping(ctx, next) {
  ctx.body = "pong";
}

async function version(ctx) {
  ctx.body = {
    service: "shipme-strapi",
    version: process.env.BUILD_COMMIT || "unknown",
    builtAt: process.env.BUILD_TIME || "unknown",
  };
}

async function shipmentOrderQuote(ctx, next) {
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