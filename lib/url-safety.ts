/**
 * Pure URL & redirect safety helpers shared across server actions, route handlers, and client UI.
 * Prevents open redirects, javascript:/data: XSS URLs, and internal/SSRF targets.
 */

const BLOCKED_HOST_PATTERNS = [
  /^localhost$/i,
  /^127\./,
  /^0\.0\.0\.0$/,
  /^::1$/,
  /^\[::1\]$/,
  /^10\./,
  /^192\.168\./,
  /^172\.(1[6-9]|2\d|3[01])\./,
  /^169\.254\./,
  /\.local$/i,
  /\.internal$/i,
];

export type SafeExternalUrlResult =
  | { ok: true; url: string }
  | { ok: false; error: string };

export function validateSafeExternalUrl(raw: string | null | undefined): SafeExternalUrlResult {
  const trimmed = (raw || '').trim();
  if (!trimmed) {
    return { ok: false, error: 'يرجى إدخال الرابط.' };
  }

  if (/[\s\r\n<>]/.test(trimmed) || trimmed.includes(']]')) {
    return { ok: false, error: 'الرابط يحتوي على حروف أو مسافات غير صالحة.' };
  }

  // Explicitly reject dangerous schemes before prepending https://
  if (/^[a-z][a-z0-9+.-]*:/i.test(trimmed) && !/^https?:\/\//i.test(trimmed)) {
    return { ok: false, error: 'مسموح فقط بروابط المواقع الآمنة (https:// أو http://).' };
  }

  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return { ok: false, error: 'مسموح فقط بروابط https:// أو http://.' };
    }
    if (parsed.username || parsed.password) {
      return { ok: false, error: 'الرابط غير صالح.' };
    }
    const host = parsed.hostname.toLowerCase();
    if (!host || !host.includes('.')) {
      return { ok: false, error: 'يرجى كتابة اسم دومين صحيح (مثال: https://example.com).' };
    }
    if (BLOCKED_HOST_PATTERNS.some((pattern) => pattern.test(host))) {
      return { ok: false, error: 'هذا النطاق غير مسموح به.' };
    }

    const normalized = parsed.toString();
    if (normalized.length > 400) {
      return { ok: false, error: 'الرابط طويل جداً (الحد الأقصى 400 حرف).' };
    }

    return { ok: true, url: normalized };
  } catch {
    return { ok: false, error: 'صيغة الرابط غير صحيحة، تأكد من كتابته بشكل سليم.' };
  }
}

export function sanitizeSafeRelativePath(
  raw: string | null | undefined,
  fallback = '/dashboard'
): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return fallback;
  if (!trimmed.startsWith('/')) return fallback;
  if (trimmed.startsWith('//') || trimmed.startsWith('/\\')) return fallback;
  if (/[\r\n\0]/.test(trimmed)) return fallback;
  return trimmed;
}
