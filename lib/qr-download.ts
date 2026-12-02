import QRCode from 'qrcode';
import { QrCustomConfig } from '@/types/smart-cards';
import { sanitizeQrCustomConfig } from '@/lib/qr-contrast';

export function appendQrSourceParam(rawUrl: string): string {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (!parsed.searchParams.has('src')) {
      parsed.searchParams.set('src', 'qr');
    }
    return parsed.toString();
  } catch {
    const sep = trimmed.includes('?') ? '&' : '?';
    return trimmed.includes('src=') ? trimmed : `${trimmed}${sep}src=qr`;
  }
}

export async function generateQrSvg(
  rawUrl: string,
  config?: Partial<QrCustomConfig> | null
): Promise<string> {
  const targetUrl = appendQrSourceParam(rawUrl);
  const safe = sanitizeQrCustomConfig(config);
  return await QRCode.toString(targetUrl, {
    type: 'svg',
    errorCorrectionLevel: 'M',
    margin: safe.margin ?? 3,
    color: {
      dark: safe.fgColor,
      light: safe.bgColor,
    },
  });
}

export async function generateQrPngDataUrl(
  rawUrl: string,
  width = 1024,
  config?: Partial<QrCustomConfig> | null
): Promise<string> {
  const targetUrl = appendQrSourceParam(rawUrl);
  const safe = sanitizeQrCustomConfig(config);
  return await QRCode.toDataURL(targetUrl, {
    width,
    errorCorrectionLevel: 'M',
    margin: safe.margin ?? 3,
    color: {
      dark: safe.fgColor,
      light: safe.bgColor,
    },
  });
}
