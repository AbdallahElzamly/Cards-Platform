'use client';

import React, { useState, useTransition } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { CardProduct, CardStatus, CardSurfaceTheme, Company } from '@/types/smart-cards';
import {
  addCardsToCompanyFleetAction,
  AdminAuditLogEntry,
  AdminCardSummary,
  AdminLoyaltyProgramSummary,
  AdminPlatformStats,
  AdminSchemaReadiness,
  adminTransferCardOwnerAction,
  createCompanyAction,
  generateBatchAction,
  provisionIndividualClientCardAction,
  updateCardStatusAction,
  updateCompanyManagerEmailAction,
} from '@/app/actions/admin';
import { merchantSignOutAction } from '@/app/actions/auth';
import {
  AdminTab,
  parseAdminCardsSearchParams,
  resolveAdminTab,
  serializeAdminCardsSearchParams,
} from '@/lib/admin-cards-query';
import AdminLoyaltyPanel from '@/components/admin/AdminLoyaltyPanel';
import AdminCardsInventorySection from '@/components/admin/AdminCardsInventorySection';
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

interface AdminBatchDashboardProps {
  cards: AdminCardSummary[];
  trashedCards?: AdminCardSummary[];
  batches: string[];
  companies: Company[];
  loyaltyPrograms: AdminLoyaltyProgramSummary[];
  auditLogs?: AdminAuditLogEntry[];
  stats: AdminPlatformStats;
  schemaReady?: AdminSchemaReadiness;
  adminEmail: string;
  initialTab?: string;
}

