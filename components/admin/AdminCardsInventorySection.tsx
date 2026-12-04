'use client';

import React, { useEffect, useImperativeHandle, useRef, useState, useTransition } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { CardProduct, CardStatus } from '@/types/smart-cards';
import {
  AdminAuditLogEntry,
  AdminCardSummary,
  AdminCardsPageResult,
  AdminLoyaltyProgramSummary,
  AdminSchemaReadiness,
  exportAdminCardsCsvAction,
  GeneratedBatchCodePair,
  getAdminCardsPageAction,
  permanentlyDeleteCardsAction,
  restoreCardsAction,
  softDeleteCardsAction,
} from '@/app/actions/admin';
import {
  AdminCardSortField,
  AdminCardsQueryState,
  DEFAULT_ADMIN_CARDS_QUERY,
  parseAdminCardsSearchParams,
  serializeAdminCardsSearchParams,
} from '@/lib/admin-cards-query';
import AdminDeleteModal from '@/components/admin/AdminDeleteModal';
import { getCardTypeMeta } from '@/lib/card-type';
import {
  AlertTriangleIcon,
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CloseIcon,
  CopyIcon,
  ExternalLinkIcon,
  SearchIcon,
  SortAscIcon,
  SortDescIcon,
  SortNeutralIcon,
  TrashIcon,
  UndoIcon,
} from '@/components/ui/Icons';

export interface AdminCardsInventoryHandle {
  applyExternalFilter: (patch: Partial<AdminCardsQueryState>) => void;
}

interface AdminCardsInventorySectionProps {
  ref?: React.Ref<AdminCardsInventoryHandle>;
  initialPage: AdminCardsPageResult;
  batches: string[];
  loyaltyPrograms: AdminLoyaltyProgramSummary[];
  auditLogs: AdminAuditLogEntry[];
  schemaReady: AdminSchemaReadiness;
  origin: string;
  copiedKey: string | null;
  isParentPending: boolean;
  embeddedInOverview?: boolean;
  showBulkGenerator?: boolean;
  onCopy: (val: string, key: string) => void;
  onNotify: (type: 'success' | 'error', msg: string) => void;
  onGenerateBatch: (e: React.FormEvent<HTMLFormElement>) => void;
  onStatusChange: (cardId: string, newStatus: CardStatus) => void;
  onTransferCardOwner: (
    e: React.FormEvent,
    cardId: string,
    email: string,
    createIfMissing?: boolean
  ) => void;
  freshSecretCodes?: GeneratedBatchCodePair[];
  onClearFreshSecretCodes?: () => void;
  onOverrideCardTarget?: (cardId: string, targetUrl: string, reason: string) => void;
  onToggleCardLock?: (cardId: string, nextLocked: boolean) => void;
  onResetCard?: (cardId: string, cardCode: string) => void;
  onCardsMutated?: () => void;
  onUserClearedFilters?: () => void;
}

const STATUS_BADGE: Record<CardStatus, { label: string; cls: string }> = {
  unclaimed: {
    label: 'غير مفعل',
    cls: 'bg-white/10 text-[#C8C8D6] border-white/15',
  },
  active: {
    label: 'نشط',
    cls: 'bg-[#C8FF2E]/15 text-[#C8FF2E] border-[#C8FF2E]/35',
  },
  lost: {
    label: 'مفقود',
    cls: 'bg-amber-500/15 text-amber-300 border-amber-400/35',
  },
  suspended: {
    label: 'موقوف',
    cls: 'bg-rose-500/15 text-rose-300 border-rose-500/35',
  },
};

function formatDateArabic(iso?: string | null): string {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleDateString('ar-EG', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return '—';
  }
}

