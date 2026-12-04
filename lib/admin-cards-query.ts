import { BusinessCard, CardProduct, CardStatus } from '@/types/smart-cards';

export type AdminTab =
  | 'overview'
  | 'matrix'
  | 'loyalty'
  | 'companies'
  | 'individuals'
  | 'inventory'
  | 'faults'
  | 'audit'
  | 'reviews'
  | 'challenge';
export type AdminCardsView = 'active' | 'trash';
export type AdminCardSortField =
  | 'code'
  | 'product'
  | 'owner'
  | 'scans'
  | 'batch_name'
  | 'status'
  | 'created_at'
  | 'deleted_at';
export type SortDirection = 'asc' | 'desc';

export interface AdminCardQueryItem {
  id: string;
  code: string;
  owner_id: string | null;
  product: CardProduct;
  status: CardStatus;
  target_url: string | null;
  batch_name: string | null;
  is_free_profile?: boolean | null;
  target_locked?: boolean;
  google_place_id?: string | null;
  google_place_name?: string | null;
  target_change_count?: number;
  deleted_at?: string | null;
  deleted_by?: string | null;
  created_at: string;
  owner_email?: string | null;
  business_card?: BusinessCard | null;
  scan_count?: number;
}

export interface AdminCardsQueryState {
  tab: AdminTab;
  view: AdminCardsView;
  q: string;
  status: 'ALL' | CardStatus;
  product: 'ALL' | CardProduct;
  batch: string;
  freeOnly?: boolean;
  days?: 7 | 30 | 90;
  sort: AdminCardSortField;
  dir: SortDirection;
  page: number;
  pageSize: 25 | 50 | 100;
}

export const DEFAULT_ADMIN_CARDS_QUERY: AdminCardsQueryState = {
  tab: 'overview',
  view: 'active',
  q: '',
  status: 'ALL',
  product: 'ALL',
  batch: 'ALL',
  freeOnly: false,
  days: 30,
  sort: 'created_at',
  dir: 'desc',
  page: 1,
  pageSize: 25,
};

const VALID_TABS = new Set<AdminTab>([
  'overview',
  'matrix',
  'loyalty',
  'companies',
  'individuals',
  'inventory',
  'faults',
  'audit',
  'reviews',
  'challenge',
]);

const VALID_SORT_FIELDS = new Set<AdminCardSortField>([
  'code',
  'product',
  'owner',
  'scans',
  'batch_name',
  'status',
  'created_at',
  'deleted_at',
]);

const VALID_STATUSES = new Set<CardStatus>(['unclaimed', 'active', 'lost', 'suspended']);
const VALID_PRODUCTS = new Set<CardProduct>(['business', 'review', 'loyalty']);
const VALID_PAGE_SIZES = new Set([25, 50, 100]);

function readParam(
  raw: Record<string, string | string[] | undefined>,
  key: string
): string | undefined {
  const val = raw[key];
  if (Array.isArray(val)) return val[0];
  return val;
}

export function resolveAdminTab(raw?: string | null): AdminTab {
  if (raw && VALID_TABS.has(raw as AdminTab)) {
    return raw as AdminTab;
  }
  return 'overview';
}

export function parseAdminCardsSearchParams(
  raw: Record<string, string | string[] | undefined> | URLSearchParams
): AdminCardsQueryState {
  const get = (k: string): string | undefined =>
    raw instanceof URLSearchParams ? raw.get(k) ?? undefined : readParam(raw, k);

  const tab = resolveAdminTab(get('tab'));
  const view: AdminCardsView = get('view') === 'trash' ? 'trash' : 'active';
  const q = (get('q') || '').slice(0, 120);

  const rawStatus = get('status');
  const status: 'ALL' | CardStatus =
    rawStatus && VALID_STATUSES.has(rawStatus as CardStatus)
      ? (rawStatus as CardStatus)
      : 'ALL';

  const rawProduct = get('product');
  const product: 'ALL' | CardProduct =
    rawProduct && VALID_PRODUCTS.has(rawProduct as CardProduct)
      ? (rawProduct as CardProduct)
      : 'ALL';

  const batch = (get('batch') || '').trim() || 'ALL';
  const freeOnly = get('free') === '1' || get('free') === 'true';

  const parsedDays = Number.parseInt(get('days') || '30', 10);
  const days: 7 | 30 | 90 =
    parsedDays === 7 || parsedDays === 30 || parsedDays === 90 ? parsedDays : 30;

  const rawSort = get('sort');
  const sort: AdminCardSortField =
    rawSort && VALID_SORT_FIELDS.has(rawSort as AdminCardSortField)
      ? (rawSort as AdminCardSortField)
      : view === 'trash'
      ? 'deleted_at'
      : 'created_at';

  const dir: SortDirection = get('dir') === 'asc' ? 'asc' : 'desc';

  const parsedPage = Number.parseInt(get('page') || '1', 10);
  const page = Number.isFinite(parsedPage) && parsedPage >= 1 ? parsedPage : 1;

  const parsedSize = Number.parseInt(get('pageSize') || '25', 10);
  const pageSize: 25 | 50 | 100 = VALID_PAGE_SIZES.has(parsedSize)
    ? (parsedSize as 25 | 50 | 100)
    : 25;

  return { tab, view, q, status, product, batch, freeOnly, days, sort, dir, page, pageSize };
}

