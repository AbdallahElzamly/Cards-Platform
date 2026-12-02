export interface ParsedBusinessCardContact {
  fullName: string;
  phone: string;
  email: string;
  company: string;
  jobTitle: string;
  note: string;
}

const JOB_TITLE_KEYWORDS =
  /(?:\b(?:ceo|cto|cfo|coo|founder|co-founder|director|manager|engineer|developer|designer|consultant|doctor|dr\.|specialist|sales|marketing|lead|head|executive|architect)\b|المدير|مدير|مهندس|دكتور|استشاري|محامي|محاسب|مؤسس|رئيس|أخصائي|مسؤول|تسويق|مبيعات)/i;

const COMPANY_KEYWORDS =
  /(?:\b(?:ltd|llc|inc|corp|group|company|co\.|solutions|studio|agency|clinic|hospital|center|lab|tech|eg)\b|شركة|مؤسسة|مجموعة|عيادة|مركز|مطعم|كافيه|مكتب|استوديو)/i;

function normalizeArabicDigits(raw: string): string {
  const arabicIndic = '٠١٢٣٤٥٦٧٨٩';
  return raw.replace(/[٠-٩]/g, (d) => String(arabicIndic.indexOf(d)));
}

export function extractEmailFromText(text: string): string {
  const match = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i.exec(text);
  return match ? match[0].trim() : '';
}

export function extractPhoneFromText(text: string): string {
  const normalized = normalizeArabicDigits(text);
  // Prefer Egyptian mobile numbers first
  const egMatch = /(?:\+?20|0020)?\s*(0?1[0125][\s.-]?\d{3,4}[\s.-]?\d{4,5})/.exec(normalized);
  if (egMatch) {
    const digits = egMatch[1].replace(/\D/g, '');
    if (digits.length === 10 && digits.startsWith('1')) return `0${digits}`;
    if (digits.length === 11 && digits.startsWith('01')) return digits;
  }

  // Fallback international / landline digits
  const intlMatch = /(?:\+?\d[\d\s().-]{7,18}\d)/.exec(normalized);
  if (intlMatch) {
    return intlMatch[0].replace(/[^\d+]/g, '').slice(0, 18);
  }
  return '';
}

/**
 * Deterministic Arabic + English business card text parser.
 * Works offline/client-only or pairs with optional Vision OCR text output.
 */
export function parseBusinessCardText(rawText: string): ParsedBusinessCardContact {
  const cleaned = (rawText || '').replace(/\r/g, '\n');
  const email = extractEmailFromText(cleaned);
  const phone = extractPhoneFromText(cleaned);

  const lines = cleaned
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length >= 2);

  let fullName = '';
  let jobTitle = '';
  let company = '';

  const nonContactLines = lines.filter((line) => {
    if (email && line.includes(email)) return false;
    const digits = normalizeArabicDigits(line).replace(/\D/g, '');
    if (digits.length >= 8 && digits.length / Math.max(1, line.length) > 0.45) return false;
    if (/^https?:\/\//i.test(line) || /^www\./i.test(line)) return false;
    return true;
  });

  for (const line of nonContactLines) {
    if (!jobTitle && JOB_TITLE_KEYWORDS.test(line)) {
      jobTitle = line.slice(0, 80);
      continue;
    }
    if (!company && COMPANY_KEYWORDS.test(line)) {
      company = line.slice(0, 80);
      continue;
    }
    if (!fullName && !/\d{4,}/.test(normalizeArabicDigits(line))) {
      fullName = line.slice(0, 80);
      continue;
    }
    if (!company) {
      company = line.slice(0, 80);
    } else if (!jobTitle) {
      jobTitle = line.slice(0, 80);
    }
  }

  const noteParts = [
    jobTitle ? `المسمى: ${jobTitle}` : '',
    company ? `الشركة: ${company}` : '',
  ].filter(Boolean);

  return {
    fullName,
    phone,
    email,
    company,
    jobTitle,
    note: noteParts.join(' • '),
  };
}
