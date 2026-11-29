import { CardLead, LeadStage } from '@/types/smart-cards';

export function clampLeadScore(score: number): number {
  if (!Number.isFinite(score)) return 0;
  return Math.max(0, Math.min(100, Math.round(score)));
}

/**
 * Computes a deterministic 0-100 lead score from contact completeness, intent notes,
 * capture channel, CRM tags, and pipeline stage.
 */
export function computeLeadScore(input: {
  visitor_phone?: string | null;
  visitor_email?: string | null;
  visitor_note?: string | null;
  source?: string | null;
  tags?: string[] | null;
  stage?: LeadStage | string | null;
  created_at?: string | null;
}): number {
  let score = 20;

  const phoneDigits = (input.visitor_phone || '').replace(/\D/g, '');
  if (phoneDigits.length >= 10) score += 20;

  if (input.visitor_email && /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]{2,}$/.test(input.visitor_email.trim())) {
    score += 15;
  }

  const note = (input.visitor_note || '').trim();
  if (note.length >= 10) score += 15;
  else if (note.length > 0) score += 8;

  if (input.source === 'nfc' || input.source === 'ocr') score += 10;
  else if (input.source === 'qr') score += 7;
  else if (input.source === 'share') score += 5;

  const tags = Array.isArray(input.tags) ? input.tags.filter(Boolean) : [];
  if (tags.length > 0) score += Math.min(10, tags.length * 5);

  if (input.stage === 'qualified') score += 15;
  else if (input.stage === 'won') score += 25;
  else if (input.stage === 'contacted') score += 8;
  else if (input.stage === 'archived') score -= 35;

  return clampLeadScore(score);
}

export function getLeadScoreTierAr(score: number): {
  label: string;
  colorClass: string;
} {
  if (score >= 75) {
    return {
      label: 'أولوية عالية',
      colorClass: 'bg-[#C8FF2E]/15 border-[#C8FF2E]/45 text-[#C8FF2E]',
    };
  }
  if (score >= 50) {
    return {
      label: 'مهتم',
      colorClass: 'bg-[#7C3AED]/20 border-[#7C3AED]/45 text-white',
    };
  }
  return {
    label: 'جديد',
    colorClass: 'bg-white/10 border-white/15 text-[#C8C8D6]',
  };
}

export function getLeadStageLabelAr(stage: LeadStage | string | undefined): string {
  if (stage === 'contacted') return 'تم التواصل';
  if (stage === 'qualified') return 'مؤهل';
  if (stage === 'won') return 'تم الاتفاق';
  if (stage === 'archived') return 'مؤرشف';
  return 'جديد';
}

export function sanitizeTagsList(raw: unknown): string[] {
  const arr = Array.isArray(raw)
    ? raw
    : typeof raw === 'string'
    ? raw.split(',')
    : [];

  const cleaned: string[] = [];
  const seen = new Set<string>();
  for (const item of arr) {
    if (typeof item !== 'string') continue;
    const tag = item.trim().slice(0, 30);
    if (!tag || seen.has(tag.toLowerCase())) continue;
    seen.add(tag.toLowerCase());
    cleaned.push(tag);
    if (cleaned.length >= 10) break;
  }
  return cleaned;
}

/**
 * Escapes CSV cell and neutralizes spreadsheet formula injection (=, +, -, @, \t, \r).
 */
export function escapeCsvCell(raw: unknown): string {
  const str = raw === null || raw === undefined ? '' : String(raw);
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  const escaped = safe.replace(/"/g, '""');
  return `"${escaped}"`;
}

export function buildLeadsCsv(
  leads: Array<
    CardLead & {
      cardCode?: string;
      ownerName?: string;
    }
  >
): string {
  const headers = [
    'card_code',
    'card_owner',
    'visitor_name',
    'visitor_phone',
    'visitor_email',
    'source',
    'stage',
    'lead_score',
    'tags',
    'visitor_note',
    'crm_notes',
    'created_at',
  ];

  const rows = leads.map((l) => {
    const score =
      typeof l.lead_score === 'number'
        ? clampLeadScore(l.lead_score)
        : computeLeadScore(l);
    return [
      escapeCsvCell(l.cardCode || ''),
      escapeCsvCell(l.ownerName || ''),
      escapeCsvCell(l.visitor_name),
      escapeCsvCell(l.visitor_phone),
      escapeCsvCell(l.visitor_email || ''),
      escapeCsvCell(l.source || 'direct'),
      escapeCsvCell(l.stage || 'new'),
      escapeCsvCell(score),
      escapeCsvCell((l.tags || []).join(' | ')),
      escapeCsvCell(l.visitor_note || ''),
      escapeCsvCell(l.crm_notes || ''),
      escapeCsvCell(l.created_at),
    ].join(',');
  });

  return '\uFEFF' + [headers.join(','), ...rows].join('\n');
}