export function serializeAdminCardsSearchParams(state: AdminCardsQueryState): string {
  const params = new URLSearchParams();
  if (state.tab !== 'overview') params.set('tab', state.tab);
  if (state.view !== 'active') params.set('view', state.view);
  if (state.q.trim()) params.set('q', state.q.trim());
  if (state.status !== 'ALL') params.set('status', state.status);
  if (state.product !== 'ALL') params.set('product', state.product);
  if (state.batch !== 'ALL') params.set('batch', state.batch);
  if (state.freeOnly) params.set('free', '1');
  if (state.days && state.days !== 30) params.set('days', String(state.days));

  const defaultSort: AdminCardSortField = state.view === 'trash' ? 'deleted_at' : 'created_at';
  if (state.sort !== defaultSort) params.set('sort', state.sort);
  if (state.dir !== 'desc') params.set('dir', state.dir);
  if (state.page > 1) params.set('page', String(state.page));
  if (state.pageSize !== 25) params.set('pageSize', String(state.pageSize));

  return params.toString();
}

function getCardOwnerSortValue(c: AdminCardQueryItem): string {
  return (
    c.business_card?.full_name ||
    c.owner_email ||
    c.target_url ||
    ''
  ).toLowerCase();
}

export function filterAndSortAdminCards<T extends AdminCardQueryItem>(
  cards: T[],
  state: Pick<AdminCardsQueryState, 'q' | 'status' | 'product' | 'batch' | 'freeOnly' | 'sort' | 'dir'>
): T[] {
  const query = state.q.trim().toLowerCase();

  const filtered = cards.filter((c) => {
    if (state.freeOnly && !c.is_free_profile) return false;
    if (state.batch !== 'ALL') {
      if (state.batch === 'بدون دفعة') {
        if ((c.batch_name || '').trim() !== '') return false;
      } else if ((c.batch_name || '') !== state.batch) {
        return false;
      }
    }
    if (state.product !== 'ALL' && c.product !== state.product) return false;
    if (state.status !== 'ALL' && c.status !== state.status) return false;
    if (!query) return true;

    return (
      c.code.toLowerCase().includes(query) ||
      (c.business_card?.full_name || '').toLowerCase().includes(query) ||
      (c.business_card?.slug || '').toLowerCase().includes(query) ||
      (c.target_url || '').toLowerCase().includes(query) ||
      (c.batch_name || '').toLowerCase().includes(query) ||
      (c.owner_email || '').toLowerCase().includes(query)
    );
  });

  const multiplier = state.dir === 'asc' ? 1 : -1;

  return [...filtered].sort((a, b) => {
    let cmp = 0;

    switch (state.sort) {
      case 'code':
        cmp = a.code.localeCompare(b.code, 'en');
        break;
      case 'product':
        cmp = a.product.localeCompare(b.product, 'en');
        break;
      case 'owner':
        cmp = getCardOwnerSortValue(a).localeCompare(getCardOwnerSortValue(b), 'ar');
        break;
      case 'scans':
        cmp = (a.scan_count || 0) - (b.scan_count || 0);
        break;
      case 'batch_name':
        cmp = (a.batch_name || '').localeCompare(b.batch_name || '', 'en');
        break;
      case 'status':
        cmp = a.status.localeCompare(b.status, 'en');
        break;
      case 'deleted_at': {
        const at = a.deleted_at ? new Date(a.deleted_at).getTime() : 0;
        const bt = b.deleted_at ? new Date(b.deleted_at).getTime() : 0;
        cmp = at - bt;
        break;
      }
      case 'created_at':
      default: {
        const at = new Date(a.created_at).getTime();
        const bt = new Date(b.created_at).getTime();
        cmp = at - bt;
        break;
      }
    }

    if (cmp !== 0) return cmp * multiplier;
    return a.code.localeCompare(b.code, 'en');
  });
}

export interface PaginatedResult<T> {
  items: T[];
  totalItems: number;
  totalPages: number;
  page: number;
  pageSize: number;
  startIndex: number;
  endIndex: number;
}

export function paginateItems<T>(
  items: T[],
  requestedPage: number,
  pageSize: number
): PaginatedResult<T> {
  const safeSize = Math.max(1, pageSize);
  const totalItems = items.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / safeSize));
  const page = Math.min(Math.max(1, requestedPage), totalPages);
  const offset = (page - 1) * safeSize;
  const sliced = items.slice(offset, offset + safeSize);

  return {
    items: sliced,
    totalItems,
    totalPages,
    page,
    pageSize: safeSize,
    startIndex: totalItems === 0 ? 0 : offset + 1,
    endIndex: Math.min(offset + sliced.length, totalItems),
  };
}

export interface CardDeletionRiskReport<T extends AdminCardQueryItem = AdminCardQueryItem> {
  hasRisk: boolean;
  assignedCount: number;
  tappedCount: number;
  totalScans: number;
  riskyCards: T[];
}

/**
 * Flags cards already in customer hands or with recorded NFC/QR taps
 * so Super Admins always receive an explicit warning before soft/hard delete.
 */
export function assessCardDeletionRisk<T extends AdminCardQueryItem>(
  targetCards: T[]
): CardDeletionRiskReport<T> {
  let assignedCount = 0;
  let tappedCount = 0;
  let totalScans = 0;
  const riskyCards: T[] = [];

  for (const card of targetCards) {
    const scans = card.scan_count || 0;
    const isAssigned =
      Boolean(card.owner_id) ||
      Boolean(card.business_card) ||
      card.status === 'active';
    const hasTaps = scans > 0;

    if (isAssigned) assignedCount++;
    if (hasTaps) {
      tappedCount++;
      totalScans += scans;
    }
    if (isAssigned || hasTaps) {
      riskyCards.push(card);
    }
  }

  return {
    hasRisk: assignedCount > 0 || tappedCount > 0,
    assignedCount,
    tappedCount,
    totalScans,
    riskyCards,
  };
}
