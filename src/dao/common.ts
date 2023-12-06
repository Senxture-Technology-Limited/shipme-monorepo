
export interface Pagination {
  page: number
  size: number
  sortBy: string
  sortOrder: string
}

export class Pagination {
  constructor({ page, size, sortBy, sortOrder }: { page: number, size: number, sortBy: string, sortOrder: string }) {
    this.page = page
    this.size = size
    this.sortBy = sortBy
    this.sortOrder = sortOrder
  }

  getOffset = (): number => {
    return (this.page - 1) * this.size
  }

  getSort = (): any => {
    let sort = {}
    sort[this.sortBy] = this.sortOrder
    return sort
  }
}