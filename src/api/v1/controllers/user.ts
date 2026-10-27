import { CLOSED_ORDER_STATUSES, ERRORS, VENDOR } from "../../../helpers/constants";
import { parsePageParams } from "../../dao/services/dao";
import shipmentBatchOrderDao from "../../dao/services/shipment-batch-order-dao";
import shipmentOrderDao from "../../dao/services/shipment-order-dao";
import userDao from "../../dao/services/user-dao";
import vendorFuelSurchargeDao from "../../dao/services/vendor-fuel-surcharge-dao";
import addressSvc from "../../svc/services/address-svc";
import FileSvc from "../../svc/services/FileSvc";
import locationSvc from "../../svc/services/location-svc";
import quotationSvc from "../../svc/services/quotation-svc";
import shipmentSvc from "../../svc/services/shipment-svc";

export default {
  addressSpCityList,

  fileBatchDownload,
  fuelSurchargeList,

  locationList,

  quotationSave,
  quotationList,

  shipmentBatchCreate,
  shipmentBatchGet,
  shipmentBatchList,
  shipmentDraftQuote,
  shipmentDraftSave,
  shipmentList,
  shipmentQuote,

  userUpdate,
};

async function addressSpCityList(ctx, next) {
  const { country_a2, postal_code } = ctx.request.body
  const resp = await addressSvc.listSpCodeAndCity({ countryA2: country_a2, postalCode: postal_code })
  ctx.body = resp;
}


async function fileBatchDownload(ctx, next) {
  let { id: idList } = ctx.request.query;
  if (!idList) {
    ctx.badRequest(ERRORS.INVALID_REQUEST.message)
    return
  }
  if (!Array.isArray(idList)) idList = [idList]
  ctx.body = await FileSvc.downloadFileB64ByIdList(idList);
}

async function fuelSurchargeList(ctx, next) {
  const vendors = [VENDOR.UPS, VENDOR.DHL, VENDOR.FEDEX];
  const result = {};
  for (const vendor of vendors) {
    const entries = await vendorFuelSurchargeDao.list({
      filter: { vendor },
      page: { page: 1, size: 3, orderByList: [{ column: 'date', order: 'desc' }] },
    });
    result[vendor] = entries.list || [];
  }
  ctx.body = result;
}

async function locationList(ctx, next) {
  const { partner, address } = ctx.request.body
  const resp = await locationSvc.listLocation({ partner: partner, location: address })
  ctx.body = resp;
}

async function quotationSave(ctx, next) {
  let { req, service_quotation_list: serviceQuotationList, credential_rating: credentialRating } = ctx.request.body
  ctx.body = await quotationSvc.saveQuotation({ req: req, serviceQuotationList: serviceQuotationList, credentialRating: credentialRating });
}

async function quotationList(ctx, next) {
  let { filter, pagination } = ctx.request.body
  const pageParams = await parsePageParams({ ...pagination, order_by_list: [{ column: "createdAt", order: "desc" }] });
  const result = await quotationSvc.listQuotation({ filter: filter, page: pageParams });
  let resp = result.toRespResult();
  ctx.body = resp;
}

async function shipmentBatchCreate(ctx, next) {
  const user = ctx.state.user
  const { customer_no, batch_id, list, remarks } = ctx.request.body
  if (!Array.isArray(list)) {
    ctx.badRequest(ERRORS.INVALID_REQUEST.message)
    return
  }

  try {
    ctx.body = await shipmentSvc.createInBatch({ batchId: batch_id, customerNo: customer_no, remarks: remarks, orderReqList: list, user: user });
  } catch (e) {
    ctx.badRequest(e)
  }

  await next();
}

async function shipmentBatchList(ctx, next) {
  try {
    const { pagination } = ctx.request.body;
    const user = ctx.state.user;

    let filterParams = { user_id: user.id.toString() }
    const pageParams = await parsePageParams({ ...pagination, order_by_list: [{ column: "createdAt", order: "desc" }] });
    const result = await shipmentBatchOrderDao.list({ filter: filterParams, page: pageParams });
    let resp = result.toRespResult();

    ctx.body = resp;
  } catch (err) {
    ctx.badRequest(err);
  }
}

