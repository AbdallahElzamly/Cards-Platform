'use server';

import crypto from 'crypto';
import { redirect } from 'next/navigation';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { getServerSupabaseEnv } from '@/lib/env';
import { consumeRateLimit } from '@/lib/rate-limit';

export type AuthErrorCode =
  | 'EMAIL_EXISTS'
  | 'WRONG_CREDENTIALS'
  | 'GOOGLE_ONLY_ACCOUNT'
  | 'RATE_LIMITED'
  | 'GENERIC';

export interface AuthActionResult {
  success: boolean;
  error?: string;
  errorCode?: AuthErrorCode;
  message?: string;
}

function hashEmailForLimit(email: string): string {
  return crypto.createHash('sha256').update(email.trim().toLowerCase()).digest('hex').slice(0, 24);
}

function isAlreadyRegisteredError(err: unknown): boolean {
  const lower = (err instanceof Error ? err.message : String(err || '')).toLowerCase();
  return (
    lower.includes('user already registered') ||
    lower.includes('already been registered') ||
    lower.includes('already exists') ||
    lower.includes('email_exists')
  );
}

function mapSupabaseAuthError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err || '');
  const lower = raw.toLowerCase();

  if (raw.startsWith('MISSING_SUPABASE_AUTH_ENV:')) {
    const vars = raw.split(':')[1] || '';
    return `إعدادات الاتصال بقاعدة البيانات ناقصة على السيرفر (${vars}).`;
  }
  if (lower.includes('invalid login credentials')) {
    return 'الإيميل أو كلمة السر غلط. اتأكد منهم أو اعمل حساب جديد في ثانية.';
  }
  if (lower.includes('user already registered') || lower.includes('already been registered') || lower.includes('already exists')) {
    return 'الإيميل ده متسجل قبل كده — ادخل من تبويب «تسجيل الدخول» أو كمّل بحساب Google.';
  }
  if (lower.includes('password should be at least')) {
    return 'كلمة السر لازم تكون 6 حروف أو أرقام على الأقل.';
  }
  if (lower.includes('rate limit') || lower.includes('too many requests')) {
    return 'محاولات كتيرة في وقت قصير، استنى دقيقة وجرب تاني.';
  }
  if (lower.includes('database error')) {
    return 'في مشكلة في صلاحيات قاعدة البيانات — راجع ملف FIX_SUPABASE_PERMISSIONS.sql.';
  }
  if (lower.includes('fetch failed') || lower.includes('failed to fetch') || lower.includes('enotfound')) {
    return 'تعذر الاتصال بالسيرفر، اتأكد من الإنترنت وجرب تاني.';
  }

  return 'حصلت مشكلة أثناء تسجيل الدخول، جرب تاني.';
}

function isInvalidCredentialsError(err: unknown): boolean {
  const lower = (err instanceof Error ? err.message : String(err || '')).toLowerCase();
  return (
    lower.includes('invalid login credentials') ||
    lower.includes('invalid_credentials') ||
    lower.includes('invalid grant')
  );
}

interface AdminUserRecord {
  email?: string | null;
  app_metadata?: { providers?: unknown } | null;
  identities?: Array<{ provider?: string | null }> | null;
}

/**
 * Checks whether an existing email belongs solely to a Google OAuth account (no email/password identity)
 * using Supabase's filtered GoTrue Admin API so we never hint "email not confirmed".
 */
async function detectGoogleOnlyAccount(cleanEmail: string): Promise<boolean> {
  try {
    const env = getServerSupabaseEnv();
    if (!env.isAdminConfigured || !cleanEmail) {
      return false;
    }

    const res = await fetch(
      `${env.url}/auth/v1/admin/users?filter=${encodeURIComponent(cleanEmail)}`,
      {
        method: 'GET',
        headers: {
          apikey: env.serviceKey,
          Authorization: `Bearer ${env.serviceKey}`,
        },
        cache: 'no-store',
      }
    );

    if (!res.ok) return false;
    const payload = (await res.json()) as { users?: AdminUserRecord[] };
    const matched = (payload.users || []).find(
      (u) => (u.email || '').trim().toLowerCase() === cleanEmail
    );
    if (!matched) return false;

    const providers = new Set<string>();
    const rawProviders = matched.app_metadata?.providers;
    if (Array.isArray(rawProviders)) {
      for (const p of rawProviders) {
        if (typeof p === 'string') providers.add(p.toLowerCase());
      }
    }
    if (Array.isArray(matched.identities)) {
      for (const ident of matched.identities) {
        if (typeof ident?.provider === 'string') {
          providers.add(ident.provider.toLowerCase());
        }
      }
    }

    return providers.has('google') && !providers.has('email');
  } catch {
    return false;
  }
}

