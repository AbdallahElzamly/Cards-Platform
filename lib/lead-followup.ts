export interface FollowupTemplateVariables {
  visitor_name?: string | null;
  owner_name?: string | null;
  company?: string | null;
  card_url?: string | null;
}

export const DEFAULT_FOLLOWUP_SUBJECT = 'شرّفتني بالمعرفة — بياناتي من {{owner_name}}';

export const DEFAULT_FOLLOWUP_BODY = `أهلاً يا {{visitor_name}}،

كان من دواعي سروري التعارف معاك النهارده!
تقدر ترجع لكل بيانات التواصل الخاصة بي أو تحفظ رقمي مباشرة في أي وقت من الرابط ده:
{{card_url}}

تحياتي،
{{owner_name}} — {{company}}`;

export function sanitizeHeaderLine(raw: string, maxLen = 160): string {
  return (raw || '')
    .replace(/[\r\n\0]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

export function sanitizeBodyText(raw: string, maxLen = 3000): string {
  return (raw || '').replace(/\0/g, '').trim().slice(0, maxLen);
}

export function isValidEmailAddress(email: string | null | undefined): boolean {
  const trimmed = (email || '').trim();
  if (!trimmed || trimmed.length > 254) return false;
  return /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]{2,}$/.test(trimmed);
}

export function renderFollowupTemplate(
  template: string,
  vars: FollowupTemplateVariables
): string {
  const safeMap: Record<string, string> = {
    visitor_name: (vars.visitor_name || '').trim() || 'ضيفنا العزيز',
    owner_name: (vars.owner_name || '').trim() || 'فريق العمل',
    company: (vars.company || '').trim() || 'KUWI',
    card_url: (vars.card_url || '').trim() || '',
  };

  return (template || '').replace(
    /\{\{\s*(visitor_name|owner_name|company|card_url)\s*\}\}/g,
    (_, key: string) => safeMap[key] ?? ''
  );
}

export function buildMailtoHref(params: {
  recipientEmail: string;
  subject: string;
  body: string;
}): string {
  const email = sanitizeHeaderLine(params.recipientEmail, 254);
  const subject = encodeURIComponent(sanitizeHeaderLine(params.subject, 160));
  const body = encodeURIComponent(sanitizeBodyText(params.body, 2500));
  return `mailto:${email}?subject=${subject}&body=${body}`;
}
