import { ERRORS } from "../../../helpers/constants";
import addressSvc from "../../svc/services/address-svc";
import shipmentSvc from "../../svc/services/shipment-svc";

export default {
  addressSpCityList,
  shipmentQuote,
  shipmentBatchCreate,
};

async function addressSpCityList(ctx, next) {
  const { country_a2, postal_code } = ctx.request.body
  const resp = await addressSvc.listSpCodeAndCity({ countryA2: country_a2, postalCode: postal_code })
  ctx.body = resp;
}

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

async function shipmentBatchCreate(ctx, next) {
  const user = ctx.state.user
  const req = ctx.request.body
  if (!Array.isArray(req)) {
    ctx.badRequest(ERRORS.INVALID_REQUEST.message)
    return
  }

  try {
    ctx.body = await shipmentSvc.createInBatch({ reqList: req, user: user });
  } catch (e) {
    ctx.badRequest(e)
  }

  await next();
}
