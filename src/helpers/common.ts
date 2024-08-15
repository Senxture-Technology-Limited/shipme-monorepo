import { ResultError } from "./constants";

export class PageResult<T> {
  list: T[];
  pagination: Pagination;
  error?: ResultError;

  constructor(params: { list: T[], pagination: Pagination }) {
    this.list = params.list;
    this.pagination = params.pagination;
  }

  toRespResult = () => { return { list: this.list, pagination: this.pagination } };
}

export class Pagination {
  total?: number;
  page: number;
  size: number;
  orderByList?: OrderBy[];
}

export class OrderBy {
  column: string;
  order: 'asc' | 'desc';
}
