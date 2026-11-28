'use client';

import React, { useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  MerchantDashboardData,
  resetLoyaltyDemoAction,
  rotateDailyPinAction,
  updateLoyaltyProgramSettings,
} from '@/app/actions/loyalty-merchant';
import { merchantSignOutAction } from '@/app/actions/auth';
import { parseRewardTermsAndMenu } from '@/lib/loyalty-menu';
import { getKuwiOrderHref } from '@/lib/brand-config';
import {
  GlossyBarChart,
  GlossyDonutChart,
  GlossyLineChart,
} from '@/components/charts/GlossyCharts';
import {
  ArrowUpLeftIcon,
  ChartIcon,
  CheckIcon,
  CopyIcon,
  EditIcon,
  GiftIcon,
  LockIcon,
  PhoneIcon,
  RefreshIcon,
  StoreIcon,
  UsersIcon,
  WhatsAppIcon,
} from '@/components/ui/Icons';

interface MerchantLoyaltyDashboardProps {
  initialData: MerchantDashboardData;
}

type MerchantTab = 'overview' | 'cashier' | 'settings' | 'customers';

export default function MerchantLoyaltyDashboard({
  initialData,
}: MerchantLoyaltyDashboardProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<MerchantTab>('overview');
  const [program, setProgram] = useState(initialData.program);
  const [metrics, setMetrics] = useState(initialData.metrics);
  const [analytics, setAnalytics] = useState(initialData.analytics);
  const [recentActivity, setRecentActivity] = useState(initialData.recentActivity);

  const [currentPin, setCurrentPin] = useState<string>(
    initialData.program.daily_pin_display || '1234'
  );
  const [pinRotatedAt, setPinRotatedAt] = useState<string>(
    initialData.program.pin_rotated_at
  );
  const [tableInput, setTableInput] = useState<string>('1');
  const [copiedType, setCopiedType] = useState<'direct' | 'gateway' | null>(null);
  const [confirmDemoReset, setConfirmDemoReset] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const isSuperAdmin = initialData.isSuperAdmin;
  const parsedReward = parseRewardTermsAndMenu(program.reward_terms, program.menu_url);
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const tableSuffix = tableInput.trim() ? `?t=${encodeURIComponent(tableInput.trim())}` : '';
  const directNfcUrl = `${origin}/l/${program.slug}${tableSuffix}`;
  const dynamicGatewayUrl = `${origin}/q/${program.slug}${tableSuffix}`;
  const spacedPin = currentPin.split('').join(' ');

  const handleRotatePin = () => {
    setErrorMsg(null);
    setSuccessMsg(null);
    startTransition(async () => {
      const res = await rotateDailyPinAction(program.id);
      if (!res.success || !res.newPin) {
        setErrorMsg(res.error || 'تعذر تغيير كود الكاشير.');
      } else {
        setCurrentPin(res.newPin);
        if (res.rotatedAt) setPinRotatedAt(res.rotatedAt);
        setSuccessMsg('تم توليد كود كاشير جديد فوراً وإلغاء الكود القديم ✓');
      }
    });
  };

  const handleCopy = async (text: string, type: 'direct' | 'gateway') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedType(type);
      setTimeout(() => setCopiedType(null), 2000);
    } catch {
      setErrorMsg('تعذر النسخ التلقائي، يمكنك نسخ الرابط يدوياً.');
    }
  };

  const handleUpdateSettings = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const formData = new FormData(e.currentTarget);
    formData.set('program_id', program.id);

    startTransition(async () => {
      const res = await updateLoyaltyProgramSettings(formData);
      if (!res.success) {
        setErrorMsg(res.error || 'فشل حفظ الإعدادات.');
      } else {
        if (res.updatedProgram) setProgram(res.updatedProgram);
        setSuccessMsg('تم حفظ إعدادات المطعم والمنيو بنجاح ✓');
        router.refresh();
      }
    });
  };

  const handleConfirmResetDemo = () => {
    setErrorMsg(null);
    setSuccessMsg(null);
    startTransition(async () => {
      const res = await resetLoyaltyDemoAction(program.id);
      if (!res.success) {
        setErrorMsg(res.error || 'تعذر تصفير الديمو.');
        setConfirmDemoReset(false);
        return;
      }

      try {
        if (typeof window !== 'undefined') {
          window.localStorage.removeItem(`kuwi_loyalty_member_${program.slug}`);
        }
      } catch {
        // ignore
      }

      // Immediately reflect clean 0 state in UI
      setMetrics({
        todayVisits: 0,
        totalMembers: 0,
        nearRewardMembers: 0,
        redeemedVouchers: 0,
        activeVouchers: 0,
      });
      setRecentActivity([]);
      setAnalytics((prev) => ({
        ...prev,
        visits7d: prev.visits7d.map((p) => ({ ...p, count: 0 })),
        visits30d: prev.visits30d.map((p) => ({ ...p, count: 0 })),
        visitsWoW: null,
        stampsAndMeals: prev.stampsAndMeals.map((s) => ({ ...s, count: 0 })),
        stampsWoW: null,
        memberStages: prev.memberStages.map((m) => ({ ...m, count: 0 })),
        membersWoW: null,
      }));
      setConfirmDemoReset(false);
      setSuccessMsg('تم تصفير الديمو بالكامل — كل العدادات والأعضاء والأختام رجعت لصفر عشان تبدأ العرض لايف!');
      router.refresh();
    });
  };

  const tabs: Array<{ id: MerchantTab; label: string; icon: React.ReactNode }> = [
    { id: 'overview', label: 'الإحصائيات', icon: <ChartIcon size={17} /> },
    { id: 'cashier', label: 'كود الكاشير', icon: <LockIcon size={17} /> },
    { id: 'settings', label: 'إعدادات المطعم', icon: <EditIcon size={17} /> },
    { id: 'customers', label: 'العملاء', icon: <UsersIcon size={17} /> },
  ];

  return (
    <div className="min-h-screen kuwi-ambient-bg text-white p-3.5 sm:p-6 lg:p-8 pb-24 lg:pb-10 font-sans" dir="rtl">
      <div className="max-w-6xl mx-auto flex flex-col gap-5">
        {/* Super Admin Multi-Program Bar */}
        {(isSuperAdmin || initialData.allPrograms.length > 1) && (
          <div className="kuwi-glass px-4 py-3 sm:px-5 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-[#7C3AED]/25 text-[#C8FF2E]">
                {isSuperAdmin ? 'تحكم المشرف في أنظمة الولاء' : 'فروعك'}
              </span>
              <select
                id="loyalty-program-switcher"
                value={program.slug}
                onChange={(e) => {
                  const targetSlug = e.target.value;
                  if (targetSlug) {
                    router.push(`/dashboard/loyalty/${encodeURIComponent(targetSlug)}`);
                  }
                }}
                className="min-h-[44px] px-3 py-2 text-xs font-bold kuwi-input cursor-pointer"
              >
                {initialData.allPrograms.map((p) => (
                  <option key={p.id} value={p.slug} className="bg-[#13131A] text-white">
                    {p.business_name} ({p.slug}) {!p.is_active ? '— متوقف' : ''}
                  </option>
                ))}
              </select>
            </div>

            {isSuperAdmin && (
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href="/admin?tab=loyalty"
                  className="min-h-[44px] px-3.5 py-2 kuwi-cta-lime rounded-xl text-xs inline-flex items-center gap-1.5"
                >
                  <span>+ نظام ولاء جديد</span>
                </Link>
                <Link
                  href="/admin"
                  className="min-h-[44px] px-3.5 py-2 kuwi-glass-interactive rounded-xl text-xs font-bold text-white inline-flex items-center gap-1.5"
                >
                  <span>مركز التحكم الشامل</span>
                  <ArrowUpLeftIcon size={14} />
                </Link>
              </div>
            )}
          </div>
        )}

        {/* Top Header */}
        <header className="kuwi-glass p-5 sm:p-6 rounded-3xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-[#7C3AED]/25 border border-[#C8FF2E]/40 text-[#C8FF2E] flex items-center justify-center shrink-0">
              <StoreIcon size={22} />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-black text-white">
                  {program.business_name}
                </h1>
                <span
                  className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                    program.is_active
                      ? 'bg-[#C8FF2E]/15 text-[#C8FF2E] border border-[#C8FF2E]/40'
                      : 'bg-rose-500/15 text-rose-300 border border-rose-500/35'
                  }`}
                >
                  {program.is_active ? 'نشط' : 'متوقف'}
                </span>
              </div>
              <p className="text-xs text-[#C8C8D6] mt-0.5 font-mono" dir="ltr">
                {initialData.merchantEmail}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            {/* Demo Reset Button (Item 25) */}
            <button
              type="button"
              onClick={() => setConfirmDemoReset(true)}
              className="min-h-[44px] px-3.5 py-2 rounded-xl bg-white/5 hover:bg-rose-500/15 border border-white/15 hover:border-rose-400/50 text-xs font-bold text-[#C8C8D6] hover:text-rose-200 inline-flex items-center gap-1.5 transition cursor-pointer"
            >
              <RefreshIcon size={14} />
              <span>تصفير الديمو (0)</span>
            </button>

            <a
              href={`/l/${program.slug}?t=1`}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[44px] px-4 py-2 kuwi-cta-lime rounded-xl text-xs inline-flex items-center justify-center gap-1.5"
            >
              <span>معاينة كارت الزبون</span>
              <ArrowUpLeftIcon size={14} />
            </a>

            <form action={merchantSignOutAction}>
              <button
                type="submit"
                className="min-h-[44px] px-3.5 py-2 kuwi-glass-interactive rounded-xl text-xs font-bold text-[#C8C8D6] hover:text-white cursor-pointer"
              >
                خروج
              </button>
            </form>
          </div>
        </header>

        {/* Desktop Tab Pills */}
        <div className="hidden lg:flex items-center gap-2">
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`min-h-[46px] px-5 py-2.5 rounded-2xl text-xs font-bold inline-flex items-center gap-2 transition cursor-pointer ${
                  active
                    ? 'bg-[#7C3AED] text-white border border-[#C8FF2E]/50'
                    : 'kuwi-glass-interactive text-[#C8C8D6] hover:text-white'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {successMsg && (
          <div className="p-4 bg-[#C8FF2E]/15 border border-[#C8FF2E]/45 text-[#C8FF2E] rounded-2xl text-xs font-bold text-center">
            {successMsg}
          </div>
        )}

        {errorMsg && (
          <div className="p-4 bg-rose-500/15 border border-rose-500/45 text-rose-200 rounded-2xl text-xs font-bold text-center">
            {errorMsg}
          </div>
        )}

        {/* Demo Reset Confirmation Modal */}
        {confirmDemoReset && (
          <div
            className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4"
            onClick={() => !isPending && setConfirmDemoReset(false)}
          >
            <div
              className="max-w-md w-full kuwi-glass-strong rounded-3xl p-6 flex flex-col gap-4 text-right"
              onClick={(e) => e.stopPropagation()}
            >
              <h2 className="text-lg font-black text-white">تصفير بيانات الديمو والبدء من 0؟</h2>
              <p className="text-xs sm:text-sm text-[#C8C8D6] leading-relaxed">
                هيتم مسح كل الأعضاء والأختام والزيارات والقسائم المسجلة على <strong className="text-white">{program.business_name}</strong> عشان تقدم عرض حي من الصفر. إعدادات المطعم وكود الكاشير هيفضلوا زي ما هما.
              </p>
              <div className="grid grid-cols-2 gap-3 pt-2">
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => setConfirmDemoReset(false)}
                  className="min-h-[48px] kuwi-glass-interactive rounded-2xl text-xs font-bold text-white cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="button"
                  disabled={isPending}
                  onClick={handleConfirmResetDemo}
                  className="min-h-[48px] bg-rose-500 hover:bg-rose-400 text-white font-bold rounded-2xl text-xs cursor-pointer transition"
                >
                  {isPending ? 'جاري التصفير...' : 'نعم، صفّر للبدء من 0'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ================= OVERVIEW & CHARTS ================= */}
        {activeTab === 'overview' && (
          <div className="flex flex-col gap-5">
            {/* Quick Cashier PIN + KPI Strip */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-5 kuwi-glass rounded-3xl p-6 flex flex-col justify-between gap-4 border-[#C8FF2E]/35">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#C8FF2E] bg-[#C8FF2E]/15 border border-[#C8FF2E]/35 px-3 py-1 rounded-full">
                    كود الكاشير النهاردة
                  </span>
                  <span className="text-[11px] text-[#9A9AB0]">
                    {pinRotatedAt
                      ? new Date(pinRotatedAt).toLocaleTimeString('ar-EG', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })
                      : 'اليوم'}
                  </span>
                </div>

                <div className="text-center py-2">
                  <div
                    dir="ltr"
                    className="font-mono text-4xl sm:text-5xl font-black tracking-[0.25em] text-[#C8FF2E] bg-black/40 py-4 px-6 rounded-2xl inline-block border border-[#C8FF2E]/30"
                  >
                    {spacedPin}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleRotatePin}
                  disabled={isPending}
                  className="w-full min-h-[48px] kuwi-cta-lime rounded-2xl text-xs flex items-center justify-center gap-2 cursor-pointer"
                >
                  <RefreshIcon size={15} />
                  <span>{isPending ? 'جاري التغيير...' : 'تغيير كود الكاشير فوراً'}</span>
                </button>
              </div>

              <div className="lg:col-span-7 grid grid-cols-2 gap-4">
                <div className="kuwi-glass p-5 rounded-3xl flex flex-col justify-between">
                  <span className="text-xs font-bold text-[#C8C8D6]">زيارات النهاردة</span>
                  <span className="text-3xl sm:text-4xl font-black text-[#C8FF2E] font-mono mt-2">
                    {metrics.todayVisits}
                  </span>
                </div>
                <div className="kuwi-glass p-5 rounded-3xl flex flex-col justify-between">
                  <span className="text-xs font-bold text-[#C8C8D6]">إجمالي الأعضاء</span>
                  <span className="text-3xl sm:text-4xl font-black text-white font-mono mt-2">
                    {metrics.totalMembers}
                  </span>
                </div>
                <div className="kuwi-glass p-5 rounded-3xl flex flex-col justify-between">
                  <span className="text-xs font-bold text-[#C8C8D6]">
                    قربوا على الهدية ({Math.max(1, program.stamps_required - 2)}–{program.stamps_required - 1})
                  </span>
                  <span className="text-3xl sm:text-4xl font-black text-[#A78BFA] font-mono mt-2">
                    {metrics.nearRewardMembers}
                  </span>
                </div>
                <div className="kuwi-glass p-5 rounded-3xl flex flex-col justify-between">
                  <span className="text-xs font-bold text-[#C8C8D6]">وجبات مجانية اتصرفت</span>
                  <div className="flex items-baseline gap-2 mt-2">
                    <span className="text-3xl sm:text-4xl font-black text-emerald-400 font-mono">
                      {metrics.redeemedVouchers}
                    </span>
                    {metrics.activeVouchers > 0 && (
                      <span className="text-[11px] font-bold text-[#C8FF2E] bg-[#C8FF2E]/15 px-2 py-0.5 rounded-full">
                        +{metrics.activeVouchers} جاهزة
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* 3 Glossy Charts (Visits/day, Stamps & Free Meals, Member Stages) */}
            <GlossyLineChart
              title="زيارات المطعم يوم بيوم"
              subtitle="عدد الختمات والزيارات (7 و 30 يوم)"
              series7d={analytics.visits7d}
              series30d={analytics.visits30d}
              wow={analytics.visitsWoW}
            />

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <GlossyBarChart
                title="الأختام والوجبات المجانية"
                subtitle="ملخص المكافآت الممنوحة والمصروفة"
                items={analytics.stampsAndMeals}
                wow={analytics.stampsWoW}
              />
              <GlossyDonutChart
                title="توزيع أعضاء الولاء"
                subtitle="كم عميل قرب ياخد وجبته المجانية؟"
                items={analytics.memberStages}
                wow={analytics.membersWoW}
                centerLabel="عميل"
              />
            </div>
          </div>
        )}

        {/* ================= CASHIER & HARDWARE ================= */}
        {activeTab === 'cashier' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="kuwi-glass p-6 rounded-3xl flex flex-col justify-between gap-5">
              <div>
                <h2 className="text-lg font-black text-white mb-1">كود الكاشير اليومي</h2>
                <p className="text-xs text-[#C8C8D6] leading-relaxed">
                  الكاشير بيدي الكود ده للعميل بعد الحساب عشان يختم زيارته. غيّره في أي لحظة لو احتجت.
                </p>
              </div>
              <div className="text-center py-4">
                <div
                  dir="ltr"
                  className="font-mono text-5xl font-black tracking-[0.25em] text-[#C8FF2E] bg-black/50 py-5 px-8 rounded-2xl inline-block border border-[#C8FF2E]/35"
                >
                  {spacedPin}
                </div>
              </div>
              <button
                type="button"
                onClick={handleRotatePin}
                disabled={isPending}
                className="w-full min-h-[52px] kuwi-cta-lime rounded-2xl text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <RefreshIcon size={16} />
                <span>{isPending ? 'جاري التغيير...' : 'توليد كود جديد'}</span>
              </button>
            </div>

            {isSuperAdmin ? (
              <div className="kuwi-glass p-6 rounded-3xl flex flex-col justify-between gap-4">
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-xs font-bold text-[#C8FF2E] bg-[#7C3AED]/25 px-3 py-1 rounded-full">
                      برمجة NFC / QR (للمشرف فقط)
                    </span>
                    <div className="flex items-center gap-2">
                      <label className="text-xs text-[#C8C8D6]">طاولة:</label>
                      <input
                        type="text"
                        dir="ltr"
                        maxLength={10}
                        value={tableInput}
                        onChange={(e) => setTableInput(e.target.value)}
                        className="w-16 px-2 py-1 text-center font-mono text-xs kuwi-input"
                      />
                    </div>
                  </div>
                  <div className="space-y-2.5">
                    <div className="bg-white/[0.04] p-3 rounded-2xl border border-white/10">
                      <span className="text-[11px] text-[#9A9AB0] block mb-1">الرابط المباشر (NFC):</span>
                      <p dir="ltr" className="font-mono text-xs text-white break-all text-left">
                        {directNfcUrl}
                      </p>
                    </div>
                    <div className="bg-white/[0.04] p-3 rounded-2xl border border-white/10">
                      <span className="text-[11px] text-[#9A9AB0] block mb-1">بوابة Dynamic QR:</span>
                      <p dir="ltr" className="font-mono text-xs text-white break-all text-left">
                        {dynamicGatewayUrl}
                      </p>
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => handleCopy(directNfcUrl, 'direct')}
                    className="min-h-[46px] px-4 kuwi-cta-violet rounded-xl text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <CopyIcon size={14} />
                    <span>{copiedType === 'direct' ? 'تم النسخ ✓' : 'نسخ NFC'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCopy(dynamicGatewayUrl, 'gateway')}
                    className="min-h-[46px] px-4 kuwi-glass-interactive rounded-xl text-xs font-bold text-white flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <CopyIcon size={14} />
                    <span>{copiedType === 'gateway' ? 'تم النسخ ✓' : 'نسخ QR'}</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="kuwi-glass p-6 rounded-3xl flex flex-col justify-between gap-4">
                <div>
                  <span className="inline-block text-xs font-bold text-[#C8FF2E] bg-[#7C3AED]/25 border border-[#7C3AED]/45 px-3 py-1 rounded-full mb-3">
                    كروت الطاولات والمنيو الرقمي
                  </span>
                  <h2 className="text-lg font-black text-white mb-2">
                    كروت الطاولات جاهزة ومبرمجة من KUWI
                  </h2>
                  <p className="text-xs sm:text-sm text-[#C8C8D6] leading-relaxed mb-4">
                    كل كارت NFC + QR على طاولات مطعمك مربوط تلقائياً بنظام الولاء. تقدر من تبويب «إعدادات المطعم» تعدّل اسم المطعم ورابط المنيو اللي بيفتح بعد الختم في 6 ثواني.
                  </p>
                  <div className="p-3.5 rounded-2xl bg-white/[0.04] border border-white/10 text-xs">
                    <span className="font-bold text-[#9A9AB0] block mb-1">رابط المنيو بعد الختم:</span>
                    {parsedReward.menuUrl ? (
                      <a
                        href={parsedReward.menuUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        dir="ltr"
                        className="font-mono text-[#C8FF2E] font-bold break-all underline"
                      >
                        {parsedReward.menuUrl}
                      </a>
                    ) : (
                      <span className="text-amber-300 font-bold">
                        لسه ما ضفتش رابط المنيو — ضيفه من تبويب الإعدادات
                      </span>
                    )}
                  </div>
                </div>

                <a
                  href={getKuwiOrderHref(
                    `أهلاً فريق KUWI، عايز أطلب كروت NFC + QR إضافية لطاولات مطعم ${program.business_name}.`,
                    `طلب كروت إضافية — ${program.business_name}`
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full min-h-[48px] kuwi-cta-violet rounded-2xl text-xs flex items-center justify-center gap-2"
                >
                  <span>طلب كروت طاولات إضافية من KUWI</span>
                  <ArrowUpLeftIcon size={15} />
                </a>
              </div>
            )}
          </div>
        )}

        {/* ================= RESTAURANT SETTINGS ================= */}
        {activeTab === 'settings' && (
          <section className="kuwi-glass p-5 sm:p-8 rounded-3xl">
            <h2 className="text-lg font-black text-white mb-1">إعدادات المطعم وبرنامج الولاء</h2>
            <p className="text-xs text-[#C8C8D6] mb-5">
              حدد اسم المطعم الحقيقي، عدد الزيارات للوجبة المجانية، ورابط المنيو الآمن.
            </p>

            <form onSubmit={handleUpdateSettings} className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <label className="block text-xs font-bold text-[#C8C8D6] mb-1.5">
                  اسم المطعم / الكافيه الحقيقي (يظهر للزباين)
                </label>
                <input
                  type="text"
                  name="business_name"
                  defaultValue={program.business_name}
                  required
                  className="w-full px-4 py-3 text-sm kuwi-input"
                />
              </div>

              {isSuperAdmin ? (
                <div>
                  <label className="block text-xs font-bold text-[#C8C8D6] mb-1.5">
                    الرابط المختصر (Slug بالإنجليزية — للمشرف)
                  </label>
                  <input
                    type="text"
                    name="slug"
                    dir="ltr"
                    defaultValue={program.slug}
                    required
                    className="w-full px-4 py-3 text-sm font-mono text-left kuwi-input"
                  />
                </div>
              ) : (
                <input type="hidden" name="slug" value={program.slug} />
              )}

              <div className={isSuperAdmin ? 'sm:col-span-2' : ''}>
                <label className="block text-xs font-bold text-[#C8FF2E] mb-1.5">
                  رابط المنيو الرقمي (يفتح تلقائياً بعد 6 ثواني من الختم)
                </label>
                <input
                  type="url"
                  name="menu_url"
                  dir="ltr"
                  defaultValue={parsedReward.menuUrl}
                  placeholder="https://menu.your-restaurant.com"
                  className="w-full px-4 py-3 text-sm font-mono text-left kuwi-input"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#C8C8D6] mb-1.5">
                  عنوان الهدية المجانية
                </label>
                <input
                  type="text"
                  name="reward_title"
                  defaultValue={program.reward_title}
                  required
                  className="w-full px-4 py-3 text-sm kuwi-input"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#C8C8D6] mb-1.5">
                  شروط الهدية
                </label>
                <input
                  type="text"
                  name="reward_terms"
                  defaultValue={parsedReward.terms}
                  required
                  className="w-full px-4 py-3 text-sm kuwi-input"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#C8C8D6] mb-1.5">
                  الهدية عند الزيارة رقم كام؟
                </label>
                <select
                  name="stamps_required"
                  defaultValue={program.stamps_required}
                  className="w-full px-4 py-3 text-sm kuwi-input"
                >
                  {[3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((n) => (
                    <option key={n} value={n} className="bg-[#13131A] text-white">
                      {n} زيارات (الزيارة {n} هدية)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#C8C8D6] mb-1.5">
                  الحد الأدنى للفاتورة (ج.م)
                </label>
                <input
                  type="number"
                  name="min_bill_egp"
                  dir="ltr"
                  min={0}
                  defaultValue={program.min_bill_egp}
                  required
                  className="w-full px-4 py-3 text-sm font-mono text-left kuwi-input"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#C8C8D6] mb-1.5">
                  فترة التهدئة بين الزيارات (ساعات)
                </label>
                <input
                  type="number"
                  name="cooldown_hours"
                  dir="ltr"
                  min={1}
                  max={72}
                  defaultValue={program.cooldown_hours}
                  required
                  className="w-full px-4 py-3 text-sm font-mono text-left kuwi-input"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#C8C8D6] mb-1.5">
                  حالة استقبال الأختام
                </label>
                <select
                  name="is_active"
                  defaultValue={program.is_active ? 'true' : 'false'}
                  className="w-full px-4 py-3 text-sm kuwi-input"
                >
                  <option value="true" className="bg-[#13131A] text-white">نشط (يستقبل أختام)</option>
                  <option value="false" className="bg-[#13131A] text-white">متوقف مؤقتاً</option>
                </select>
              </div>

              <input type="hidden" name="primary_color" value={program.primary_color || '#7C3AED'} />

              <div className="sm:col-span-2 pt-1">
                <button
                  type="submit"
                  disabled={isPending}
                  className="min-h-[52px] py-3 px-8 kuwi-cta-lime rounded-2xl text-sm flex items-center gap-2 cursor-pointer"
                >
                  <CheckIcon size={17} />
                  <span>{isPending ? 'جاري الحفظ...' : 'حفظ الإعدادات'}</span>
                </button>
              </div>
            </form>
          </section>
        )}

        {/* ================= RECENT CUSTOMERS & RETENTION ================= */}
        {activeTab === 'customers' && (
          <section className="kuwi-glass p-5 sm:p-8 rounded-3xl">
            <h2 className="text-lg font-black text-white mb-4">
              آخر 20 عملية (أختام وصرف هدايا)
            </h2>

            {recentActivity.length === 0 ? (
              <div className="text-center py-10 bg-white/[0.03] rounded-2xl border border-dashed border-white/15">
                <p className="text-xs font-bold text-[#C8C8D6]">
                  مفيش زيارات مسجلة دلوقتي — افتح «معاينة كارت الزبون» وجرب أول ختم بكود الكاشير!
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-right text-xs">
                  <thead>
                    <tr className="border-b border-white/10 text-[#9A9AB0]">
                      <th className="pb-3 pr-2">العميل</th>
                      <th className="pb-3 px-2">رقم الموبايل</th>
                      <th className="pb-3 px-2">العملية</th>
                      <th className="pb-3 px-2">الطاولة</th>
                      <th className="pb-3 pl-2 text-left">التوقيت</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/10">
                    {recentActivity.map((item) => (
                      <tr key={item.id}>
                        <td className="py-3.5 pr-2 font-bold text-white">{item.member_name}</td>
                        <td className="py-3.5 px-2">
                          {item.phone ? (
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-mono font-bold text-[#C8C8D6]" dir="ltr">
                                {item.phone}
                              </span>
                              <a
                                href={`https://wa.me/2${item.phone.replace(/^0/, '')}?text=${encodeURIComponent(
                                  `أهلاً يا ${item.member_name} من ${program.business_name}، وحشتنا وليك هدية خاصة عندنا في زيارتك الجاية!`
                                )}`}
                                target="_blank"
                                rel="noreferrer"
                                className="min-h-[36px] px-2.5 py-1 bg-emerald-500/15 text-emerald-300 border border-emerald-500/35 rounded-lg text-[11px] font-bold inline-flex items-center gap-1"
                              >
                                <WhatsAppIcon size={12} />
                                <span>واتساب</span>
                              </a>
                              <a
                                href={`tel:${item.phone}`}
                                className="min-h-[36px] px-2.5 py-1 bg-white/5 text-white border border-white/10 rounded-lg text-[11px] font-bold inline-flex items-center gap-1"
                              >
                                <PhoneIcon size={12} />
                                <span>اتصال</span>
                              </a>
                            </div>
                          ) : (
                            <span className="font-mono text-[#9A9AB0]" dir="ltr">
                              ••••{item.phone_last4}
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-2">
                          {item.type === 'redemption' ? (
                            <span className="bg-[#C8FF2E]/15 text-[#C8FF2E] border border-[#C8FF2E]/35 font-bold px-2.5 py-1 rounded-lg inline-flex items-center gap-1">
                              <GiftIcon size={12} />
                              <span>صرف هدية ({item.voucher_code})</span>
                            </span>
                          ) : (
                            <span className="bg-[#7C3AED]/25 text-white font-bold px-2.5 py-1 rounded-lg inline-block">
                              ختم رقم {item.stamp_number_after}
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-2 font-mono text-[#C8C8D6]">
                          {item.table_code ? `#${item.table_code}` : '—'}
                        </td>
                        <td className="py-3.5 pl-2 text-left text-[#9A9AB0] font-mono">
                          {new Date(item.created_at).toLocaleString('ar-EG', {
                            month: 'short',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}
      </div>

      {/* Mobile Bottom Tab Navigation */}
      <nav
        aria-label="تنقل لوحة المطعم"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 kuwi-glass-strong border-t border-white/15 px-2 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))]"
      >
        <div className="max-w-md mx-auto grid grid-cols-4 gap-1">
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`min-h-[52px] rounded-2xl flex flex-col items-center justify-center gap-1 text-[11px] font-bold transition cursor-pointer ${
                  active ? 'text-[#C8FF2E] bg-[#7C3AED]/25' : 'text-[#C8C8D6]'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
