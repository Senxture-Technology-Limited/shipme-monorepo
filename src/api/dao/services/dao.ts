import { PageResult } from "../../../helpers/common";
import { ERRORS } from "../../../helpers/constants";

export class PageParams {
  page: number;
  size: number;
  orderByList?: OrderByParams[];
}

export async function parsePageParams(obj: any) {
  return {
    page: obj?.page || 1,
    size: obj?.size || 30,
    orderByList: obj?.order_by_list || [],
  }
}

export class OrderByParams {
  column: string;
  order: 'asc' | 'desc';
}

export interface DO {
  id?: number; // mysql default auto increment id
  createdAt: Date;
  updatedAt: Date;
}

export class DAO<T> {
  model: string;

  constructor(model: string) {
    this.model = model;
  }

  async all(params: { filter: any }): Promise<T[]> {
    return await strapi.query(this.model).findMany({ where: params.filter })
  }

  async list(params: { filter: any, page: PageParams }): Promise<PageResult<T>> {
    const { filter, page } = params
    const orderBy = page.orderByList?.map(o => { return { [o.column]: o.order } }) || [];
    const [list, total] = await strapi.query(this.model).findWithCount({
      where: filter,
      limit: page.size,
      offset: (page.page - 1) * page.size,
      orderBy: orderBy,
    })
    return new PageResult({ list: list, pagination: { ...page, total: total } })
  }

  async getById(params: { id: number }): Promise<T> {
    return await this.get({ filter: { id: params.id } })
  }

  async getByUuid(params: { uuid: string }): Promise<T> {
    return await this.get({ filter: { uuid: params.uuid } })
  }

  async get(params: { filter: any, orderByList?: OrderByParams[] }): Promise<T> {
    let meta = { where: params.filter }
    if (params.orderByList) meta["orderBy"] = params.orderByList.map(o => { return { [o.column]: o.order } })
    return await strapi.query(this.model).findOne(meta)
  }

  async count(params: { filter: any }): Promise<number> {
    return await strapi.query(this.model).count({ where: params.filter })
  }

  async create(params: { data: any }): Promise<T> {
    try {
      return await strapi.query(this.model).create({
        data: { ...params.data, createdAt: new Date(), updatedAt: new Date(), publishedAt: new Date() },
      });
    } catch (err) {
      if (err.code === 'ER_DUP_ENTRY') throw ERRORS.SYSTEM_DB_DUPLICATED.message;
    }
  }

  async updateById(params: { id: number, data: any }): Promise<T> {
    const { id, data } = params;
    return this.update({ filter: { id: id }, data: data })
  }

  async update(params: { filter: any, data: any }): Promise<T> {
    const { filter, data } = params;
    return await strapi.query(this.model).update({ where: filter, data: data })
  }

  async deleteById(params: { id: number }) {
    return await strapi.query(this.model).delete({ where: { id: params.id } })
  }

  // TODO: consider soft delete  
}

