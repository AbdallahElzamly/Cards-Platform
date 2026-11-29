'use client';

import React, { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { CardOrderStatus, CardProduct, CardStatus, CardSurfaceTheme, Company } from '@/types/smart-cards';
import {
  addCardsToCompanyFleetAction,
  AdminCardOrderRequestSummary,
  AdminCardSummary,
  AdminLoyaltyProgramSummary,
  AdminPlatformStats,
  adminTransferCardOwnerAction,
  createCompanyAction,
  generateBatchAction,
  provisionIndividualClientCardAction,
  updateCardOrderStatusAction,
  updateCardStatusAction,
  updateCompanyManagerEmailAction,
} from '@/app/actions/admin';
import { merchantSignOutAction } from '@/app/actions/auth';
import AdminLoyaltyPanel from '@/components/admin/AdminLoyaltyPanel';
import {
  ArrowUpLeftIcon,
  BuildingIcon,
  CheckIcon,
  CopyIcon,
  CreditCardIcon,
  PlusIcon,
  ShieldIcon,
  SparklesIcon,
} from '@/components/ui/Icons';

type AdminTab = 'overview' | 'loyalty' | 'companies' | 'individuals' | 'inventory';

interface AdminBatchDashboardProps {
  cards: AdminCardSummary[];
  batches: string[];
  companies: Company[];
  loyaltyPrograms: AdminLoyaltyProgramSummary[];
  cardOrderRequests?: AdminCardOrderRequestSummary[];
  stats: AdminPlatformStats;
  adminEmail: string;
  initialTab?: string;
}

function resolveTab(raw?: string): AdminTab {
  if (raw === 'loyalty') return 'loyalty';
  if (raw === 'companies') return 'companies';
  if (raw === 'individuals') return 'individuals';
  if (raw === 'inventory') return 'inventory';
  return 'overview';
}

function escapeCsvCell(raw: string): string {
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

export default function AdminBatchDashboard({
  cards,
  batches,
  companies,
  loyaltyPrograms,
  cardOrderRequests = [],
  stats,
  adminEmail,
  initialTab,
}: AdminBatchDashboardProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<AdminTab>(() => resolveTab(initialTab));

  // Individual Client Provisioning Controlled State
  const [fullName, setFullName] = useState('');
  const [jobTitle, setJobTitle] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [customSlug, setCustomSlug] = useState('');
  const [phone, setPhone] = useState('');
  const [phone2, setPhone2] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [email, setEmail] = useState('');
  const [linkedin, setLinkedin] = useState('');
  const [instagram, setInstagram] = useState('');
  const [facebook, setFacebook] = useState('');
  const [bio, setBio] = useState('');
  const [surfaceTheme, setSurfaceTheme] = useState<CardSurfaceTheme>('obsidian');
  const [createdResult, setCreatedResult] = useState<{ code: string; slug: string } | null>(null);

  // Inventory Filters & Bulk Controls
  const [searchQuery, setSearchQuery] = useState('');
  const [batchFilter, setBatchFilter] = useState('ALL');
  const [productFilter, setProductFilter] = useState<'ALL' | CardProduct>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | CardStatus>('ALL');
  const [bulkProduct, setBulkProduct] = useState<CardProduct>('business');

  // Inline Drawers for Companies & Cards Ownership
  const [expandedFleetCompanyId, setExpandedFleetCompanyId] = useState<string | null>(null);
  const [addFleetQty, setAddFleetQty] = useState<number>(10);
  const [expandedEmailCompanyId, setExpandedEmailCompanyId] = useState<string | null>(null);
  const [companyEmailDraft, setCompanyEmailDraft] = useState('');
  const [transferCardId, setTransferCardId] = useState<string | null>(null);
  const [transferEmailDraft, setTransferEmailDraft] = useState('');

  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const origin =
    typeof window !== 'undefined'
      ? window.location.origin
      : process.env.NEXT_PUBLIC_APP_URL || 'https://kuwi-liart.vercel.app';

  const notify = (type: 'success' | 'error', msg: string) => {
    if (type === 'success') {
      setErrorMsg(null);
      setSuccessMsg(msg);
    } else {
      setSuccessMsg(null);
      setErrorMsg(msg);
    }
  };

  const copyText = (val: string, key: string) => {
    navigator.clipboard.writeText(val);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const handleExportCSV = (targetCards: AdminCardSummary[], filenamePrefix = 'kuwi-cards') => {
    const headers = [
      'code',
      'owner_or_employee',
      'owner_email',
      'product',
      'batch_name',
      'status',
      'scans',
      'nfc_qr_url',
      'direct_card_url',
      'client_claim_url',
    ];
    const rows = targetCards.map((c) => {
      const directUrl =
        c.product === 'loyalty' && c.target_url
          ? `${origin}${c.target_url}`
          : c.product === 'review' && c.target_url
          ? c.target_url
          : c.business_card?.slug
          ? `${origin}/c/${c.business_card.slug}`
          : '';

      return [
        c.code,
        c.business_card?.full_name || '',
        c.owner_email || '',
        c.product,
        c.batch_name || '',
        c.status,
        String(c.scan_count || 0),
        `${origin}/q/${c.code}`,
        directUrl,
        `${origin}/activate/${c.code}`,
      ];
    });

    const csvContent =
      '\uFEFF' +
      [headers.map(escapeCsvCell).join(','), ...rows.map((r) => r.map(escapeCsvCell).join(','))].join(
        '\n'
      );

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${filenamePrefix}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleProvisionIndividual = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const formData = new FormData(e.currentTarget);
    formData.set('surface_theme', surfaceTheme);

    startTransition(async () => {
      const res = await provisionIndividualClientCardAction(formData);
      if (!res.success || !res.code || !res.slug) {
        setErrorMsg(res.error || 'تعذر إنشاء كارت العميل.');
      } else {
        setCreatedResult({ code: res.code, slug: res.slug });
        setSuccessMsg(`تم تجهيز وتفعيل كارت (${fullName}) بنجاح. جاهز للبرمجة والتسليم فوراً.`);
        router.refresh();
      }
    });
  };

  const handleCreateCompany = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const form = e.currentTarget;
    const formData = new FormData(form);

    startTransition(async () => {
      const res = await createCompanyAction(formData);
      if (!res.success) {
        setErrorMsg(res.error || 'تعذر إنشاء مساحة الشركة.');
      } else {
        const extra = res.generatedCards ? ` وتوليد ${res.generatedCards} كارت لأسطولها` : '';
        setSuccessMsg(`تم إنشاء مساحة الشركة${extra} بنجاح.`);
        form.reset();
        router.refresh();
      }
    });
  };

  const handleAddFleetCards = (e: React.FormEvent, companyId: string) => {
    e.preventDefault();
    startTransition(async () => {
      const res = await addCardsToCompanyFleetAction(companyId, addFleetQty);
      if (!res.success) {
        notify('error', res.error || 'تعذر إضافة الكروت للأسطول.');
      } else {
        notify('success', `تم توليد ${res.count} كارت جديد وإضافتها لأسطول الشركة.`);
        setExpandedFleetCompanyId(null);
        router.refresh();
      }
    });
  };

  const handleUpdateCompanyEmail = (e: React.FormEvent, companyId: string) => {
    e.preventDefault();
    startTransition(async () => {
      const res = await updateCompanyManagerEmailAction(companyId, companyEmailDraft);
      if (!res.success) {
        notify('error', res.error || 'تعذر تحديث بريد مسؤول الشركة.');
      } else {
        notify('success', 'تم تحديث بريد مسؤول الشركة بنجاح.');
        setExpandedEmailCompanyId(null);
        router.refresh();
      }
    });
  };

  const handleGenerateBatch = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const form = e.currentTarget;
    const formData = new FormData(form);

    startTransition(async () => {
      const res = await generateBatchAction(formData);
      if (!res.success) {
        setErrorMsg(res.error || 'تعذر توليد الدفعة.');
      } else {
        setSuccessMsg(`تم توليد ${res.count} كارت جديد بنجاح.`);
        form.reset();
        setBulkProduct('business');
        router.refresh();
      }
    });
  };

  const handleStatusChange = (cardId: string, newStatus: CardStatus) => {
    startTransition(async () => {
      const res = await updateCardStatusAction(cardId, newStatus);
      if (!res.success) {
        notify('error', res.error || 'تعذر تحديث حالة الكارت.');
      } else {
        router.refresh();
      }
    });
  };

  const handleTransferCardOwner = (e: React.FormEvent, cardId: string) => {
    e.preventDefault();
    if (!transferEmailDraft.trim()) return;
    startTransition(async () => {
      const res = await adminTransferCardOwnerAction(cardId, transferEmailDraft);
      if (!res.success) {
        notify('error', res.error || 'تعذر نقل ملكية الكارت.');
      } else {
        notify('success', 'تم نقل ملكية الكارت إلى الحساب المحدد بنجاح.');
        setTransferCardId(null);
        setTransferEmailDraft('');
        router.refresh();
      }
    });
  };

  const handleOrderStatusChange = (requestId: string, nextStatus: CardOrderStatus) => {
    startTransition(async () => {
      const res = await updateCardOrderStatusAction(requestId, nextStatus);
      if (!res.success) {
        notify('error', res.error || 'تعذر تحديث حالة طلب الكارت.');
      } else {
        notify('success', 'تم تحديث حالة طلب الكارت.');
        router.refresh();
      }
    });
  };

  const filteredCards = cards.filter((c) => {
    const matchesBatch = batchFilter === 'ALL' || c.batch_name === batchFilter;
    const matchesProduct = productFilter === 'ALL' || c.product === productFilter;
    const matchesStatus = statusFilter === 'ALL' || c.status === statusFilter;
    const q = searchQuery.trim().toLowerCase();
    const matchesQuery =
      !q ||
      c.code.toLowerCase().includes(q) ||
      (c.business_card?.full_name || '').toLowerCase().includes(q) ||
      (c.batch_name || '').toLowerCase().includes(q) ||
      (c.owner_email || '').toLowerCase().includes(q);
    return matchesBatch && matchesProduct && matchesStatus && matchesQuery;
  });

  const navTabs: Array<{ id: AdminTab; label: string; icon: React.ReactNode }> = [
    { id: 'overview', label: 'نظرة عامة والقيادة', icon: <ShieldIcon size={15} /> },
    {
      id: 'loyalty',
      label: `أنظمة الولاء (${loyaltyPrograms.length})`,
      icon: <SparklesIcon size={15} />,
    },
    {
      id: 'companies',
      label: `الشركات والأسطول (${companies.length})`,
      icon: <BuildingIcon size={15} />,
    },
    {
      id: 'individuals',
      label: 'تجهيز كارت فردي',
      icon: <PlusIcon size={15} />,
    },
    {
      id: 'inventory',
      label: `جميع الكروت والدفعات (${cards.length})`,
      icon: <CreditCardIcon size={15} />,
    },
  ];

  const productLabelMap: Record<CardProduct, string> = {
    business: 'كارت أعمال',
    review: 'تقييم جوجل',
    loyalty: 'ولاء مطاعم',
  };

  return (
    <div className="min-h-screen bg-[#FAFAFA] font-sans p-4 sm:p-6 lg:p-8" dir="rtl">
      <div className="max-w-7xl mx-auto flex flex-col gap-6">
        {/* Top Super Admin Bar (Apple HIG: all key permissions immediately accessible at top) */}
        <header className="bg-white p-5 sm:p-6 rounded-3xl border border-neutral-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#181818] text-white text-xs font-semibold">
                KUWI SUPER ADMIN
              </span>
              <span className="text-xs font-mono text-neutral-500" dir="ltr">
                {adminEmail}
              </span>
            </div>
            <h1 className="text-2xl font-semibold text-neutral-950">
              مركز القيادة الشامل للمنصة
            </h1>
            <p className="text-xs text-neutral-500 mt-0.5">
              تحكم كامل في توليد وإدارة أنظمة الولاء المتعددة، بوابات الشركات وأساطيلها، وكروت الأفراد والمخزون.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {loyaltyPrograms[0] && (
              <Link
                href={`/dashboard/loyalty/${encodeURIComponent(loyaltyPrograms[0].slug)}`}
                className="min-h-[44px] px-4 py-2 bg-neutral-100 hover:bg-neutral-200 text-neutral-900 font-semibold rounded-xl text-xs inline-flex items-center gap-1.5 transition"
              >
                <span>لوحة عمليات الولاء</span>
                <ArrowUpLeftIcon size={14} />
              </Link>
            )}

            <Link
              href="/dashboard?view=personal"
              className="min-h-[44px] px-4 py-2 bg-neutral-100 hover:bg-neutral-200 text-neutral-900 font-semibold rounded-xl text-xs inline-flex items-center gap-1.5 transition"
            >
              <span>بطاقتي الشخصية</span>
              <ArrowUpLeftIcon size={14} />
            </Link>

            <form action={merchantSignOutAction}>
              <button
                type="submit"
                className="min-h-[44px] px-4 py-2 bg-white hover:bg-red-50 border border-neutral-200 text-neutral-700 hover:text-red-700 font-semibold rounded-xl text-xs transition cursor-pointer"
              >
                تسجيل الخروج
              </button>
            </form>
          </div>
        </header>

        {successMsg && (
          <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-950 rounded-2xl text-xs font-semibold text-center">
            {successMsg}
          </div>
        )}

        {errorMsg && (
          <div className="p-4 bg-red-50 border border-red-200 text-red-900 rounded-2xl text-xs font-semibold text-center">
            {errorMsg}
          </div>
        )}

        {/* Top 5-Pillar Navigation Tabs */}
        <nav
          aria-label="أقسام الإدارة العليا"
          className="flex flex-wrap gap-1.5 bg-white p-1.5 rounded-2xl border border-neutral-200 w-full sm:w-fit"
        >
          {navTabs.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 transition cursor-pointer ${
                  isActive
                    ? 'bg-[#181818] text-white'
                    : 'text-neutral-600 hover:bg-neutral-100 hover:text-neutral-950'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>

        {/* ================= TAB 1: PLATFORM EXECUTIVE OVERVIEW ================= */}
        {activeTab === 'overview' && (
          <div className="flex flex-col gap-6">
            {/* Phase 0 Free Digital Profile Funnel Counters */}
            <section className="rounded-3xl bg-[#0B0B0F] text-white p-5 sm:p-6 border border-[#7C3AED]/45 shadow-lg flex flex-col gap-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#7C3AED]/25 border border-[#7C3AED]/45 text-[11px] font-bold text-[#C8FF2E] mb-1.5">
                    PHASE 0 • البروفايل المجاني
                  </span>
                  <h2 className="text-base sm:text-lg font-black text-white">
                    عدادات البروفايل المجاني وتحويل طلبات الكروت
                  </h2>
                </div>
                <Link
                  href="/free"
                  target="_blank"
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-white/5 border border-white/10 hover:border-[#C8FF2E]/50 text-xs font-bold text-[#C8C8D6] hover:text-white inline-flex items-center gap-1.5"
                >
                  <span>فتح صفحة /free</span>
                  <ArrowUpLeftIcon size={14} />
                </Link>
              </div>

              {!stats.cardOrdersTableReady && (
                <div className="p-3 rounded-2xl bg-amber-500/15 border border-amber-400/40 text-amber-200 text-xs leading-relaxed">
                  ملاحظة: جدول <code className="font-mono" dir="ltr">card_order_requests</code> لم يُطبّق بعد على قاعدة البيانات — شغّل ملف الهجرة{' '}
                  <code className="font-mono" dir="ltr">20261201_free_digital_profiles_and_orders.sql</code> لحفظ الطلبات مباشرة.
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="p-4 sm:p-5 rounded-2xl bg-[#13131A] border border-white/10">
                  <div className="text-xs font-medium text-[#C8C8D6] mb-1">
                    البروفايلات المجانية المنشأة
                  </div>
                  <div className="text-3xl font-black font-mono text-white">
                    {stats.freeProfilesCreated}
                  </div>
                  <div className="text-[11px] text-[#9A9AB0] mt-1">
                    إجمالي الحسابات المجانية الفعّالة على KUWI
                  </div>
                </div>

                <div className="p-4 sm:p-5 rounded-2xl bg-[#13131A] border border-white/10">
                  <div className="text-xs font-medium text-[#C8C8D6] mb-1">
                    طلبات الكروت
                  </div>
                  <div className="text-3xl font-black font-mono text-[#C8FF2E]">
                    {stats.cardOrderRequests}
                  </div>
                  <div className="text-[11px] text-[#9A9AB0] mt-1">
                    من {stats.convertedFreeProfiles} بروفايل مختلف
                  </div>
                </div>

                <div className="p-4 sm:p-5 rounded-2xl bg-[#13131A] border border-[#7C3AED]/45">
                  <div className="text-xs font-medium text-[#C8C8D6] mb-1">
                    معدل التحويل
                  </div>
                  <div className="text-3xl font-black font-mono text-[#C8FF2E]" dir="ltr">
                    {stats.freeToCardConversionRate}%
                  </div>
                  <div className="text-[11px] text-[#9A9AB0] mt-1">
                    نسبة البروفايلات المجانية اللي طلبت كارت
                  </div>
                </div>
              </div>

              {cardOrderRequests.length > 0 ? (
                <div className="pt-3 border-t border-white/10">
                  <div className="text-xs font-bold text-[#C8C8D6] mb-3">
                    أحدث طلبات الكروت من البروفايلات المجانية ({cardOrderRequests.length})
                  </div>
                  <div className="flex flex-col gap-2">
                    {cardOrderRequests.slice(0, 15).map((req) => {
                      const surfaceLabel =
                        req.source_surface === 'dashboard'
                          ? 'لوحة التحكم'
                          : req.source_surface === 'free_signup'
                          ? 'صفحة التسجيل'
                          : 'البروفايل العام';
                      return (
                        <div
                          key={req.id}
                          className="p-3 rounded-2xl bg-[#13131A] border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div className="min-w-0 flex flex-col gap-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-xs font-bold text-white">
                                {req.requester_name}
                              </span>
                              <span className="text-xs font-mono text-[#C8FF2E]" dir="ltr">
                                {req.requester_phone}
                              </span>
                              <span className="px-2 py-0.5 rounded-full bg-[#7C3AED]/25 text-[10px] font-bold text-[#C8C8D6]">
                                {surfaceLabel}
                              </span>
                            </div>
                            <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#9A9AB0]">
                              {req.source_slug && (
                                <Link
                                  href={`/c/${encodeURIComponent(req.source_slug)}`}
                                  target="_blank"
                                  className="font-mono text-[#C8C8D6] hover:text-[#C8FF2E] underline"
                                  dir="ltr"
                                >
                                  /c/{req.source_slug}
                                </Link>
                              )}
                              {req.requester_note && <span>• {req.requester_note}</span>}
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <select
                              aria-label={`حالة طلب ${req.requester_name}`}
                              value={req.status}
                              disabled={isPending}
                              onChange={(e) =>
                                handleOrderStatusChange(req.id, e.target.value as CardOrderStatus)
                              }
                              className="min-h-[44px] px-3 py-1.5 rounded-xl bg-[#1B1B26] border border-white/15 text-xs font-bold text-white cursor-pointer"
                            >
                              <option value="requested">طلب جديد</option>
                              <option value="contacted">تم التواصل</option>
                              <option value="completed">مكتمل</option>
                              <option value="cancelled">ملغي</option>
                            </select>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="text-xs text-[#9A9AB0] text-center py-2">
                  لا توجد طلبات كروت مسجلة من البروفايلات المجانية بعد.
                </div>
              )}
            </section>

            {/* 4 Top Platform KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white p-5 rounded-3xl border border-neutral-200">
                <div className="text-xs font-semibold text-neutral-500 mb-1">أنظمة الولاء</div>
                <div className="text-3xl font-bold font-mono text-neutral-950">
                  {stats.totalLoyaltyPrograms}
                </div>
                <div className="text-xs text-neutral-500 mt-1.5">
                  {stats.activeLoyaltyPrograms} نشط • {stats.totalLoyaltyMembers} عضو •{' '}
                  {stats.totalLoyaltyVisits} زيارة
                </div>
              </div>

              <div className="bg-white p-5 rounded-3xl border border-neutral-200">
                <div className="text-xs font-semibold text-neutral-500 mb-1">الشركات والأسطول</div>
                <div className="text-3xl font-bold font-mono text-neutral-950">
                  {stats.totalCompanies}
                </div>
                <div className="text-xs text-neutral-500 mt-1.5">
                  {stats.totalFleetCards} كارت موظفين نشط
                </div>
              </div>

              <div className="bg-white p-5 rounded-3xl border border-neutral-200">
                <div className="text-xs font-semibold text-neutral-500 mb-1">
                  كروت الأفراد والتقييمات والولاء
                </div>
                <div className="text-3xl font-bold font-mono text-neutral-950">
                  {stats.totalCards}
                </div>
                <div className="text-xs text-neutral-500 mt-1.5">
                  {stats.totalIndividualCards} فردي • {stats.totalReviewCards} تقييم •{' '}
                  {stats.totalLoyaltyCards} ولاء
                </div>
              </div>

              <div className="bg-white p-5 rounded-3xl border border-neutral-200">
                <div className="text-xs font-semibold text-neutral-500 mb-1">التفاعل والعملاء</div>
                <div className="text-3xl font-bold font-mono text-emerald-700">
                  {stats.totalScans}
                </div>
                <div className="text-xs text-neutral-500 mt-1.5">
                  مسحة NFC/QR • {stats.totalLeads} عميل محتمل (Leads)
                </div>
              </div>
            </div>

            {/* Quick Launch Command Strip */}
            <div className="bg-white p-5 sm:p-6 rounded-3xl border border-neutral-200">
              <h2 className="text-sm font-semibold text-neutral-950 mb-3">
                إنشاء وإدارة سريعة لجميع الأنظمة
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <button
                  type="button"
                  onClick={() => setActiveTab('loyalty')}
                  className="min-h-[48px] px-4 py-3 bg-[#181818] hover:bg-neutral-800 text-white font-semibold rounded-2xl text-xs flex items-center justify-between transition cursor-pointer"
                >
                  <span>+ توليد نظام ولاء جديد</span>
                  <ArrowUpLeftIcon size={15} />
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('companies')}
                  className="min-h-[48px] px-4 py-3 bg-neutral-100 hover:bg-neutral-200 text-neutral-950 font-semibold rounded-2xl text-xs flex items-center justify-between transition cursor-pointer"
                >
                  <span>+ إنشاء بوابة شركة وأسطول</span>
                  <ArrowUpLeftIcon size={15} />
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('individuals')}
                  className="min-h-[48px] px-4 py-3 bg-neutral-100 hover:bg-neutral-200 text-neutral-950 font-semibold rounded-2xl text-xs flex items-center justify-between transition cursor-pointer"
                >
                  <span>+ تجهيز كارت عميل فردي</span>
                  <ArrowUpLeftIcon size={15} />
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('inventory')}
                  className="min-h-[48px] px-4 py-3 bg-neutral-100 hover:bg-neutral-200 text-neutral-950 font-semibold rounded-2xl text-xs flex items-center justify-between transition cursor-pointer"
                >
                  <span>+ توليد دفعة كروت للطباعة</span>
                  <ArrowUpLeftIcon size={15} />
                </button>
              </div>
            </div>

            {/* 3-Column Live Platform Snapshots */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              {/* Snapshot 1: Loyalty Systems */}
              <div className="bg-white p-6 rounded-3xl border border-neutral-200 flex flex-col justify-between gap-4">
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-base font-semibold text-neutral-950">
                      أنظمة الولاء ({loyaltyPrograms.length})
                    </h3>
                    <button
                      type="button"
                      onClick={() => setActiveTab('loyalty')}
                      className="text-xs font-semibold text-neutral-700 hover:text-neutral-950 underline cursor-pointer"
                    >
                      عرض الكل
                    </button>
                  </div>

                  {loyaltyPrograms.length === 0 ? (
                    <p className="text-xs text-neutral-400 py-6 text-center">
                      لا توجد أنظمة ولاء بعد.
                    </p>
                  ) : (
                    <div className="flex flex-col gap-2.5">
                      {loyaltyPrograms.slice(0, 4).map((p) => (
                        <div
                          key={p.id}
                          className="p-3 rounded-2xl bg-[#FAFAFA] border border-neutral-200 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-neutral-950 truncate">
                              {p.business_name}
                            </div>
                            <div className="text-[11px] text-neutral-500 font-mono truncate" dir="ltr">
                              /l/{p.slug} • {p.members_count} عضو
                            </div>
                          </div>
                          <Link
                            href={`/dashboard/loyalty/${encodeURIComponent(p.slug)}`}
                            className="min-h-[36px] px-3 py-1.5 bg-[#181818] text-white rounded-xl text-[11px] font-semibold shrink-0 inline-flex items-center"
                          >
                            إدارة ↗
                          </Link>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setActiveTab('loyalty')}
                  className="w-full min-h-[44px] py-2.5 px-4 bg-neutral-100 hover:bg-neutral-200 text-neutral-900 font-semibold rounded-xl text-xs cursor-pointer"
                >
                  توليد أو إدارة أنظمة الولاء
                </button>
              </div>

              {/* Snapshot 2: Companies & Fleet */}
              <div className="bg-white p-6 rounded-3xl border border-neutral-200 flex flex-col justify-between gap-4">
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-base font-semibold text-neutral-950">
                      الشركات والأسطول ({companies.length})
                    </h3>
                    <button
                      type="button"
                      onClick={() => setActiveTab('companies')}
                      className="text-xs font-semibold text-neutral-700 hover:text-neutral-950 underline cursor-pointer"
                    >
                      عرض الكل
                    </button>
                  </div>

                  {companies.length === 0 ? (
                    <p className="text-xs text-neutral-400 py-6 text-center">
                      لا توجد شركات مسجلة بعد.
                    </p>
                  ) : (
                    <div className="flex flex-col gap-2.5">
                      {companies.slice(0, 4).map((co) => {
                        const coCount = cards.filter((c) => c.batch_name === co.batch_name).length;
                        return (
                          <div
                            key={co.id}
                            className="p-3 rounded-2xl bg-[#FAFAFA] border border-neutral-200 flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-neutral-950 truncate">
                                {co.name}
                              </div>
                              <div className="text-[11px] text-neutral-500 font-mono truncate">
                                {coCount} كارت • {co.contact_email || 'بدون بريد'}
                              </div>
                            </div>
                            <a
                              href={`/org/${co.slug}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="min-h-[36px] px-3 py-1.5 bg-[#181818] text-white rounded-xl text-[11px] font-semibold shrink-0 inline-flex items-center"
                            >
                              البوابة ↗
                            </a>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setActiveTab('companies')}
                  className="w-full min-h-[44px] py-2.5 px-4 bg-neutral-100 hover:bg-neutral-200 text-neutral-900 font-semibold rounded-xl text-xs cursor-pointer"
                >
                  إدارة الشركات والأسطول
                </button>
              </div>

              {/* Snapshot 3: Recent Individual & Review Cards */}
              <div className="bg-white p-6 rounded-3xl border border-neutral-200 flex flex-col justify-between gap-4">
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-base font-semibold text-neutral-950">
                      أحدث الكروت ({cards.length})
                    </h3>
                    <button
                      type="button"
                      onClick={() => setActiveTab('inventory')}
                      className="text-xs font-semibold text-neutral-700 hover:text-neutral-950 underline cursor-pointer"
                    >
                      عرض الجدول
                    </button>
                  </div>

                  {cards.length === 0 ? (
                    <p className="text-xs text-neutral-400 py-6 text-center">
                      لا توجد كروت مسجلة بعد.
                    </p>
                  ) : (
                    <div className="flex flex-col gap-2.5">
                      {cards.slice(0, 4).map((c) => (
                        <div
                          key={c.id}
                          className="p-3 rounded-2xl bg-[#FAFAFA] border border-neutral-200 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-neutral-950 truncate">
                              {c.business_card?.full_name || productLabelMap[c.product]}
                            </div>
                            <div className="text-[11px] text-neutral-500 font-mono truncate">
                              [{c.code}] • {c.scan_count || 0} مسحة • {c.status}
                            </div>
                          </div>
                          <a
                            href={`/q/${c.code}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="min-h-[36px] px-3 py-1.5 bg-white border border-neutral-200 text-neutral-900 rounded-xl text-[11px] font-semibold shrink-0 inline-flex items-center"
                          >
                            فتح ↗
                          </a>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setActiveTab('individuals')}
                  className="w-full min-h-[44px] py-2.5 px-4 bg-neutral-100 hover:bg-neutral-200 text-neutral-900 font-semibold rounded-xl text-xs cursor-pointer"
                >
                  تجهيز كارت عميل فردي جديد
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ================= TAB 2: MULTI-TENANT LOYALTY CONTROL ================= */}
        {activeTab === 'loyalty' && (
          <AdminLoyaltyPanel
            programs={loyaltyPrograms}
            cards={cards}
            origin={origin}
            onExportCards={handleExportCSV}
            onNotify={notify}
          />
        )}

        {/* ================= TAB 3: COMPANIES & FLEET PROVISIONING ================= */}
        {activeTab === 'companies' && (
          <div className="flex flex-col gap-6">
            <div className="bg-white p-6 sm:p-8 rounded-3xl border border-neutral-200">
              <h2 className="text-lg font-semibold text-neutral-950 mb-1">
                تجهيز باقة شركة كاملة + توليد كروت الموظفين دفعة واحدة
              </h2>
              <p className="text-xs text-neutral-500 mb-5">
                عند كتابة بريد مسؤول الشركة، سيتمكن أيضاً من الدخول للوحة التحكم ببريده وإدارة كامل أسطول شركته ذاتياً.
              </p>

              <form onSubmit={handleCreateCompany} className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    اسم الشركة *
                  </label>
                  <input
                    type="text"
                    name="name"
                    required
                    placeholder="مثال: شركة الأفق للهندسة"
                    className="w-full min-h-[46px] px-3.5 py-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    بريد مدير الموارد البشرية / المسؤول
                  </label>
                  <input
                    type="email"
                    name="contact_email"
                    dir="ltr"
                    placeholder="hr@company.com"
                    className="w-full min-h-[46px] px-3.5 py-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-sm font-mono text-left"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    عدد كروت الأسطول المطلوب توليدها فوراً
                  </label>
                  <input
                    type="number"
                    name="fleet_quantity"
                    dir="ltr"
                    min={0}
                    max={500}
                    defaultValue={15}
                    className="w-full min-h-[46px] px-3.5 py-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-sm font-mono text-left"
                  />
                </div>

                <div className="sm:col-span-3 pt-1">
                  <button
                    type="submit"
                    disabled={isPending}
                    className="min-h-[48px] py-3 px-8 bg-[#181818] hover:bg-neutral-800 text-white font-semibold rounded-xl text-xs transition cursor-pointer"
                  >
                    {isPending ? 'جاري التجهيز...' : 'إنشاء بوابة الشركة وتوليد أسطول الكروت'}
                  </button>
                </div>
              </form>
            </div>

            {/* Companies Table */}
            <div className="bg-white p-6 sm:p-8 rounded-3xl border border-neutral-200">
              <h2 className="text-lg font-semibold text-neutral-950 mb-4">
                الشركات المفعّلة ({companies.length})
              </h2>

              {companies.length === 0 ? (
                <p className="text-xs text-neutral-400 text-center py-8">
                  لا توجد شركات مسجلة بعد.
                </p>
              ) : (
                <div className="flex flex-col gap-3">
                  {companies.map((co) => {
                    const coCards = cards.filter((c) => c.batch_name === co.batch_name);
                    return (
                      <div
                        key={co.id}
                        className="p-4 sm:p-5 rounded-2xl border border-neutral-200 bg-[#FAFAFA] flex flex-col gap-3"
                      >
                        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                          <div>
                            <h3 className="text-base font-semibold text-neutral-950">{co.name}</h3>
                            <div className="flex flex-wrap items-center gap-2 mt-1 text-xs text-neutral-500">
                              <span className="font-mono" dir="ltr">
                                {co.contact_email || 'بدون بريد مسؤول'}
                              </span>
                              <span>•</span>
                              <span className="font-mono">
                                {co.batch_name || '—'} ({coCards.length} كارت)
                              </span>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => copyText(`${origin}/org/${co.slug}`, co.slug)}
                              className="min-h-[44px] px-3.5 py-2 bg-white hover:bg-neutral-100 border border-neutral-200 text-neutral-900 font-semibold rounded-xl text-xs cursor-pointer"
                            >
                              {copiedKey === co.slug ? 'تم النسخ ✓' : 'نسخ رابط البوابة'}
                            </button>
                            <a
                              href={`/org/${co.slug}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="min-h-[44px] px-3.5 py-2 bg-white hover:bg-neutral-100 border border-neutral-200 text-neutral-950 font-semibold rounded-xl text-xs inline-flex items-center"
                            >
                              فتح البوابة ↗
                            </a>
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedFleetCompanyId((prev) => (prev === co.id ? null : co.id))
                              }
                              className="min-h-[44px] px-3.5 py-2 bg-white hover:bg-neutral-100 border border-neutral-200 text-neutral-900 font-semibold rounded-xl text-xs cursor-pointer"
                            >
                              + إضافة كروت
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setExpandedEmailCompanyId((prev) =>
                                  prev === co.id ? null : co.id
                                );
                                setCompanyEmailDraft(co.contact_email || '');
                              }}
                              className="min-h-[44px] px-3.5 py-2 bg-white hover:bg-neutral-100 border border-neutral-200 text-neutral-900 font-semibold rounded-xl text-xs cursor-pointer"
                            >
                              تعديل بريد المسؤول
                            </button>
                            <button
                              type="button"
                              onClick={() => handleExportCSV(coCards, `company-${co.slug}`)}
                              className="min-h-[44px] px-4 py-2 bg-[#181818] text-white font-semibold rounded-xl text-xs cursor-pointer"
                            >
                              تصدير CSV ({coCards.length})
                            </button>
                          </div>
                        </div>

                        {expandedFleetCompanyId === co.id && (
                          <form
                            onSubmit={(e) => handleAddFleetCards(e, co.id)}
                            className="p-3.5 bg-white rounded-xl border border-neutral-200 flex flex-col sm:flex-row sm:items-center gap-2"
                          >
                            <label className="text-xs font-semibold text-neutral-700">
                              عدد الكروت الإضافية (1 - 200):
                            </label>
                            <input
                              type="number"
                              dir="ltr"
                              min={1}
                              max={200}
                              value={addFleetQty}
                              onChange={(e) => setAddFleetQty(Number(e.target.value) || 1)}
                              className="w-28 min-h-[44px] px-3 py-2 bg-neutral-50 border border-neutral-200 rounded-xl text-xs font-mono text-center"
                            />
                            <button
                              type="submit"
                              disabled={isPending}
                              className="min-h-[44px] px-4 py-2 bg-[#181818] text-white font-semibold rounded-xl text-xs cursor-pointer"
                            >
                              توليد وإضافة للأسطول
                            </button>
                          </form>
                        )}

                        {expandedEmailCompanyId === co.id && (
                          <form
                            onSubmit={(e) => handleUpdateCompanyEmail(e, co.id)}
                            className="p-3.5 bg-white rounded-xl border border-neutral-200 flex flex-col sm:flex-row gap-2"
                          >
                            <input
                              type="email"
                              dir="ltr"
                              value={companyEmailDraft}
                              onChange={(e) => setCompanyEmailDraft(e.target.value)}
                              placeholder="manager@company.com"
                              className="flex-1 min-h-[44px] px-3 py-2 bg-neutral-50 border border-neutral-200 rounded-xl text-xs font-mono text-left"
                            />
                            <button
                              type="submit"
                              disabled={isPending}
                              className="min-h-[44px] px-4 py-2 bg-[#181818] text-white font-semibold rounded-xl text-xs cursor-pointer"
                            >
                              حفظ البريد
                            </button>
                          </form>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ================= TAB 4: EXPRESS INDIVIDUAL CLIENT BUILDER ================= */}
        {activeTab === 'individuals' && (
          <div className="flex flex-col gap-6">
            {createdResult && (
              <div className="bg-[#181818] text-white p-6 sm:p-8 rounded-3xl border border-neutral-800 flex flex-col gap-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <span className="inline-block px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-semibold mb-2">
                      الكارت جاهز للتسليم والبرمجة الآن
                    </span>
                    <h2 className="text-xl font-semibold">
                      كود الشريحة: <span className="font-mono text-emerald-400">{createdResult.code}</span>
                    </h2>
                  </div>
                  <a
                    href={`/c/${createdResult.slug}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[44px] px-5 py-2.5 bg-white text-neutral-950 font-semibold rounded-xl text-xs inline-flex items-center gap-2"
                  >
                    <span>معاينة الكارت الحي</span>
                    <ArrowUpLeftIcon size={15} />
                  </a>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div className="p-4 rounded-2xl bg-[#272727] border border-white/10 flex flex-col justify-between gap-3">
                    <div>
                      <div className="text-xs font-semibold text-white mb-1">
                        1. رابط برمجة شريحة الـ NFC والـ QR
                      </div>
                      <p className="text-xs text-neutral-400 font-mono break-all" dir="ltr">
                        {origin}/q/{createdResult.code}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => copyText(`${origin}/q/${createdResult.code}`, 'res_nfc')}
                      className="min-h-[44px] py-2 px-3 bg-white text-neutral-950 font-semibold rounded-xl text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      {copiedKey === 'res_nfc' ? <CheckIcon size={14} /> : <CopyIcon size={14} />}
                      <span>نسخ رابط الـ NFC</span>
                    </button>
                  </div>

                  <div className="p-4 rounded-2xl bg-[#272727] border border-white/10 flex flex-col justify-between gap-3">
                    <div>
                      <div className="text-xs font-semibold text-white mb-1">
                        2. الرابط المباشر لصفحة العميل
                      </div>
                      <p className="text-xs text-neutral-400 font-mono break-all" dir="ltr">
                        {origin}/c/{createdResult.slug}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => copyText(`${origin}/c/${createdResult.slug}`, 'res_c')}
                      className="min-h-[44px] py-2 px-3 bg-neutral-800 hover:bg-neutral-700 text-white border border-white/10 font-semibold rounded-xl text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      {copiedKey === 'res_c' ? <CheckIcon size={14} /> : <CopyIcon size={14} />}
                      <span>نسخ رابط الصفحة</span>
                    </button>
                  </div>

                  <div className="p-4 rounded-2xl bg-[#272727] border border-white/10 flex flex-col justify-between gap-3">
                    <div>
                      <div className="text-xs font-semibold text-white mb-1">
                        3. رابط تسليم الملكية للعميل (واتساب)
                      </div>
                      <p className="text-xs text-neutral-400 font-mono break-all" dir="ltr">
                        {origin}/activate/{createdResult.code}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        copyText(`${origin}/activate/${createdResult.code}`, 'res_claim')
                      }
                      className="min-h-[44px] py-2 px-3 bg-emerald-500 text-neutral-950 font-semibold rounded-xl text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      {copiedKey === 'res_claim' ? <CheckIcon size={14} /> : <CopyIcon size={14} />}
                      <span>نسخ رابط تملك العميل</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            <div className="bg-white p-6 sm:p-8 rounded-3xl border border-neutral-200">
              <div className="mb-6 pb-4 border-b border-neutral-100">
                <h2 className="text-lg font-semibold text-neutral-950">
                  إنشاء وتجهيز كارت عميل فردي في خطوة واحدة
                </h2>
                <p className="text-xs text-neutral-500 mt-0.5">
                  يُنشئ الكارت مفعّلاً وجاهزاً للعمل فوراً، مع بقاء إمكانية استلام العميل لملكيته بحسابه الشخصي متى شاء.
                </p>
              </div>

              <form onSubmit={handleProvisionIndividual} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    اسم العميل الكامل *
                  </label>
                  <input
                    type="text"
                    name="full_name"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="الاسم الكامل للعميل"
                    className="w-full min-h-[46px] px-3.5 py-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    الرابط المخصص الاختياري (Slug)
                  </label>
                  <input
                    type="text"
                    name="custom_slug"
                    dir="ltr"
                    value={customSlug}
                    onChange={(e) => setCustomSlug(e.target.value)}
                    placeholder="client-name"
                    className="w-full min-h-[46px] px-3.5 py-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-sm font-mono text-left"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    المسمى الوظيفي
                  </label>
                  <input
                    type="text"
                    name="job_title"
                    value={jobTitle}
                    onChange={(e) => setJobTitle(e.target.value)}
                    placeholder="المسمى الوظيفي"
                    className="w-full min-h-[46px] px-3.5 py-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    الشركة / الجهة
                  </label>
                  <input
                    type="text"
                    name="company"
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    placeholder="اسم الشركة أو الجهة"
                    className="w-full min-h-[46px] px-3.5 py-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    رقم الموبايل الأول
                  </label>
                  <input
                    type="tel"
                    name="phone"
                    dir="ltr"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="010xxxxxxxx"
                    className="w-full min-h-[46px] px-3.5 py-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-sm font-mono text-left"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    رقم الموبايل الثاني (إضافي)
                  </label>
                  <input
                    type="tel"
                    name="phone2"
                    dir="ltr"
                    value={phone2}
                    onChange={(e) => setPhone2(e.target.value)}
                    placeholder="011xxxxxxxx"
                    className="w-full min-h-[46px] px-3.5 py-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-sm font-mono text-left"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    رقم واتساب
                  </label>
                  <input
                    type="tel"
                    name="whatsapp"
                    dir="ltr"
                    value={whatsapp}
                    onChange={(e) => setWhatsapp(e.target.value)}
                    placeholder="010xxxxxxxx"
                    className="w-full min-h-[46px] px-3.5 py-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-sm font-mono text-left"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    البريد الإلكتروني (اختياري)
                  </label>
                  <input
                    type="email"
                    name="email"
                    dir="ltr"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="client@email.com"
                    className="w-full min-h-[46px] px-3.5 py-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-sm font-mono text-left"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    رابط LinkedIn
                  </label>
                  <input
                    type="text"
                    name="linkedin"
                    dir="ltr"
                    value={linkedin}
                    onChange={(e) => setLinkedin(e.target.value)}
                    placeholder="https://www.linkedin.com/in/..."
                    className="w-full min-h-[46px] px-3.5 py-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-xs font-mono text-left"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    رابط Instagram
                  </label>
                  <input
                    type="text"
                    name="instagram"
                    dir="ltr"
                    value={instagram}
                    onChange={(e) => setInstagram(e.target.value)}
                    placeholder="https://www.instagram.com/..."
                    className="w-full min-h-[46px] px-3.5 py-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-xs font-mono text-left"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    رابط Facebook
                  </label>
                  <input
                    type="text"
                    name="facebook"
                    dir="ltr"
                    value={facebook}
                    onChange={(e) => setFacebook(e.target.value)}
                    placeholder="https://www.facebook.com/..."
                    className="w-full min-h-[46px] px-3.5 py-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-xs font-mono text-left"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    نبذة تعريفية
                  </label>
                  <input
                    type="text"
                    name="bio"
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    placeholder="نبذة مختصرة تظهر تحت الاسم..."
                    className="w-full min-h-[46px] px-3.5 py-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-sm"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-neutral-700 mb-1.5">
                    تصميم الواجهة
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {[
                      { id: 'obsidian', label: 'Obsidian أسود فخم' },
                      { id: 'titanium', label: 'Titanium معدني' },
                      { id: 'pearl', label: 'Pearl أبيض' },
                      { id: 'emerald', label: 'Emerald زمردي' },
                      { id: 'amber', label: 'Amber ذهبي' },
                    ].map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setSurfaceTheme(t.id as CardSurfaceTheme)}
                        className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-semibold border cursor-pointer ${
                          surfaceTheme === t.id
                            ? 'bg-[#181818] text-white border-[#181818]'
                            : 'bg-neutral-50 text-neutral-700 border-neutral-200'
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="sm:col-span-2 pt-2">
                  <button
                    type="submit"
                    disabled={isPending}
                    className="min-h-[50px] py-3 px-8 bg-[#181818] hover:bg-neutral-800 active:scale-[0.98] text-white font-semibold rounded-xl text-sm transition cursor-pointer"
                  >
                    {isPending ? 'جاري التجهيز...' : 'إنشاء وتفعيل الكارت واستخراج روابط الـ NFC'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* ================= TAB 5: BULK INVENTORY & ALL CARDS ================= */}
        {activeTab === 'inventory' && (
          <div className="flex flex-col gap-6">
            <div className="bg-white p-6 sm:p-8 rounded-3xl border border-neutral-200">
              <h2 className="text-lg font-semibold text-neutral-950 mb-4">
                توليد دفعة كروت خام للطباعة المسبقة (Bulk Generator)
              </h2>

              <form onSubmit={handleGenerateBatch} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    المنتج
                  </label>
                  <select
                    name="product"
                    value={bulkProduct}
                    onChange={(e) => setBulkProduct(e.target.value as CardProduct)}
                    className="w-full min-h-[44px] px-3.5 py-2 bg-neutral-50 border border-neutral-200 rounded-xl text-sm"
                  >
                    <option value="business">كارت أعمال (Business)</option>
                    <option value="review">تقييمات جوجل (Review)</option>
                    <option value="loyalty">ولاء مطاعم (Loyalty)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    اسم الدفعة
                  </label>
                  <input
                    type="text"
                    name="batch_name"
                    required
                    placeholder="Batch-01"
                    className="w-full min-h-[44px] px-3.5 py-2 bg-neutral-50 border border-neutral-200 rounded-xl text-sm font-mono"
                  />
                </div>

                {bulkProduct === 'loyalty' && (
                  <div>
                    <label className="block text-xs font-semibold text-neutral-700 mb-1">
                      ربط بنظام ولاء (اختياري)
                    </label>
                    <select
                      name="loyalty_slug"
                      className="w-full min-h-[44px] px-3.5 py-2 bg-neutral-50 border border-neutral-200 rounded-xl text-sm"
                    >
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
                    <label className="block text-xs font-semibold text-neutral-700 mb-1">
                      رابط التقييم (اختياري)
                    </label>
                    <input
                      type="url"
                      name="target_url"
                      dir="ltr"
                      placeholder="https://g.page/r/..."
                      className="w-full min-h-[44px] px-3.5 py-2 bg-neutral-50 border border-neutral-200 rounded-xl text-xs font-mono text-left"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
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
                    className="w-full min-h-[44px] px-3.5 py-2 bg-neutral-50 border border-neutral-200 rounded-xl text-sm font-mono text-left"
                  />
                </div>

                <div className="flex items-end">
                  <button
                    type="submit"
                    disabled={isPending}
                    className="w-full min-h-[44px] py-2.5 px-5 bg-[#181818] text-white font-semibold rounded-xl text-xs cursor-pointer"
                  >
                    توليد الدفعة
                  </button>
                </div>
              </form>
            </div>

            <div className="bg-white p-6 sm:p-8 rounded-3xl border border-neutral-200">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 mb-5">
                <h2 className="text-lg font-semibold text-neutral-950">
                  جدول الكروت ({filteredCards.length})
                </h2>

                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="بحث بالكود أو الاسم أو البريد..."
                    className="min-h-[44px] px-3.5 py-1.5 bg-neutral-50 border border-neutral-200 rounded-xl text-xs"
                  />
                  <select
                    value={productFilter}
                    onChange={(e) => setProductFilter(e.target.value as 'ALL' | CardProduct)}
                    className="min-h-[44px] px-3 py-1.5 bg-neutral-50 border border-neutral-200 rounded-xl text-xs font-semibold"
                  >
                    <option value="ALL">كل الأنواع</option>
                    <option value="business">كروت أعمال</option>
                    <option value="review">تقييمات جوجل</option>
                    <option value="loyalty">ولاء مطاعم</option>
                  </select>
                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value as 'ALL' | CardStatus)}
                    className="min-h-[44px] px-3 py-1.5 bg-neutral-50 border border-neutral-200 rounded-xl text-xs font-semibold"
                  >
                    <option value="ALL">كل الحالات</option>
                    <option value="unclaimed">غير مفعل</option>
                    <option value="active">نشط</option>
                    <option value="lost">مفقود</option>
                    <option value="suspended">موقوف</option>
                  </select>
                  <select
                    value={batchFilter}
                    onChange={(e) => setBatchFilter(e.target.value)}
                    className="min-h-[44px] px-3 py-1.5 bg-neutral-50 border border-neutral-200 rounded-xl text-xs font-mono"
                  >
                    <option value="ALL">كل الدفعات</option>
                    {batches.map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => handleExportCSV(filteredCards)}
                    className="min-h-[44px] px-4 py-1.5 bg-[#181818] text-white font-semibold rounded-xl text-xs cursor-pointer"
                  >
                    تصدير CSV للطباعة
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-right text-xs">
                  <thead>
                    <tr className="border-b border-neutral-200 text-neutral-500">
                      <th className="pb-3 pr-2">الكود</th>
                      <th className="pb-3 px-2">النوع</th>
                      <th className="pb-3 px-2">صاحب الكارت / الهدف</th>
                      <th className="pb-3 px-2">المسحات</th>
                      <th className="pb-3 px-2">الدفعة</th>
                      <th className="pb-3 px-2">الحالة</th>
                      <th className="pb-3 px-2">روابط وتحكم</th>
                      <th className="pb-3 pl-2 text-left">معاينة</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100">
                    {filteredCards.map((card) => (
                      <React.Fragment key={card.id}>
                        <tr>
                          <td className="py-3 pr-2 font-mono font-semibold text-neutral-950 text-sm">
                            {card.code}
                          </td>
                          <td className="py-3 px-2 font-semibold text-neutral-700">
                            {productLabelMap[card.product]}
                          </td>
                          <td className="py-3 px-2">
                            <div className="font-medium text-neutral-900">
                              {card.business_card?.full_name || card.target_url || 'غير مفعل'}
                            </div>
                            {card.owner_email && (
                              <div className="text-[11px] text-neutral-500 font-mono" dir="ltr">
                                {card.owner_email}
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-2 font-mono font-semibold text-neutral-800">
                            {card.scan_count || 0}
                          </td>
                          <td className="py-3 px-2 font-mono text-neutral-500">
                            {card.batch_name || '—'}
                          </td>
                          <td className="py-3 px-2">
                            <select
                              value={card.status}
                              onChange={(e) =>
                                handleStatusChange(card.id, e.target.value as CardStatus)
                              }
                              className="min-h-[38px] px-2.5 py-1 bg-neutral-50 border border-neutral-200 rounded-lg text-xs font-semibold"
                            >
                              <option value="unclaimed">غير مفعل</option>
                              <option value="active">نشط</option>
                              <option value="lost">مفقود</option>
                              <option value="suspended">موقوف</option>
                            </select>
                          </td>
                          <td className="py-3 px-2">
                            <div className="inline-flex flex-wrap items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  copyText(`${origin}/q/${card.code}`, `q_${card.id}`)
                                }
                                className="min-h-[36px] px-2.5 py-1 bg-neutral-100 hover:bg-neutral-200 rounded-lg font-medium cursor-pointer"
                              >
                                {copiedKey === `q_${card.id}` ? 'تم ✓' : 'رابط NFC'}
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  copyText(`${origin}/activate/${card.code}`, `act_${card.id}`)
                                }
                                className="min-h-[36px] px-2.5 py-1 bg-emerald-50 text-emerald-900 border border-emerald-200 rounded-lg font-medium cursor-pointer"
                              >
                                {copiedKey === `act_${card.id}` ? 'تم ✓' : 'رابط التفعيل'}
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setTransferCardId((prev) =>
                                    prev === card.id ? null : card.id
                                  );
                                  setTransferEmailDraft(card.owner_email || '');
                                }}
                                className="min-h-[36px] px-2.5 py-1 bg-white border border-neutral-200 hover:bg-neutral-100 rounded-lg font-medium cursor-pointer"
                              >
                                نقل ملكية
                              </button>
                            </div>
                          </td>
                          <td className="py-3 pl-2 text-left">
                            <a
                              href={`/q/${card.code}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="font-semibold text-neutral-900 hover:underline"
                            >
                              فتح ↗
                            </a>
                          </td>
                        </tr>
                        {transferCardId === card.id && (
                          <tr className="bg-neutral-50">
                            <td colSpan={8} className="p-3">
                              <form
                                onSubmit={(e) => handleTransferCardOwner(e, card.id)}
                                className="flex flex-col sm:flex-row sm:items-center gap-2"
                              >
                                <span className="text-xs font-semibold text-neutral-700 shrink-0">
                                  نقل ملكية الكارت ({card.code}) إلى بريد:
                                </span>
                                <input
                                  type="email"
                                  dir="ltr"
                                  required
                                  value={transferEmailDraft}
                                  onChange={(e) => setTransferEmailDraft(e.target.value)}
                                  placeholder="client@email.com"
                                  className="flex-1 min-h-[42px] px-3 py-1.5 bg-white border border-neutral-200 rounded-xl text-xs font-mono text-left"
                                />
                                <button
                                  type="submit"
                                  disabled={isPending}
                                  className="min-h-[42px] px-4 py-1.5 bg-[#181818] text-white font-semibold rounded-xl text-xs cursor-pointer"
                                >
                                  تأكيد النقل
                                </button>
                              </form>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
