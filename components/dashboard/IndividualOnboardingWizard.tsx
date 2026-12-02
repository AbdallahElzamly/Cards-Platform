'use client';

import React, { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { saveOnboardingStepAction, updateCardGoogleReviewAction } from '@/app/actions/dashboard';
import { merchantSignOutAction } from '@/app/actions/auth';
import StepByStepCardWizard, { WizardCardData } from '@/components/cards/StepByStepCardWizard';
import { ArrowUpLeftIcon, SparklesIcon } from '@/components/ui/Icons';

interface IndividualOnboardingWizardProps {
  userEmail: string;
  defaultName?: string;
}

export default function IndividualOnboardingWizard({
  userEmail,
  defaultName = '',
}: IndividualOnboardingWizardProps) {
  const router = useRouter();
  const [quickMode, setQuickMode] = useState(true);
  const [fullName, setFullName] = useState(defaultName);
  const [shopName, setShopName] = useState('');
  const [reviewUrl, setReviewUrl] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const handleSaveStep = async (patch: Partial<WizardCardData>, cardId?: string) => {
    return await saveOnboardingStepAction({
      cardId,
      ...patch,
      email: userEmail,
    });
  };

  const handleQuickSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMsg(null);
    if (fullName.trim().length < 2) {
      setErrorMsg('اكتب اسمك الكامل (حرفين على الأقل).');
      return;
    }

    startTransition(async () => {
      const res = await saveOnboardingStepAction({
        fullName: fullName.trim(),
        company: shopName.trim() || undefined,
        email: userEmail,
      });

      if (!res.success || !res.cardId) {
        setErrorMsg(res.error || 'تعذر إنشاء بطاقتك، جرب تاني.');
        return;
      }

      if (reviewUrl.trim()) {
        const revRes = await updateCardGoogleReviewAction(res.cardId, reviewUrl.trim(), false);
        if (!revRes.success) {
          setErrorMsg(revRes.error || 'تم حفظ البطاقة لكن رابط التقييم غير صالح.');
          return;
        }
      }

      if (res.slug) {
        router.replace(`/c/${encodeURIComponent(res.slug)}?activated=1`);
      } else {
        router.refresh();
      }
    });
  };

  if (!quickMode) {
    return (
      <div className="min-h-screen kuwi-ambient-bg" dir="rtl">
        <div className="max-w-5xl mx-auto px-3.5 pt-4 flex justify-start">
          <button
            type="button"
            onClick={() => setQuickMode(true)}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-white/5 border border-white/10 text-xs font-bold text-[#C8FF2E] cursor-pointer"
          >
            ← الرجوع للإعداد السريع (30 ثانية)
          </button>
        </div>
        <StepByStepCardWizard
          mode="onboarding"
          userEmail={userEmail}
          initialValues={{ fullName: defaultName }}
          onSaveStep={handleSaveStep}
          topRightAction={
            <form action={merchantSignOutAction}>
              <button
                type="submit"
                className="min-h-[44px] px-3.5 py-2 rounded-xl kuwi-glass-interactive text-xs font-bold text-[#C8C8D6] hover:text-white cursor-pointer"
              >
                تسجيل الخروج
              </button>
            </form>
          }
        />
      </div>
    );
  }

  return (
    <div
      className="min-h-screen kuwi-ambient-bg text-white font-sans antialiased py-8 px-4 pb-[env(safe-area-inset-bottom)]"
      dir="rtl"
    >
      <div className="max-w-xl mx-auto flex flex-col gap-5">
        <header className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-xl bg-[#C8FF2E] text-[#0B0B0F] font-black text-sm flex items-center justify-center shrink-0">
              K
            </span>
            <div className="min-w-0">
              <div className="text-sm font-black text-white">KUWI</div>
              <div className="text-xs text-[#9A9AB0] font-mono truncate" dir="ltr">
                {userEmail}
              </div>
            </div>
          </div>

          <form action={merchantSignOutAction}>
            <button
              type="submit"
              className="min-h-[44px] px-3.5 py-2 rounded-xl kuwi-glass-interactive text-xs font-bold text-[#C8C8D6] hover:text-white cursor-pointer"
            >
              تسجيل الخروج
            </button>
          </form>
        </header>

        <section className="kuwi-glass rounded-3xl p-6 sm:p-8 flex flex-col gap-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#7C3AED]/20 border border-[#7C3AED]/45 text-[#C8FF2E] text-xs font-bold">
              <SparklesIcon size={14} />
              <span>جاهز في 30 ثانية</span>
            </span>

            <button
              type="button"
              onClick={() => setQuickMode(false)}
              className="min-h-[40px] px-3 py-1.5 rounded-xl bg-white/5 border border-white/10 text-xs font-bold text-[#C8C8D6] hover:text-white cursor-pointer"
            >
              إعداد تفصيلي بالخطوات
            </button>
          </div>

          <div>
            <h1 className="text-2xl font-black text-white">تجهيز بطاقتك في 3 خطوات</h1>
            <p className="text-xs sm:text-sm text-[#C8C8D6] mt-1 leading-relaxed">
              اكتب اسمك، اسم المحل أو الشركة، ورابط التقييم (اختياري) وتقدر تعدّل الباقي من لوحتك في أي وقت.
            </p>
          </div>

          {errorMsg && (
            <div className="p-3 rounded-2xl bg-rose-500/15 border border-rose-500/40 text-rose-200 text-xs font-bold text-center">
              {errorMsg}
            </div>
          )}

          <form onSubmit={handleQuickSubmit} className="flex flex-col gap-4">
            <div>
              <label htmlFor="wizard-quick-name" className="block text-xs font-bold text-[#C8C8D6] mb-1.5">
                1. اسمك *
              </label>
              <input
                id="wizard-quick-name"
                type="text"
                required
                minLength={2}
                maxLength={80}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="الاسم الكامل"
                className="w-full px-4 py-3 text-base sm:text-sm kuwi-input"
              />
            </div>

            <div>
              <label htmlFor="wizard-quick-shop" className="block text-xs font-bold text-[#C8C8D6] mb-1.5">
                2. اسم المحل أو الشركة
              </label>
              <input
                id="wizard-quick-shop"
                type="text"
                maxLength={80}
                value={shopName}
                onChange={(e) => setShopName(e.target.value)}
                placeholder="مثال: كافيه القمة"
                className="w-full px-4 py-3 text-base sm:text-sm kuwi-input"
              />
            </div>

            <div>
              <label htmlFor="wizard-quick-review" className="block text-xs font-bold text-[#C8C8D6] mb-1.5">
                3. رابط تقييمات جوجل (اختياري)
              </label>
              <input
                id="wizard-quick-review"
                type="url"
                dir="ltr"
                value={reviewUrl}
                onChange={(e) => setReviewUrl(e.target.value)}
                placeholder="https://g.page/r/..."
                className="w-full px-4 py-3 text-base sm:text-sm font-mono text-left kuwi-input"
              />
            </div>

            <button
              type="submit"
              disabled={isPending}
              className="w-full min-h-[52px] py-3 px-5 kuwi-cta-lime rounded-2xl text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              <span>{isPending ? 'جاري التجهيز...' : 'خلصت — افتح بطاقتي'}</span>
              <ArrowUpLeftIcon size={17} />
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
