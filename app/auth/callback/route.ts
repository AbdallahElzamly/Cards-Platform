import { NextResponse, type NextRequest } from 'next/server';
import type { EmailOtpType } from '@supabase/supabase-js';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { sanitizeSafeRelativePath } from '@/lib/url-safety';

const ALLOWED_OTP_TYPES = new Set<EmailOtpType>([
  'recovery',
  'signup',
  'invite',
  'magiclink',
  'email_change',
  'email',
]);

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');
  const tokenHash = searchParams.get('token_hash');
  const rawType = searchParams.get('type') as EmailOtpType | null;
  const oauthError = searchParams.get('error');
  const safeNext = sanitizeSafeRelativePath(searchParams.get('next'), '/dashboard');
  const isResetFlow = safeNext.startsWith('/auth/reset-password');

  if (oauthError) {
    return NextResponse.redirect(
      `${origin}${isResetFlow ? '/auth/reset-password?error=expired' : '/auth/login?error=oauth'}`
    );
  }

  try {
    const supabase = await createSupabaseServerClient();

    if (code) {
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      if (!error) {
        return NextResponse.redirect(`${origin}${safeNext}`);
      }
    } else if (tokenHash && rawType && ALLOWED_OTP_TYPES.has(rawType)) {
      const { error } = await supabase.auth.verifyOtp({
        token_hash: tokenHash,
        type: rawType,
      });
      if (!error) {
        return NextResponse.redirect(`${origin}${safeNext}`);
      }
    }
  } catch (err) {
    console.error('Auth callback error:', err);
  }

  return NextResponse.redirect(
    `${origin}${isResetFlow ? '/auth/reset-password?error=expired' : '/auth/login?error=callback'}`
  );
}