export default function AdminCardsInventorySection({
  ref,
  initialPage,
  batches,
  loyaltyPrograms,
  auditLogs,
  schemaReady,
  origin,
  copiedKey,
  isParentPending,
  embeddedInOverview = false,
  showBulkGenerator = true,
  onCopy,
  onNotify,
  onGenerateBatch,
  onStatusChange,
  onTransferCardOwner,
  freshSecretCodes = [],
  onClearFreshSecretCodes,
  onOverrideCardTarget,
  onToggleCardLock,
  onResetCard,
  onCardsMutated,
  onUserClearedFilters,
}: AdminCardsInventorySectionProps) {
  const router = useRouter();
  const pathname = usePathname() || '/admin';
  const searchParams = useSearchParams();

  const fixedTab = embeddedInOverview ? 'overview' : 'inventory';
  const urlQuery = parseAdminCardsSearchParams(searchParams);
  const [queryState, setQueryState] = useState<AdminCardsQueryState>(() => ({
    ...urlQuery,
    tab: fixedTab,
  }));

  const [serverOverride, setServerOverride] = useState<{
    forInitial: AdminCardsPageResult;
    data: AdminCardsPageResult;
  } | null>(null);
  const pageData =
    serverOverride && serverOverride.forInitial === initialPage
      ? serverOverride.data
      : initialPage;

  const [isFetchingPage, setIsFetchingPage] = useState(false);
  const fetchSeqRef = useRef(0);
  const searchDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [bulkProduct, setBulkProduct] = useState<CardProduct>('business');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [expandedDetailsId, setExpandedDetailsId] = useState<string | null>(null);
  const [transferEmailDraft, setTransferEmailDraft] = useState('');
  const [transferCreateIfMissing, setTransferCreateIfMissing] = useState(true);
  const [overrideUrlDraft, setOverrideUrlDraft] = useState('');
  const [overrideReasonDraft, setOverrideReasonDraft] = useState('');
  const [auditDrawerOpen, setAuditDrawerOpen] = useState(false);

  const [deleteModal, setDeleteModal] = useState<{
    mode: 'soft' | 'permanent';
    cards: AdminCardSummary[];
  } | null>(null);

  const [undoToast, setUndoToast] = useState<{
    ids: string[];
    codes: string[];
    secondsLeft: number;
  } | null>(null);

  const [isActionPending, startActionTransition] = useTransition();
  const busy = isParentPending || isActionPending;

  useEffect(() => {
    if (!undoToast) return;
    const timer = setTimeout(() => {
      setUndoToast((curr) => {
        if (!curr || curr.secondsLeft <= 1) return null;
        return { ...curr, secondsLeft: curr.secondsLeft - 1 };
      });
    }, 1000);
    return () => clearTimeout(timer);
  }, [undoToast]);

  const fetchServerPage = async (targetState: AdminCardsQueryState) => {
    const seq = ++fetchSeqRef.current;
    setIsFetchingPage(true);
    try {
      const res = await getAdminCardsPageAction(targetState);
      if (seq !== fetchSeqRef.current) return;
      if (res.success && res.data) {
        setServerOverride({ forInitial: initialPage, data: res.data });
      } else if (res.error) {
        onNotify('error', res.error);
      }
    } finally {
      if (seq === fetchSeqRef.current) {
        setIsFetchingPage(false);
      }
    }
  };

  const applyQuery = (
    patch: Partial<AdminCardsQueryState>,
    options?: { debounce?: boolean; keepChartBanner?: boolean }
  ) => {
    if (!options?.keepChartBanner) {
      onUserClearedFilters?.();
    }
    const latestUrl = parseAdminCardsSearchParams(searchParams);
    const merged: AdminCardsQueryState = {
      ...queryState,
      days: latestUrl.days ?? queryState.days,
      ...patch,
      tab: fixedTab,
    };
    setQueryState(merged);
    const qs = serializeAdminCardsSearchParams(merged);
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });

    if (searchDebounceRef.current) {
      clearTimeout(searchDebounceRef.current);
      searchDebounceRef.current = null;
    }

    if (options?.debounce) {
      searchDebounceRef.current = setTimeout(() => {
        void fetchServerPage(merged);
      }, 240);
    } else {
      void fetchServerPage(merged);
    }
  };

  useImperativeHandle(ref, () => ({
    applyExternalFilter: (patch: Partial<AdminCardsQueryState>) => {
      const latestUrl = parseAdminCardsSearchParams(searchParams);
      const merged: AdminCardsQueryState = {
        ...DEFAULT_ADMIN_CARDS_QUERY,
        days: latestUrl.days ?? queryState.days,
        ...patch,
        tab: fixedTab,
        page: 1,
      };
      setQueryState(merged);
      setSelectedIds(new Set());
      const qs = serializeAdminCardsSearchParams(merged);
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
      void fetchServerPage(merged);
    },
  }));

  const handleSortHeader = (field: AdminCardSortField) => {
    const isSame = queryState.sort === field;
    const nextDir = isSame ? (queryState.dir === 'asc' ? 'desc' : 'asc') : 'asc';
    applyQuery({ sort: field, dir: nextDir, page: 1 });
  };

  const handleServerExportCSV = () => {
    startActionTransition(async () => {
      const res = await exportAdminCardsCsvAction(queryState);
      if (!res.success || !res.csv) {
        onNotify('error', res.error || 'تعذر تصدير ملف CSV.');
        return;
      }
      const prefix = queryState.view === 'trash' ? 'kuwi-trash-cards' : 'kuwi-cards';
      const blob = new Blob([res.csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${prefix}-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      onNotify('success', `تم تصدير ${res.count ?? 0} كارت بصيغة CSV.`);
    });
  };

  const totalItems = pageData.totalCount;
  const totalPages = Math.max(1, pageData.totalPages);
  const currentPage = Math.min(Math.max(1, pageData.page), totalPages);
  const startIndex =
    totalItems === 0 || pageData.items.length === 0
      ? 0
      : (currentPage - 1) * pageData.pageSize + 1;
  const endIndex =
    totalItems === 0 || pageData.items.length === 0
      ? 0
      : Math.min(totalItems, startIndex + pageData.items.length - 1);
  const paged = {
    items: pageData.items,
    totalItems,
    totalPages,
    page: currentPage,
    pageSize: pageData.pageSize,
    startIndex,
    endIndex,
  };
  const availableBatches = pageData.batches.length > 0 ? pageData.batches : batches;
  const sourcePool = paged.items;
  const pageIds = paged.items.map((c) => c.id);
  const allOnPageSelected =
    pageIds.length > 0 && pageIds.every((id) => selectedIds.has(id));

  const toggleSelectOne = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectPage = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allOnPageSelected) {
        for (const id of pageIds) next.delete(id);
      } else {
        for (const id of pageIds) next.add(id);
      }
      return next;
    });
  };

  const selectedCardsList = sourcePool.filter((c) => selectedIds.has(c.id));

  const handleConfirmDelete = (reason?: string) => {
    if (!deleteModal) return;
    const ids = deleteModal.cards.map((c) => c.id);
    const mode = deleteModal.mode;

    startActionTransition(async () => {
      if (mode === 'soft') {
        const res = await softDeleteCardsAction(ids, reason);
        if (!res.success || !res.deletedIds) {
          onNotify('error', res.error || 'تعذر حذف الكروت.');
          setDeleteModal(null);
          return;
        }
        setDeleteModal(null);
        setSelectedIds(new Set());
        setUndoToast({
          ids: res.deletedIds,
          codes: res.codes || [],
          secondsLeft: 10,
        });
        onNotify('success', `تم نقل ${res.deletedCount} كارت إلى سلة المحذوفات.`);
        await fetchServerPage(queryState);
        onCardsMutated?.();
        router.refresh();
      } else {
        const res = await permanentlyDeleteCardsAction(ids);
        if (!res.success) {
          onNotify('error', res.error || 'تعذر الحذف النهائي.');
          setDeleteModal(null);
          return;
        }
        setDeleteModal(null);
        setSelectedIds(new Set());
        onNotify('success', `تم الحذف النهائي لعدد ${res.purgedCount} كارت.`);
        await fetchServerPage(queryState);
        onCardsMutated?.();
        router.refresh();
      }
    });
  };

  const handleRestore = (ids: string[]) => {
    startActionTransition(async () => {
      const res = await restoreCardsAction(ids);
      if (!res.success) {
        onNotify('error', res.error || 'تعذر استعادة الكروت.');
        return;
      }
      setUndoToast(null);
      setSelectedIds(new Set());
      onNotify('success', `تمت استعادة ${res.restoredCount} كارت بنجاح.`);
      await fetchServerPage(queryState);
      onCardsMutated?.();
      router.refresh();
    });
  };

  const renderSortIcon = (field: AdminCardSortField) => {
    if (queryState.sort !== field) {
      return <SortNeutralIcon size={13} className="text-[#9A9AB0] opacity-70" />;
    }
    return queryState.dir === 'asc' ? (
      <SortAscIcon size={13} className="text-[#C8FF2E]" />
    ) : (
      <SortDescIcon size={13} className="text-[#C8FF2E]" />
    );
  };

  const getAriaSort = (field: AdminCardSortField): 'ascending' | 'descending' | 'none' => {
    if (queryState.sort !== field) return 'none';
    return queryState.dir === 'asc' ? 'ascending' : 'descending';
  };

  const activeFilterCount =
    (queryState.q.trim() ? 1 : 0) +
    (queryState.product !== 'ALL' ? 1 : 0) +
    (queryState.status !== 'ALL' ? 1 : 0) +
    (queryState.batch !== 'ALL' ? 1 : 0) +
    (queryState.freeOnly ? 1 : 0);

  return (
    <div className="flex flex-col gap-6">
      {!schemaReady.softDelete && (
        <div className="p-4 rounded-2xl bg-amber-500/15 border border-amber-400/40 text-amber-100 text-xs leading-relaxed flex items-start gap-3">
          <AlertTriangleIcon size={18} className="text-amber-300 shrink-0 mt-0.5" />
          <div>
            <strong className="font-bold text-amber-200 block mb-0.5">
              مطلوب تشغيل ترقية قاعدة البيانات لتفعيل الحذف وسلة المحذوفات
            </strong>
            <span>
              شغّل ملف{' '}
              <code className="font-mono bg-black/40 px-1.5 py-0.5 rounded" dir="ltr">
                supabase/migrations/20261202_admin_soft_delete_and_audit.sql
              </code>{' '}
              داخل Supabase SQL Editor لتفعيل أعمدة <code className="font-mono" dir="ltr">deleted_at</code> وسجل التدقيق.
            </span>
          </div>
        </div>
      )}

      {/* Bulk Generator Card */}
      {showBulkGenerator && (
        <section className="kuwi-admin-surface p-5 sm:p-6 rounded-3xl">
        <h2 className="text-base sm:text-lg font-bold text-white mb-4">
          توليد دفعة كروت خام للطباعة المسبقة (Bulk Generator)
        </h2>

        <form onSubmit={onGenerateBatch} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#C8C8D6] mb-1.5">
              المنتج
            </label>
            <select
              name="product"
              value={bulkProduct}
              onChange={(e) => setBulkProduct(e.target.value as CardProduct)}
              className="w-full min-h-[46px] px-3.5 py-2 text-sm kuwi-input"
            >
              <option value="business">كارت أعمال (Business)</option>
              <option value="review">تقييمات جوجل (Review)</option>
              <option value="loyalty">ولاء مطاعم (Loyalty)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#C8C8D6] mb-1.5">
              اسم الدفعة
            </label>
            <input
              type="text"
              name="batch_name"
              required
              placeholder="Batch-01"
              className="w-full min-h-[46px] px-3.5 py-2 text-sm font-mono kuwi-input"
            />
          </div>

          {bulkProduct === 'loyalty' && (
            <div>
              <label className="block text-xs font-semibold text-[#C8C8D6] mb-1.5">
                ربط بنظام ولاء (اختياري)
              </label>
              <select name="loyalty_slug" className="w-full min-h-[46px] px-3.5 py-2 text-sm kuwi-input">
                <option value="">كروت خام بدون ربط مسبق</option>
                {loyaltyPrograms.map((p) => (
                  <option key={p.id} value={p.slug}>
                    {p.business_name} ({p.slug})
                  </option>
                ))}
              </select>
            </div>
          )}

          {bulkProduct === 'review' && (
            <div>
              <label className="block text-xs font-semibold text-[#C8C8D6] mb-1.5">
                رابط التقييم الرسمي (اختياري)
              </label>
              <input
                type="url"
                name="target_url"
                dir="ltr"
                placeholder="https://g.page/r/..."
                className="w-full min-h-[46px] px-3.5 py-2 text-xs font-mono text-left kuwi-input"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-[#C8C8D6] mb-1.5">
              الكمية (1 - 500)
            </label>
            <input
              type="number"
              name="quantity"
              dir="ltr"
              min={1}
              max={500}
              defaultValue={25}
              required
              className="w-full min-h-[46px] px-3.5 py-2 text-sm font-mono text-left kuwi-input"
            />
          </div>

          <div className="flex items-end">
            <button
              type="submit"
              disabled={busy}
              className="w-full min-h-[48px] py-2.5 px-5 kuwi-cta-lime rounded-2xl text-xs sm:text-sm cursor-pointer disabled:opacity-50"
            >
              توليد الدفعة
            </button>
          </div>
        </form>
        </section>
      )}

      {freshSecretCodes.length > 0 && (
        <section className="p-5 sm:p-6 rounded-3xl bg-[#C8FF2E]/10 border border-[#C8FF2E]/45 text-white flex flex-col gap-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#C8FF2E] text-[#0B0B0F] text-[11px] font-black mb-1">
                تظهر مرة واحدة فقط — احفظها قبل المغادرة
              </span>
              <h3 className="text-sm font-black text-white">
                أكواد التفعيل السرية للكروت الجديدة ({freshSecretCodes.length})
              </h3>
              <p className="text-xs text-[#C8C8D6] mt-0.5">
                الأكواد مشفّرة (Hashed) في قاعدة البيانات ولن تظهر مجدداً. حمّل ملف الـ CSV الآن للطباعة.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  const lines = [
                    'CardCode,ActivationSecretCode,NFC_Link',
                    ...freshSecretCodes.map(
                      (p) => `${p.code},${p.activationSecret},${origin}/q/${p.code}`
                    ),
                  ];
                  const blob = new Blob([`\uFEFF${lines.join('\n')}`], {
                    type: 'text/csv;charset=utf-8;',
                  });
                  const url = URL.createObjectURL(blob);
                  const link = document.createElement('a');
                  link.href = url;
                  link.download = `kuwi-secret-codes-${new Date().toISOString().slice(0, 10)}.csv`;
                  document.body.appendChild(link);
                  link.click();
                  document.body.removeChild(link);
                  URL.revokeObjectURL(url);
                }}
                className="min-h-[42px] px-4 py-2 kuwi-cta-lime rounded-xl text-xs cursor-pointer"
              >
                تحميل CSV بالأكواد السرية
              </button>
              {onClearFreshSecretCodes && (
                <button
                  type="button"
                  onClick={onClearFreshSecretCodes}
                  className="min-h-[42px] px-3 py-2 rounded-xl bg-[#1B1B26] border border-white/15 text-xs font-bold text-[#C8C8D6] cursor-pointer"
                >
                  إخفاء بعد الحفظ
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-48 overflow-y-auto">
            {freshSecretCodes.slice(0, 18).map((pair) => (
              <div
                key={pair.code}
                className="px-3 py-2 rounded-xl bg-[#0B0B0F] border border-white/10 flex items-center justify-between gap-2 text-xs font-mono"
                dir="ltr"
              >
                <span className="font-black text-[#C8FF2E]">{pair.code}</span>
                <span className="text-white">{pair.activationSecret}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Main Inventory Table & Filter Surface */}
      <section className="kuwi-admin-surface p-4 sm:p-6 rounded-3xl flex flex-col gap-5">
        {/* Top Row: View Switcher (Active vs Trash) + Export & Audit */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex p-1 rounded-2xl bg-[#0B0B0F] border border-white/10 gap-1">
              <button
                type="button"
                onClick={() => {
                  setSelectedIds(new Set());
                  applyQuery({
                    view: 'active',
                    sort: 'created_at',
                    dir: 'desc',
                    page: 1,
                  });
                }}
                className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                  queryState.view === 'active'
                    ? 'bg-[#7C3AED] text-white'
                    : 'text-[#C8C8D6] hover:text-white'
                }`}
              >
                الكروت النشطة ({pageData.activeTotalCount})
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelectedIds(new Set());
                  applyQuery({
                    view: 'trash',
                    sort: 'deleted_at',
                    dir: 'desc',
                    page: 1,
                  });
                }}
                className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer ${
                  queryState.view === 'trash'
                    ? 'bg-rose-600 text-white'
                    : 'text-[#C8C8D6] hover:text-white'
                }`}
              >
                <TrashIcon size={15} />
                <span>سلة المحذوفات ({pageData.trashedTotalCount})</span>
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {queryState.freeOnly && (
              <button
                type="button"
                onClick={() => applyQuery({ freeOnly: false, page: 1 })}
                className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#C8FF2E]/15 border border-[#C8FF2E]/45 text-xs font-bold text-[#C8FF2E] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <span>البروفايلات المجانية فقط</span>
                <CloseIcon size={14} />
              </button>
            )}
            <button
              type="button"
              onClick={() => setAuditDrawerOpen((v) => !v)}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#1B1B26] hover:bg-[#232332] border border-white/15 text-xs font-bold text-[#C8C8D6] hover:text-white cursor-pointer"
            >
              سجل الحذف والتدقيق ({auditLogs.length})
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={handleServerExportCSV}
              className="min-h-[44px] px-4 py-2 kuwi-cta-violet rounded-xl text-xs cursor-pointer disabled:opacity-50"
            >
              تصدير CSV ({paged.totalItems})
            </button>
          </div>
        </div>

        {/* Audit Log Drawer */}
        {auditDrawerOpen && (
          <div className="p-4 rounded-2xl bg-[#0B0B0F] border border-white/10 flex flex-col gap-2.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-bold text-[#C8FF2E]">
                سجل عمليات الحذف والاستعادة للمشرفين
              </h3>
              <button
                type="button"
                onClick={() => setAuditDrawerOpen(false)}
                className="min-h-[36px] px-2.5 py-1 rounded-lg bg-white/5 text-xs text-[#C8C8D6] cursor-pointer"
              >
                إغلاق
              </button>
            </div>
            {auditLogs.length === 0 ? (
              <p className="text-xs text-[#9A9AB0]">لا توجد عمليات حذف مسجلة في السجل بعد.</p>
            ) : (
              <div className="flex flex-col gap-2 max-h-60 overflow-y-auto">
                {auditLogs.slice(0, 15).map((log) => {
                  const codes = Array.isArray(log.metadata?.codes)
                    ? (log.metadata.codes as string[]).join(', ')
                    : log.target_ids.join(', ');
                  return (
                    <div
                      key={log.id}
                      className="p-3 rounded-xl bg-[#13131A] border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <span className="font-mono font-bold text-white" dir="ltr">
                          {log.action}
                        </span>{' '}
                        <span className="text-[#C8C8D6]">— كروت: </span>
                        <span className="font-mono text-[#C8FF2E] break-all" dir="ltr">
                          {codes}
                        </span>
                        {typeof log.metadata?.reason === 'string' && log.metadata.reason && (
                          <span className="text-[#9A9AB0] block mt-0.5">
                            السبب: {log.metadata.reason}
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-[#9A9AB0] shrink-0 font-mono" dir="ltr">
                        {log.actor_email} • {formatDateArabic(log.created_at)}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* High-Contrast WCAG AA Filters & Search */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 p-3.5 sm:p-4 rounded-2xl bg-[#0B0B0F] border border-white/10">
          <div className="sm:col-span-2 relative">
            <label htmlFor="admin-cards-search" className="block text-[11px] font-semibold text-[#C8C8D6] mb-1">
              بحث بالكود أو الاسم أو البريد أو الدفعة
            </label>
            <div className="relative">
              <SearchIcon
                size={16}
                className="text-[#9A9AB0] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              />
              <input
                id="admin-cards-search"
                type="text"
                value={queryState.q}
                onChange={(e) => applyQuery({ q: e.target.value, page: 1 }, { debounce: true })}
                placeholder="مثال: ZQ7C24 أو Abdallah..."
                className="w-full min-h-[46px] pr-10 pl-10 py-2 text-sm kuwi-input"
              />
              {queryState.q && (
                <button
                  type="button"
                  onClick={() => applyQuery({ q: '', page: 1 })}
                  aria-label="مسح البحث"
                  className="absolute left-1.5 top-1/2 -translate-y-1/2 min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center text-[#C8C8D6] hover:text-white cursor-pointer"
                >
                  <CloseIcon size={15} />
                </button>
              )}
            </div>
          </div>

          <div>
            <label htmlFor="admin-filter-product" className="block text-[11px] font-semibold text-[#C8C8D6] mb-1">
              النوع
            </label>
            <select
              id="admin-filter-product"
              value={queryState.product}
              onChange={(e) =>
                applyQuery({ product: e.target.value as 'ALL' | CardProduct, page: 1 })
              }
              className="w-full min-h-[46px] px-3 py-2 text-xs font-semibold kuwi-input"
            >
              <option value="ALL">كل الأنواع</option>
              <option value="business">كروت أعمال</option>
              <option value="review">تقييمات جوجل</option>
              <option value="loyalty">ولاء مطاعم</option>
            </select>
          </div>

          <div>
            <label htmlFor="admin-filter-status" className="block text-[11px] font-semibold text-[#C8C8D6] mb-1">
              الحالة
            </label>
            <select
              id="admin-filter-status"
              value={queryState.status}
              onChange={(e) =>
                applyQuery({ status: e.target.value as 'ALL' | CardStatus, page: 1 })
              }
              className="w-full min-h-[46px] px-3 py-2 text-xs font-semibold kuwi-input"
            >
              <option value="ALL">كل الحالات</option>
              <option value="unclaimed">غير مفعل</option>
              <option value="active">نشط</option>
              <option value="lost">مفقود</option>
              <option value="suspended">موقوف</option>
            </select>
          </div>

          <div>
            <label htmlFor="admin-filter-batch" className="block text-[11px] font-semibold text-[#C8C8D6] mb-1">
              الدفعة
            </label>
            <select
              id="admin-filter-batch"
              value={queryState.batch}
              onChange={(e) => applyQuery({ batch: e.target.value, page: 1 })}
              className="w-full min-h-[46px] px-3 py-2 text-xs font-mono kuwi-input"
            >
              <option value="ALL">كل الدفعات</option>
              {availableBatches.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="admin-filter-pagesize" className="block text-[11px] font-semibold text-[#C8C8D6] mb-1">
              لكل صفحة
            </label>
            <div className="flex items-center gap-2">
              <select
                id="admin-filter-pagesize"
                value={queryState.pageSize}
                onChange={(e) =>
                  applyQuery({
                    pageSize: Number(e.target.value) as 25 | 50 | 100,
                    page: 1,
                  })
                }
                className="flex-1 min-h-[46px] px-3 py-2 text-xs font-mono kuwi-input"
              >
                <option value={25}>25 كارت</option>
                <option value={50}>50 كارت</option>
                <option value={100}>100 كارت</option>
              </select>
              {activeFilterCount > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    applyQuery({
                      q: '',
                      product: 'ALL',
                      status: 'ALL',
                      batch: 'ALL',
                      freeOnly: false,
                      page: 1,
                    })
                  }
                  className="min-h-[46px] px-3 py-2 rounded-2xl bg-[#1B1B26] border border-white/15 text-xs font-bold text-[#C8FF2E] shrink-0 cursor-pointer"
                >
                  تصفير
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Mobile Sort Controls (<768px) */}
        <div className="flex md:hidden items-center gap-2">
          <div className="flex-1">
            <label htmlFor="admin-mobile-sort" className="sr-only">
              ترتيب حسب
            </label>
            <select
              id="admin-mobile-sort"
              value={queryState.sort}
              onChange={(e) =>
                applyQuery({ sort: e.target.value as AdminCardSortField, page: 1 })
              }
              className="w-full min-h-[44px] px-3 py-2 text-xs font-bold kuwi-input"
            >
              <option value="created_at">ترتيب: الأحدث إضافة</option>
              <option value="code">ترتيب: الكود</option>
              <option value="owner">ترتيب: صاحب الكارت</option>
              <option value="scans">ترتيب: عدد المسحات</option>
              <option value="status">ترتيب: الحالة</option>
              <option value="product">ترتيب: النوع</option>
              <option value="batch_name">ترتيب: الدفعة</option>
              {queryState.view === 'trash' && (
                <option value="deleted_at">ترتيب: تاريخ الحذف</option>
              )}
            </select>
          </div>
          <button
            type="button"
            onClick={() =>
              applyQuery({ dir: queryState.dir === 'asc' ? 'desc' : 'asc', page: 1 })
            }
            className="min-h-[44px] px-3.5 py-2 rounded-2xl bg-[#1B1B26] border border-white/15 text-xs font-bold text-[#C8FF2E] inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
          >
            {queryState.dir === 'asc' ? <SortAscIcon size={15} /> : <SortDescIcon size={15} />}
            <span>{queryState.dir === 'asc' ? 'تصاعدي' : 'تنازلي'}</span>
          </button>
        </div>

        {/* Bulk Selection Bar */}
        {selectedCardsList.length > 0 && (
          <div className="p-3.5 rounded-2xl bg-[#7C3AED]/20 border border-[#7C3AED]/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-black text-[#C8FF2E]">
                تم تحديد {selectedCardsList.length} كارت
              </span>
              <button
                type="button"
                onClick={toggleSelectPage}
                className="min-h-[40px] px-3 py-1 rounded-xl bg-white/10 text-white font-semibold cursor-pointer"
              >
                {allOnPageSelected ? 'إلغاء تحديد الصفحة' : 'تحديد كل الصفحة'}
              </button>
              <button
                type="button"
                onClick={() => setSelectedIds(new Set())}
                className="min-h-[40px] px-3 py-1 rounded-xl bg-white/5 text-[#C8C8D6] font-semibold cursor-pointer"
              >
                إلغاء التحديد
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {queryState.view === 'active' ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setDeleteModal({ mode: 'soft', cards: selectedCardsList })}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <TrashIcon size={15} />
                  <span>حذف المحدد ({selectedCardsList.length})</span>
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleRestore(selectedCardsList.map((c) => c.id))}
                    className="min-h-[44px] px-4 py-2 kuwi-cta-lime rounded-xl text-xs inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <UndoIcon size={15} />
                    <span>استعادة المحدد ({selectedCardsList.length})</span>
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      setDeleteModal({ mode: 'permanent', cards: selectedCardsList })
                    }
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <TrashIcon size={15} />
                    <span>حذف نهائي ({selectedCardsList.length})</span>
                  </button>
                </>
              )}
            </div>
          </div>
        )}

        {/* Loading Skeleton / Empty State */}
        {isFetchingPage && paged.items.length === 0 ? (
          <div className="space-y-3 py-4 animate-pulse" aria-busy="true">
            {[1, 2, 3, 4].map((row) => (
              <div key={row} className="h-14 rounded-2xl bg-[#0B0B0F] border border-white/10" />
            ))}
          </div>
        ) : paged.items.length === 0 ? (
          <div className="py-12 px-4 rounded-2xl bg-[#0B0B0F] border border-dashed border-white/15 text-center flex flex-col items-center gap-2">
            <p className="text-sm font-bold text-white">
              {queryState.view === 'trash'
                ? 'سلة المحذوفات فارغة حالياً'
                : 'لا توجد كروت مطابقة للفلاتر الحالية'}
            </p>
            <p className="text-xs text-[#9A9AB0]">
              {activeFilterCount > 0
                ? 'جرّب تصفير الفلاتر أو تغيير كلمة البحث.'
                : 'استخدم مولّد الدفعات أعلاه أو تجهيز كارت فردي لإنشاء كروت جديدة.'}
            </p>
          </div>
        ) : (
          <>
            {/* DESKTOP STICKY-COLUMN TABLE (>= 768px) */}
            <div className="hidden md:block overflow-x-auto rounded-2xl border border-white/10 bg-[#0B0B0F]">
              <table className="w-full text-right text-xs border-collapse">
                <thead>
                  <tr className="border-b border-white/10 bg-[#13131A] text-[#C8C8D6]">
                    <th
                      scope="col"
                      aria-sort={getAriaSort('code')}
                      className="sticky right-0 z-10 bg-[#13131A] py-3 px-3 border-l border-white/10 whitespace-nowrap"
                    >
                      <div className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          aria-label="تحديد جميع الكروت في الصفحة"
                          checked={allOnPageSelected}
                          onChange={toggleSelectPage}
                          className="w-4 h-4 accent-[#C8FF2E] cursor-pointer"
                        />
                        <button
                          type="button"
                          onClick={() => handleSortHeader('code')}
                          className="inline-flex items-center gap-1.5 font-bold text-white hover:text-[#C8FF2E] cursor-pointer min-h-[36px]"
                        >
                          <span>الكود</span>
                          {renderSortIcon('code')}
                        </button>
                      </div>
                    </th>

                    <th scope="col" aria-sort={getAriaSort('product')} className="py-3 px-3 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handleSortHeader('product')}
                        className="inline-flex items-center gap-1.5 font-bold hover:text-white cursor-pointer min-h-[36px]"
                      >
                        <span>النوع</span>
                        {renderSortIcon('product')}
                      </button>
                    </th>

                    <th scope="col" aria-sort={getAriaSort('owner')} className="py-3 px-3 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handleSortHeader('owner')}
                        className="inline-flex items-center gap-1.5 font-bold hover:text-white cursor-pointer min-h-[36px]"
                      >
                        <span>صاحب الكارت / الهدف</span>
                        {renderSortIcon('owner')}
                      </button>
                    </th>

                    <th scope="col" aria-sort={getAriaSort('scans')} className="py-3 px-3 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handleSortHeader('scans')}
                        className="inline-flex items-center gap-1.5 font-bold hover:text-white cursor-pointer min-h-[36px]"
                      >
                        <span>المسحات</span>
                        {renderSortIcon('scans')}
                      </button>
                    </th>

                    <th scope="col" aria-sort={getAriaSort('batch_name')} className="py-3 px-3 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handleSortHeader('batch_name')}
                        className="inline-flex items-center gap-1.5 font-bold hover:text-white cursor-pointer min-h-[36px]"
                      >
                        <span>الدفعة</span>
                        {renderSortIcon('batch_name')}
                      </button>
                    </th>

                    <th scope="col" aria-sort={getAriaSort('status')} className="py-3 px-3 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handleSortHeader('status')}
                        className="inline-flex items-center gap-1.5 font-bold hover:text-white cursor-pointer min-h-[36px]"
                      >
                        <span>الحالة</span>
                        {renderSortIcon('status')}
                      </button>
                    </th>

                    <th
                      scope="col"
                      aria-sort={getAriaSort(
                        queryState.view === 'trash' ? 'deleted_at' : 'created_at'
                      )}
                      className="py-3 px-3 whitespace-nowrap"
                    >
                      <button
                        type="button"
                        onClick={() =>
                          handleSortHeader(
                            queryState.view === 'trash' ? 'deleted_at' : 'created_at'
                          )
                        }
                        className="inline-flex items-center gap-1.5 font-bold hover:text-white cursor-pointer min-h-[36px]"
                      >
                        <span>
                          {queryState.view === 'trash' ? 'تاريخ الحذف' : 'تاريخ الإنشاء'}
                        </span>
                        {renderSortIcon(
                          queryState.view === 'trash' ? 'deleted_at' : 'created_at'
                        )}
                      </button>
                    </th>

                    <th scope="col" className="py-3 px-3 text-left whitespace-nowrap">
                      الإجراءات والتحكم
                    </th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-white/10">
                  {paged.items.map((card) => {
                    const isChecked = selectedIds.has(card.id);
                    const isExpanded = expandedDetailsId === card.id;
                    const badge = STATUS_BADGE[card.status];

                    return (
                      <React.Fragment key={card.id}>
                        <tr className={`transition ${isChecked ? 'bg-[#7C3AED]/15' : 'hover:bg-white/[0.03]'}`}>
                          <td className="sticky right-0 z-10 bg-[#0B0B0F] py-3 px-3 border-l border-white/10 whitespace-nowrap">
                            <div className="flex items-center gap-2.5">
                              <input
                                type="checkbox"
                                aria-label={`تحديد الكارت ${card.code}`}
                                checked={isChecked}
                                onChange={() => toggleSelectOne(card.id)}
                                className="w-4 h-4 accent-[#C8FF2E] cursor-pointer"
                              />
                              <span className="font-mono font-bold text-[#C8FF2E] text-sm" dir="ltr">
                                {card.code}
                              </span>
                            </div>
                          </td>

                          <td className="py-3 px-3 font-semibold text-white whitespace-nowrap">
                            {(() => {
                              const meta = getCardTypeMeta(card.product);
                              return (
                                <span
                                  className={`inline-flex items-center px-2.5 py-0.5 rounded-full border text-[11px] font-bold whitespace-nowrap ${meta.badgeClass}`}
                                  title={meta.labelAr}
                                >
                                  {meta.shortLabelAr}
                                </span>
                              );
                            })()}
                          </td>

                          <td className="py-3 px-3 min-w-[180px]">
                            <div className="font-bold text-white truncate max-w-[220px]">
                              {card.business_card?.full_name || card.target_url || 'غير مفعل'}
                            </div>
                            {card.owner_email && (
                              <div className="text-[11px] text-[#9A9AB0] font-mono truncate max-w-[220px]" dir="ltr">
                                {card.owner_email}
                              </div>
                            )}
                          </td>

                          <td className="py-3 px-3 font-mono font-bold text-white whitespace-nowrap">
                            {card.scan_count || 0}
                          </td>

                          <td className="py-3 px-3 font-mono text-[#C8C8D6] whitespace-nowrap">
                            {card.batch_name || '—'}
                          </td>

                          <td className="py-3 px-3 whitespace-nowrap">
                            {queryState.view === 'active' ? (
                              <select
                                aria-label={`تغيير حالة الكارت ${card.code}`}
                                value={card.status}
                                disabled={busy}
                                onChange={(e) =>
                                  onStatusChange(card.id, e.target.value as CardStatus)
                                }
                                className="min-h-[40px] px-2.5 py-1 text-xs font-semibold kuwi-input cursor-pointer"
                              >
                                <option value="unclaimed">غير مفعل</option>
                                <option value="active">نشط</option>
                                <option value="lost">مفقود</option>
                                <option value="suspended">موقوف</option>
                              </select>
                            ) : (
                              <span className={`inline-block px-2.5 py-1 rounded-full text-[11px] font-bold border ${badge.cls}`}>
                                {badge.label}
                              </span>
                            )}
                          </td>

                          <td className="py-3 px-3 text-[#C8C8D6] whitespace-nowrap">
                            {formatDateArabic(
                              queryState.view === 'trash' ? card.deleted_at : card.created_at
                            )}
                          </td>

                          <td className="py-3 px-3 whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              {queryState.view === 'active' ? (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => onCopy(`${origin}/q/${card.code}`, `q_${card.id}`)}
                                    className="min-h-[38px] px-2.5 py-1.5 rounded-xl bg-[#1B1B26] hover:bg-[#242434] border border-white/15 text-white font-semibold inline-flex items-center gap-1 cursor-pointer"
                                  >
                                    {copiedKey === `q_${card.id}` ? <CheckIcon size={13} className="text-[#C8FF2E]" /> : <CopyIcon size={13} />}
                                    <span>{copiedKey === `q_${card.id}` ? 'اتنسخ' : 'نسخ الرابط'}</span>
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => {
                                      setExpandedDetailsId((prev) =>
                                        prev === card.id ? null : card.id
                                      );
                                      setTransferEmailDraft(card.owner_email || '');
                                      setOverrideUrlDraft(card.target_url || '');
                                      setOverrideReasonDraft('');
                                    }}
                                    className="min-h-[38px] px-2.5 py-1.5 rounded-xl bg-[#7C3AED]/20 hover:bg-[#7C3AED]/35 border border-[#7C3AED]/45 text-white font-semibold cursor-pointer"
                                  >
                                    {isExpanded ? 'إخفاء التفاصيل' : 'فتح التفاصيل'}
                                  </button>

                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => setDeleteModal({ mode: 'soft', cards: [card] })}
                                    className="min-h-[38px] px-2.5 py-1.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/35 text-rose-200 font-semibold inline-flex items-center gap-1 cursor-pointer"
                                  >
                                    <TrashIcon size={13} />
                                    <span>حذف</span>
                                  </button>
                                </>
                              ) : (
                                <>
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => handleRestore([card.id])}
                                    className="min-h-[38px] px-3 py-1.5 kuwi-cta-lime rounded-xl text-xs inline-flex items-center gap-1 cursor-pointer"
                                  >
                                    <UndoIcon size={13} />
                                    <span>استعادة</span>
                                  </button>
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() =>
                                      setDeleteModal({ mode: 'permanent', cards: [card] })
                                    }
                                    className="min-h-[38px] px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs inline-flex items-center gap-1 cursor-pointer"
                                  >
                                    <TrashIcon size={13} />
                                    <span>حذف نهائي</span>
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>

                        {isExpanded && queryState.view === 'active' && (
                          <tr className="bg-[#13131A]">
                            <td colSpan={8} className="p-4 border-t border-white/10">
                              <div className="flex flex-col gap-3">
                                <div className="flex flex-wrap items-center gap-2">
                                  <a
                                    href={`/q/${card.code}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="min-h-[44px] px-3.5 py-2 kuwi-cta-lime rounded-xl text-xs inline-flex items-center gap-1.5"
                                  >
                                    <ExternalLinkIcon size={14} />
                                    <span>فتح كارت العميل (/q/{card.code})</span>
                                  </a>
                                  {card.business_card?.slug && (
                                    <Link
                                      href={`/c/${card.business_card.slug}`}
                                      target="_blank"
                                      className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#1B1B26] border border-white/15 text-white font-semibold text-xs inline-flex items-center gap-1.5"
                                    >
                                      <span>صفحة البروفايل (/c/{card.business_card.slug})</span>
                                    </Link>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onCopy(`${origin}/activate/${card.code}`, `act_${card.id}`)
                                    }
                                    className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#1B1B26] border border-[#C8FF2E]/35 text-[#C8FF2E] font-semibold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                                  >
                                    {copiedKey === `act_${card.id}` ? <CheckIcon size={14} /> : <CopyIcon size={14} />}
                                    <span>
                                      {copiedKey === `act_${card.id}`
                                        ? 'تم نسخ رابط التفعيل'
                                        : 'نسخ رابط التفعيل'}
                                    </span>
                                  </button>
                                </div>

                                <form
                                  onSubmit={(e) => {
                                    onTransferCardOwner(
                                      e,
                                      card.id,
                                      transferEmailDraft,
                                      transferCreateIfMissing
                                    );
                                    setExpandedDetailsId(null);
                                  }}
                                  className="flex flex-col gap-2 pt-2 border-t border-white/10"
                                >
                                  <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                                    <span className="text-xs font-semibold text-[#C8C8D6] shrink-0">
                                      نقل ملكية الكارت ({card.code}) إلى بريد:
                                    </span>
                                    <input
                                      type="email"
                                      dir="ltr"
                                      required
                                      value={transferEmailDraft}
                                      onChange={(e) => setTransferEmailDraft(e.target.value)}
                                      placeholder="client@email.com"
                                      className="flex-1 min-h-[44px] px-3 py-1.5 text-xs font-mono text-left kuwi-input"
                                    />
                                    <button
                                      type="submit"
                                      disabled={busy}
                                      className="min-h-[44px] px-4 py-1.5 kuwi-cta-violet rounded-xl text-xs cursor-pointer"
                                    >
                                      تأكيد النقل
                                    </button>
                                  </div>
                                  <label className="inline-flex items-center gap-2 text-[11px] text-[#9A9AB0] cursor-pointer">
                                    <input
                                      type="checkbox"
                                      checked={transferCreateIfMissing}
                                      onChange={(e) => setTransferCreateIfMissing(e.target.checked)}
                                      className="w-4 h-4 accent-[#C8FF2E]"
                                    />
                                    <span>إنشاء حساب تلقائياً للعميل إذا لم يكن مسجلاً بعد</span>
                                  </label>
                                </form>

                                {(onOverrideCardTarget || onToggleCardLock || onResetCard) && (
                                  <div className="flex flex-col gap-2.5 pt-2 border-t border-white/10">
                                    {onOverrideCardTarget && (
                                      <form
                                        onSubmit={(e) => {
                                          e.preventDefault();
                                          onOverrideCardTarget(
                                            card.id,
                                            overrideUrlDraft,
                                            overrideReasonDraft
                                          );
                                        }}
                                        className="flex flex-col sm:flex-row sm:items-center gap-2"
                                      >
                                        <span className="text-xs font-semibold text-[#C4B5FD] shrink-0">
                                          تعديل الوجهة ({card.code}):
                                        </span>
                                        <input
                                          type="text"
                                          dir="ltr"
                                          required
                                          value={overrideUrlDraft}
                                          onChange={(e) => setOverrideUrlDraft(e.target.value)}
                                          placeholder="https://maps.app.goo.gl/... أو رابط التقييم"
                                          className="flex-1 min-h-[44px] px-3 py-1.5 text-xs font-mono text-left kuwi-input"
                                        />
                                        <input
                                          type="text"
                                          value={overrideReasonDraft}
                                          onChange={(e) => setOverrideReasonDraft(e.target.value)}
                                          placeholder="السبب (اختياري)"
                                          className="sm:w-44 min-h-[44px] px-3 py-1.5 text-xs kuwi-input"
                                        />
                                        <button
                                          type="submit"
                                          disabled={busy}
                                          className="min-h-[44px] px-4 py-1.5 kuwi-cta-lime rounded-xl text-xs cursor-pointer"
                                        >
                                          حفظ الوجهة
                                        </button>
                                      </form>
                                    )}

                                    <div className="flex flex-wrap items-center gap-2">
                                      {onToggleCardLock && (
                                        <button
                                          type="button"
                                          disabled={busy}
                                          onClick={() =>
                                            onToggleCardLock(card.id, !Boolean(card.target_locked))
                                          }
                                          className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-bold border cursor-pointer ${
                                            card.target_locked
                                              ? 'bg-amber-500/20 border-amber-400/40 text-amber-300'
                                              : 'bg-[#1B1B26] border-white/15 text-[#C8C8D6]'
                                          }`}
                                        >
                                          {card.target_locked ? 'مقفول التعديل 🔒 (اضغط للفتح)' : 'قفل التعديل على التاجر'}
                                        </button>
                                      )}
                                      {onResetCard && (
                                        <button
                                          type="button"
                                          disabled={busy}
                                          onClick={() => onResetCard(card.id, card.code)}
                                          className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-rose-500/15 border border-rose-500/35 text-rose-200 text-xs font-bold cursor-pointer"
                                        >
                                          إعادة ضبط وتوليد كود تفعيل سري جديد
                                        </button>
                                      )}
                                    </div>
                                  </div>
                                )}
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* MOBILE CARD LAYOUT (<768px, perfected for 390px) */}
            <div className="flex flex-col gap-3 md:hidden">
              <div className="flex items-center justify-between px-1">
                <button
                  type="button"
                  onClick={toggleSelectPage}
                  className="min-h-[44px] px-3 py-1.5 rounded-xl bg-[#0B0B0F] border border-white/15 text-xs font-bold text-[#C8C8D6] inline-flex items-center gap-2 cursor-pointer"
                >
                  <span
                    className={`w-4 h-4 rounded border flex items-center justify-center ${
                      allOnPageSelected
                        ? 'bg-[#C8FF2E] border-[#C8FF2E] text-[#0B0B0F]'
                        : 'border-white/35'
                    }`}
                  >
                    {allOnPageSelected && <CheckIcon size={12} />}
                  </span>
                  <span>تحديد كل الصفحة ({paged.items.length})</span>
                </button>

                <span className="text-xs text-[#9A9AB0] font-mono">
                  {paged.startIndex}–{paged.endIndex} / {paged.totalItems}
                </span>
              </div>

              {paged.items.map((card) => {
                const isChecked = selectedIds.has(card.id);
                const isExpanded = expandedDetailsId === card.id;
                const badge = STATUS_BADGE[card.status];

                return (
                  <article
                    key={card.id}
                    className={`p-4 rounded-2xl border transition flex flex-col gap-3 ${
                      isChecked
                        ? 'bg-[#7C3AED]/15 border-[#C8FF2E]/45'
                        : 'bg-[#0B0B0F] border-white/10'
                    }`}
                  >
                    {/* Header: Select + Code + Status */}
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <button
                          type="button"
                          onClick={() => toggleSelectOne(card.id)}
                          aria-label={`تحديد الكارت ${card.code}`}
                          className="min-w-[44px] min-h-[44px] -mr-2 rounded-xl flex items-center justify-center cursor-pointer shrink-0"
                        >
                          <span
                            className={`w-5 h-5 rounded-md border flex items-center justify-center ${
                              isChecked
                                ? 'bg-[#C8FF2E] border-[#C8FF2E] text-[#0B0B0F]'
                                : 'border-white/30 bg-[#13131A]'
                            }`}
                          >
                            {isChecked && <CheckIcon size={14} />}
                          </span>
                        </button>

                        <div className="min-w-0">
                          <span className="font-mono font-black text-base text-[#C8FF2E] block leading-tight" dir="ltr">
                            {card.code}
                          </span>
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-full border text-[10px] font-bold mt-1 ${getCardTypeMeta(card.product).badgeClass}`}
                          >
                            {getCardTypeMeta(card.product).shortLabelAr}
                          </span>
                        </div>
                      </div>

                      {queryState.view === 'active' ? (
                        <select
                          aria-label={`حالة الكارت ${card.code}`}
                          value={card.status}
                          disabled={busy}
                          onChange={(e) =>
                            onStatusChange(card.id, e.target.value as CardStatus)
                          }
                          className="min-h-[44px] px-3 py-1.5 text-xs font-bold kuwi-input max-w-[128px] shrink-0"
                        >
                          <option value="unclaimed">غير مفعل</option>
                          <option value="active">نشط</option>
                          <option value="lost">مفقود</option>
                          <option value="suspended">موقوف</option>
                        </select>
                      ) : (
                        <span className={`px-3 py-1.5 rounded-full text-xs font-bold border ${badge.cls}`}>
                          {badge.label}
                        </span>
                      )}
                    </div>

                    {/* Owner Info */}
                    <div className="p-3 rounded-xl bg-[#13131A] border border-white/10">
                      <div className="text-sm font-bold text-white truncate">
                        {card.business_card?.full_name || card.target_url || 'غير مفعل'}
                      </div>
                      {card.owner_email && (
                        <div className="text-xs font-mono text-[#9A9AB0] truncate mt-0.5" dir="ltr">
                          {card.owner_email}
                        </div>
                      )}
                      <div className="grid grid-cols-3 gap-2 mt-2.5 pt-2.5 border-t border-white/10 text-[11px]">
                        <div>
                          <span className="text-[#9A9AB0] block">المسحات</span>
                          <span className="font-mono font-bold text-white">
                            {card.scan_count || 0}
                          </span>
                        </div>
                        <div className="min-w-0">
                          <span className="text-[#9A9AB0] block">الدفعة</span>
                          <span className="font-mono text-[#C8C8D6] truncate block">
                            {card.batch_name || '—'}
                          </span>
                        </div>
                        <div>
                          <span className="text-[#9A9AB0] block">
                            {queryState.view === 'trash' ? 'الحذف' : 'الإنشاء'}
                          </span>
                          <span className="text-[#C8C8D6] truncate block">
                            {formatDateArabic(
                              queryState.view === 'trash' ? card.deleted_at : card.created_at
                            )}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Labeled 44px+ Mobile Action Grid */}
                    {queryState.view === 'active' ? (
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setExpandedDetailsId((prev) =>
                              prev === card.id ? null : card.id
                            );
                            setTransferEmailDraft(card.owner_email || '');
                          }}
                          className="min-h-[44px] px-3 py-2 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] text-white font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <ExternalLinkIcon size={14} />
                          <span>{isExpanded ? 'إخفاء التفاصيل' : 'فتح التفاصيل'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => onCopy(`${origin}/q/${card.code}`, `mq_${card.id}`)}
                          className="min-h-[44px] px-3 py-2 rounded-xl bg-[#1B1B26] border border-white/15 text-white font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          {copiedKey === `mq_${card.id}` ? (
                            <CheckIcon size={14} className="text-[#C8FF2E]" />
                          ) : (
                            <CopyIcon size={14} />
                          )}
                          <span>
                            {copiedKey === `mq_${card.id}` ? 'اتنسخ الرابط ✓' : 'نسخ الرابط'}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            onCopy(`${origin}/activate/${card.code}`, `mact_${card.id}`)
                          }
                          className="min-h-[44px] px-3 py-2 rounded-xl bg-[#1B1B26] border border-[#C8FF2E]/35 text-[#C8FF2E] font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          {copiedKey === `mact_${card.id}` ? (
                            <CheckIcon size={14} />
                          ) : (
                            <CopyIcon size={14} />
                          )}
                          <span>
                            {copiedKey === `mact_${card.id}` ? 'اتنسخ ✓' : 'رابط التفعيل'}
                          </span>
                        </button>

                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => setDeleteModal({ mode: 'soft', cards: [card] })}
                          className="min-h-[44px] px-3 py-2 rounded-xl bg-rose-500/15 border border-rose-500/35 text-rose-200 font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <TrashIcon size={14} />
                          <span>حذف الكارت</span>
                        </button>
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleRestore([card.id])}
                          className="min-h-[44px] px-3 py-2 kuwi-cta-lime rounded-xl text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <UndoIcon size={14} />
                          <span>استعادة الكارت</span>
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => setDeleteModal({ mode: 'permanent', cards: [card] })}
                          className="min-h-[44px] px-3 py-2 rounded-xl bg-rose-600 text-white font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <TrashIcon size={14} />
                          <span>حذف نهائي</span>
                        </button>
                      </div>
                    )}

                    {/* Expanded Details Drawer on Mobile */}
                    {isExpanded && queryState.view === 'active' && (
                      <div className="p-3.5 rounded-xl bg-[#13131A] border border-[#7C3AED]/45 flex flex-col gap-3">
                        <div className="flex flex-col gap-2">
                          <a
                            href={`/q/${card.code}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="min-h-[44px] px-3.5 py-2 kuwi-cta-lime rounded-xl text-xs flex items-center justify-center gap-1.5"
                          >
                            <ExternalLinkIcon size={14} />
                            <span>فتح رابط الكارت المباشر (/q/{card.code})</span>
                          </a>
                          {card.business_card?.slug && (
                            <Link
                              href={`/c/${card.business_card.slug}`}
                              target="_blank"
                              className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#1B1B26] border border-white/15 text-white font-bold text-xs flex items-center justify-center gap-1.5"
                            >
                              <span>معاينة البروفايل (/c/{card.business_card.slug})</span>
                            </Link>
                          )}
                        </div>

                        <form
                          onSubmit={(e) => {
                            onTransferCardOwner(
                              e,
                              card.id,
                              transferEmailDraft,
                              transferCreateIfMissing
                            );
                            setExpandedDetailsId(null);
                          }}
                          className="flex flex-col gap-2 pt-2 border-t border-white/10"
                        >
                          <label className="text-xs font-semibold text-[#C8C8D6]">
                            نقل ملكية الكارت لبريد آخر:
                          </label>
                          <input
                            type="email"
                            dir="ltr"
                            required
                            value={transferEmailDraft}
                            onChange={(e) => setTransferEmailDraft(e.target.value)}
                            placeholder="client@email.com"
                            className="w-full min-h-[46px] px-3 py-2 text-xs font-mono text-left kuwi-input"
                          />
                          <label className="inline-flex items-center gap-2 text-[11px] text-[#9A9AB0] cursor-pointer">
                            <input
                              type="checkbox"
                              checked={transferCreateIfMissing}
                              onChange={(e) => setTransferCreateIfMissing(e.target.checked)}
                              className="w-4 h-4 accent-[#C8FF2E]"
                            />
                            <span>إنشاء حساب تلقائياً للعميل إذا لم يكن مسجلاً</span>
                          </label>
                          <button
                            type="submit"
                            disabled={busy}
                            className="min-h-[44px] px-4 py-2 kuwi-cta-violet rounded-xl text-xs cursor-pointer"
                          >
                            تأكيد نقل الملكية
                          </button>
                        </form>

                        {(onToggleCardLock || onResetCard) && (
                          <div className="flex flex-col gap-2 pt-2 border-t border-white/10">
                            {onToggleCardLock && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  onToggleCardLock(card.id, !Boolean(card.target_locked))
                                }
                                className="min-h-[42px] px-3 py-2 rounded-xl bg-[#1B1B26] border border-white/15 text-xs font-bold text-white cursor-pointer"
                              >
                                {card.target_locked ? 'فتح قفل التعديل' : 'قفل التعديل 🔒'}
                              </button>
                            )}
                            {onResetCard && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => onResetCard(card.id, card.code)}
                                className="min-h-[42px] px-3 py-2 rounded-xl bg-rose-500/15 border border-rose-500/35 text-xs font-bold text-rose-200 cursor-pointer"
                              >
                                إعادة ضبط الكارت وتوليد كود جديد
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          </>
        )}

        {/* Pagination Footer */}
        <div className="pt-3 border-t border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-[#C8C8D6]">
          <span>
            عرض <strong className="text-white font-mono">{paged.startIndex}</strong>–
            <strong className="text-white font-mono">{paged.endIndex}</strong> من أصل{' '}
            <strong className="text-[#C8FF2E] font-mono">{paged.totalItems}</strong> كارت
          </span>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={paged.page <= 1}
              onClick={() => applyQuery({ page: paged.page - 1 })}
              className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#1B1B26] border border-white/15 text-white font-bold disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer"
            >
              <ChevronRightIcon size={15} />
              <span>السابق</span>
            </button>

            <span className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#0B0B0F] border border-white/10 font-mono text-white inline-flex items-center">
              صفحة {paged.page} / {paged.totalPages}
            </span>

            <button
              type="button"
              disabled={paged.page >= paged.totalPages}
              onClick={() => applyQuery({ page: paged.page + 1 })}
              className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#1B1B26] border border-white/15 text-white font-bold disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer"
            >
              <span>التالي</span>
              <ChevronLeftIcon size={15} />
            </button>
          </div>
        </div>
      </section>

      {/* Single / Bulk Delete Confirmation Dialog */}
      <AdminDeleteModal
        key={deleteModal ? `${deleteModal.mode}-${deleteModal.cards.map((c) => c.id).join(',')}` : 'closed'}
        isOpen={Boolean(deleteModal)}
        mode={deleteModal?.mode || 'soft'}
        targetCards={deleteModal?.cards || []}
        isPending={busy}
        onCancel={() => setDeleteModal(null)}
        onConfirm={handleConfirmDelete}
      />

      {/* 10-Second Soft-Delete Undo Toast */}
      {undoToast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-6 sm:max-w-md z-50 rounded-2xl bg-[#13131A] border border-[#C8FF2E]/60 p-4 flex items-center justify-between gap-3 text-white shadow-xl"
        >
          <div className="min-w-0">
            <div className="text-xs font-bold text-white">
              تم نقل {undoToast.ids.length === 1 ? 'الكارت' : `${undoToast.ids.length} كروت`} لسلة المحذوفات
            </div>
            <div className="text-[11px] font-mono text-[#C8C8D6] truncate mt-0.5" dir="ltr">
              {undoToast.codes.slice(0, 3).join(', ')}
              {undoToast.codes.length > 3 ? ` +${undoToast.codes.length - 3}` : ''}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={busy}
              onClick={() => handleRestore(undoToast.ids)}
              className="min-h-[44px] px-3.5 py-2 kuwi-cta-lime rounded-xl text-xs inline-flex items-center gap-1.5 cursor-pointer"
            >
              <UndoIcon size={14} />
              <span>تراجع ({undoToast.secondsLeft})</span>
            </button>
            <button
              type="button"
              onClick={() => setUndoToast(null)}
              aria-label="إغلاق إشعار التراجع"
              className="min-w-[44px] min-h-[44px] rounded-xl bg-white/5 text-[#C8C8D6] hover:text-white flex items-center justify-center cursor-pointer"
            >
              <CloseIcon size={16} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
