'use client';

import React, { useState, useTransition } from 'react';
import Link from 'next/link';
import { createFreeDigitalProfileAction } from '@/app/actions/free-profile';
import OrderCardModal from '@/components/cards/OrderCardModal';
import {
  ArrowUpLeftIcon,
  CheckIcon,
  CopyIcon,
  CreditCardIcon,
  SparklesIcon,
} from '@/components/ui/Icons';

interface QuickOnboardingClientProps {
  isAuthenticated: boolean;
  userEmail: string | null;
  defaultName?: string;
  existingProfile?: {
    cardId: string;
    slug: string;
    fullName: string;
    company: string | null;
  } | null;
}

export default function QuickOnboardingClient({
  isAuthenticated,
  userEmail,
  defaultName = '',
  existingProfile = null,
}: QuickOnboardingClientProps) {
  const [fullName, setFullName] = useState(defaultName);
  const [shopName, setShopName] = useState('');
  const [googleReviewUrl, setGoogleReviewUrl] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [hpField, setHpField] = useState('');

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [orderModalOpen, setOrderModalOpen] = useState(false);
  const [doneProfile, setDoneProfile] = useState<{
    cardId: string;
    slug: string;
    fullName: string;
    shopName: string;
  } | null>(
    existingProfile
      ? {
          cardId: existingProfile.cardId,
          slug: existingProfile.slug,
          fullName: existingProfile.fullName,
          shopName: existingProfile.company || '',
        }
      : null
  );
  const [isPending, startTransition] = useTransition();

  const origin =
    typeof window !== 'undefined'
      ? window.location.origin
      : process.env.NEXT_PUBLIC_APP_URL || 'https://kuwi-liart.vercel.app';

  const profileUrl = doneProfile ? `${origin}/c/${doneProfile.slug}` : '';

  const handleCopy = () => {
    if (!profileUrl) return;
    navigator.clipboard.writeText(profileUrl);
    setCopiedUrl(true);
    setTimeout(() => setCopiedUrl(false), 2000);
  };

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMsg(null);
    setErrorCode(null);

    startTransition(async () => {
      const res = await createFreeDigitalProfileAction({
        fullName,
        company: shopName,
        googleReviewUrl,
        profileLabel: shopName.trim() || fullName.trim(),
        email: isAuthenticated ? undefined : email,
        password: isAuthenticated ? undefined : password,
        bCheck: hpField,
      });

      if (!res.success || !res.slug || !res.cardId) {
        setErrorCode(res.errorCode || 'GENERIC');
        setErrorMsg(res.error || 'تعذر تجهيز بطاقتك، اتأكد من البيانات وجرب تاني.');
        return;
      }

      setDoneProfile({
        cardId: res.cardId,
        slug: res.slug,
        fullName: fullName.trim() || 'بطاقتي',
        shopName: shopName.trim(),
      });
    });
  };

  return (
    <div className="min-h-screen kuwi-ambient-bg text-white font-sans antialiased" dir="rtl">
      <header className="sticky top-3 z-30 px-3 sm:px-4">
        <div className="max-w-3xl mx-auto kuwi-glass-strong rounded-2xl px-4 py-2.5 flex items-center justify-between gap-2">
          <Link href="/" className="flex items-center gap-2.5 min-h-[44px]">
            <span className="w-9 h-9 rounded-xl bg-[#C8FF2E] text-[#0B0B0F] font-black text-sm flex items-center justify-center">
              K
            </span>
            <span className="text-base font-black tracking-tight text-white">KUWI</span>
          </Link>

          <Link
            href={isAuthenticated ? '/dashboard' : '/free'}
            className="min-h-[44px] px-3.5 py-2 rounded-xl bg-white/5 border border-white/10 text-xs font-bold text-[#C8C8D6] hover:text-white inline-flex items-center"
          >
            {isAuthenticated ? 'لوحة التحكم' : 'التسجيل الكامل'}
          </Link>
        </div>
      </header>

      <main className="max-w-xl mx-auto px-4 pt-8 pb-16">
        {doneProfile ? (
          <section className="kuwi-glass rounded-3xl p-6 sm:p-8 flex flex-col gap-5 text-center animate-loyalty-pop">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#C8FF2E]/15 border border-[#C8FF2E]/40 text-[#C8FF2E] text-xs font-bold self-center">
              <CheckIcon size={14} />
              <span>تم التجهيز بدون تفعيل إيميل</span>
            </span>

            <div>
              <h1 className="text-2xl sm:text-3xl font-black text-white">
                بطاقتك جاهزة وشغالة دلوقتي!
              </h1>
              <p className="text-sm text-[#C8C8D6] mt-1.5">
                {doneProfile.fullName}
                {doneProfile.shopName ? ` • ${doneProfile.shopName}` : ''}
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-[#13131A] border border-white/10 flex flex-col gap-2.5">
              <span className="text-xs text-[#9A9AB0]">رابط بطاقتك المباشر</span>
              <span className="text-xs sm:text-sm font-mono text-[#C8FF2E] break-all" dir="ltr">
                {profileUrl}
              </span>
              <button
                type="button"
                onClick={handleCopy}
                className="w-full min-h-[44px] py-2 px-4 rounded-xl bg-white/5 border border-white/10 text-xs font-bold text-white flex items-center justify-center gap-2 cursor-pointer"
              >
                {copiedUrl ? <CheckIcon size={15} className="text-[#C8FF2E]" /> : <CopyIcon size={15} />}
                <span>{copiedUrl ? 'تم نسخ الرابط ✓' : 'نسخ الرابط'}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Link
                href={`/c/${encodeURIComponent(doneProfile.slug)}`}
                className="min-h-[48px] px-4 py-3 kuwi-cta-violet rounded-2xl text-sm flex items-center justify-center gap-2"
              >
                <span>افتح البروفايل</span>
                <ArrowUpLeftIcon size={16} />
              </Link>
              <Link
                href="/dashboard"
                className="min-h-[48px] px-4 py-3 rounded-2xl bg-white/5 border border-white/12 text-sm font-bold text-white flex items-center justify-center"
              >
                لوحة التحكم والإحصائيات
              </Link>
            </div>

            <button
              type="button"
              onClick={() => setOrderModalOpen(true)}
              className="w-full min-h-[52px] px-5 py-3 kuwi-cta-lime rounded-2xl text-sm flex items-center justify-center gap-2 cursor-pointer"
            >
              <CreditCardIcon size={17} />
              <span>اطلب كارتك</span>
            </button>
          </section>
        ) : (
          <section className="kuwi-glass rounded-3xl p-6 sm:p-8 flex flex-col gap-5">
            <div>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#7C3AED]/20 border border-[#7C3AED]/45 text-[#C8FF2E] text-xs font-bold mb-3">
                <SparklesIcon size={14} />
                <span>جاهز في 30 ثانية • بدون تأكيد إيميل</span>
              </span>
              <h1 className="text-2xl sm:text-3xl font-black text-white">
                اعمل بطاقتك في 3 خطوات سريعة
              </h1>
              <p className="text-sm text-[#C8C8D6] mt-1.5 leading-relaxed">
                اكتب اسمك، اسم محلك أو نشاطك، ورابط تقييمات جوجل لو حابب — وبطاقتك تشتغل فوراً.
              </p>
            </div>

            {errorMsg && (
              <div className="p-3.5 rounded-2xl bg-rose-500/15 border border-rose-500/40 text-rose-200 text-xs font-bold text-center flex flex-col items-center gap-2 animate-loyalty-shake">
                <span>{errorMsg}</span>
                {errorCode === 'EMAIL_EXISTS' && (
                  <Link
                    href="/auth/login?redirect=/start"
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-[#C8FF2E] text-[#0B0B0F] font-bold text-xs inline-flex items-center"
                  >
                    ادخل لحسابك من هنا
                  </Link>
                )}
              </div>
            )}

            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              <input
                type="text"
                name="b_check"
                value={hpField}
                onChange={(e) => setHpField(e.target.value)}
                tabIndex={-1}
                autoComplete="off"
                aria-hidden="true"
                className="hidden"
              />

              <div>
                <label htmlFor="quick-name" className="block text-xs font-bold text-[#C8C8D6] mb-1.5">
                  1. اسمك *
                </label>
                <input
                  id="quick-name"
                  type="text"
                  required
                  minLength={2}
                  maxLength={80}
                  autoComplete="name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="مثال: كريم حسن"
                  className="w-full px-4 py-3 text-base sm:text-sm kuwi-input"
                />
              </div>

              <div>
                <label htmlFor="quick-shop" className="block text-xs font-bold text-[#C8C8D6] mb-1.5">
                  2. اسم المحل أو النشاط
                </label>
                <input
                  id="quick-shop"
                  type="text"
                  maxLength={80}
                  value={shopName}
                  onChange={(e) => setShopName(e.target.value)}
                  placeholder="مثال: كافيه القمة / عيادة د. كريم"
                  className="w-full px-4 py-3 text-base sm:text-sm kuwi-input"
                />
              </div>

              <div>
                <label htmlFor="quick-review" className="block text-xs font-bold text-[#C8C8D6] mb-1.5">
                  3. رابط تقييمات جوجل (اختياري)
                </label>
                <input
                  id="quick-review"
                  type="url"
                  dir="ltr"
                  value={googleReviewUrl}
                  onChange={(e) => setGoogleReviewUrl(e.target.value)}
                  placeholder="https://g.page/r/..."
                  className="w-full px-4 py-3 text-base sm:text-sm font-mono text-left kuwi-input"
                />
                <p className="text-[11px] text-[#9A9AB0] mt-1">
                  يفتح نموذج التقييم مباشرة للعميل بدون أي شروط أو فلترة.
                </p>
              </div>

              {isAuthenticated ? (
                <div className="p-3 rounded-2xl bg-white/[0.04] border border-white/10 text-xs text-[#C8C8D6] flex items-center justify-between gap-2">
                  <span>الحساب النشط:</span>
                  <span className="font-mono text-white truncate" dir="ltr">
                    {userEmail}
                  </span>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-white/10">
                  <div>
                    <label htmlFor="quick-email" className="block text-xs font-medium text-[#C8C8D6] mb-1.5">
                      البريد الإلكتروني *
                    </label>
                    <input
                      id="quick-email"
                      type="email"
                      required
                      dir="ltr"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full px-3.5 py-3 text-base sm:text-sm font-mono text-left kuwi-input"
                    />
                  </div>

                  <div>
                    <label htmlFor="quick-password" className="block text-xs font-medium text-[#C8C8D6] mb-1.5">
                      كلمة السر *
                    </label>
                    <input
                      id="quick-password"
                      type="password"
                      required
                      minLength={6}
                      dir="ltr"
                      autoComplete="new-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="6 خانات على الأقل"
                      className="w-full px-3.5 py-3 text-base sm:text-sm font-mono text-left kuwi-input"
                    />
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={isPending}
                className="w-full min-h-[54px] py-3.5 px-6 kuwi-cta-lime rounded-2xl text-base flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 mt-1"
              >
                <span>{isPending ? 'جاري التجهيز...' : 'خلصت — اعمل بطاقتي دلوقتي'}</span>
                <ArrowUpLeftIcon size={18} />
              </button>
            </form>
          </section>
        )}
      </main>

      {doneProfile && (
        <OrderCardModal
          open={orderModalOpen}
          onClose={() => setOrderModalOpen(false)}
          sourceCardId={doneProfile.cardId}
          sourceSlug={doneProfile.slug}
          sourceSurface="free_signup"
          defaultName={doneProfile.fullName}
          isOwner={true}
        />
      )}
    </div>
  );
}
