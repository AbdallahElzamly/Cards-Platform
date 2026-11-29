import crypto from 'node:crypto';
import { validateSafeExternalUrl } from '@/lib/url-safety';
import { supabaseAdmin } from '@/lib/supabase-admin';

const EXTRA_SSRF_BLOCKED_PATTERNS = [
  /^localhost$/i,
  /^127\./,
  /^0\.0\.0\.0$/,
  /^::1$/,
  /^\[::1\]$/,
  /^fc00:/i,
  /^fd00:/i,
  /^fe80:/i,
  /^10\./,
  /^192\.168\./,
  /^172\.(1[6-9]|2\d|3[01])\./,
  /^169\.254\./,
  /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./,
  /\.local$/i,
  /\.internal$/i,
  /\.localhost$/i,
  /^metadata\.google\.internal$/i,
];

export function validateWebhookTargetUrl(
  rawUrl: string | null | undefined
): { ok: true; url: string } | { ok: false; error: string } {
  const baseCheck = validateSafeExternalUrl(rawUrl);
  if (!baseCheck.ok) {
    return baseCheck;
  }

  try {
    const parsed = new URL(baseCheck.url);
    const host = parsed.hostname.toLowerCase();
    if (EXTRA_SSRF_BLOCKED_PATTERNS.some((p) => p.test(host))) {
      return {
        ok: false,
        error: 'عنوان الـ Webhook يجب أن يكون عاماً وخارجياً (ممنوع العناوين الداخلية أو المحلية).',
      };
    }
    return { ok: true, url: parsed.toString() };
  } catch {
    return { ok: false, error: 'صيغة رابط الـ Webhook غير صحيحة.' };
  }
}

export function generateWebhookSecret(): string {
  return `whsec_${crypto.randomBytes(24).toString('hex')}`;
}

export function signWebhookPayload(
  secret: string,
  timestampIso: string,
  bodyString: string
): string {
  const hmac = crypto
    .createHmac('sha256', secret)
    .update(`${timestampIso}.${bodyString}`, 'utf8')
    .digest('hex');
  return `sha256=${hmac}`;
}

export async function deliverWebhookRequest(params: {
  targetUrl: string;
  signingSecret: string;
  event: string;
  payload: Record<string, unknown>;
}): Promise<{ ok: boolean; statusCode: number | null }> {
  const urlCheck = validateWebhookTargetUrl(params.targetUrl);
  if (!urlCheck.ok) {
    return { ok: false, statusCode: null };
  }

  const timestampIso = new Date().toISOString();
  // Zapier-compatible flat JSON envelope
  const envelope = {
    event: params.event,
    timestamp: timestampIso,
    ...params.payload,
  };
  const bodyStr = JSON.stringify(envelope);
  const signature = signWebhookPayload(params.signingSecret, timestampIso, bodyStr);

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4500);

  try {
    const resp = await fetch(urlCheck.url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-KUWI-Event': params.event,
        'X-KUWI-Timestamp': timestampIso,
        'X-KUWI-Signature': signature,
      },
      body: bodyStr,
      signal: controller.signal,
    });
    return { ok: resp.ok, statusCode: resp.status };
  } catch {
    return { ok: false, statusCode: null };
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Best-effort outbound dispatch to all active user webhooks subscribed to `event`.
 */
export async function dispatchUserWebhooks(
  ownerId: string,
  event: 'lead.created' | 'lead.updated',
  payload: Record<string, unknown>
): Promise<void> {
  if (!ownerId) return;

  try {
    const { data: hooks, error } = await supabaseAdmin
      .from('user_webhooks')
      .select('id, target_url, signing_secret, events, is_active')
      .eq('owner_id', ownerId)
      .eq('is_active', true);

    if (error || !hooks || hooks.length === 0) return;

    const matching = hooks.filter(
      (h) => !Array.isArray(h.events) || h.events.length === 0 || h.events.includes(event)
    );

    await Promise.all(
      matching.slice(0, 5).map(async (hook) => {
        const res = await deliverWebhookRequest({
          targetUrl: hook.target_url,
          signingSecret: hook.signing_secret,
          event,
          payload,
        });
        await supabaseAdmin
          .from('user_webhooks')
          .update({
            last_status_code: res.statusCode,
            last_triggered_at: new Date().toISOString(),
          })
          .eq('id', hook.id);
      })
    );
  } catch {
    // Webhooks must never block primary lead capture flow
  }
}
