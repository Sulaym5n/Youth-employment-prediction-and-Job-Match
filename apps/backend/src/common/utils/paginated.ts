export interface PageMeta {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

/** Return this from a service to get `{ data, meta }` in the response envelope. */
export class Paginated<T> {
  readonly meta: PageMeta;

  constructor(
    readonly items: T[],
    total: number,
    page: number,
    pageSize: number,
  ) {
    this.meta = { page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) };
  }
}

export function skipTake(page: number, pageSize: number): { skip: number; take: number } {
  return { skip: (page - 1) * pageSize, take: pageSize };
}