async function shipmentBatchGet(ctx, next) {
  try {
    const { filter, additional } = ctx.request.body;
    const user = ctx.state.user;

    let filterParams = { user_id: user.id.toString() }
    if (filter.id) filterParams["id"] = filter.id
    const batchOrderDO = await shipmentBatchOrderDao.get({ filter: filterParams });
    let resp = { ...batchOrderDO };

    if (!!additional.is_shipment_required) {
      const shipmentOrderList = await shipmentOrderDao.all({
        filter: { batch_id: batchOrderDO.id.toString(), status: { $notIn: CLOSED_ORDER_STATUSES } },
      });
      resp["shipment_order_list"] = shipmentOrderList;
    }

    ctx.body = resp;
  } catch (err) {
    ctx.badRequest(err);
  }
}

async function shipmentDraftSave(ctx, next) {
  const { draft_id: draftId, order } = ctx.request.body || {}
  if (!order) {
    ctx.badRequest(ERRORS.INVALID_REQUEST.message)
    return
  }

  try {
    const saved = await shipmentSvc.saveDraftOrder({
      draftId: draftId,
      orderReq: order,
      user: ctx.state.user,
    })
    ctx.body = { order: saved }
  } catch (err) {
    ctx.badRequest(err)
  }
}

async function shipmentDraftQuote(ctx, next) {
  const { draft_id: draftId, order } = ctx.request.body
  if (!order) {
    ctx.badRequest(ERRORS.INVALID_REQUEST.message)
    return
  }

  try {
    ctx.body = await shipmentSvc.quoteAndSaveDraft({
      draftId: draftId,
      orderReq: order,
      user: ctx.state.user,
    })
  } catch (err) {
    ctx.badRequest(err)
  }
}

async function shipmentList(ctx, next) {
  try {
    const { filter, pagination, additional } = ctx.request.body;
    const user = ctx.state.user;

    let filterParams = {
      user_id: user.id.toString()
    }
    if (filter?.status) filterParams["status"] = filter.status
    else filterParams["status"] = { $notIn: CLOSED_ORDER_STATUSES }
    if (filter?.review_result) filterParams["review_result"] = filter.review_result
    if (filter?.from_date) filterParams["createdAt"] = { ...(filterParams["createdAt"] || {}), "$gte": filter.from_date }
    if (filter?.till_date) filterParams["createdAt"] = { ...(filterParams["createdAt"] || {}), "$lte": filter.till_date }
    if (filter?.batch_id) filterParams["batch_id"] = filter.batch_id
    const pageParams = await parsePageParams({ ...pagination, order_by_list: [{ column: "createdAt", order: "desc" }] });
    const result = await shipmentOrderDao.list({ filter: filterParams, page: pageParams });
    let resp = result.toRespResult();

    if (!!additional?.is_user_required) {
      const userIdList = [...new Set(result.list?.map(order => order.user_id))]
      const userList = await strapi.entityService.findMany("plugin::users-permissions.user", { filters: { id: userIdList } });
      const userMap = userList.reduce((acc, user) => { acc[user.id] = user; return acc }, {});
      resp.list = resp.list.map(order => { return { ...order, user: userMap[order.user_id] } });
    }

    ctx.body = resp;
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

async function userUpdate(ctx, next) {
  let req = ctx.request.body
  let user = ctx.state.user
  if (req.id != user.id) {
    ctx.badRequest(ERRORS.INVALID_REQUEST.message)
    return
  }

  if (req.hasOwnProperty("tint_warning")) {
    user.config["tint_warning"] = req.tint_warning
  }

  try {
    await userDao.updateById({ id: user.id, data: user });
    ctx.body = "success"
  } catch (e) {
    ctx.badRequest(e)
  }
  await next();
}