export async function merchantSignInAction(
  email: string,
  password: string
): Promise<AuthActionResult> {
  try {
    const env = getServerSupabaseEnv();
    if (!env.isAuthConfigured) {
      return {
        success: false,
        errorCode: 'GENERIC',
        error: `إعدادات Supabase غير مكتملة على السيرفر (${env.missingVars.join(', ')}).`,
      };
    }

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !password) {
      return {
        success: false,
        errorCode: 'WRONG_CREDENTIALS',
        error: 'اكتب الإيميل وكلمة السر الأول.',
      };
    }

    const emailKey = hashEmailForLimit(cleanEmail);
    const [ipLimit, emailLimit] = await Promise.all([
      consumeRateLimit({ scope: 'auth_signin_ip', targetId: 'global', maxRequests: 15, windowSeconds: 900 }),
      consumeRateLimit({ scope: 'auth_signin_email', targetId: emailKey, maxRequests: 8, windowSeconds: 900 }),
    ]);

    if (!ipLimit.allowed || !emailLimit.allowed) {
      return {
        success: false,
        errorCode: 'RATE_LIMITED',
        error: 'محاولات دخول كتيرة في وقت قصير — استنى 15 دقيقة وجرب تاني.',
      };
    }

    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.auth.signInWithPassword({
      email: cleanEmail,
      password,
    });

    if (error || !data.user) {
      if (isInvalidCredentialsError(error)) {
        const googleOnly = await detectGoogleOnlyAccount(cleanEmail);
        if (googleOnly) {
          return {
            success: false,
            errorCode: 'GOOGLE_ONLY_ACCOUNT',
            error: 'الحساب ده متسجل بحساب Google — اضغط على «المتابعة بحساب Google» عشان تدخل.',
          };
        }
        return {
          success: false,
          errorCode: 'WRONG_CREDENTIALS',
          error: 'الإيميل أو كلمة السر غلط — اتأكد منهم أو اضغط «نسيت كلمة السر؟».',
        };
      }

      return {
        success: false,
        errorCode: 'GENERIC',
        error: mapSupabaseAuthError(error),
      };
    }

    return {
      success: true,
      message: 'تم تسجيل الدخول بنجاح.',
    };
  } catch (err) {
    console.error('merchantSignInAction error:', err);
    return {
      success: false,
      errorCode: 'GENERIC',
      error: mapSupabaseAuthError(err),
    };
  }
}

export async function checkPasswordResetRateLimitAction(
  email: string
): Promise<{ allowed: boolean; error?: string }> {
  try {
    const cleanEmail = (email || '').trim().toLowerCase();
    if (!cleanEmail) {
      return { allowed: false, error: 'اكتب البريد الإلكتروني الأول.' };
    }
    const emailKey = hashEmailForLimit(cleanEmail);
    const [ipLimit, emailLimit] = await Promise.all([
      consumeRateLimit({ scope: 'auth_reset_ip', targetId: 'global', maxRequests: 10, windowSeconds: 900 }),
      consumeRateLimit({ scope: 'auth_reset_email', targetId: emailKey, maxRequests: 4, windowSeconds: 900 }),
    ]);
    if (!ipLimit.allowed || !emailLimit.allowed) {
      return {
        allowed: false,
        error: 'بعتّ طلبات تغيير كلمة سر كتيرة في وقت قصير — استنى 15 دقيقة وجرب تاني.',
      };
    }
    return { allowed: true };
  } catch {
    return { allowed: true };
  }
}

