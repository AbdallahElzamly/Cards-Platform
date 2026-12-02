'use client';

import React, { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  AuthErrorCode,
  merchantSignInAction,
  merchantSignUpAction,
} from '@/app/actions/auth';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import { getKuwiOrderHref } from '@/lib/brand-config';
import { BuildingIcon, GoogleIcon, WhatsAppIcon } from '@/components/ui/Icons';

interface MerchantLoginFormProps {
  redirectTo: string;
  isServerConfigured: boolean;
  missingVars: string[];
  callbackError?: boolean;
  initialMode?: 'signin' | 'signup';
}

export default function MerchantLoginForm({
  redirectTo,
  isServerConfigured,
  missingVars,
  callbackError,
  initialMode = 'signin',
}: MerchantLoginFormProps) {
  const router = useRouter();
  const [mode, setMode] = useState<'signin' | 'signup'>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(
    callbackError ? 'تعذر إكمال الدخول بحساب Google، جرب تاني أو استخدم الإيميل وكلمة السر.' : null
  );
  const [errorCode, setErrorCode] = useState<AuthErrorCode | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [oauthPending, setOauthPending] = useState(false);
  const [isPending, startTransition] = useTransition();

  const b2bWhatsAppHref = getKuwiOrderHref(
    'أهلاً فريق KUWI، عايز أفعّل إيميل معتمد لحساب شركة أو مطعم على منصة KUWI.',
    'تفعيل إيميل معتمد لشركة أو مطعم'
  );

  const handleGoogleSignIn = async () => {
    setErrorMsg(null);
    setErrorCode(null);
    setSuccessMsg(null);
    const supabase = createSupabaseBrowserClient();
    if (!supabase) {
      setErrorMsg('إعدادات المصادقة مش متوفرة حالياً، جرب بعد شوية.');
      return;
    }

    setOauthPending(true);
    try {
      const origin = window.location.origin;
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${origin}/auth/callback?next=${encodeURIComponent(redirectTo)}`,
        },
      });
      if (error) {
        setErrorMsg('تعذر فتح تسجيل الدخول بـ Google، تأكد من تفعيل Google OAuth أو استخدم الإيميل.');
        setOauthPending(false);
      }
    } catch {
      setErrorMsg('حصلت مشكلة في الاتصال بـ Google، جرب تاني.');
      setOauthPending(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setErrorCode(null);
    setSuccessMsg(null);

    startTransition(async () => {
      const res =
        mode === 'signup'
          ? await merchantSignUpAction(email, password)
          : await merchantSignInAction(email, password);

      if (!res.success) {
        setErrorCode(res.errorCode || 'GENERIC');
        setErrorMsg(res.error || 'تعذر تسجيل الدخول، جرب تاني.');
        return;
      }

      setSuccessMsg(res.message || 'تم تسجيل الدخول بنجاح.');
      router.replace(redirectTo);
      router.refresh();
    });
  };

  return (
    <div
      className="min-h-screen kuwi-ambient-bg flex flex-col items-center justify-center p-4 sm:p-6 font-sans text-white"
      dir="rtl"
    >
      <div className="w-full max-w-[440px] kuwi-glass rounded-3xl p-5 sm:p-8 flex flex-col gap-5">
        {/* Brand Header */}
        <div className="flex items-center justify-between">
          <Link href="/" className="inline-flex items-center gap-2.5 group min-h-[44px]">
            <span className="w-9 h-9 rounded-xl bg-[#C8FF2E] text-[#0B0B0F] font-black text-sm flex items-center justify-center transition group-hover:scale-105">
              K
            </span>
            <span className="text-base font-black text-white tracking-tight">KUWI</span>
          </Link>
          <Link
            href="/"
            className="min-h-[44px] inline-flex items-center text-xs font-medium text-[#C8C8D6] hover:text-[#C8FF2E] transition"
          >
            الرئيسية ←
          </Link>
        </div>

        <div>
          <h1 className="text-xl sm:text-2xl font-black text-white mb-1.5" style={{ textWrap: 'balance' }}>
            {mode === 'signup' ? 'افتح حساب كارتك الذكي في دقيقة' : 'أهلاً بيك في حسابك على KUWI'}
          </h1>
          <p className="text-sm text-[#C8C8D6] leading-relaxed" style={{ textWrap: 'pretty' }}>
            {mode === 'signup'
              ? 'ابدأ بحساب Google أو الإيميل وجهّز صفحتك ومواعيدك وأرقامك فوراً قبل ما الكارت يوصلك.'
              : 'ادخل عشان تعدّل أرقامك، تتابع الزيارات، وتتحكم في اللي يظهر على بطاقتك بضغطة زر.'}
          </p>
        </div>

        {!isServerConfigured && (
          <div className="p-4 bg-amber-500/15 border border-amber-500/35 text-amber-200 rounded-2xl text-xs leading-relaxed">
            <div className="font-bold mb-1">تنبيه إعدادات البيئة على السيرفر</div>
            <p>
              متغيرات الاتصال الناقصة:{' '}
              <code className="font-mono bg-black/40 px-1.5 py-0.5 rounded" dir="ltr">
                {missingVars.join(', ')}
              </code>
            </p>
          </div>
        )}

        {errorMsg && (
          <div className="p-3.5 bg-rose-500/15 border border-rose-500/40 text-rose-200 rounded-2xl text-xs font-medium text-center leading-relaxed animate-loyalty-shake flex flex-col items-center gap-2">
            <span>{errorMsg}</span>
            {errorCode === 'EMAIL_EXISTS' && (
              <button
                type="button"
                onClick={() => {
                  setMode('signin');
                  setErrorMsg(null);
                  setErrorCode(null);
                }}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-[#C8FF2E] text-[#0B0B0F] font-bold text-xs cursor-pointer hover:brightness-105 transition"
              >
                سجل دخول من هنا
              </button>
            )}
            {errorCode === 'GOOGLE_ONLY_ACCOUNT' && (
              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={oauthPending}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-white text-[#0B0B0F] font-bold text-xs inline-flex items-center gap-2 cursor-pointer hover:bg-neutral-100 transition"
              >
                <GoogleIcon size={16} />
                <span>المتابعة بحساب Google</span>
              </button>
            )}
          </div>
        )}

        {successMsg && (
          <div className="p-3.5 bg-[#C8FF2E]/15 border border-[#C8FF2E]/40 text-[#C8FF2E] rounded-2xl text-xs font-bold text-center leading-relaxed">
            {successMsg}
          </div>
        )}

        {/* Primary Option: Google OAuth */}
        <button
          type="button"
          onClick={handleGoogleSignIn}
          disabled={oauthPending || isPending || !isServerConfigured}
          className="w-full min-h-[52px] px-5 py-3 bg-white hover:bg-neutral-100 active:scale-[0.98] disabled:opacity-60 text-[#0B0B0F] font-bold text-sm rounded-2xl flex items-center justify-center gap-3 shadow-lg transition cursor-pointer"
        >
          <GoogleIcon size={20} />
          <span>{oauthPending ? 'جاري التحويل إلى Google...' : 'المتابعة بحساب Google'}</span>
        </button>

        {/* Divider */}
        <div className="flex items-center gap-3">
          <div className="flex-1 h-px bg-white/10" />
          <span className="text-xs text-[#9A9AB0] font-medium">أو بالإيميل وكلمة السر</span>
          <div className="flex-1 h-px bg-white/10" />
        </div>

        {/* Secondary Mode Switcher Tabs */}
        <div className="grid grid-cols-2 gap-1.5 p-1 bg-white/5 rounded-2xl border border-white/10">
          <button
            type="button"
            onClick={() => {
              setMode('signin');
              setErrorMsg(null);
              setErrorCode(null);
              setSuccessMsg(null);
            }}
            className={`min-h-[44px] py-2 text-xs font-bold rounded-xl transition cursor-pointer ${
              mode === 'signin'
                ? 'bg-[#7C3AED] text-white shadow-sm'
                : 'text-[#C8C8D6] hover:text-white'
            }`}
          >
            تسجيل الدخول
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('signup');
              setErrorMsg(null);
              setErrorCode(null);
              setSuccessMsg(null);
            }}
            className={`min-h-[44px] py-2 text-xs font-bold rounded-xl transition cursor-pointer ${
              mode === 'signup'
                ? 'bg-[#7C3AED] text-white shadow-sm'
                : 'text-[#C8C8D6] hover:text-white'
            }`}
          >
            حساب جديد
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
          <div>
            <label className="block text-xs font-medium text-[#C8C8D6] mb-1.5">
              البريد الإلكتروني
            </label>
            <input
              type="email"
              required
              dir="ltr"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full px-4 py-3 text-base sm:text-sm font-mono text-left kuwi-input"
            />
          </div>

          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label className="block text-xs font-medium text-[#C8C8D6]">
                كلمة المرور
              </label>
              {mode === 'signin' && (
                <Link
                  href={`/auth/reset-password${email.trim() ? `?email=${encodeURIComponent(email.trim())}` : ''}`}
                  className="min-h-[44px] inline-flex items-center text-xs font-bold text-[#C8FF2E] hover:underline py-1"
                >
                  نسيت كلمة السر؟
                </Link>
              )}
            </div>
            <input
              type="password"
              required
              minLength={6}
              dir="ltr"
              autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="6 خانات على الأقل"
              className="w-full px-4 py-3 text-base sm:text-sm font-mono text-left kuwi-input"
            />
          </div>

          <button
            type="submit"
            disabled={isPending || oauthPending}
            className="w-full min-h-[50px] py-3 px-4 kuwi-cta-lime rounded-2xl text-sm mt-1 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
          >
            {isPending ? (
              <span>جاري التحقق...</span>
            ) : mode === 'signup' ? (
              <span>افتح حسابي وابدأ بطاقتي</span>
            ) : (
              <span>دخول لحسابي</span>
            )}
          </button>
        </form>

        {/* B2B Companies & Restaurants Approved-Email Notice + WhatsApp CTA */}
        <div className="p-4 rounded-2xl bg-[#7C3AED]/15 border border-[#7C3AED]/35 flex flex-col gap-3">
          <div className="flex items-start gap-2.5">
            <span className="w-8 h-8 rounded-xl bg-[#7C3AED]/30 border border-[#7C3AED]/50 text-[#C8FF2E] flex items-center justify-center shrink-0">
              <BuildingIcon size={16} />
            </span>
            <div>
              <div className="text-xs font-black text-white mb-0.5">
                حسابات الشركات والمطاعم
              </div>
              <p className="text-xs text-[#C8C8D6] leading-relaxed">
                حسابات الشركات والمطاعم بتحتاج إيميل معتمد من فريق KUWI عشان نربطلك أسطول الكروت أو نظام الولاء بأمان. لو لسه ما فعّلتش إيميلك، كلّمنا واتساب وهنجهزهولك فوراً.
              </p>
            </div>
          </div>

          <a
            href={b2bWhatsAppHref}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#13131A]/90 hover:bg-[#1B1B26] border border-[#C8FF2E]/35 text-[#C8FF2E] text-xs font-bold flex items-center justify-center gap-2 transition active:scale-[0.98]"
          >
            <WhatsAppIcon size={16} />
            <span>تواصل معنا على واتساب لتفعيل حساب الشركة أو المطعم</span>
          </a>
        </div>
      </div>
    </div>
  );
}
