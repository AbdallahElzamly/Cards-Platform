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
  DownloadIcon,
  PhoneIcon,
  SparklesIcon,
  WhatsAppIcon,
} from '@/components/ui/Icons';

interface FreeProfileSignupClientProps {
  isAuthenticated: boolean;
  userEmail: string | null;
  defaultName?: string;
  existingProfile?: {
    cardId: string;
    slug: string;
    fullName: string;
    jobTitle: string | null;
    phone: string | null;
    whatsapp: string | null;
  } | null;
}

export default function FreeProfileSignupClient({
  isAuthenticated,
  userEmail,
  defaultName = '',
  existingProfile = null,
}: FreeProfileSignupClientProps) {
  const [fullName, setFullName] = useState(defaultName);
  const [jobTitle, setJobTitle] = useState('');
  const [company, setCompany] = useState('');
  const [phone, setPhone] = useState('');
  const [website, setWebsite] = useState('');
  const [instagram, setInstagram] = useState('');
  const [googleReviewUrl, setGoogleReviewUrl] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [hpField, setHpField] = useState('');

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [createdProfile, setCreatedProfile] = useState<{
    cardId: string;
    slug: string;
    fullName: string;
    phone: string;
  } | null>(
    existingProfile
      ? {
          cardId: existingProfile.cardId,
          slug: existingProfile.slug,
          fullName: existingProfile.fullName,
          phone: existingProfile.whatsapp || existingProfile.phone || '',
        }
      : null
  );
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [orderModalOpen, setOrderModalOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  const origin =
    typeof window !== 'undefined'
      ? window.location.origin
      : process.env.NEXT_PUBLIC_APP_URL || 'https://kuwi-liart.vercel.app';

  const activeProfileUrl = createdProfile ? `${origin}/c/${createdProfile.slug}` : '';

  const handleCopyUrl = () => {
    if (!activeProfileUrl) return;
    navigator.clipboard.writeText(activeProfileUrl);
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
        jobTitle,
        company,
        phone,
        whatsapp: phone,
        website,
        instagram,
        googleReviewUrl,
        email: isAuthenticated ? undefined : email,
        password: isAuthenticated ? undefined : password,
        bCheck: hpField,
      });

      if (!res.success || !res.slug || !res.cardId) {
        setErrorCode(res.errorCode || 'GENERIC');
        setErrorMsg(res.error || 'تعذر إنشاء بروفايلك المجاني، جرب تاني.');
        return;
      }

      setCreatedProfile({
        cardId: res.cardId,
        slug: res.slug,
        fullName: fullName.trim() || 'بروفايلي على KUWI',
        phone: phone.trim(),
      });
    });
  };

  const previewName = fullName.trim() || 'اسمك الكامل';
  const previewRole = [jobTitle.trim(), company.trim()].filter(Boolean).join(' • ') || 'مجالك أو شركتك';
  const previewInitial = previewName.charAt(0).toUpperCase();

  return (
    <div className="min-h-screen kuwi-ambient-bg text-white font-sans antialiased" dir="rtl">
      <header className="sticky top-3 z-30 px-3 sm:px-4">
        <div className="max-w-5xl mx-auto kuwi-glass-strong rounded-2xl px-4 py-2.5 flex items-center justify-between gap-3">
          <Link href="/" className="flex items-center gap-2.5 min-h-[44px]">
            <span className="w-9 h-9 rounded-xl bg-[#C8FF2E] text-[#0B0B0F] font-black text-sm flex items-center justify-center">
              K
            </span>
            <span className="text-base font-black tracking-tight text-white">KUWI</span>
          </Link>

          <div className="flex items-center gap-2">
            {isAuthenticated ? (
              <Link
                href="/dashboard"
                className="min-h-[44px] px-4 py-2 rounded-xl kuwi-cta-lime text-xs inline-flex items-center gap-1.5"
              >
                <span>لوحة التحكم</span>
                <ArrowUpLeftIcon size={14} />
              </Link>
            ) : (
              <Link
                href="/auth/login?redirect=/free"
                className="min-h-[44px] px-3.5 py-2 rounded-xl bg-white/5 border border-white/10 text-xs font-bold text-[#C8C8D6] hover:text-white inline-flex items-center"
              >
                عندي حساب بالفعل
              </Link>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 pt-8 pb-16">
        {createdProfile ? (
          <section className="max-w-xl mx-auto kuwi-glass rounded-3xl p-6 sm:p-8 flex flex-col gap-5 text-center animate-loyalty-pop">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#7C3AED]/20 border border-[#7C3AED]/45 text-xs font-bold text-[#C8FF2E] self-center">
              <span className="w-5 h-5 rounded-md bg-[#C8FF2E] text-[#0B0B0F] font-black text-[11px] flex items-center justify-center">
                K
              </span>
              <span>KUWI • بروفايل رقمي مجاني</span>
            </div>

            <div>
              <h1 className="text-2xl sm:text-3xl font-black text-white" style={{ textWrap: 'balance' }}>
                بروفايلك المجاني جاهز على KUWI!
              </h1>
              <p className="text-sm text-[#C8C8D6] mt-2 leading-relaxed">
                شارك رابطك مع أي عميل أو زميل دلوقتي، وتقدر تطلب كارتك الذكي في أي وقت.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-[#13131A] border border-white/10 flex flex-col gap-3">
              <div className="text-xs font-medium text-[#9A9AB0]">رابط بروفايلك المباشر</div>
              <div className="text-xs sm:text-sm font-mono text-[#C8FF2E] break-all" dir="ltr">
                {activeProfileUrl}
              </div>
              <button
                type="button"
                onClick={handleCopyUrl}
                className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-white/5 border border-white/10 hover:border-[#C8FF2E]/45 text-xs font-bold text-white flex items-center justify-center gap-2 cursor-pointer transition"
              >
                {copiedUrl ? <CheckIcon size={16} className="text-[#C8FF2E]" /> : <CopyIcon size={16} />}
                <span>{copiedUrl ? 'تم نسخ الرابط ✓' : 'نسخ رابط البروفايل'}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Link
                href={`/c/${encodeURIComponent(createdProfile.slug)}`}
                className="min-h-[48px] px-4 py-3 kuwi-cta-violet rounded-2xl text-sm flex items-center justify-center gap-2"
              >
                <span>افتح البروفايل العام</span>
                <ArrowUpLeftIcon size={16} />
              </Link>
              <Link
                href="/dashboard"
                className="min-h-[48px] px-4 py-3 rounded-2xl bg-white/5 border border-white/12 hover:bg-white/10 text-sm font-bold text-white flex items-center justify-center gap-2 transition"
              >
                <span>تعديل من لوحة التحكم</span>
              </Link>
            </div>

            <div className="pt-3 border-t border-white/10 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => setOrderModalOpen(true)}
                className="w-full min-h-[52px] px-5 py-3 kuwi-cta-lime rounded-2xl text-sm sm:text-base flex items-center justify-center gap-2 cursor-pointer"
              >
                <CreditCardIcon size={18} />
                <span>اطلب كارتك</span>
              </button>
              <p className="text-xs text-[#9A9AB0]">
                نفس البروفايل بتاعك بيتربط بكارت KUWI الذكي فور تأكيد الطلب.
              </p>
            </div>
          </section>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left/Top: 1-Screen Signup Form */}
            <section className="lg:col-span-7 kuwi-glass rounded-3xl p-5 sm:p-8 flex flex-col gap-5">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#7C3AED]/20 border border-[#7C3AED]/45 text-[#C8FF2E] text-xs font-bold">
                    <SparklesIcon size={14} />
                    <span>مجاني بالكامل • رابط جاهز في دقيقة</span>
                  </span>
                  <Link
                    href="/start"
                    className="min-h-[36px] px-3 py-1 rounded-full bg-white/5 border border-white/10 text-[11px] font-bold text-[#C8FF2E] hover:bg-white/10 inline-flex items-center"
                  >
                    إعداد سريع في 30 ثانية ←
                  </Link>
                </div>
                <h1 className="text-2xl sm:text-4xl font-black text-white leading-tight" style={{ textWrap: 'balance' }}>
                  اعمل بروفايلك المجاني على KUWI
                </h1>
                <p className="text-sm text-[#C8C8D6] mt-2 leading-relaxed">
                  جهّز صفحتك الرقمية بأرقامك وحساباتك وزر حفظ جهة الاتصال، وشاركها فوراً مع الناس — ولو احتجت الكارت الذكي تقدر تطلبه في أي وقت.
                </p>
              </div>

              {errorMsg && (
                <div className="p-3.5 rounded-2xl bg-rose-500/15 border border-rose-500/40 text-rose-200 text-xs font-bold text-center flex flex-col items-center gap-2 animate-loyalty-shake">
                  <span>{errorMsg}</span>
                  {errorCode === 'EMAIL_EXISTS' && (
                    <Link
                      href="/auth/login?redirect=/free"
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

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label htmlFor="free-full-name" className="block text-xs font-medium text-[#C8C8D6] mb-1.5">
                      الاسم الكامل *
                    </label>
                    <input
                      id="free-full-name"
                      type="text"
                      required
                      minLength={2}
                      maxLength={80}
                      autoComplete="name"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="مثال: سارة محمود"
                      className="w-full px-3.5 py-3 text-base sm:text-sm kuwi-input"
                    />
                  </div>

                  <div>
                    <label htmlFor="free-job-title" className="block text-xs font-medium text-[#C8C8D6] mb-1.5">
                      المسمى الوظيفي أو التخصص
                    </label>
                    <input
                      id="free-job-title"
                      type="text"
                      maxLength={80}
                      value={jobTitle}
                      onChange={(e) => setJobTitle(e.target.value)}
                      placeholder="مثال: مهندسة ديكور"
                      className="w-full px-3.5 py-3 text-base sm:text-sm kuwi-input"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label htmlFor="free-phone" className="block text-xs font-medium text-[#C8C8D6] mb-1.5">
                      رقم الموبايل / واتساب
                    </label>
                    <input
                      id="free-phone"
                      type="tel"
                      dir="ltr"
                      inputMode="numeric"
                      autoComplete="tel"
                      maxLength={20}
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="01012345678"
                      className="w-full px-3.5 py-3 text-base sm:text-sm font-mono text-left kuwi-input"
                    />
                  </div>

                  <div>
                    <label htmlFor="free-company" className="block text-xs font-medium text-[#C8C8D6] mb-1.5">
                      الشركة أو العيادة (اختياري)
                    </label>
                    <input
                      id="free-company"
                      type="text"
                      maxLength={80}
                      value={company}
                      onChange={(e) => setCompany(e.target.value)}
                      placeholder="اسم المكان أو البراند"
                      className="w-full px-3.5 py-3 text-base sm:text-sm kuwi-input"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label htmlFor="free-instagram" className="block text-xs font-medium text-[#C8C8D6] mb-1.5">
                      إنستجرام (اختياري)
                    </label>
                    <input
                      id="free-instagram"
                      type="text"
                      dir="ltr"
                      maxLength={120}
                      value={instagram}
                      onChange={(e) => setInstagram(e.target.value)}
                      placeholder="@username"
                      className="w-full px-3.5 py-3 text-base sm:text-sm font-mono text-left kuwi-input"
                    />
                  </div>

                  <div>
                    <label htmlFor="free-website" className="block text-xs font-medium text-[#C8C8D6] mb-1.5">
                      الموقع الإلكتروني (اختياري)
                    </label>
                    <input
                      id="free-website"
                      type="text"
                      dir="ltr"
                      maxLength={200}
                      value={website}
                      onChange={(e) => setWebsite(e.target.value)}
                      placeholder="example.com"
                      className="w-full px-3.5 py-3 text-base sm:text-sm font-mono text-left kuwi-input"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="free-google-review" className="block text-xs font-medium text-[#C8C8D6] mb-1.5">
                    رابط تقييمات جوجل (اختياري للمحلات والعيادات)
                  </label>
                  <input
                    id="free-google-review"
                    type="url"
                    dir="ltr"
                    value={googleReviewUrl}
                    onChange={(e) => setGoogleReviewUrl(e.target.value)}
                    placeholder="https://g.page/r/..."
                    className="w-full px-3.5 py-3 text-base sm:text-sm font-mono text-left kuwi-input"
                  />
                </div>

                {isAuthenticated ? (
                  <div className="p-3.5 rounded-2xl bg-white/[0.04] border border-white/10 text-xs text-[#C8C8D6] flex items-center justify-between gap-2">
                    <span>هيتفتح البروفايل على حسابك الحالي:</span>
                    <span className="font-mono text-white truncate" dir="ltr">
                      {userEmail}
                    </span>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2 border-t border-white/10">
                    <div>
                      <label htmlFor="free-email" className="block text-xs font-medium text-[#C8C8D6] mb-1.5">
                        البريد الإلكتروني لحفظ بروفايلك *
                      </label>
                      <input
                        id="free-email"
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
                      <label htmlFor="free-password" className="block text-xs font-medium text-[#C8C8D6] mb-1.5">
                        كلمة السر *
                      </label>
                      <input
                        id="free-password"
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

                <p className="text-[11px] text-[#9A9AB0] leading-relaxed">
                  بإنشاء بروفايلك المجاني، أنت بتوافق على{' '}
                  <Link href="/terms" className="underline text-[#C8C8D6] hover:text-white">
                    الشروط والأحكام
                  </Link>{' '}
                  و{' '}
                  <Link href="/privacy" className="underline text-[#C8C8D6] hover:text-white">
                    سياسة الخصوصية
                  </Link>
                  .
                </p>

                <button
                  type="submit"
                  disabled={isPending}
                  className="w-full min-h-[54px] py-3.5 px-6 kuwi-cta-lime rounded-2xl text-base flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  <span>{isPending ? 'جاري تجهيز بروفايلك...' : 'اعمل بروفايلك المجاني دلوقتي'}</span>
                  <ArrowUpLeftIcon size={18} />
                </button>
              </form>
            </section>

            {/* Right: Live Preview with Small KUWI Badge + Order Card Preview */}
            <aside className="lg:col-span-5 lg:sticky lg:top-24">
              <div className="kuwi-glass rounded-3xl p-5 sm:p-6 flex flex-col gap-4 border-[#7C3AED]/35">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#7C3AED]/20 border border-[#7C3AED]/45 text-[11px] font-bold text-[#C8FF2E]">
                    <span className="w-4 h-4 rounded bg-[#C8FF2E] text-[#0B0B0F] font-black text-[10px] flex items-center justify-center">
                      K
                    </span>
                    <span>KUWI • بروفايل مجاني</span>
                  </span>
                  <span className="text-[11px] text-[#9A9AB0]">معاينة حية</span>
                </div>

                <div className="text-center py-3">
                  <div className="w-20 h-20 rounded-full bg-[#7C3AED]/25 border border-[#7C3AED]/50 mx-auto mb-3 flex items-center justify-center text-2xl font-black text-white">
                    {previewInitial}
                  </div>
                  <div className="text-xl font-black text-white truncate">{previewName}</div>
                  <div className="text-xs text-[#9A9AB0] mt-1 truncate">{previewRole}</div>
                </div>

                <div className="flex flex-col gap-2.5">
                  <div className="min-h-[46px] px-4 py-2.5 rounded-2xl bg-[#C8FF2E] text-[#0B0B0F] text-xs font-bold flex items-center justify-center gap-2">
                    <DownloadIcon size={15} />
                    <span>حفظ جهة الاتصال (.vcf)</span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="p-3 rounded-xl bg-white/[0.05] border border-white/10 flex items-center justify-between text-[#C8C8D6]">
                      <span className="truncate font-mono" dir="ltr">
                        {phone.trim() || '010XXXXXXXX'}
                      </span>
                      <PhoneIcon size={14} className="text-[#C8FF2E] shrink-0" />
                    </div>
                    <div className="p-3 rounded-xl bg-white/[0.05] border border-white/10 flex items-center justify-between text-[#C8C8D6]">
                      <span>واتساب مباشر</span>
                      <WhatsAppIcon size={14} className="text-emerald-400 shrink-0" />
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-white/10 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-[11px] text-[#C8C8D6]">
                    <span className="w-5 h-5 rounded-md bg-[#C8FF2E] text-[#0B0B0F] font-black text-[10px] flex items-center justify-center">
                      K
                    </span>
                    <span>بروفايل مجاني من KUWI</span>
                  </div>
                  <span className="px-3 py-1.5 rounded-xl bg-[#C8FF2E]/15 border border-[#C8FF2E]/45 text-[#C8FF2E] text-[11px] font-bold inline-flex items-center gap-1">
                    <CreditCardIcon size={12} />
                    <span>اطلب كارتك</span>
                  </span>
                </div>
              </div>
            </aside>
          </div>
        )}
      </main>

      {createdProfile && (
        <OrderCardModal
          open={orderModalOpen}
          onClose={() => setOrderModalOpen(false)}
          sourceCardId={createdProfile.cardId}
          sourceSlug={createdProfile.slug}
          sourceSurface="free_signup"
          defaultName={createdProfile.fullName}
          defaultPhone={createdProfile.phone}
          isOwner={true}
        />
      )}
    </div>
  );
}
