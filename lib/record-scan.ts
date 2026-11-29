import 'server-only';
import { headers } from 'next/headers';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { getServerSupabaseEnv } from '@/lib/env';
import { consumeRateLimit } from '@/lib/rate-limit';

export type ScanTrafficSource = 'nfc' | 'qr' | 'direct' | 'share';

const BOT_USER_AGENT_PATTERN =
  /bot|crawl|spider|slurp|facebookexternalhit|whatsapp|telegrambot|twitterbot|linkedinbot|preview|curl|wget|headless|lighthouse|puppeteer|playwright|python-requests|axios|postman|insomnia|uptimerobot|pingdom|datadog|bingpreview/i;

function detectDeviceType(userAgent: string): string {
  if (/iphone|ipad|ipod/i.test(userAgent)) return 'ios';
  if (/android/i.test(userAgent)) return 'android';
  if (/windows nt|macintosh|linux x86_64/i.test(userAgent)) return 'desktop';
  return 'mobile';
}

export function normalizeTrafficSource(raw?: string | null): ScanTrafficSource {
  if (raw === 'nfc' || raw === 'qr' || raw === 'share') return raw;
  return 'direct';
}

export async function recordCardScan(
  cardId: string,
  source: ScanTrafficSource = 'direct'
): Promise<void> {
  if (!cardId) return;

  try {
    const hdrs = await headers();
    const userAgent = hdrs.get('user-agent') || '';

    // 1. Exclude bots, link-previewers, and headless tools
    if (!userAgent || BOT_USER_AGENT_PATTERN.test(userAgent)) {
      return;
    }

    // 2. Exclude Next.js / browser prefetch requests
    if (
      hdrs.get('next-router-prefetch') ||
      hdrs.get('purpose') === 'prefetch' ||
      hdrs.get('sec-purpose') === 'prefetch'
    ) {
      return;
    }

    // 3. Exclude card owner and ANY logged-in platform user from inflating visit counts
    try {
      const env = getServerSupabaseEnv();
      if (env.isAuthConfigured) {
        const supabase = await createSupabaseServerClient();
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (user) {
          return;
        }
      }
    } catch {
      // Proceed only when auth check fails cleanly without a logged-in session
    }

    const perCardLimit = await consumeRateLimit({
      scope: 'scan_card',
      targetId: cardId,
      maxRequests: 1,
      windowSeconds: 60,
    });

    if (!perCardLimit.allowed) {
      return;
    }

    const globalIpLimit = await consumeRateLimit({
      scope: 'scan_ip',
      targetId: 'global',
      maxRequests: 30,
      windowSeconds: 600,
    });

    if (!globalIpLimit.allowed) {
      return;
    }

    const rawCity = hdrs.get('cf-ipcity') || hdrs.get('x-vercel-ip-city') || null;
    const rawCountry = hdrs.get('cf-ipcountry') || hdrs.get('x-vercel-ip-country') || null;

    let city: string | null = rawCity;
    if (rawCity) {
      try {
        city = decodeURIComponent(rawCity);
      } catch {
        city = rawCity;
      }
      city = city.replace(/[\r\n\t\0<>]/g, '').trim().slice(0, 64) || null;
    }

    const sanitizedCountry = rawCountry
      ? rawCountry.replace(/[^A-Za-z]/g, '').toUpperCase().slice(0, 2) || null
      : null;

    // Never store raw client IPs in scans; only sanitized city/country + device_type + source
    const admin = getSupabaseAdmin();
    const payload = {
      card_id: cardId,
      device_type: detectDeviceType(userAgent),
      city,
      country: sanitizedCountry,
      source,
    };

    const { error: insertErr } = await admin.from('scans').insert(payload);

    // Graceful fallback if migration 20261129_kuwi_analytics_privacy_loyalty.sql has not been applied yet
    if (
      insertErr &&
      (insertErr.code === '42703' ||
        insertErr.code === 'PGRST204' ||
        insertErr.message?.includes('source'))
    ) {
      await admin.from('scans').insert({
        card_id: cardId,
        device_type: payload.device_type,
        city,
        country: sanitizedCountry,
      });
    }
  } catch (err) {
    console.error('recordCardScan error:', err);
  }
}
