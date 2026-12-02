export const NTAG215_VCARD_MAX_BYTES = 350;

const utf8Encoder = new TextEncoder();

export function utf8ByteLength(value: string): number {
  return utf8Encoder.encode(value).length;
}

export function escapeVCardValue(val: string): string {
  return val
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, ' ')
    .trim();
}

/**
 * Trims a string to fit strictly within `maxBytes` UTF-8 bytes without splitting
 * multi-byte Arabic or emoji characters.
 */
export function trimToUtf8Bytes(raw: string, maxBytes: number): string {
  if (maxBytes <= 0 || !raw) return '';
  if (utf8ByteLength(raw) <= maxBytes) return raw;

  let acc = '';
  for (const ch of raw) {
    const candidate = acc + ch;
    if (utf8ByteLength(candidate) > maxBytes) {
      break;
    }
    acc = candidate;
  }
  return acc.trim();
}

export interface CompactVCardInput {
  fullName: string;
  phone?: string | null;
  company?: string | null;
  jobTitle?: string | null;
  email?: string | null;
  profileUrl?: string | null;
}

export interface CompactVCardResult {
  vcard: string;
  byteLength: number;
  fitsNtag215: boolean;
}

function serializeLines(lines: string[]): string {
  return lines.filter(Boolean).join('\r\n');
}

/**
 * Builds a minimal, valid vCard 3.0 payload strictly <= 350 UTF-8 bytes
 * so it fits comfortably inside an NTAG215 NFC tag alongside NDEF framing.
 */
export function buildCompactVCard(input: CompactVCardInput): CompactVCardResult {
  const cleanPhone = (input.phone || '').replace(/[^\d+]/g, '').slice(0, 20);
  const cleanEmail = (input.email || '').trim().slice(0, 80);
  const cleanUrl = (input.profileUrl || '').trim().slice(0, 120);
  const rawName = escapeVCardValue(input.fullName || 'KUWI Card');
  const rawOrg = escapeVCardValue(input.company || '');
  const rawTitle = escapeVCardValue(input.jobTitle || '');

  const buildCandidate = (opts: {
    name: string;
    phone: string;
    url: string;
    email: string;
    org: string;
    title: string;
  }) =>
    serializeLines([
      'BEGIN:VCARD',
      'VERSION:3.0',
      `FN:${opts.name || 'KUWI'}`,
      opts.phone ? `TEL;TYPE=CELL:${opts.phone}` : '',
      opts.org ? `ORG:${opts.org}` : '',
      opts.title ? `TITLE:${opts.title}` : '',
      opts.email ? `EMAIL:${opts.email}` : '',
      opts.url ? `URL:${opts.url}` : '',
      'END:VCARD',
    ]);

  // Progressive tiers from richest to minimal essential fields
  const tiers: Array<{
    name: string;
    phone: string;
    url: string;
    email: string;
    org: string;
    title: string;
  }> = [
    { name: rawName, phone: cleanPhone, url: cleanUrl, email: cleanEmail, org: rawOrg, title: rawTitle },
    { name: rawName, phone: cleanPhone, url: cleanUrl, email: cleanEmail, org: rawOrg, title: '' },
    { name: rawName, phone: cleanPhone, url: cleanUrl, email: '', org: rawOrg, title: '' },
    { name: rawName, phone: cleanPhone, url: cleanUrl, email: '', org: '', title: '' },
    { name: rawName, phone: cleanPhone, url: '', email: '', org: '', title: '' },
  ];

  for (const tier of tiers) {
    const candidate = buildCandidate(tier);
    const bytes = utf8ByteLength(candidate);
    if (bytes <= NTAG215_VCARD_MAX_BYTES) {
      return { vcard: candidate, byteLength: bytes, fitsNtag215: true };
    }
  }

  // Final byte-exact truncation on FN while preserving phone and framing
  const baseNoName = buildCandidate({
    name: '',
    phone: cleanPhone,
    url: '',
    email: '',
    org: '',
    title: '',
  });
  const remainingForName = Math.max(8, NTAG215_VCARD_MAX_BYTES - utf8ByteLength(baseNoName));
  const boundedName = trimToUtf8Bytes(rawName, remainingForName) || 'KUWI';

  let finalVCard = buildCandidate({
    name: boundedName,
    phone: cleanPhone,
    url: '',
    email: '',
    org: '',
    title: '',
  });

  if (utf8ByteLength(finalVCard) > NTAG215_VCARD_MAX_BYTES) {
    const shellNoPhone = buildCandidate({
      name: '',
      phone: '',
      url: '',
      email: '',
      org: '',
      title: '',
    });
    const maxNameBytes = Math.max(4, NTAG215_VCARD_MAX_BYTES - utf8ByteLength(shellNoPhone));
    finalVCard = buildCandidate({
      name: trimToUtf8Bytes(rawName, maxNameBytes) || 'KUWI',
      phone: '',
      url: '',
      email: '',
      org: '',
      title: '',
    });
  }

  const finalBytes = utf8ByteLength(finalVCard);
  return {
    vcard: finalVCard,
    byteLength: finalBytes,
    fitsNtag215: finalBytes <= NTAG215_VCARD_MAX_BYTES,
  };
}
