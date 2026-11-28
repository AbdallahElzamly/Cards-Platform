'use client';

import React, { useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AdminCardSummary,
  AdminLoyaltyProgramSummary,
  adminRotateLoyaltyPinAction,
  assignLoyaltyProgramOwnerAction,
  createLoyaltyProgramAction,
  generateLoyaltyTableCardsAction,
  toggleLoyaltyProgramStatusAction,
} from '@/app/actions/admin';
import {
  ArrowUpLeftIcon,
  CheckIcon,
  CopyIcon,
  PlusIcon,
  QrCodeIcon,
  SparklesIcon,
} from '@/components/ui/Icons';

interface AdminLoyaltyPanelProps {
  programs: AdminLoyaltyProgramSummary[];
  cards: AdminCardSummary[];
  origin: string;
  onExportCards: (targetCards: AdminCardSummary[], filenamePrefix: string) => void;
  onNotify: (type: 'success' | 'error', message: string) => void;
}

export default function AdminLoyaltyPanel({
  programs,
  cards,
  origin,
  onExportCards,
  onNotify,
}: AdminLoyaltyPanelProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'PAUSED'>('ALL');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [createdSystem, setCreatedSystem] = useState<{
    slug: string;
    pin: string;
    generatedCards: number;
  } | null>(null);

  const [expandedOwnerId, setExpandedOwnerId] = useState<string | null>(null);
  const [ownerEmailDraft, setOwnerEmailDraft] = useState('');

  const [expandedCardsId, setExpandedCardsId] = useState<string | null>(null);
  const [tableCardsQty, setTableCardsQty] = useState<number>(10);

  const copyText = (val: string, key: string) => {
    navigator.clipboard.writeText(val);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const handleCreateProgram = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const formData = new FormData(form);

    startTransition(async () => {
      const res = await createLoyaltyProgramAction(formData);
      if (!res.success || !res.slug || !res.pin) {
        onNotify('error', res.error || 'تعذر إنشاء نظام الولاء.');
      } else {
        setCreatedSystem({
          slug: res.slug,
          pin: res.pin,
          generatedCards: res.generatedCards || 0,
        });
        onNotify(
          'success',
          `تم إنشاء نظام الولاء (${res.slug}) وتفعيله بنجاح مع كود كاشير مبدئي (${res.pin}).`
        );
        form.reset();
        router.refresh();
      }
    });
  };

  const handleToggleStatus = (prog: AdminLoyaltyProgramSummary) => {
    startTransition(async () => {
      const res = await toggleLoyaltyProgramStatusAction(prog.id, !prog.is_active);
      if (!res.success) {
        onNotify('error', res.error || 'تعذر تغيير حالة النظام.');
      } else {
        onNotify(
          'success',
          !prog.is_active
            ? `تم تفعيل نظام (${prog.business_name}) بنجاح.`
            : `تم إيقاف نظام (${prog.business_name}) مؤقتاً.`
        );
        router.refresh();
      }
    });
  };

  const handleRotatePin = (prog: AdminLoyaltyProgramSummary) => {
    startTransition(async () => {
      const res = await adminRotateLoyaltyPinAction(prog.id);
      if (!res.success || !res.newPin) {
        onNotify('error', res.error || 'تعذر تدوير كود الكاشير.');
      } else {
        onNotify(
          'success',
          `تم تدوير كود الكاشير لنظام (${prog.business_name}) إلى (${res.newPin}).`
        );
        router.refresh();
      }
    });
  };

  const handleAssignOwner = (e: React.FormEvent, programId: string) => {
    e.preventDefault();
    if (!ownerEmailDraft.trim()) return;

    startTransition(async () => {
      const res = await assignLoyaltyProgramOwnerAction(programId, ownerEmailDraft);
      if (!res.success) {
        onNotify('error', res.error || 'تعذر تعيين مالك النظام.');
      } else {
        onNotify('success', 'تم ربط نظام الولاء بحساب المالك الجديد بنجاح.');
        setExpandedOwnerId(null);
        setOwnerEmailDraft('');
        router.refresh();
      }
    });
  };

  const handleGenerateTableCards = (e: React.FormEvent, prog: AdminLoyaltyProgramSummary) => {
    e.preventDefault();
    startTransition(async () => {
      const res = await generateLoyaltyTableCardsAction(prog.id, tableCardsQty);
      if (!res.success) {
        onNotify('error', res.error || 'تعذر توليد كروت الطاولات.');
      } else {
        onNotify(
          'success',
          `تم توليد ${res.count} كارت طاولات NFC/QR لنظام (${prog.business_name}) بنجاح.`
        );
        setExpandedCardsId(null);
        router.refresh();
      }
    });
  };

  const filteredPrograms = programs.filter((p) => {
    const matchesStatus =
      statusFilter === 'ALL' ||
      (statusFilter === 'ACTIVE' && p.is_active) ||
      (statusFilter === 'PAUSED' && !p.is_active);
    const q = searchQuery.trim().toLowerCase();
    const matchesQuery =
      !q ||
      p.business_name.toLowerCase().includes(q) ||
      p.slug.toLowerCase().includes(q) ||
      (p.owner_email || '').toLowerCase().includes(q);
    return matchesStatus && matchesQuery;
  });

  return (
    <div className="flex flex-col gap-6">
      {/* Newly Created System Delivery Banner */}
      {createdSystem && (
        <div className="bg-[#181818] text-white p-6 sm:p-7 rounded-3xl border border-neutral-800 flex flex-col gap-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <span className="inline-block px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-semibold mb-2">
                تم توليد نظام الولاء وتفعيله فوراً
              </span>
              <h3 className="text-xl font-semibold">
                المعرّف: <span className="font-mono text-emerald-400">{createdSystem.slug}</span> • كود الكاشير:{' '}
                <span className="font-mono text-amber-300" dir="ltr">
                  {createdSystem.pin}
                </span>
              </h3>
              {createdSystem.generatedCards > 0 && (
                <p className="text-xs text-neutral-300 mt-1">
                  تم توليد {createdSystem.generatedCards} كارت NFC/QR مرتبط بهذا النظام تلقائياً.
                </p>
              )}
            </div>

            <Link
              href={`/dashboard/loyalty/${encodeURIComponent(createdSystem.slug)}`}
              className="min-h-[44px] px-5 py-2.5 bg-white text-neutral-950 font-semibold rounded-xl text-xs inline-flex items-center gap-2 shrink-0"
            >
              <span>فتح لوحة التحكم الكاملة للنظام</span>
              <ArrowUpLeftIcon size={15} />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="p-4 rounded-2xl bg-[#272727] border border-white/10 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-xs font-semibold text-white mb-1">رابط كارت العميل المباشر</div>
                <p className="text-xs text-neutral-400 font-mono truncate" dir="ltr">
                  {origin}/l/{createdSystem.slug}
                </p>
              </div>
              <button
                type="button"
                onClick={() => copyText(`${origin}/l/${createdSystem.slug}`, 'new_l')}
                className="min-h-[40px] px-3 py-2 bg-white text-neutral-950 font-semibold rounded-xl text-xs flex items-center gap-1.5 shrink-0 cursor-pointer"
              >
                {copiedKey === 'new_l' ? <CheckIcon size={14} /> : <CopyIcon size={14} />}
                <span>{copiedKey === 'new_l' ? 'تم النسخ' : 'نسخ'}</span>
              </button>
            </div>

            <div className="p-4 rounded-2xl bg-[#272727] border border-white/10 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-xs font-semibold text-white mb-1">رابط بوابة الـ QR الديناميكية</div>
                <p className="text-xs text-neutral-400 font-mono truncate" dir="ltr">
                  {origin}/q/{createdSystem.slug}?t=1
                </p>
              </div>
              <button
                type="button"
                onClick={() => copyText(`${origin}/q/${createdSystem.slug}?t=1`, 'new_q')}
                className="min-h-[40px] px-3 py-2 bg-neutral-800 hover:bg-neutral-700 text-white border border-white/10 font-semibold rounded-xl text-xs flex items-center gap-1.5 shrink-0 cursor-pointer"
              >
                {copiedKey === 'new_q' ? <CheckIcon size={14} /> : <CopyIcon size={14} />}
                <span>{copiedKey === 'new_q' ? 'تم النسخ' : 'نسخ'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Section A: Generate New Loyalty System */}
      <section className="bg-white p-6 sm:p-8 rounded-3xl border border-neutral-200">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6 pb-4 border-b border-neutral-100">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-700 bg-neutral-100 px-3 py-1 rounded-full mb-2">
              <SparklesIcon size={14} />
              <span>مولّد أنظمة الولاء المتعددة (Multi-Tenant)</span>
            </div>
            <h2 className="text-lg font-semibold text-neutral-950">
              توليد نظام ولاء جديد لمطعم أو كافيه أو براند
            </h2>
            <p className="text-xs text-neutral-500 mt-0.5">
              أنشئ عدداً غير محدود من أنظمة الولاء المستقلة، وتحكم في كل نظام بالكامل من حسابك أو اربطه ببريد التاجر لاحقاً.
            </p>
          </div>
        </div>

        <form onSubmit={handleCreateProgram} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">
              اسم المطعم / الكافيه *
            </label>
            <input
              type="text"
              name="business_name"
              required
              maxLength={60}
              placeholder="مثال: كافيه روما / مطعم الأصيل"
              className="w-full min-h-[46px] px-3.5 py-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">
              الرابط المختصر (Slug اختياري)
            </label>
            <input
              type="text"
              name="slug"
              dir="ltr"
              maxLength={40}
              placeholder="roma-cafe"
              className="w-full min-h-[46px] px-3.5 py-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-sm font-mono text-left"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">
              بريد مالك النظام (اختياري)
            </label>
            <input
              type="email"
              name="owner_email"
              dir="ltr"
              placeholder="اتركه فارغاً ليبقى تحت إدارتك"
              className="w-full min-h-[46px] px-3.5 py-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-sm font-mono text-left"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">
              عنوان المكافأة / الهدية
            </label>
            <input
              type="text"
              name="reward_title"
              maxLength={80}
              defaultValue="وجبتك السادسة مجاناً"
              className="w-full min-h-[46px] px-3.5 py-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">
              عدد الأختام المطلوبة للهدية
            </label>
            <select
              name="stamps_required"
              defaultValue="6"
              className="w-full min-h-[46px] px-3.5 py-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-sm"
            >
              {[3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((n) => (
                <option key={n} value={n}>
                  {n} زيارات / أختام
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                أقل فاتورة (ج.م)
              </label>
              <input
                type="number"
                name="min_bill_egp"
                dir="ltr"
                min={0}
                defaultValue={100}
                className="w-full min-h-[46px] px-3 py-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-sm font-mono text-left"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                التهدئة (ساعة)
              </label>
              <input
                type="number"
                name="cooldown_hours"
                dir="ltr"
                min={1}
                max={72}
                defaultValue={18}
                className="w-full min-h-[46px] px-3 py-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-sm font-mono text-left"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">
              رابط المنيو الرقمي (اختياري)
            </label>
            <input
              type="url"
              name="menu_url"
              dir="ltr"
              placeholder="https://menu.example.com"
              className="w-full min-h-[46px] px-3.5 py-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-xs font-mono text-left"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">
              عدد كروت NFC/QR للطاولات (فوري)
            </label>
            <input
              type="number"
              name="table_cards_quantity"
              dir="ltr"
              min={0}
              max={200}
              defaultValue={0}
              className="w-full min-h-[46px] px-3.5 py-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-sm font-mono text-left"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">
              لون هوية النظام
            </label>
            <div className="flex items-center gap-3 min-h-[46px] px-3 bg-neutral-50 border border-neutral-200 rounded-xl">
              <input
                type="color"
                name="primary_color"
                defaultValue="#181818"
                className="h-8 w-12 rounded-lg border border-neutral-300 bg-white p-0.5 cursor-pointer"
              />
              <span className="text-xs text-neutral-600">لون البطاقة والأزرار</span>
            </div>
          </div>

          <div className="sm:col-span-2 lg:col-span-3">
            <label className="block text-xs font-semibold text-neutral-700 mb-1">
              شروط المكافأة
            </label>
            <input
              type="text"
              name="reward_terms"
              defaultValue="بحد أقصى متوسط طلباتك أو من قائمة المكافآت المختارة"
              className="w-full min-h-[46px] px-3.5 py-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-sm"
            />
          </div>

          <div className="sm:col-span-2 lg:col-span-3 pt-1">
            <button
              type="submit"
              disabled={isPending}
              className="min-h-[48px] py-3 px-7 bg-[#181818] hover:bg-neutral-800 active:scale-[0.98] disabled:opacity-60 text-white font-semibold rounded-xl text-sm inline-flex items-center gap-2 transition cursor-pointer"
            >
              <PlusIcon size={16} />
              <span>{isPending ? 'جاري التوليد والتفعيل...' : 'توليد وتفعيل نظام الولاء الآن'}</span>
            </button>
          </div>
        </form>
      </section>

      {/* Section B: All Loyalty Systems Grid */}
      <section className="bg-white p-6 sm:p-8 rounded-3xl border border-neutral-200 flex flex-col gap-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-neutral-950">
              جميع أنظمة الولاء تحت إدارتك ({filteredPrograms.length})
            </h2>
            <p className="text-xs text-neutral-500 mt-0.5">
              يمكنك فتح لوحة أي مطعم أو تدوير كود الكاشير أو إيقافه أو توليد كروت طاولات له مباشرة.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="بحث بالاسم أو Slug أو المالك..."
              className="min-h-[44px] px-3.5 py-2 bg-neutral-50 border border-neutral-200 rounded-xl text-xs"
            />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'ALL' | 'ACTIVE' | 'PAUSED')}
              className="min-h-[44px] px-3 py-2 bg-neutral-50 border border-neutral-200 rounded-xl text-xs font-semibold"
            >
              <option value="ALL">كل الحالات ({programs.length})</option>
              <option value="ACTIVE">النشطة فقط</option>
              <option value="PAUSED">المتوقفة مؤقتاً</option>
            </select>
          </div>
        </div>

        {filteredPrograms.length === 0 ? (
          <div className="text-center py-12 bg-neutral-50 rounded-2xl border border-dashed border-neutral-200">
            <p className="text-xs font-semibold text-neutral-500">
              لا توجد أنظمة ولاء مطابقة لبحثك. استخدم النموذج أعلاه لتوليد أول نظام جديد.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {filteredPrograms.map((prog) => {
              const expectedBatch = `LOYALTY-${prog.slug.toUpperCase().slice(0, 20)}`;
              const progCards = cards.filter(
                (c) =>
                  c.product === 'loyalty' &&
                  (c.target_url === `/l/${prog.slug}` || c.batch_name === expectedBatch)
              );

              return (
                <article
                  key={prog.id}
                  className="p-5 rounded-2xl border border-neutral-200 bg-[#FAFAFA] flex flex-col justify-between gap-4"
                >
                  {/* Top Header */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className="w-11 h-11 rounded-xl shrink-0 border border-black/10 flex items-center justify-center text-white text-sm font-bold"
                        style={{ backgroundColor: prog.primary_color || '#181818' }}
                      >
                        {prog.business_name.slice(0, 1)}
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-base font-semibold text-neutral-950 truncate">
                            {prog.business_name}
                          </h3>
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                              prog.is_active
                                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                : 'bg-rose-50 text-rose-800 border-rose-200'
                            }`}
                          >
                            {prog.is_active ? 'نشط' : 'متوقف'}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 mt-1 text-xs text-neutral-500">
                          <span className="font-mono" dir="ltr">
                            /l/{prog.slug}
                          </span>
                          <span>•</span>
                          <span className="font-mono truncate" dir="ltr">
                            {prog.owner_email || 'تحت إدارة المشرف'}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* PIN Badge + Rotate */}
                    <div className="flex flex-col items-end gap-1.5 shrink-0">
                      <div className="px-3 py-1 rounded-xl bg-[#181818] text-amber-300 font-mono text-sm font-bold tracking-widest" dir="ltr">
                        PIN: {prog.daily_pin_display}
                      </div>
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => handleRotatePin(prog)}
                        className="text-[11px] font-semibold text-neutral-700 hover:text-neutral-950 underline cursor-pointer"
                      >
                        تدوير الكود
                      </button>
                    </div>
                  </div>

                  {/* Compact KPI Row */}
                  <div className="grid grid-cols-4 gap-2 text-center bg-white p-3 rounded-xl border border-neutral-200">
                    <div>
                      <div className="text-sm font-bold font-mono text-neutral-950">
                        {prog.members_count}
                      </div>
                      <div className="text-[11px] text-neutral-500">الأعضاء</div>
                    </div>
                    <div>
                      <div className="text-sm font-bold font-mono text-neutral-950">
                        {prog.today_visits_count}/{prog.visits_count}
                      </div>
                      <div className="text-[11px] text-neutral-500">اليوم/الكل</div>
                    </div>
                    <div>
                      <div className="text-sm font-bold font-mono text-emerald-700">
                        {prog.redeemed_vouchers_count}
                      </div>
                      <div className="text-[11px] text-neutral-500">هدايا مصروفة</div>
                    </div>
                    <div>
                      <div className="text-sm font-bold font-mono text-neutral-950">
                        {prog.linked_cards_count}
                      </div>
                      <div className="text-[11px] text-neutral-500">كروت NFC</div>
                    </div>
                  </div>

                  {/* Primary Action Bar (44px+ touch targets) */}
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/dashboard/loyalty/${encodeURIComponent(prog.slug)}`}
                      className="min-h-[44px] px-3.5 py-2 bg-[#181818] hover:bg-neutral-800 text-white font-semibold rounded-xl text-xs inline-flex items-center gap-1.5 transition"
                    >
                      <span>لوحة التاجر الكاملة</span>
                      <ArrowUpLeftIcon size={14} />
                    </Link>

                    <a
                      href={`/l/${prog.slug}?t=1`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[44px] px-3.5 py-2 bg-white hover:bg-neutral-100 border border-neutral-200 text-neutral-900 font-semibold rounded-xl text-xs inline-flex items-center gap-1.5 transition"
                    >
                      <span>معاينة كارت العميل ↗</span>
                    </a>

                    <button
                      type="button"
                      onClick={() => copyText(`${origin}/l/${prog.slug}`, `l_${prog.id}`)}
                      className="min-h-[44px] px-3 py-2 bg-white hover:bg-neutral-100 border border-neutral-200 text-neutral-800 font-semibold rounded-xl text-xs inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      {copiedKey === `l_${prog.id}` ? <CheckIcon size={14} /> : <CopyIcon size={14} />}
                      <span>{copiedKey === `l_${prog.id}` ? 'تم النسخ' : 'نسخ رابط NFC'}</span>
                    </button>

                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => handleToggleStatus(prog)}
                      className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-semibold border cursor-pointer ${
                        prog.is_active
                          ? 'bg-rose-50 hover:bg-rose-100 text-rose-800 border-rose-200'
                          : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-200'
                      }`}
                    >
                      {prog.is_active ? 'إيقاف مؤقت' : 'تفعيل النظام'}
                    </button>
                  </div>

                  {/* Secondary Management Toggles */}
                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-neutral-200/80">
                    <button
                      type="button"
                      onClick={() => {
                        setExpandedOwnerId((prev) => (prev === prog.id ? null : prog.id));
                        setOwnerEmailDraft(prog.owner_email || '');
                      }}
                      className="min-h-[40px] px-3 py-1.5 bg-white hover:bg-neutral-100 border border-neutral-200 rounded-xl text-xs font-semibold text-neutral-700 cursor-pointer"
                    >
                      تعيين / تغيير المالك
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        setExpandedCardsId((prev) => (prev === prog.id ? null : prog.id))
                      }
                      className="min-h-[40px] px-3 py-1.5 bg-white hover:bg-neutral-100 border border-neutral-200 rounded-xl text-xs font-semibold text-neutral-700 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <QrCodeIcon size={14} />
                      <span>توليد كروت طاولات ({progCards.length})</span>
                    </button>

                    {progCards.length > 0 && (
                      <button
                        type="button"
                        onClick={() => onExportCards(progCards, `loyalty-${prog.slug}`)}
                        className="min-h-[40px] px-3 py-1.5 bg-white hover:bg-neutral-100 border border-neutral-200 rounded-xl text-xs font-semibold text-neutral-900 cursor-pointer"
                      >
                        تصدير CSV ({progCards.length})
                      </button>
                    )}
                  </div>

                  {/* Inline Owner Assignment Drawer */}
                  {expandedOwnerId === prog.id && (
                    <form
                      onSubmit={(e) => handleAssignOwner(e, prog.id)}
                      className="p-3.5 bg-white rounded-xl border border-neutral-200 flex flex-col sm:flex-row gap-2"
                    >
                      <input
                        type="email"
                        dir="ltr"
                        required
                        value={ownerEmailDraft}
                        onChange={(e) => setOwnerEmailDraft(e.target.value)}
                        placeholder="merchant@restaurant.com"
                        className="flex-1 min-h-[44px] px-3 py-2 bg-neutral-50 border border-neutral-200 rounded-xl text-xs font-mono text-left"
                      />
                      <button
                        type="submit"
                        disabled={isPending}
                        className="min-h-[44px] px-4 py-2 bg-[#181818] text-white font-semibold rounded-xl text-xs cursor-pointer"
                      >
                        ربط الحساب
                      </button>
                    </form>
                  )}

                  {/* Inline Table Cards Generator Drawer */}
                  {expandedCardsId === prog.id && (
                    <form
                      onSubmit={(e) => handleGenerateTableCards(e, prog)}
                      className="p-3.5 bg-white rounded-xl border border-neutral-200 flex flex-col sm:flex-row sm:items-center gap-2"
                    >
                      <label className="text-xs font-semibold text-neutral-700 shrink-0">
                        عدد الكروت:
                      </label>
                      <input
                        type="number"
                        dir="ltr"
                        min={1}
                        max={200}
                        value={tableCardsQty}
                        onChange={(e) => setTableCardsQty(Number(e.target.value) || 1)}
                        className="w-28 min-h-[44px] px-3 py-2 bg-neutral-50 border border-neutral-200 rounded-xl text-xs font-mono text-center"
                      />
                      <button
                        type="submit"
                        disabled={isPending}
                        className="min-h-[44px] px-4 py-2 bg-[#181818] text-white font-semibold rounded-xl text-xs cursor-pointer"
                      >
                        توليد وربط بالنظام
                      </button>
                    </form>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
