import { Pagination } from "../../../dao/common";

export default {
  async listOrder({ filters, pagination, withDetails }: { filters: any, pagination: Pagination, withDetails: boolean }) {
    const orderList = await strapi.entityService.findMany("api::shipment-order.shipment-order", {
      filters: filters,
      sort: pagination.getSort(),
      start: pagination.getOffset(),
      limit: pagination.size,
    });

    if (!!withDetails) {
      const orderIdList = (orderList || []).map((order) => order.order_id)
      const detailsList = await strapi.entityService.findMany("api::shipment-order-detail.shipment-order-detail", {
        filters: { order_id: { $in: orderIdList } },
      });
      const detailsMap = (detailsList || []).reduce((m, details) => { m[details.order_id] = details; return m }, {})
      orderList.forEach((order) => {
        order.details = detailsMap[order.order_id]
      })
    }

    return orderList
  },
  async updateById({ id, params }: { id: number, params: any }) {
    const result = await strapi.entityService.update("api::shipment-order.shipment-order", id, { data: params });
    return result
  },
}
