import { Pagination } from "../../../dao/common"
const BigNumber = require("bignumber.js")

interface ListParams {
  query: any,
  pagination: Pagination,
}

export default {
  async list({ query, pagination }: ListParams) {
    const [collectionList, total] = await strapi.db.query("api::dao.rate-card-collection").findWithCount({
      where: query,
      orderBy: { createdAt: 'desc' }, // TODO: OMG handle by pagination
      limit: pagination.size,
      offset: new BigNumber(pagination.page).minus(1).times(pagination.size).toNumber(),
    })

    return {
      pagination: { // TODO: OMG return pagination != request pagination
        page: pagination.page,
        size: pagination.size,
        total: total,
      },
      list: collectionList,
    }
  },
}
