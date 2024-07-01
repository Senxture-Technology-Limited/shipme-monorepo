import { parsePageParams } from "../../dao/services/dao";
import shipmentOrderDao from "../../dao/services/shipment-order-dao";
import addressSvc from "../../svc/services/address-svc";

export default {
  addressSpCityList,
  shipmentList,
};

async function addressSpCityList(ctx, next) {
  const { country_a2, postal_code } = ctx.request.body
  const resp = await addressSvc.listSpCodeAndCity({ countryA2: country_a2, postalCode: postal_code })
  ctx.body = resp;
}

async function shipmentList(ctx, next) {
  try {
    const { filter, pagination, additional } = ctx.request.body;
    const user = ctx.state.user;

    let filterParams = {}
    if (user.role.type.toLowerCase() === 'admin') {
    } else {
      filterParams["user_id"] = user.id.toString()
    }
    if (filter.status) filterParams["status"] = filter.status
    if (filter.review_result) filterParams["review_result"] = filter.review_result
    if (filter.from_date) filterParams["createdAt"] = { ...(filterParams["createdAt"] || {}), "$gte": filter.from_date }
    if (filter.till_date) filterParams["createdAt"] = { ...(filterParams["createdAt"] || {}), "$lte": filter.till_date }
    const pageParams = await parsePageParams({ ...pagination, order_by_list: [{ column: "createdAt", order: "desc" }] });
    const result = await shipmentOrderDao.list({ filter: filterParams, page: pageParams });
    let resp = result.toRespResult();

    if (!!additional.is_user_required) {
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