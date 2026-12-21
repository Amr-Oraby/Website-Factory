export interface ApiEnvelope<T> {
  status: string;
  success: boolean;
  message: string;
  data: T;
}

export interface PageLinkItem {
  url: string | null;
  label: string;
  page: number | null;
  active: boolean;
}

export interface PaginationMeta {
  current_page: number;
  from: number | null;
  last_page: number;
  links: PageLinkItem[];
  path: string;
  per_page: number;
  to: number | null;
  total: number;
}

export interface PaginationLinks {
  first: string;
  last: string;
  prev: string | null;
  next: string | null;
}

export interface PaginatedEnvelope<T> extends ApiEnvelope<T[]> {
  meta: PaginationMeta;
  links: PaginationLinks;
}

export interface PaginatedData<T> {
  items: T[];
  meta: PaginationMeta;
  links: PaginationLinks;
}

export interface ApiImage {
  id: number | null;
  name?: string;
  option?: string;
  type?: string;
  extension?: string;
  size?: number;
  path: string;
}

export function unwrap<T>(envelope: ApiEnvelope<T>): T {
  if (!envelope || envelope.success === false) {
    throw new Error(envelope?.message || "Request failed");
  }
  return envelope.data;
}

export function unwrapPaginated<T>(
  envelope: PaginatedEnvelope<T>
): PaginatedData<T> {
  const items = unwrap(envelope);
  return { items, meta: envelope.meta, links: envelope.links };
}
