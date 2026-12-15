import { CLOSED_ORDER_STATUSES, ERRORS, VENDOR } from "../../../helpers/constants";
import { getPartner } from "../../../partner/partner";
import credentialDao from "../../dao/services/credential-dao";
import CredentialDAO from "../../dao/services/CredentialDAO";
import { parsePageParams } from "../../dao/services/dao";
import shipmentOrderDao from "../../dao/services/shipment-order-dao";
import vendorFuelSurchargeDao from "../../dao/services/vendor-fuel-surcharge-dao";
import addressSvc from "../../svc/services/address-svc";
import FileSvc from "../../svc/services/FileSvc";

export default {
  addressSpCityList,
  credentialCreate,
  credentialUpdate,
  credentialPriorityUpdate,
  fetchFuelSurchargeList,
  fuelSurchargeList,
  fileBatchDownload,
  shipmentList,
};

async function addressSpCityList(ctx, next) {
  const { country_a2, postal_code } = ctx.request.body
  const resp = await addressSvc.listSpCodeAndCity({ countryA2: country_a2, postalCode: postal_code })
  ctx.body = resp;
}

async function credentialCreate(ctx, next) {
  const { partner, partner_version, display_name, account_no, remarks, blocked, is_public, is_without_discount, is_freight_collect, is_third_party, is_spot_quote, is_kld_default, is_k5_default, details, username, password, access_key } = ctx.request.body;
  const lowestPriorityCredential = await credentialDao.get({
    filter: { priority: { $notNull: true } },
    orderByList: [{ column: 'priority', order: 'desc' }],
  })
  const credential = await credentialDao.create({
    data: {
      partner, partner_version, display_name, account_no, remarks, blocked, is_public, is_without_discount, is_freight_collect, is_third_party, is_spot_quote, is_kld_default, is_k5_default, details, username, password, access_key,
      priority: (lowestPriorityCredential?.priority || 0) + 1,
    }
  });

  await getPartner(partner).handleCredential({ credential });
  ctx.body = credential;
}

async function credentialUpdate(ctx, next) {
  const { id, params } = ctx.request.body;
  const { partner, partner_version, display_name, account_no, remarks, blocked, is_public, is_without_discount, is_freight_collect, is_third_party, is_spot_quote, is_kld_default, is_k5_default, details, username, password, access_key } = params;
  const credential = await credentialDao.updateById({
    id: id, data: {
      partner, partner_version, display_name, account_no, remarks, blocked, is_public, is_without_discount, is_freight_collect, is_third_party, is_spot_quote, is_kld_default, is_k5_default, details, username, password, access_key
    }
  });

  await getPartner(partner).handleCredential({ credential });
  ctx.body = credential;
}

async function credentialPriorityUpdate(ctx, next) {
  const { id_list: idList } = ctx.request.body;
  if (!Array.isArray(idList) || idList.length <= 0 || idList.some(id => !Number.isInteger(id)) || new Set(idList).size !== idList.length) {
    ctx.badRequest(ERRORS.INVALID_REQUEST.message)
    return
  }

  await (strapi.db as any).connection.transaction(async (trx) => {
    const credentialList = await trx("credentials")
      .whereIn("id", idList)
      .select("id", "priority")
      .forUpdate()
    const currentPriorityMap = new Map(credentialList.map(credential => [credential.id, credential.priority]))

    for (const [index, id] of idList.entries()) {
      const priority = index + 1
      if (!currentPriorityMap.has(id) || currentPriorityMap.get(id) === priority) continue
      await trx("credentials").where("id", id).update({ priority })
    }
  })
  ctx.body = { success: true }
}

async function fetchFuelSurchargeList(ctx, next) {
  await strapi.service("api::cron.cron").fetchFuelSurchargeList();
  ctx.body = { success: true }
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

async function fileBatchDownload(ctx, next) {
  let { id: idList } = ctx.request.query;
  if (!idList) {
    ctx.badRequest(ERRORS.INVALID_REQUEST.message)
    return
  }
  if (!Array.isArray(idList)) idList = [idList]
  ctx.body = await FileSvc.downloadFileB64ByIdList(idList);
}

async function shipmentList(ctx, next) {
  try {
    const { filter, pagination, additional } = ctx.request.body;

    let filterParams = {
      status: { $notIn: CLOSED_ORDER_STATUSES },
    }
    if (filter?.status) filterParams["status"] = filter.status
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