/**
 * Public signups create isolated Individual accounts (`account_kind: 'individual'`)
 * and AUTO-CONFIRM the user via server-side Supabase Admin API so there is zero
 * email-confirmation blocker. Rate limited per IP and per email hash.
 */
export async function merchantSignUpAction(
  email: string,
  password: string,
  displayName?: string
): Promise<AuthActionResult> {
  try {
    const env = getServerSupabaseEnv();
    if (!env.isAuthConfigured) {
      return {
        success: false,
        error: `إعدادات Supabase غير مكتملة على السيرفر (${env.missingVars.join(', ')}).`,
      };
    }

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return { success: false, error: 'اكتب بريد إلكتروني صحيح.' };
    }

    if (!password || password.length < 6) {
      return {
        success: false,
        error: 'كلمة السر لازم تكون 6 خانات على الأقل.',
      };
    }

    const emailKey = hashEmailForLimit(cleanEmail);
    const [ipLimit, emailLimit] = await Promise.all([
      consumeRateLimit({ scope: 'auth_signup_ip', targetId: 'global', maxRequests: 5, windowSeconds: 900 }),
      consumeRateLimit({ scope: 'auth_signup_email', targetId: emailKey, maxRequests: 3, windowSeconds: 900 }),
    ]);

    if (!ipLimit.allowed || !emailLimit.allowed) {
      return {
        success: false,
        error: 'تم إرسال محاولات تسجيل كتيرة من جهازك — استنى 15 دقيقة وجرب تاني.',
      };
    }

    const trimmedName = displayName?.trim().slice(0, 80) || '';
    const supabase = await createSupabaseServerClient();

    if (env.isAdminConfigured) {
      const admin = getSupabaseAdmin();
      const { data: created, error: adminErr } = await admin.auth.admin.createUser({
        email: cleanEmail,
        password,
        email_confirm: true,
        user_metadata: {
          full_name: trimmedName || undefined,
          account_kind: 'individual',
        },
      });

      if (adminErr || !created.user) {
        if (isAlreadyRegisteredError(adminErr)) {
          return {
            success: false,
            errorCode: 'EMAIL_EXISTS',
            error: 'الإيميل ده متسجل قبل كده بالفعل.',
          };
        }
        return {
          success: false,
          errorCode: 'GENERIC',
          error: mapSupabaseAuthError(adminErr),
        };
      }

      const { error: signInErr } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });

      if (signInErr) {
        return {
          success: false,
          errorCode: 'GENERIC',
          error: mapSupabaseAuthError(signInErr),
        };
      }

      return {
        success: true,
        message: 'حسابك اتفتح فوراً — جاري نقلك لتجهيز بطاقتك.',
      };
    }

    // Fallback when service role key is absent in local dev (requires Confirm Email OFF in Supabase)
    const { data, error } = await supabase.auth.signUp({
      email: cleanEmail,
      password,
      options: {
        data: {
          full_name: trimmedName || undefined,
          account_kind: 'individual',
        },
      },
    });

    if (error) {
      if (isAlreadyRegisteredError(error)) {
        return {
          success: false,
          errorCode: 'EMAIL_EXISTS',
          error: 'الإيميل ده متسجل قبل كده بالفعل.',
        };
      }
      return { success: false, errorCode: 'GENERIC', error: mapSupabaseAuthError(error) };
    }

    if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
      return {
        success: false,
        errorCode: 'EMAIL_EXISTS',
        error: 'الإيميل ده متسجل قبل كده بالفعل.',
      };
    }

    return {
      success: true,
      message: 'تم إنشاء الحساب وتسجيل الدخول بنجاح.',
    };
  } catch (err) {
    console.error('merchantSignUpAction error:', err);
    return {
      success: false,
      error: mapSupabaseAuthError(err),
    };
  }
}

export async function merchantSignOutAction(): Promise<void> {
  try {
    const supabase = await createSupabaseServerClient();
    await supabase.auth.signOut();
  } catch (err) {
    console.error('merchantSignOutAction error:', err);
  }
  redirect('/auth/login');
}
