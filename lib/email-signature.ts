import { appendQrSourceParam } from '@/lib/qr-download';

export interface EmailSignatureInput {
  fullName: string;
  jobTitle?: string | null;
  company?: string | null;
  phone?: string | null;
  email?: string | null;
  cardUrl: string;
  qrImageUrl: string;
  styleVariant?: 'light' | 'dark';
}

export function escapeHtml(raw: string | null | undefined): string {
  return (raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildSignatureQrImageUrl(origin: string, slug: string): string {
  const cleanOrigin = (origin || 'https://kuwi.eg').replace(/\/+$/, '');
  return `${cleanOrigin}/api/qr/${encodeURIComponent(slug)}?format=png`;
}

/**
 * Generates an inline-styled, table-based HTML email signature compatible
 * with Gmail, Apple Mail, and Outlook. All user fields are strictly HTML-escaped.
 */
export function buildEmailSignatureHtml(input: EmailSignatureInput): string {
  const isDark = input.styleVariant === 'dark';
  const bgColor = isDark ? '#0B0B0F' : '#FFFFFF';
  const borderColor = isDark ? '#7C3AED' : '#E2E4EC';
  const textColor = isDark ? '#FFFFFF' : '#0B0B0F';
  const mutedColor = isDark ? '#C8C8D6' : '#4B5563';
  const ctaBg = isDark ? '#C8FF2E' : '#7C3AED';
  const ctaText = isDark ? '#0B0B0F' : '#FFFFFF';

  const safeName = escapeHtml(input.fullName.trim() || 'KUWI Member');
  const subtitle = [input.jobTitle?.trim(), input.company?.trim()]
    .filter(Boolean)
    .map((s) => escapeHtml(s))
    .join(' &bull; ');
  const safePhone = escapeHtml(input.phone?.trim() || '');
  const safeEmail = escapeHtml(input.email?.trim() || '');
  const trackedCardUrl = appendQrSourceParam(input.cardUrl || 'https://kuwi.eg');
  const safeCardUrl = escapeHtml(trackedCardUrl);
  const safeQrImg = escapeHtml(input.qrImageUrl);

  return `<table cellpadding="0" cellspacing="0" border="0" dir="rtl" style="font-family:Arial,Tahoma,sans-serif;background-color:${bgColor};border:1px solid ${borderColor};border-radius:14px;padding:14px;max-width:480px;width:100%;border-collapse:separate;">
  <tr>
    <td valign="middle" style="padding-left:14px;vertical-align:middle;">
      <div style="font-size:16px;font-weight:800;color:${textColor};margin:0 0 3px 0;">${safeName}</div>
      ${subtitle ? `<div style="font-size:12px;color:${mutedColor};margin:0 0 8px 0;">${subtitle}</div>` : ''}
      ${safePhone ? `<div style="font-size:12px;color:${textColor};margin:0 0 3px 0;" dir="ltr">${safePhone}</div>` : ''}
      ${safeEmail ? `<div style="font-size:12px;color:${mutedColor};margin:0 0 10px 0;" dir="ltr">${safeEmail}</div>` : ''}
      <a href="${safeCardUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;background-color:${ctaBg};color:${ctaText};text-decoration:none;font-size:12px;font-weight:700;padding:8px 14px;border-radius:10px;">بطاقتي الرقمية &larr;</a>
    </td>
    <td width="92" valign="middle" align="center" style="width:92px;vertical-align:middle;text-align:center;">
      <a href="${safeCardUrl}" target="_blank" rel="noopener noreferrer" style="text-decoration:none;">
        <img src="${safeQrImg}" width="84" height="84" alt="QR Code" style="display:block;border-radius:10px;border:1px solid #E5E7EB;background:#FFFFFF;padding:4px;" />
      </a>
    </td>
  </tr>
</table>`;
}

export function buildEmailSignaturePlainText(input: EmailSignatureInput): string {
  const lines = [
    input.fullName.trim() || 'KUWI Member',
    [input.jobTitle?.trim(), input.company?.trim()].filter(Boolean).join(' • '),
    input.phone?.trim() ? `Tel: ${input.phone.trim()}` : '',
    input.email?.trim() ? `Email: ${input.email.trim()}` : '',
    `Digital Card: ${appendQrSourceParam(input.cardUrl)}`,
  ];
  return lines.filter(Boolean).join('\n');
}
