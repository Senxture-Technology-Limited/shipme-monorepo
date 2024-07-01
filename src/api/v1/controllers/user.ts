import { ERRORS } from "../../../helpers/constants";
import { parsePageParams } from "../../dao/services/dao";
import shipmentOrderDao from "../../dao/services/shipment-order-dao";
import addressSvc from "../../svc/services/address-svc";
import shipmentSvc from "../../svc/services/shipment-svc";

export default {
  addressSpCityList,
  shipmentBatchCreate,
  shipmentList,
  shipmentQuote,
};

async function addressSpCityList(ctx, next) {
  const { country_a2, postal_code } = ctx.request.body
  const resp = await addressSvc.listSpCodeAndCity({ countryA2: country_a2, postalCode: postal_code })
  ctx.body = resp;
}

async function shipmentBatchCreate(ctx, next) {
  const user = ctx.state.user
  const { customer_no, list } = ctx.request.body
  if (!Array.isArray(list)) {
    ctx.badRequest(ERRORS.INVALID_REQUEST.message)
    return
  }

  try {
    ctx.body = await shipmentSvc.createInBatch({ reqList: list, user: user });
  } catch (e) {
    ctx.badRequest(e)
  }

  await next();
}

async function shipmentList(ctx, next) {
  try {
    const { filter, pagination } = ctx.request.body;
    const user = ctx.state.user;

    let filterParams = {}
    if (user.role.type.toLowerCase() === 'admin') {
    } else {
      filterParams["user_id"] = user.id.toString()
    }
    if (filter.status) filterParams["status"] = filter.status
    if (filter.review_result) filterParams["review_result"] = filter.review_result
    if (filter.from_date) filterParams["created_at"] = { ...(filterParams["created_at"] || {}), "$gte": filter.from_date }
    if (filter.till_date) filterParams["created_at"] = { ...(filterParams["created_at"] || {}), "$lte": filter.till_date }
    const pageParams = await parsePageParams({ ...pagination, order_by_list: ["created_at"] });
    const result = await shipmentOrderDao.list({ filter: filterParams, page: pageParams });
    ctx.body = result.toRespResult();
  } catch (err) {
    ctx.badRequest(err);
  }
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