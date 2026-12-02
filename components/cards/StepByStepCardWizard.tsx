'use client';

import React, { useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { CardSurfaceTheme } from '@/types/smart-cards';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import { activateAccountForCardAction } from '@/app/actions/cards';
import LiveCardMiniPreview from '@/components/cards/LiveCardMiniPreview';
import {
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  FacebookIcon,
  GlobeIcon,
  GoogleIcon,
  InstagramIcon,
  LinkedInIcon,
  SparklesIcon,
  TelegramIcon,
  TikTokIcon,
  XSocialIcon,
  YouTubeIcon,
} from '@/components/ui/Icons';

export interface WizardCardData {
  fullName: string;
  jobTitle: string;
  company: string;
  phone: string;
  whatsapp: string;
  linkedin: string;
  instagram: string;
  facebook: string;
  tiktok: string;
  telegram: string;
  x: string;
  youtube: string;
  website: string;
  surfaceTheme: CardSurfaceTheme;
}

export interface StepSaveResult {
  success: boolean;
  error?: string;
  slug?: string;
  cardId?: string;
}

interface StepByStepCardWizardProps {
  mode: 'activate' | 'onboarding';
  code?: string;
  userEmail: string | null;
  initialValues?: Partial<WizardCardData>;
  existingSlug?: string | null;
  onSaveStep: (data: Partial<WizardCardData>, cardId?: string) => Promise<StepSaveResult>;
  topRightAction?: React.ReactNode;
}

type SocialKey = 'instagram' | 'facebook' | 'linkedin' | 'tiktok' | 'telegram' | 'x' | 'youtube' | 'website';

const SOCIAL_OPTIONS: Array<{
  key: SocialKey;
  label: string;
  placeholder: string;
  icon: React.ReactNode;
}> = [
  { key: 'instagram', label: 'Instagram', placeholder: '@username أو الرابط', icon: <InstagramIcon size={16} /> },
  { key: 'facebook', label: 'Facebook', placeholder: 'اسم الحساب أو الرابط', icon: <FacebookIcon size={16} /> },
  { key: 'linkedin', label: 'LinkedIn', placeholder: 'اسم الحساب أو الرابط', icon: <LinkedInIcon size={16} /> },
  { key: 'tiktok', label: 'TikTok', placeholder: '@username', icon: <TikTokIcon size={16} /> },
  { key: 'telegram', label: 'Telegram', placeholder: '@username', icon: <TelegramIcon size={16} /> },
  { key: 'x', label: 'X / Twitter', placeholder: '@username', icon: <XSocialIcon size={16} /> },
  { key: 'youtube', label: 'YouTube', placeholder: '@channel أو الرابط', icon: <YouTubeIcon size={16} /> },
  { key: 'website', label: 'الموقع', placeholder: 'example.com', icon: <GlobeIcon size={16} /> },
];

export default function StepByStepCardWizard({
  mode,
  code,
  userEmail,
  initialValues,
  existingSlug,
  onSaveStep,
  topRightAction,
}: StepByStepCardWizardProps) {
  const router = useRouter();
  const [currentEmail, setCurrentEmail] = useState<string | null>(userEmail);
  const [step, setStep] = useState<number>(userEmail ? 1 : 0);
  const [cardId, setCardId] = useState<string | undefined>(undefined);
  const [savedSlug, setSavedSlug] = useState<string>(existingSlug || '');

  // Auth step 0 state (when mode === 'activate' and visitor not signed in)
  const [authMode, setAuthMode] = useState<'signup' | 'signin'>('signup');
  const [accountEmail, setAccountEmail] = useState('');
  const [accountPassword, setAccountPassword] = useState('');
  const [oauthPending, setOauthPending] = useState(false);

  // Card Data state
  const [fullName, setFullName] = useState(initialValues?.fullName || '');
  const [jobTitle, setJobTitle] = useState(initialValues?.jobTitle || '');
  const [company, setCompany] = useState(initialValues?.company || '');
  const [phone, setPhone] = useState(initialValues?.phone || '');
  const [whatsapp, setWhatsapp] = useState(initialValues?.whatsapp || '');
  const [sameWhatsapp, setSameWhatsapp] = useState<boolean>(
    Boolean(initialValues?.phone && initialValues?.whatsapp === initialValues?.phone)
  );
  const [linkedin, setLinkedin] = useState(initialValues?.linkedin || '');
  const [instagram, setInstagram] = useState(initialValues?.instagram || '');
  const [facebook, setFacebook] = useState(initialValues?.facebook || '');
  const [tiktok, setTiktok] = useState(initialValues?.tiktok || '');
  const [telegram, setTelegram] = useState(initialValues?.telegram || '');
  const [xHandle, setXHandle] = useState(initialValues?.x || '');
  const [youtube, setYoutube] = useState(initialValues?.youtube || '');
  const [website, setWebsite] = useState(initialValues?.website || '');

  const [selectedSocials, setSelectedSocials] = useState<SocialKey[]>(() => {
    const initial: SocialKey[] = [];
    if (initialValues?.instagram) initial.push('instagram');
    if (initialValues?.facebook) initial.push('facebook');
    if (initialValues?.linkedin) initial.push('linkedin');
    if (initialValues?.tiktok) initial.push('tiktok');
    if (initialValues?.telegram) initial.push('telegram');
    if (initialValues?.x) initial.push('x');
    if (initialValues?.youtube) initial.push('youtube');
    if (initialValues?.website) initial.push('website');
    return initial;
  });

  const [saveBadge, setSaveBadge] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  // Touch swipe detection
  const touchStartX = useRef<number | null>(null);
  const touchStartY = useRef<number | null>(null);

  const totalQuestionSteps = 5;
  const progressPercent = step === 0 ? 8 : Math.round((step / totalQuestionSteps) * 100);

  const socialValueMap: Record<SocialKey, { value: string; setter: (v: string) => void }> = {
    instagram: { value: instagram, setter: setInstagram },
    facebook: { value: facebook, setter: setFacebook },
    linkedin: { value: linkedin, setter: setLinkedin },
    tiktok: { value: tiktok, setter: setTiktok },
    telegram: { value: telegram, setter: setTelegram },
    x: { value: xHandle, setter: setXHandle },
    youtube: { value: youtube, setter: setYoutube },
    website: { value: website, setter: setWebsite },
  };

  const toggleSocialOption = (key: SocialKey) => {
    setSelectedSocials((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const getStepPatch = (targetStep: number): Partial<WizardCardData> => {
    if (targetStep === 1) return { fullName: fullName.trim() };
    if (targetStep === 2) return { jobTitle: jobTitle.trim() };
    if (targetStep === 3) return { company: company.trim() };
    if (targetStep === 4) {
      const effectiveWa = sameWhatsapp ? phone.trim() : whatsapp.trim();
      return { phone: phone.trim(), whatsapp: effectiveWa };
    }
    return {
      linkedin: linkedin.trim(),
      instagram: instagram.trim(),
      facebook: facebook.trim(),
      tiktok: tiktok.trim(),
      telegram: telegram.trim(),
      x: xHandle.trim(),
      youtube: youtube.trim(),
      website: website.trim(),
      surfaceTheme: 'obsidian',
    };
  };

  const handleGoogleAuth = async () => {
    setErrorMsg(null);
    const supabase = createSupabaseBrowserClient();
    if (!supabase) {
      setErrorMsg('إعدادات المصادقة مش متوفرة حالياً.');
      return;
    }
    setOauthPending(true);
    try {
      const nextUrl = code ? `/activate/${encodeURIComponent(code)}` : '/dashboard';
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextUrl)}`,
        },
      });
      if (error) {
        setErrorMsg('تعذر فتح Google، جرب الإيميل وكلمة السر.');
        setOauthPending(false);
      }
    } catch {
      setErrorMsg('حصلت مشكلة في الاتصال بـ Google.');
      setOauthPending(false);
    }
  };

  const handleAuthSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!code) return;
    setErrorMsg(null);
    startTransition(async () => {
      const res = await activateAccountForCardAction({
        code,
        authMode,
        email: accountEmail,
        password: accountPassword,
        displayName: fullName,
      });
      if (!res.success) {
        setErrorMsg(res.error || 'تعذر التحقق من الحساب.');
        return;
      }
      setCurrentEmail(res.email || accountEmail);
      setStep(1);
    });
  };

  const persistAndAdvance = (skipCurrent: boolean) => {
    setErrorMsg(null);

    if (step === 1 && !fullName.trim()) {
      setErrorMsg('اكتب اسمك اللي هيظهر على الكارت الأول.');
      return;
    }

    const patch = skipCurrent && step > 1 ? {} : getStepPatch(step);
    const isFinalStep = step >= totalQuestionSteps;

    startTransition(async () => {
      try {
        const res = await onSaveStep(patch, cardId);
        if (!res.success) {
          setErrorMsg(res.error || 'تعذر حفظ الخطوة، جرب تاني.');
          return;
        }

        if (res.cardId) setCardId(res.cardId);
        const nextSlug = res.slug || savedSlug;
        if (nextSlug) setSavedSlug(nextSlug);
        setSaveBadge('تم الحفظ ✓');
        setTimeout(() => setSaveBadge(null), 1800);

        if (isFinalStep) {
          if (nextSlug) {
            const target = `/c/${encodeURIComponent(nextSlug)}?activated=1`;
            router.replace(target);
            router.refresh();
          } else {
            router.replace('/dashboard');
            router.refresh();
          }
          return;
        }

        setStep((s) => Math.min(totalQuestionSteps, s + 1));
      } catch {
        setErrorMsg('حصل خطأ في الاتصال، اضغط متابعة مرة تانية.');
      }
    });
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    const tag = (e.target as HTMLElement)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    touchStartX.current = e.touches[0].clientX;
    touchStartY.current = e.touches[0].clientY;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null || touchStartY.current === null || step === 0 || isPending) {
      touchStartX.current = null;
      touchStartY.current = null;
      return;
    }

    const dx = e.changedTouches[0].clientX - touchStartX.current;
    const dy = e.changedTouches[0].clientY - touchStartY.current;
    touchStartX.current = null;
    touchStartY.current = null;

    if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.4) return;

    // In RTL: swiping right advances to next question, swiping left goes back
    if (dx > 0 && step < totalQuestionSteps) {
      persistAndAdvance(false);
    } else if (dx < 0 && step > 1) {
      setErrorMsg(null);
      setStep((s) => Math.max(1, s - 1));
    }
  };

  const effectiveWhatsApp = sameWhatsapp ? phone : whatsapp;

  return (
    <div
      className="min-h-screen kuwi-ambient-bg text-white font-sans antialiased py-6 px-3.5 sm:py-10 sm:px-6 pb-[env(safe-area-inset-bottom)]"
      dir="rtl"
    >
      <div className="max-w-5xl mx-auto flex flex-col gap-6">
        {/* Top Bar */}
        <header className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-xl bg-[#C8FF2E] text-[#0B0B0F] font-black text-sm flex items-center justify-center shrink-0">
              K
            </span>
            <div className="min-w-0">
              <div className="text-sm font-black text-white truncate">
                {mode === 'activate' ? `تفعيل كارت ${code || ''}` : 'تجهيز بطاقتك الذكية'}
              </div>
              <div className="text-xs text-[#9A9AB0] font-mono truncate" dir="ltr">
                {currentEmail || 'خطوة سريعة لربط بطاقتك'}
              </div>
            </div>
          </div>

          {topRightAction && <div className="shrink-0">{topRightAction}</div>}
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Question Card (Swipeable, 1 Question Per Screen) */}
          <div
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
            className="lg:col-span-7 kuwi-glass rounded-3xl p-5 sm:p-8 flex flex-col gap-6"
          >
            {/* Progress Bar */}
            <div>
              <div className="flex items-center justify-between text-xs font-bold mb-2.5">
                <span className="inline-flex items-center gap-1.5 text-[#C8FF2E]">
                  <SparklesIcon size={15} />
                  <span>
                    {step === 0 ? 'حسابك الأول' : `سؤال ${step} من ${totalQuestionSteps}`}
                  </span>
                </span>
                <span className="text-[#C8C8D6]">
                  {isPending ? 'جاري الحفظ...' : saveBadge || `${progressPercent}%`}
                </span>
              </div>

              <div className="w-full h-2.5 rounded-full bg-white/10 overflow-hidden p-0.5">
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{
                    width: `${progressPercent}%`,
                    background: 'linear-gradient(90deg, #7C3AED 0%, #C8FF2E 100%)',
                  }}
                />
              </div>
            </div>

            {errorMsg && (
              <div className="p-3.5 rounded-2xl bg-rose-500/15 border border-rose-500/40 text-rose-200 text-xs font-bold text-center animate-loyalty-shake">
                {errorMsg}
              </div>
            )}

            {/* STEP 0: Quick Account Link (when activating printed card while logged out) */}
            {step === 0 && (
              <div className="flex flex-col gap-5 animate-loyalty-pop">
                <div>
                  <h1 className="text-2xl sm:text-3xl font-black text-white mb-1.5">
                    يلا نربط الكارت بحسابك في 30 ثانية
                  </h1>
                  <p className="text-sm text-[#C8C8D6] leading-relaxed">
                    ادخل بضغطة واحدة بحساب Google أو الإيميل عشان تقدر تعدّل رابطك وأرقامك في أي وقت، وهنكمّل الباقي خطوة بخطوة.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleGoogleAuth}
                  disabled={oauthPending || isPending}
                  className="w-full min-h-[54px] px-5 py-3 bg-white hover:bg-neutral-100 active:scale-[0.98] text-[#0B0B0F] font-bold text-sm rounded-2xl flex items-center justify-center gap-3 cursor-pointer transition"
                >
                  <GoogleIcon size={20} />
                  <span>{oauthPending ? 'جاري التحويل...' : 'المتابعة بحساب Google'}</span>
                </button>

                <div className="flex items-center gap-3">
                  <div className="flex-1 h-px bg-white/10" />
                  <span className="text-xs text-[#9A9AB0]">أو بالإيميل وكلمة السر</span>
                  <div className="flex-1 h-px bg-white/10" />
                </div>

                <div className="grid grid-cols-2 gap-1.5 p-1 bg-white/5 rounded-2xl border border-white/10">
                  <button
                    type="button"
                    onClick={() => setAuthMode('signup')}
                    className={`min-h-[44px] rounded-xl text-xs font-bold cursor-pointer transition ${
                      authMode === 'signup' ? 'bg-[#7C3AED] text-white' : 'text-[#C8C8D6]'
                    }`}
                  >
                    حساب جديد
                  </button>
                  <button
                    type="button"
                    onClick={() => setAuthMode('signin')}
                    className={`min-h-[44px] rounded-xl text-xs font-bold cursor-pointer transition ${
                      authMode === 'signin' ? 'bg-[#7C3AED] text-white' : 'text-[#C8C8D6]'
                    }`}
                  >
                    عندي حساب
                  </button>
                </div>

                <form onSubmit={handleAuthSubmit} className="flex flex-col gap-3.5">
                  <input
                    type="email"
                    required
                    dir="ltr"
                    value={accountEmail}
                    onChange={(e) => setAccountEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full px-4 py-3 text-sm font-mono text-left kuwi-input"
                  />
                  <input
                    type="password"
                    required
                    minLength={6}
                    dir="ltr"
                    value={accountPassword}
                    onChange={(e) => setAccountPassword(e.target.value)}
                    placeholder="كلمة السر (6 خانات على الأقل)"
                    className="w-full px-4 py-3 text-sm font-mono text-left kuwi-input"
                  />
                  <button
                    type="submit"
                    disabled={isPending || oauthPending}
                    className="w-full min-h-[52px] kuwi-cta-lime rounded-2xl text-sm flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <span>{isPending ? 'جاري التجهيز...' : 'ابدأ تجهيز بطاقتي ←'}</span>
                  </button>
                </form>
              </div>
            )}

            {/* STEP 1: Name */}
            {step === 1 && (
              <div className="flex flex-col gap-5 animate-loyalty-pop">
                <div>
                  <h1 className="text-2xl sm:text-3xl font-black text-white mb-1.5">
                    اسمك إيه؟
                  </h1>
                  <p className="text-sm text-[#C8C8D6]">
                    الاسم اللي هيظهر للناس أول ما يلمسوا الكارت أو يمسحوا الـ QR.
                  </p>
                </div>

                <input
                  type="text"
                  autoFocus
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      persistAndAdvance(false);
                    }
                  }}
                  placeholder="مثال: كريم محمود"
                  className="w-full min-h-[58px] px-5 py-3.5 text-lg font-bold kuwi-input"
                />

                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => persistAndAdvance(false)}
                  className="w-full min-h-[54px] kuwi-cta-lime rounded-2xl text-base flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>التالي</span>
                  <ChevronLeftIcon size={18} />
                </button>
              </div>
            )}

            {/* STEP 2: Job Title */}
            {step === 2 && (
              <div className="flex flex-col gap-5 animate-loyalty-pop">
                <div>
                  <h2 className="text-2xl sm:text-3xl font-black text-white mb-1.5">
                    مسمّاك الوظيفي أو شغلك إيه؟
                  </h2>
                  <p className="text-sm text-[#C8C8D6]">
                    مثال: مهندس مدني، مدير مبيعات، دكتور أسنان، أو صاحب براند.
                  </p>
                </div>

                <input
                  type="text"
                  autoFocus
                  value={jobTitle}
                  onChange={(e) => setJobTitle(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      persistAndAdvance(false);
                    }
                  }}
                  placeholder="مثال: مدير تطوير الأعمال"
                  className="w-full min-h-[58px] px-5 py-3.5 text-lg font-bold kuwi-input"
                />

                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="min-h-[52px] px-4 kuwi-glass-interactive rounded-2xl text-xs font-bold text-[#C8C8D6] flex items-center gap-1 cursor-pointer"
                  >
                    <ChevronRightIcon size={16} />
                    <span>رجوع</span>
                  </button>
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => persistAndAdvance(true)}
                    className="min-h-[52px] px-5 kuwi-glass-interactive rounded-2xl text-sm font-bold text-[#C8C8D6] cursor-pointer"
                  >
                    تخطي
                  </button>
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => persistAndAdvance(false)}
                    className="flex-1 min-h-[52px] kuwi-cta-lime rounded-2xl text-base flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <span>التالي</span>
                    <ChevronLeftIcon size={18} />
                  </button>
                </div>
              </div>
            )}

            {/* STEP 3: Company */}
            {step === 3 && (
              <div className="flex flex-col gap-5 animate-loyalty-pop">
                <div>
                  <h2 className="text-2xl sm:text-3xl font-black text-white mb-1.5">
                    اسم شركتك أو نشاطك؟
                  </h2>
                  <p className="text-sm text-[#C8C8D6]">
                    لو شغال حر (Freelancer) أو مش حابب تضيف شركة، اضغط تخطي.
                  </p>
                </div>

                <input
                  type="text"
                  autoFocus
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      persistAndAdvance(false);
                    }
                  }}
                  placeholder="اسم الشركة أو العيادة أو الاستوديو"
                  className="w-full min-h-[58px] px-5 py-3.5 text-lg font-bold kuwi-input"
                />

                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setStep(2)}
                    className="min-h-[52px] px-4 kuwi-glass-interactive rounded-2xl text-xs font-bold text-[#C8C8D6] flex items-center gap-1 cursor-pointer"
                  >
                    <ChevronRightIcon size={16} />
                    <span>رجوع</span>
                  </button>
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => persistAndAdvance(true)}
                    className="min-h-[52px] px-5 kuwi-glass-interactive rounded-2xl text-sm font-bold text-[#C8C8D6] cursor-pointer"
                  >
                    تخطي
                  </button>
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => persistAndAdvance(false)}
                    className="flex-1 min-h-[52px] kuwi-cta-lime rounded-2xl text-base flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <span>التالي</span>
                    <ChevronLeftIcon size={18} />
                  </button>
                </div>
              </div>
            )}

            {/* STEP 4: Phone & WhatsApp */}
            {step === 4 && (
              <div className="flex flex-col gap-5 animate-loyalty-pop">
                <div>
                  <h2 className="text-2xl sm:text-3xl font-black text-white mb-1.5">
                    رقم موبايلك والواتساب؟
                  </h2>
                  <p className="text-sm text-[#C8C8D6]">
                    ده الرقم اللي هيتحفظ في تليفون عميلك بلمسة واحدة على «حفظ جهة الاتصال».
                  </p>
                </div>

                <div className="flex flex-col gap-3.5">
                  <div>
                    <label className="block text-xs font-bold text-[#C8C8D6] mb-1.5">
                      رقم الموبايل
                    </label>
                    <input
                      type="tel"
                      autoFocus
                      dir="ltr"
                      inputMode="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="010xxxxxxxx"
                      className="w-full min-h-[56px] px-5 py-3 text-lg font-mono text-left kuwi-input"
                    />
                  </div>

                  <label className="min-h-[46px] px-4 py-2.5 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-between gap-3 cursor-pointer">
                    <span className="text-xs font-bold text-white">نفس الرقم شغال واتساب</span>
                    <input
                      type="checkbox"
                      checked={sameWhatsapp}
                      onChange={(e) => setSameWhatsapp(e.target.checked)}
                      className="w-5 h-5 accent-[#C8FF2E] cursor-pointer"
                    />
                  </label>

                  {!sameWhatsapp && (
                    <div>
                      <label className="block text-xs font-bold text-[#C8C8D6] mb-1.5">
                        رقم الواتساب (لو مختلف)
                      </label>
                      <input
                        type="tel"
                        dir="ltr"
                        inputMode="tel"
                        value={whatsapp}
                        onChange={(e) => setWhatsapp(e.target.value)}
                        placeholder="011xxxxxxxx"
                        className="w-full min-h-[54px] px-5 py-3 text-base font-mono text-left kuwi-input"
                      />
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setStep(3)}
                    className="min-h-[52px] px-4 kuwi-glass-interactive rounded-2xl text-xs font-bold text-[#C8C8D6] flex items-center gap-1 cursor-pointer"
                  >
                    <ChevronRightIcon size={16} />
                    <span>رجوع</span>
                  </button>
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => persistAndAdvance(true)}
                    className="min-h-[52px] px-5 kuwi-glass-interactive rounded-2xl text-sm font-bold text-[#C8C8D6] cursor-pointer"
                  >
                    تخطي
                  </button>
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => persistAndAdvance(false)}
                    className="flex-1 min-h-[52px] kuwi-cta-lime rounded-2xl text-base flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <span>التالي</span>
                    <ChevronLeftIcon size={18} />
                  </button>
                </div>
              </div>
            )}

            {/* STEP 5: Tappable Social Account Chips + Username/Link Only */}
            {step === 5 && (
              <div className="flex flex-col gap-5 animate-loyalty-pop">
                <div>
                  <h2 className="text-2xl sm:text-3xl font-black text-white mb-1.5">
                    تحب تضيف حساباتك؟
                  </h2>
                  <p className="text-sm text-[#C8C8D6]">
                    اختار المنصات اللي عايزها واكتب اليوزرنيم أو الرابط بس — وتقدر تعدلهم في أي وقت.
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  {SOCIAL_OPTIONS.map((opt) => {
                    const active = selectedSocials.includes(opt.key);
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => toggleSocialOption(opt.key)}
                        className={`min-h-[44px] px-3.5 py-2 rounded-2xl border text-xs font-bold inline-flex items-center gap-2 transition cursor-pointer ${
                          active
                            ? 'bg-[#7C3AED] border-[#C8FF2E] text-white shadow-[0_8px_20px_-8px_rgba(124,58,237,0.7)]'
                            : 'bg-white/5 border-white/12 text-[#C8C8D6] hover:border-white/30'
                        }`}
                      >
                        {opt.icon}
                        <span>{opt.label}</span>
                        {active && <CheckIcon size={14} className="text-[#C8FF2E]" />}
                      </button>
                    );
                  })}
                </div>

                {selectedSocials.length > 0 && (
                  <div className="flex flex-col gap-3">
                    {selectedSocials.map((key) => {
                      const meta = SOCIAL_OPTIONS.find((o) => o.key === key)!;
                      const binding = socialValueMap[key];
                      return (
                        <div key={key} className="flex flex-col gap-1">
                          <label className="text-xs font-bold text-[#C8C8D6] flex items-center gap-1.5">
                            {meta.icon}
                            <span>{meta.label} (اليوزرنيم أو الرابط)</span>
                          </label>
                          <input
                            type="text"
                            dir="ltr"
                            value={binding.value}
                            onChange={(e) => binding.setter(e.target.value)}
                            placeholder={meta.placeholder}
                            className="w-full min-h-[50px] px-4 py-2.5 text-sm font-mono text-left kuwi-input"
                          />
                        </div>
                      );
                    })}
                  </div>
                )}

                <div className="flex items-center gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => setStep(4)}
                    className="min-h-[52px] px-4 kuwi-glass-interactive rounded-2xl text-xs font-bold text-[#C8C8D6] flex items-center gap-1 cursor-pointer"
                  >
                    <ChevronRightIcon size={16} />
                    <span>رجوع</span>
                  </button>
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => persistAndAdvance(true)}
                    className="min-h-[52px] px-4 kuwi-glass-interactive rounded-2xl text-xs font-bold text-[#C8C8D6] cursor-pointer"
                  >
                    تخطي وإنهاء
                  </button>
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => persistAndAdvance(false)}
                    className="flex-1 min-h-[52px] kuwi-cta-lime rounded-2xl text-sm sm:text-base flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <CheckIcon size={18} />
                    <span>{isPending ? 'جاري فتح البطاقة...' : 'حفظ وفتح بطاقتي'}</span>
                  </button>
                </div>
              </div>
            )}

            <p className="text-[11px] text-[#9A9AB0] text-center">
              تقدر تسحب يمين أو شمال للتنقل بين الأسئلة • كل خطوة بتتحفظ تلقائياً
            </p>
          </div>

          {/* Live Card Preview filling in real time */}
          <aside className="lg:col-span-5 lg:sticky lg:top-6 flex flex-col gap-2.5">
            <div className="text-xs font-bold text-[#C8C8D6] px-1">
              بطاقتك بتتجهز قدامك لحظة بلحظة
            </div>
            <LiveCardMiniPreview
              fullName={fullName}
              jobTitle={jobTitle}
              company={company}
              phone={phone}
              whatsapp={effectiveWhatsApp}
              linkedin={linkedin}
              instagram={instagram}
              facebook={facebook}
              tiktok={tiktok}
              telegram={telegram}
              x={xHandle}
              youtube={youtube}
              website={website}
              theme="obsidian"
            />
          </aside>
        </div>
      </div>
    </div>
  );
}
