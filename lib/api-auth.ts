import { NextRequest } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { hashApiKey, isValidApiKeyFormat } from '@/lib/api-keys';
import { consumeRateLimit } from '@/lib/rate-limit';

export type ApiAuthResult =
  | {
      ok: true;
      ownerId: string;
      keyId: string;
      scopes: string[];
    }
  | {
      ok: false;
      status: 401 | 403 | 429;
      error: string;
    };

export async function authenticateApiRequest(
  request: NextRequest,
  requiredScope: 'cards:read' | 'leads:read' | 'leads:write' | 'analytics:read'
): Promise<ApiAuthResult> {
  const authHeader = request.headers.get('authorization') || '';
  const match = /^Bearer\s+(.+)$/i.exec(authHeader.trim());
  const rawToken = match?.[1]?.trim() || '';

  if (!rawToken || !isValidApiKeyFormat(rawToken)) {
    return { ok: false, status: 401, error: 'Missing or invalid Bearer API key.' };
  }

  const keyHash = hashApiKey(rawToken);

  try {
    const { data: keyRow, error } = await supabaseAdmin
      .from('api_keys')
      .select('id, owner_id, scopes, revoked_at')
      .eq('key_hash', keyHash)
      .maybeSingle();

    if (error || !keyRow || keyRow.revoked_at) {
      return { ok: false, status: 401, error: 'Invalid or revoked API key.' };
    }

    const rate = await consumeRateLimit({
      scope: 'public_api_v1_key',
      targetId: keyRow.id,
      maxRequests: 120,
      windowSeconds: 900,
    });
    if (!rate.allowed) {
      return { ok: false, status: 429, error: 'API rate limit exceeded.' };
    }

    const scopes = Array.isArray(keyRow.scopes) ? (keyRow.scopes as string[]) : [];
    if (!scopes.includes(requiredScope) && !scopes.includes('*')) {
      return {
        ok: false,
        status: 403,
        error: `API key lacks required scope: ${requiredScope}`,
      };
    }

    void supabaseAdmin
      .from('api_keys')
      .update({ last_used_at: new Date().toISOString() })
      .eq('id', keyRow.id);

    return {
      ok: true,
      ownerId: keyRow.owner_id,
      keyId: keyRow.id,
      scopes,
    };
  } catch {
    return { ok: false, status: 401, error: 'API authentication unavailable.' };
  }
}
