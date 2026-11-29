import QRCode from 'qrcode';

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

export async function generateQrSvg(rawUrl: string): Promise<string> {
  const targetUrl = appendQrSourceParam(rawUrl);
  return await QRCode.toString(targetUrl, {
    type: 'svg',
    errorCorrectionLevel: 'M',
    margin: 3,
    color: {
      dark: '#0B0B0F',
      light: '#FFFFFF',
    },
  });
}

export async function generateQrPngDataUrl(rawUrl: string, width = 1024): Promise<string> {
  const targetUrl = appendQrSourceParam(rawUrl);
  return await QRCode.toDataURL(targetUrl, {
    width,
    errorCorrectionLevel: 'M',
    margin: 3,
    color: {
      dark: '#0B0B0F',
      light: '#FFFFFF',
    },
  });
}