function escapeCsvCell(raw: string): string {
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

export default function AdminBatchDashboard({
  cards,
  trashedCards = [],
  batches,
  companies,
  loyaltyPrograms,
  auditLogs = [],
  stats,
  schemaReady = { softDelete: true, auditLog: true },
  adminEmail,
  initialTab,
}: AdminBatchDashboardProps) {
  const router = useRouter();
  const pathname = usePathname() || '/admin';
  const searchParams = useSearchParams();

  const urlTabParam = searchParams.get('tab');
  const [localTab, setLocalTab] = useState<AdminTab>(() =>
    resolveAdminTab(urlTabParam || initialTab)
  );
  const activeTab = urlTabParam ? resolveAdminTab(urlTabParam) : localTab;

  const switchTab = (nextTab: AdminTab) => {
    setLocalTab(nextTab);
    const parsed = parseAdminCardsSearchParams(searchParams);
    const qs = serializeAdminCardsSearchParams({ ...parsed, tab: nextTab });
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };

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

  // Inline Drawers for Companies
  const [expandedFleetCompanyId, setExpandedFleetCompanyId] = useState<string | null>(null);
  const [addFleetQty, setAddFleetQty] = useState<number>(10);
  const [expandedEmailCompanyId, setExpandedEmailCompanyId] = useState<string | null>(null);
  const [companyEmailDraft, setCompanyEmailDraft] = useState('');

  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const origin =
    typeof window !== 'undefined'
      ? window.location.origin
      : process.env.NEXT_PUBLIC_APP_URL || 'https://cards-platform.abdallahelzamly2030.workers.dev';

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
        notify('success', 'تم تحديث حالة الكارت بنجاح.');
        router.refresh();
      }
    });
  };

  const handleTransferCardOwner = (e: React.FormEvent, cardId: string, recipientEmail: string) => {
    e.preventDefault();
    if (!recipientEmail.trim()) return;
    startTransition(async () => {
      const res = await adminTransferCardOwnerAction(cardId, recipientEmail);
      if (!res.success) {
        notify('error', res.error || 'تعذر نقل ملكية الكارت.');
      } else {
        notify('success', 'تم نقل ملكية الكارت إلى الحساب المحدد بنجاح.');
        router.refresh();
      }
    });
  };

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
      label: `الكروت والدفعات (${cards.length})`,
      icon: <CreditCardIcon size={15} />,
    },
  ];

  const productLabelMap: Record<CardProduct, string> = {
    business: 'كارت أعمال',
    review: 'تقييم جوجل',
    loyalty: 'ولاء مطاعم',
  };

  return (
    <div className="min-h-screen kuwi-ambient-bg text-white font-sans p-3.5 sm:p-6 lg:p-8" dir="rtl">
      <div className="max-w-7xl mx-auto flex flex-col gap-5 sm:gap-6">
        {/* Top Super Admin Header */}
        <header className="kuwi-admin-surface p-5 sm:p-6 rounded-3xl flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5 mb-2">
              <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#7C3AED] text-white text-xs font-bold">
                <span className="w-2 h-2 rounded-full bg-[#C8FF2E]" aria-hidden="true" />
                KUWI SUPER ADMIN
              </span>
              <span className="text-xs font-mono text-[#C8C8D6] truncate" dir="ltr">
                {adminEmail}
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-black text-white leading-snug">
              مركز القيادة الشامل للمنصة
            </h1>
            <p className="text-xs sm:text-sm text-[#C8C8D6] mt-1 leading-relaxed">
              تحكم كامل في أنظمة الولاء، بوابات الشركات وأساطيلها، كروت الأفراد، وإدارة المخزون وسلة المحذوفات.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2.5 shrink-0">
            {loyaltyPrograms[0] && (
              <Link
                href={`/dashboard/loyalty/${encodeURIComponent(loyaltyPrograms[0].slug)}`}
                className="min-h-[44px] px-4 py-2 kuwi-cta-lime rounded-xl text-xs inline-flex items-center justify-center gap-1.5"
              >
                <span>لوحة الولاء</span>
                <ArrowUpLeftIcon size={14} />
              </Link>
            )}

            <Link
              href="/dashboard?view=personal"
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#1B1B26] hover:bg-[#232332] border border-white/15 text-white font-bold text-xs inline-flex items-center justify-center gap-1.5 transition"
            >
              <span>بطاقتي الشخصية</span>
              <ArrowUpLeftIcon size={14} />
            </Link>

            <form action={merchantSignOutAction} className="col-span-2 sm:col-span-1">
              <button
                type="submit"
                className="w-full min-h-[44px] px-4 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/35 text-rose-200 font-bold text-xs transition cursor-pointer"
              >
                تسجيل الخروج
              </button>
            </form>
          </div>
        </header>

        {successMsg && (
          <div
            role="status"
            className="p-4 rounded-2xl bg-[#C8FF2E]/15 border border-[#C8FF2E]/45 text-[#C8FF2E] text-xs font-bold text-center"
          >
            {successMsg}
          </div>
        )}

        {errorMsg && (
          <div
            role="alert"
            className="p-4 rounded-2xl bg-rose-500/15 border border-rose-500/45 text-rose-200 text-xs font-bold text-center"
          >
            {errorMsg}
          </div>
        )}

        {/* Top 5-Pillar Navigation Tabs */}
        <nav
          aria-label="أقسام الإدارة العليا"
          className="flex flex-wrap gap-1.5 kuwi-admin-surface p-1.5 rounded-2xl w-full lg:w-fit"
        >
          {navTabs.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => switchTab(tab.id)}
                className={`min-h-[44px] px-3.5 sm:px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition cursor-pointer ${
                  isActive
                    ? 'bg-[#7C3AED] text-white border border-[#C8FF2E]/50'
                    : 'text-[#C8C8D6] hover:bg-white/5 hover:text-white'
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
            {/* 4 Top Platform KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="kuwi-admin-surface p-5 rounded-3xl">
                <div className="text-xs font-semibold text-[#C8C8D6] mb-1">أنظمة الولاء</div>
                <div className="text-3xl font-black font-mono text-white">
                  {stats.totalLoyaltyPrograms}
                </div>
                <div className="text-xs text-[#9A9AB0] mt-1.5">
                  {stats.activeLoyaltyPrograms} نشط • {stats.totalLoyaltyMembers} عضو •{' '}
                  {stats.totalLoyaltyVisits} زيارة
                </div>
              </div>

              <div className="kuwi-admin-surface p-5 rounded-3xl">
                <div className="text-xs font-semibold text-[#C8C8D6] mb-1">الشركات والأسطول</div>
                <div className="text-3xl font-black font-mono text-white">
                  {stats.totalCompanies}
                </div>
                <div className="text-xs text-[#9A9AB0] mt-1.5">
                  {stats.totalFleetCards} كارت موظفين نشط
                </div>
              </div>

              <div className="kuwi-admin-surface p-5 rounded-3xl">
                <div className="text-xs font-semibold text-[#C8C8D6] mb-1">
                  الكروت النشطة (الأفراد والتقييمات والولاء)
                </div>
                <div className="text-3xl font-black font-mono text-[#C8FF2E]">
                  {stats.totalCards}
                </div>
                <div className="text-xs text-[#9A9AB0] mt-1.5">
                  {stats.totalIndividualCards} فردي • {stats.totalReviewCards} تقييم •{' '}
                  {stats.totalLoyaltyCards} ولاء
                </div>
              </div>

              <div className="kuwi-admin-surface p-5 rounded-3xl border-[#7C3AED]/45">
                <div className="text-xs font-semibold text-[#C8C8D6] mb-1">التفاعل والعملاء</div>
                <div className="text-3xl font-black font-mono text-[#C8FF2E]">
                  {stats.totalScans}
                </div>
                <div className="text-xs text-[#9A9AB0] mt-1.5">
                  مسحة NFC/QR • {stats.totalLeads} عميل محتمل (Leads)
                </div>
              </div>
            </div>

            {/* Quick Launch Command Strip */}
            <div className="kuwi-admin-surface p-5 sm:p-6 rounded-3xl">
              <h2 className="text-sm font-black text-white mb-3">
                إنشاء وإدارة سريعة لجميع الأنظمة
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <button
                  type="button"
                  onClick={() => switchTab('loyalty')}
                  className="min-h-[48px] px-4 py-3 kuwi-cta-lime rounded-2xl text-xs flex items-center justify-between cursor-pointer"
                >
                  <span>+ توليد نظام ولاء جديد</span>
                  <ArrowUpLeftIcon size={15} />
                </button>
                <button
                  type="button"
                  onClick={() => switchTab('companies')}
                  className="min-h-[48px] px-4 py-3 rounded-2xl bg-[#1B1B26] hover:bg-[#232332] border border-white/15 text-white font-bold text-xs flex items-center justify-between transition cursor-pointer"
                >
                  <span>+ إنشاء بوابة شركة وأسطول</span>
                  <ArrowUpLeftIcon size={15} className="text-[#C8FF2E]" />
                </button>
                <button
                  type="button"
                  onClick={() => switchTab('individuals')}
                  className="min-h-[48px] px-4 py-3 rounded-2xl bg-[#1B1B26] hover:bg-[#232332] border border-white/15 text-white font-bold text-xs flex items-center justify-between transition cursor-pointer"
                >
                  <span>+ تجهيز كارت عميل فردي</span>
                  <ArrowUpLeftIcon size={15} className="text-[#C8FF2E]" />
                </button>
                <button
                  type="button"
                  onClick={() => switchTab('inventory')}
                  className="min-h-[48px] px-4 py-3 kuwi-cta-violet rounded-2xl text-xs flex items-center justify-between cursor-pointer"
                >
                  <span>+ إدارة الكروت وسلة المحذوفات</span>
                  <ArrowUpLeftIcon size={15} />
                </button>
              </div>
            </div>

            {/* 3-Column Live Platform Snapshots */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              {/* Snapshot 1: Loyalty Systems */}
              <div className="kuwi-admin-surface p-5 sm:p-6 rounded-3xl flex flex-col justify-between gap-4">
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-base font-black text-white">
                      أنظمة الولاء ({loyaltyPrograms.length})
                    </h3>
                    <button
                      type="button"
                      onClick={() => switchTab('loyalty')}
                      className="min-h-[44px] px-2 text-xs font-bold text-[#C8FF2E] hover:underline cursor-pointer"
                    >
                      عرض الكل
                    </button>
                  </div>

                  {loyaltyPrograms.length === 0 ? (
                    <p className="text-xs text-[#9A9AB0] py-6 text-center">
                      لا توجد أنظمة ولاء بعد.
                    </p>
                  ) : (
                    <div className="flex flex-col gap-2.5">
                      {loyaltyPrograms.slice(0, 4).map((p) => (
                        <div
                          key={p.id}
                          className="p-3 rounded-2xl bg-[#0B0B0F] border border-white/10 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-white truncate">
                              {p.business_name}
                            </div>
                            <div className="text-[11px] text-[#9A9AB0] font-mono truncate" dir="ltr">
                              /l/{p.slug} • {p.members_count} عضو
                            </div>
                          </div>
                          <Link
                            href={`/dashboard/loyalty/${encodeURIComponent(p.slug)}`}
                            className="min-h-[40px] px-3 py-1.5 kuwi-cta-violet rounded-xl text-[11px] shrink-0 inline-flex items-center"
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
                  onClick={() => switchTab('loyalty')}
                  className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-[#1B1B26] hover:bg-[#232332] border border-white/15 text-white font-bold text-xs cursor-pointer"
                >
                  توليد أو إدارة أنظمة الولاء
                </button>
              </div>

              {/* Snapshot 2: Companies & Fleet */}
              <div className="kuwi-admin-surface p-5 sm:p-6 rounded-3xl flex flex-col justify-between gap-4">
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-base font-black text-white">
                      الشركات والأسطول ({companies.length})
                    </h3>
                    <button
                      type="button"
                      onClick={() => switchTab('companies')}
                      className="min-h-[44px] px-2 text-xs font-bold text-[#C8FF2E] hover:underline cursor-pointer"
                    >
                      عرض الكل
                    </button>
                  </div>

                  {companies.length === 0 ? (
                    <p className="text-xs text-[#9A9AB0] py-6 text-center">
                      لا توجد شركات مسجلة بعد.
                    </p>
                  ) : (
                    <div className="flex flex-col gap-2.5">
                      {companies.slice(0, 4).map((co) => {
                        const coCount = cards.filter((c) => c.batch_name === co.batch_name).length;
                        return (
                          <div
                            key={co.id}
                            className="p-3 rounded-2xl bg-[#0B0B0F] border border-white/10 flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-white truncate">
                                {co.name}
                              </div>
                              <div className="text-[11px] text-[#9A9AB0] font-mono truncate">
                                {coCount} كارت • {co.contact_email || 'بدون بريد'}
                              </div>
                            </div>
                            <a
                              href={`/org/${co.slug}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="min-h-[40px] px-3 py-1.5 kuwi-cta-violet rounded-xl text-[11px] shrink-0 inline-flex items-center"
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
                  onClick={() => switchTab('companies')}
                  className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-[#1B1B26] hover:bg-[#232332] border border-white/15 text-white font-bold text-xs cursor-pointer"
                >
                  إدارة الشركات والأسطول
                </button>
              </div>

              {/* Snapshot 3: Recent Individual & Review Cards */}
              <div className="kuwi-admin-surface p-5 sm:p-6 rounded-3xl flex flex-col justify-between gap-4">
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-base font-black text-white">
                      أحدث الكروت ({cards.length})
                    </h3>
                    <button
                      type="button"
                      onClick={() => switchTab('inventory')}
                      className="min-h-[44px] px-2 text-xs font-bold text-[#C8FF2E] hover:underline cursor-pointer"
                    >
                      عرض الجدول
                    </button>
                  </div>

                  {cards.length === 0 ? (
                    <p className="text-xs text-[#9A9AB0] py-6 text-center">
                      لا توجد كروت مسجلة بعد.
                    </p>
                  ) : (
                    <div className="flex flex-col gap-2.5">
                      {cards.slice(0, 4).map((c) => (
                        <div
                          key={c.id}
                          className="p-3 rounded-2xl bg-[#0B0B0F] border border-white/10 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-white truncate">
                              {c.business_card?.full_name || productLabelMap[c.product]}
                            </div>
                            <div className="text-[11px] text-[#9A9AB0] font-mono truncate">
                              [{c.code}] • {c.scan_count || 0} مسحة • {c.status}
                            </div>
                          </div>
                          <a
                            href={`/q/${c.code}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="min-h-[40px] px-3 py-1.5 rounded-xl bg-[#1B1B26] border border-white/15 text-[#C8FF2E] text-[11px] font-bold shrink-0 inline-flex items-center"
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
                  onClick={() => switchTab('individuals')}
                  className="w-full min-h-[44px] py-2.5 px-4 kuwi-cta-lime rounded-xl text-xs cursor-pointer"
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
            <div className="kuwi-admin-surface p-5 sm:p-7 rounded-3xl">
              <h2 className="text-lg font-black text-white mb-1">
                تجهيز باقة شركة كاملة + توليد كروت الموظفين دفعة واحدة
              </h2>
              <p className="text-xs text-[#C8C8D6] mb-5 leading-relaxed">
                عند كتابة بريد مسؤول الشركة، سيتمكن أيضاً من الدخول للوحة التحكم ببريده وإدارة كامل أسطول شركته ذاتياً.
              </p>

              <form onSubmit={handleCreateCompany} className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#C8C8D6] mb-1.5">
                    اسم الشركة *
                  </label>
                  <input
                    type="text"
                    name="name"
                    required
                    placeholder="مثال: شركة الأفق للهندسة"
                    className="w-full min-h-[46px] px-3.5 py-2.5 text-sm kuwi-input"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#C8C8D6] mb-1.5">
                    بريد مدير الموارد البشرية / المسؤول
                  </label>
                  <input
                    type="email"
                    name="contact_email"
                    dir="ltr"
                    placeholder="hr@company.com"
                    className="w-full min-h-[46px] px-3.5 py-2.5 text-sm font-mono text-left kuwi-input"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#C8C8D6] mb-1.5">
                    عدد كروت الأسطول المطلوب توليدها فوراً
                  </label>
                  <input
                    type="number"
                    name="fleet_quantity"
                    dir="ltr"
                    min={0}
                    max={500}
                    defaultValue={15}
                    className="w-full min-h-[46px] px-3.5 py-2.5 text-sm font-mono text-left kuwi-input"
                  />
                </div>

                <div className="sm:col-span-3 pt-1">
                  <button
                    type="submit"
                    disabled={isPending}
                    className="min-h-[48px] py-3 px-8 kuwi-cta-lime rounded-2xl text-xs sm:text-sm transition cursor-pointer disabled:opacity-60"
                  >
                    {isPending ? 'جاري التجهيز...' : 'إنشاء بوابة الشركة وتوليد أسطول الكروت'}
                  </button>
                </div>
              </form>
            </div>

            {/* Companies List */}
            <div className="kuwi-admin-surface p-5 sm:p-7 rounded-3xl">
              <h2 className="text-lg font-black text-white mb-4">
                الشركات المفعّلة ({companies.length})
              </h2>

              {companies.length === 0 ? (
                <p className="text-xs text-[#9A9AB0] text-center py-8">
                  لا توجد شركات مسجلة بعد.
                </p>
              ) : (
                <div className="flex flex-col gap-3">
                  {companies.map((co) => {
                    const coCards = cards.filter((c) => c.batch_name === co.batch_name);
                    return (
                      <div
                        key={co.id}
                        className="p-4 sm:p-5 rounded-2xl border border-white/10 bg-[#0B0B0F] flex flex-col gap-3"
                      >
                        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                          <div className="min-w-0">
                            <h3 className="text-base font-black text-white truncate">{co.name}</h3>
                            <div className="flex flex-wrap items-center gap-2 mt-1 text-xs text-[#9A9AB0]">
                              <span className="font-mono text-[#C8C8D6]" dir="ltr">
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
                              className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#1B1B26] border border-white/15 text-white font-bold text-xs cursor-pointer"
                            >
                              {copiedKey === co.slug ? 'تم النسخ ✓' : 'نسخ رابط البوابة'}
                            </button>
                            <a
                              href={`/org/${co.slug}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="min-h-[44px] px-3.5 py-2 kuwi-cta-lime rounded-xl text-xs inline-flex items-center"
                            >
                              فتح البوابة ↗
                            </a>
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedFleetCompanyId((prev) => (prev === co.id ? null : co.id))
                              }
                              className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#1B1B26] border border-white/15 text-white font-bold text-xs cursor-pointer"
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
                              className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#1B1B26] border border-white/15 text-[#C8C8D6] hover:text-white font-bold text-xs cursor-pointer"
                            >
                              تعديل بريد المسؤول
                            </button>
                            <button
                              type="button"
                              onClick={() => handleExportCSV(coCards, `company-${co.slug}`)}
                              className="min-h-[44px] px-4 py-2 kuwi-cta-violet rounded-xl text-xs cursor-pointer"
                            >
                              تصدير CSV ({coCards.length})
                            </button>
                          </div>
                        </div>

                        {expandedFleetCompanyId === co.id && (
                          <form
                            onSubmit={(e) => handleAddFleetCards(e, co.id)}
                            className="p-3.5 bg-[#13131A] rounded-xl border border-white/10 flex flex-col sm:flex-row sm:items-center gap-2"
                          >
                            <label className="text-xs font-semibold text-[#C8C8D6]">
                              عدد الكروت الإضافية (1 - 200):
                            </label>
                            <input
                              type="number"
                              dir="ltr"
                              min={1}
                              max={200}
                              value={addFleetQty}
                              onChange={(e) => setAddFleetQty(Number(e.target.value) || 1)}
                              className="w-28 min-h-[46px] px-3 py-2 text-xs font-mono text-center kuwi-input"
                            />
                            <button
                              type="submit"
                              disabled={isPending}
                              className="min-h-[46px] px-4 py-2 kuwi-cta-lime rounded-xl text-xs cursor-pointer"
                            >
                              توليد وإضافة للأسطول
                            </button>
                          </form>
                        )}

                        {expandedEmailCompanyId === co.id && (
                          <form
                            onSubmit={(e) => handleUpdateCompanyEmail(e, co.id)}
                            className="p-3.5 bg-[#13131A] rounded-xl border border-white/10 flex flex-col sm:flex-row gap-2"
                          >
                            <input
                              type="email"
                              dir="ltr"
                              value={companyEmailDraft}
                              onChange={(e) => setCompanyEmailDraft(e.target.value)}
                              placeholder="manager@company.com"
                              className="flex-1 min-h-[46px] px-3 py-2 text-xs font-mono text-left kuwi-input"
                            />
                            <button
                              type="submit"
                              disabled={isPending}
                              className="min-h-[46px] px-4 py-2 kuwi-cta-violet rounded-xl text-xs cursor-pointer"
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
              <div className="kuwi-admin-surface border-[#C8FF2E]/45 p-5 sm:p-7 rounded-3xl flex flex-col gap-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <span className="inline-block px-3 py-1 rounded-full bg-[#C8FF2E]/15 border border-[#C8FF2E]/35 text-[#C8FF2E] text-xs font-bold mb-2">
                      الكارت جاهز للتسليم والبرمجة الآن
                    </span>
                    <h2 className="text-xl font-black text-white">
                      كود الشريحة: <span className="font-mono text-[#C8FF2E]">{createdResult.code}</span>
                    </h2>
                  </div>
                  <a
                    href={`/c/${createdResult.slug}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[44px] px-5 py-2.5 kuwi-cta-lime rounded-xl text-xs inline-flex items-center justify-center gap-2"
                  >
                    <span>معاينة الكارت الحي</span>
                    <ArrowUpLeftIcon size={15} />
                  </a>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div className="p-4 rounded-2xl bg-[#0B0B0F] border border-white/10 flex flex-col justify-between gap-3">
                    <div>
                      <div className="text-xs font-bold text-white mb-1">
                        1. رابط برمجة شريحة الـ NFC والـ QR
                      </div>
                      <p className="text-xs text-[#9A9AB0] font-mono break-all" dir="ltr">
                        {origin}/q/{createdResult.code}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => copyText(`${origin}/q/${createdResult.code}`, 'res_nfc')}
                      className="min-h-[44px] py-2 px-3 kuwi-cta-lime rounded-xl text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      {copiedKey === 'res_nfc' ? <CheckIcon size={14} /> : <CopyIcon size={14} />}
                      <span>نسخ رابط الـ NFC</span>
                    </button>
                  </div>

                  <div className="p-4 rounded-2xl bg-[#0B0B0F] border border-white/10 flex flex-col justify-between gap-3">
                    <div>
                      <div className="text-xs font-bold text-white mb-1">
                        2. الرابط المباشر لصفحة العميل
                      </div>
                      <p className="text-xs text-[#9A9AB0] font-mono break-all" dir="ltr">
                        {origin}/c/{createdResult.slug}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => copyText(`${origin}/c/${createdResult.slug}`, 'res_c')}
                      className="min-h-[44px] py-2 px-3 rounded-xl bg-[#1B1B26] border border-white/15 text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      {copiedKey === 'res_c' ? <CheckIcon size={14} className="text-[#C8FF2E]" /> : <CopyIcon size={14} />}
                      <span>نسخ رابط الصفحة</span>
                    </button>
                  </div>

                  <div className="p-4 rounded-2xl bg-[#0B0B0F] border border-white/10 flex flex-col justify-between gap-3">
                    <div>
                      <div className="text-xs font-bold text-white mb-1">
                        3. رابط تسليم الملكية للعميل (واتساب)
                      </div>
                      <p className="text-xs text-[#9A9AB0] font-mono break-all" dir="ltr">
                        {origin}/activate/{createdResult.code}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        copyText(`${origin}/activate/${createdResult.code}`, 'res_claim')
                      }
                      className="min-h-[44px] py-2 px-3 kuwi-cta-violet rounded-xl text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      {copiedKey === 'res_claim' ? <CheckIcon size={14} /> : <CopyIcon size={14} />}
                      <span>نسخ رابط تملك العميل</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            <div className="kuwi-admin-surface p-5 sm:p-7 rounded-3xl">
              <div className="mb-6 pb-4 border-b border-white/10">
                <h2 className="text-lg font-black text-white">
                  إنشاء وتجهيز كارت عميل فردي في خطوة واحدة
                </h2>
                <p className="text-xs text-[#C8C8D6] mt-0.5 leading-relaxed">
                  يُنشئ الكارت مفعّلاً وجاهزاً للعمل فوراً، مع بقاء إمكانية استلام العميل لملكيته بحسابه الشخصي متى شاء.
                </p>
              </div>

              <form onSubmit={handleProvisionIndividual} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#C8C8D6] mb-1.5">
                    اسم العميل الكامل *
                  </label>
                  <input
                    type="text"
                    name="full_name"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="الاسم الكامل للعميل"
                    className="w-full min-h-[46px] px-3.5 py-2.5 text-sm kuwi-input"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#C8C8D6] mb-1.5">
                    الرابط المخصص الاختياري (Slug)
                  </label>
                  <input
                    type="text"
                    name="custom_slug"
                    dir="ltr"
                    value={customSlug}
                    onChange={(e) => setCustomSlug(e.target.value)}
                    placeholder="client-name"
                    className="w-full min-h-[46px] px-3.5 py-2.5 text-sm font-mono text-left kuwi-input"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#C8C8D6] mb-1.5">
                    المسمى الوظيفي
                  </label>
                  <input
                    type="text"
                    name="job_title"
                    value={jobTitle}
                    onChange={(e) => setJobTitle(e.target.value)}
                    placeholder="المسمى الوظيفي"
                    className="w-full min-h-[46px] px-3.5 py-2.5 text-sm kuwi-input"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#C8C8D6] mb-1.5">
                    الشركة / الجهة
                  </label>
                  <input
                    type="text"
                    name="company"
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    placeholder="اسم الشركة أو الجهة"
                    className="w-full min-h-[46px] px-3.5 py-2.5 text-sm kuwi-input"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#C8C8D6] mb-1.5">
                    رقم الموبايل الأول
                  </label>
                  <input
                    type="tel"
                    name="phone"
                    dir="ltr"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="010xxxxxxxx"
                    className="w-full min-h-[46px] px-3.5 py-2.5 text-sm font-mono text-left kuwi-input"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#C8C8D6] mb-1.5">
                    رقم الموبايل الثاني (إضافي)
                  </label>
                  <input
                    type="tel"
                    name="phone2"
                    dir="ltr"
                    value={phone2}
                    onChange={(e) => setPhone2(e.target.value)}
                    placeholder="011xxxxxxxx"
                    className="w-full min-h-[46px] px-3.5 py-2.5 text-sm font-mono text-left kuwi-input"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#C8C8D6] mb-1.5">
                    رقم واتساب
                  </label>
                  <input
                    type="tel"
                    name="whatsapp"
                    dir="ltr"
                    value={whatsapp}
                    onChange={(e) => setWhatsapp(e.target.value)}
                    placeholder="010xxxxxxxx"
                    className="w-full min-h-[46px] px-3.5 py-2.5 text-sm font-mono text-left kuwi-input"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#C8C8D6] mb-1.5">
                    البريد الإلكتروني (اختياري)
                  </label>
                  <input
                    type="email"
                    name="email"
                    dir="ltr"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="client@email.com"
                    className="w-full min-h-[46px] px-3.5 py-2.5 text-sm font-mono text-left kuwi-input"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#C8C8D6] mb-1.5">
                    رابط LinkedIn
                  </label>
                  <input
                    type="text"
                    name="linkedin"
                    dir="ltr"
                    value={linkedin}
                    onChange={(e) => setLinkedin(e.target.value)}
                    placeholder="https://www.linkedin.com/in/..."
                    className="w-full min-h-[46px] px-3.5 py-2.5 text-xs font-mono text-left kuwi-input"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#C8C8D6] mb-1.5">
                    رابط Instagram
                  </label>
                  <input
                    type="text"
                    name="instagram"
                    dir="ltr"
                    value={instagram}
                    onChange={(e) => setInstagram(e.target.value)}
                    placeholder="https://www.instagram.com/..."
                    className="w-full min-h-[46px] px-3.5 py-2.5 text-xs font-mono text-left kuwi-input"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#C8C8D6] mb-1.5">
                    رابط Facebook
                  </label>
                  <input
                    type="text"
                    name="facebook"
                    dir="ltr"
                    value={facebook}
                    onChange={(e) => setFacebook(e.target.value)}
                    placeholder="https://www.facebook.com/..."
                    className="w-full min-h-[46px] px-3.5 py-2.5 text-xs font-mono text-left kuwi-input"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#C8C8D6] mb-1.5">
                    نبذة تعريفية
                  </label>
                  <input
                    type="text"
                    name="bio"
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    placeholder="نبذة مختصرة تظهر تحت الاسم..."
                    className="w-full min-h-[46px] px-3.5 py-2.5 text-sm kuwi-input"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#C8C8D6] mb-2">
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
                        className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-bold border cursor-pointer transition ${
                          surfaceTheme === t.id
                            ? 'bg-[#7C3AED] text-white border-[#C8FF2E]/60'
                            : 'bg-[#0B0B0F] text-[#C8C8D6] border-white/15 hover:text-white'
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
                    className="min-h-[50px] py-3 px-8 kuwi-cta-lime rounded-2xl text-sm transition cursor-pointer disabled:opacity-60"
                  >
                    {isPending ? 'جاري التجهيز...' : 'إنشاء وتفعيل الكارت واستخراج روابط الـ NFC'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* ================= TAB 5: BULK INVENTORY, SORTING, PAGINATION & TRASH ================= */}
        {activeTab === 'inventory' && (
          <AdminCardsInventorySection
            activeCards={cards}
            trashedCards={trashedCards}
            batches={batches}
            loyaltyPrograms={loyaltyPrograms}
            auditLogs={auditLogs}
            schemaReady={schemaReady}
            origin={origin}
            copiedKey={copiedKey}
            isParentPending={isPending}
            onCopy={copyText}
            onNotify={notify}
            onExportCSV={handleExportCSV}
            onGenerateBatch={handleGenerateBatch}
            onStatusChange={handleStatusChange}
            onTransferCardOwner={handleTransferCardOwner}
          />
        )}
      </div>
    </div>
  );
}
