'use client';

import React, { useEffect, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { checkPasswordResetRateLimitAction } from '@/app/actions/auth';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';

interface ResetPasswordClientProps {
  initialStage: 'request' | 'update';
  initialEmail?: string;
  expiredError?: boolean;
  isServerConfigured: boolean;
}

export default function ResetPasswordClient({
  initialStage,
  initialEmail = '',
  expiredError = false,
  isServerConfigured,
}: ResetPasswordClientProps) {
  const router = useRouter();
  const [stage, setStage] = useState<'request' | 'update'>(initialStage);
  const [email, setEmail] = useState(initialEmail);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(
    expiredError
      ? 'رابط تغيير كلمة السر انتهت صلاحيته أو غير صالح — اكتب إيميلك تحت وابعت رابط جديد.'
      : null
  );
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    const supabase = createSupabaseBrowserClient();
    if (!supabase) return;

    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY') {
        setStage('update');
        setErrorMsg(null);
      }
    });

    return () => {
      sub.subscription.unsubscribe();
    };
  }, []);

  const handleRequestReset = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErrorMsg('اكتب بريد إلكتروني صحيح.');
      return;
    }

    startTransition(async () => {
      const rate = await checkPasswordResetRateLimitAction(cleanEmail);
      if (!rate.allowed) {
        setErrorMsg(rate.error || 'محاولات كتيرة في وقت قصير — استنى شوية وجرب تاني.');
        return;
      }

      const supabase = createSupabaseBrowserClient();
      if (!supabase) {
        setErrorMsg('إعدادات المصادقة مش متوفرة حالياً، جرب بعد شوية.');
        return;
      }

      const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(
        '/auth/reset-password?stage=update'
      )}`;

      const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
        redirectTo,
      });

      if (error) {
        setErrorMsg('تعذر إرسال رابط تغيير كلمة السر دلوقتي، اتأكد من الإيميل وجرب تاني.');
        return;
      }

      setSuccessMsg(
        'لو الإيميل ده مسجل عندنا بكلمة سر، بعتنالك عليه رابط تغيير كلمة السر. افتح الإيميل واضغط الرابط خلال ساعة.'
      );
    });
  };

  const handleUpdatePassword = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (newPassword.length < 6) {
      setErrorMsg('كلمة السر الجديدة لازم تكون 6 خانات على الأقل.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setErrorMsg('كلمتي السر مش متطابقتين — اتأكد واكتبهم تاني.');
      return;
    }

    startTransition(async () => {
      const supabase = createSupabaseBrowserClient();
      if (!supabase) {
        setErrorMsg('إعدادات المصادقة مش متوفرة حالياً.');
        return;
      }

      const { error } = await supabase.auth.updateUser({
        password: newPassword,
      });

      if (error) {
        setErrorMsg(
          'تعذر تحديث كلمة السر (ممكن الجلسة انتهت) — اطلب رابط جديد من الصفحة وجرب تاني.'
        );
        return;
      }

      setSuccessMsg('تم تحديث كلمة السر بنجاح — جاري نقلك لحسابك...');
      setTimeout(() => {
        router.replace('/dashboard');
        router.refresh();
      }, 900);
    });
  };

  return (
    <div
      className="min-h-screen kuwi-ambient-bg flex flex-col items-center justify-center p-4 sm:p-6 font-sans text-white"
      dir="rtl"
    >
      <div className="w-full max-w-[440px] kuwi-glass rounded-3xl p-5 sm:p-8 flex flex-col gap-5">
        <div className="flex items-center justify-between">
          <Link href="/" className="inline-flex items-center gap-2.5 min-h-[44px]">
            <span className="w-9 h-9 rounded-xl bg-[#C8FF2E] text-[#0B0B0F] font-black text-sm flex items-center justify-center">
              K
            </span>
            <span className="text-base font-black text-white tracking-tight">KUWI</span>
          </Link>
          <Link
            href="/auth/login"
            className="min-h-[44px] inline-flex items-center text-xs font-medium text-[#C8C8D6] hover:text-[#C8FF2E] transition"
          >
            الرجوع لتسجيل الدخول ←
          </Link>
        </div>

        <div>
          <h1 className="text-xl sm:text-2xl font-black text-white mb-1.5">
            {stage === 'update' ? 'اكتب كلمة السر الجديدة' : 'نسيت كلمة السر؟'}
          </h1>
          <p className="text-sm text-[#C8C8D6] leading-relaxed">
            {stage === 'update'
              ? 'اختار كلمة سر جديدة لا تقل عن 6 خانات عشان تأمّن حسابك.'
              : 'اكتب إيميل حسابك وهنبعتلك رابط مباشر تغيّر منه كلمة السر في ثواني.'}
          </p>
        </div>

        {!isServerConfigured && (
          <div className="p-3.5 bg-amber-500/15 border border-amber-500/35 text-amber-200 rounded-2xl text-xs">
            إعدادات المصادقة مش مكتملة على السيرفر.
          </div>
        )}

        {errorMsg && (
          <div className="p-3.5 bg-rose-500/15 border border-rose-500/40 text-rose-200 rounded-2xl text-xs font-medium text-center leading-relaxed">
            {errorMsg}
          </div>
        )}

        {successMsg && (
          <div className="p-3.5 bg-[#C8FF2E]/15 border border-[#C8FF2E]/40 text-[#C8FF2E] rounded-2xl text-xs font-bold text-center leading-relaxed">
            {successMsg}
          </div>
        )}

        {stage === 'request' ? (
          <form onSubmit={handleRequestReset} className="flex flex-col gap-4">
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

            <button
              type="submit"
              disabled={isPending || !isServerConfigured}
              className="w-full min-h-[50px] py-3 px-4 kuwi-cta-lime rounded-2xl text-sm flex items-center justify-center cursor-pointer disabled:opacity-60"
            >
              {isPending ? 'جاري الإرسال...' : 'ابعت رابط تغيير كلمة السر'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleUpdatePassword} className="flex flex-col gap-4">
            <div>
              <label className="block text-xs font-medium text-[#C8C8D6] mb-1.5">
                كلمة السر الجديدة
              </label>
              <input
                type="password"
                required
                minLength={6}
                dir="ltr"
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="6 خانات على الأقل"
                className="w-full px-4 py-3 text-base sm:text-sm font-mono text-left kuwi-input"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#C8C8D6] mb-1.5">
                تأكيد كلمة السر الجديدة
              </label>
              <input
                type="password"
                required
                minLength={6}
                dir="ltr"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="أعد كتابة كلمة السر"
                className="w-full px-4 py-3 text-base sm:text-sm font-mono text-left kuwi-input"
              />
            </div>

            <button
              type="submit"
              disabled={isPending}
              className="w-full min-h-[50px] py-3 px-4 kuwi-cta-lime rounded-2xl text-sm flex items-center justify-center cursor-pointer disabled:opacity-60"
            >
              {isPending ? 'جاري الحفظ...' : 'حفظ كلمة السر الجديدة'}
            </button>
          </form>
        )}

        <div className="pt-2 border-t border-white/10 text-center">
          <Link
            href="/auth/login"
            className="min-h-[44px] inline-flex items-center justify-center text-xs font-bold text-[#C8C8D6] hover:text-[#C8FF2E] transition"
          >
            افتكرت كلمة السر؟ سجل دخول من هنا
          </Link>
        </div>
      </div>
    </div>
  );
}
