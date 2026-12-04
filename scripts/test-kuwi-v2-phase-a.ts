import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import ts from 'typescript';

import {
  formatActivationCodeHint,
  generateSecretActivationCode,
  hashActivationCode,
  normalizeActivationCode,
  verifyActivationCodeHash,
} from '../lib/activation-codes';
import { resolveGoogleMapsReviewLink, validateGoogleMapsUrl } from '../lib/google-maps-resolver';
import { canActorEditCardTarget, canActorReportBrokenCard, canActorViewCard } from '../lib/ownership';

let passed = 0;
let failed = 0;

function assert(cond: boolean, label: string) {
  if (cond) {
    console.log(`✅ ${label}`);
    passed++;
  } else {
    console.error(`❌ FAIL: ${label}`);
    failed++;
  }
}

const nodeRequire = createRequire(import.meta.url);

function loadRateLimitWithMocks(fakeIp: string) {
  const filePath = path.resolve(process.cwd(), 'lib/rate-limit.ts');
  const source = fs.readFileSync(filePath, 'utf8');
  const transpiled = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
    },
  }).outputText;

  const modExports: Record<string, unknown> = {};
  const mod = { exports: modExports };
  const customRequire = (id: string): unknown => {
    if (id === 'server-only') return {};
    if (id === 'next/headers') {
      return {
        headers: async () => new Headers({ 'cf-connecting-ip': fakeIp }),
      };
    }
    if (id === '@/lib/loyalty-crypto') {
      return {
        hashIpAddress: (ip: string) => `hash_${ip}`,
      };
    }
    if (id === '@/lib/supabase-admin') {
      return {
        getSupabaseAdmin: () => ({
          from: () => ({
            select: () => ({
              eq: () => ({
                eq: () => ({
                  gte: async () => ({
                    count: null,
                    error: { code: '42P01', message: 'rate_limit_events missing in unit test' },
                  }),
                }),
              }),
            }),
          }),
        }),
      };
    }
    return nodeRequire(id);
  };

  const fn = new Function('require', 'module', 'exports', transpiled);
  vm.runInThisContext('');
  fn(customRequire, mod, modExports);
  return mod.exports as {
    consumeRateLimit: (opts: {
      scope: string;
      targetId: string;
      maxRequests: number;
      windowSeconds: number;
    }) => Promise<{ allowed: boolean }>;
  };
}

async function runTests() {
  console.log('=== KUWI v2 Phase A Verification Suite ===\n');

  // 1. Activation Code Generation, Hashing, Verification & Single-Use Simulation
  const secret1 = generateSecretActivationCode();
  const secret2 = generateSecretActivationCode();
  assert(/^KW-[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{4}-[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{4}$/.test(secret1), 'Activation code follows KW-XXXX-XXXX format');
  assert(secret1 !== secret2, 'Generated activation codes are distinct');
  assert(normalizeActivationCode(` ${secret1.toLowerCase()} `) === secret1.replace(/-/g, ''), 'normalizeActivationCode trims, uppercases, strips dashes');
  assert(formatActivationCodeHint(secret1).startsWith('KW-****-'), 'Hint masks prefix and reveals last 4');

  const pepper = 'unit-test-pepper-123';
  const hash1 = hashActivationCode(secret1, pepper);
  assert(hash1.length === 64, 'HMAC-SHA256 hash is 64 hex chars');
  assert(verifyActivationCodeHash(secret1, hash1, pepper), 'Valid activation code verifies against hash');
  assert(verifyActivationCodeHash(secret1.toLowerCase().replace(/-/g, ' '), hash1, pepper), 'Valid activation code verifies regardless of dashes/case');
  assert(!verifyActivationCodeHash(secret2, hash1, pepper), 'Wrong activation code fails verification');
  assert(!verifyActivationCodeHash(secret1, hash1, 'wrong-pepper'), 'Wrong pepper fails verification');

  // Atomic single-use simulation
  let usedAt: string | null = null;
  const tryRedeem = (candidate: string) => {
    if (!verifyActivationCodeHash(candidate, hash1, pepper) || usedAt !== null) return false;
    usedAt = new Date().toISOString();
    return true;
  };
  assert(tryRedeem(secret1) === true, 'First redemption succeeds');
  assert(tryRedeem(secret1) === false, 'Replay redemption of same code is rejected');

  // 2. Google Maps Link Resolver & SSRF Protections
  const directPlace = await resolveGoogleMapsReviewLink('ChIJN1t_tDeuEmsRUsoyG83frY4');
  assert(
    directPlace.ok && directPlace.reviewUrl === 'https://search.google.com/local/writereview?placeid=ChIJN1t_tDeuEmsRUsoyG83frY4',
    'Raw ChIJ Place ID converts to Google writereview URL'
  );

  const gpageRes = await resolveGoogleMapsReviewLink('https://g.page/r/CdE12345_abc/review');
  assert(
    gpageRes.ok && gpageRes.reviewUrl === 'https://g.page/r/CdE12345_abc/review' && gpageRes.source === 'gpage_review',
    'g.page/r/<token> resolves cleanly'
  );

  const shortLinkRes = await resolveGoogleMapsReviewLink('https://maps.app.goo.gl/TestCafe123', {
    fetchImpl: (async () => {
      return new Response(null, {
        status: 302,
        headers: {
          location:
            'https://www.google.com/maps/place/%D9%83%D8%A7%D9%81%D9%8A%D9%87+%D8%A7%D9%84%D9%86%D9%8A%D9%84/@30.0444,31.2357,17z/data=!4m6!3m5!1sChIJAbCdEfGhIjKlMnOpQr!8m2!3d30.0444!4d31.2357',
        },
      });
    }) as typeof fetch,
  });
  assert(
    shortLinkRes.ok &&
      shortLinkRes.resolvedFromShortLink === true &&
      shortLinkRes.placeName.includes('كافيه النيل') &&
      shortLinkRes.placeId === 'ChIJAbCdEfGhIjKlMnOpQr' &&
      shortLinkRes.reviewUrl === 'https://search.google.com/local/writereview?placeid=ChIJAbCdEfGhIjKlMnOpQr',
    'maps.app.goo.gl short link resolves Arabic Place Name + Place ID -> writereview URL'
  );

  const apiTierRes = await resolveGoogleMapsReviewLink('https://maps.app.goo.gl/NoPlaceIdShort', {
    placesApiKey: 'test-key-only',
    fetchImpl: (async (url: string | URL | Request) => {
      const u = String(url);
      if (u.includes('maps.app.goo.gl')) {
        return new Response(null, {
          status: 302,
          headers: {
            location: 'https://www.google.com/maps/place/Cairo+Roastery/@30.05,31.24,17z',
          },
        });
      }
      if (u.includes('places.googleapis.com/v1/places:searchText')) {
        return new Response(
          JSON.stringify({
            places: [{ id: 'ChIJMockPlaceFromApi999', displayName: { text: 'Cairo Roastery Zamalek' } }],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return new Response(null, { status: 404 });
    }) as typeof fetch,
  });
  assert(
    apiTierRes.ok &&
      apiTierRes.source === 'places_api' &&
      apiTierRes.placeName === 'Cairo Roastery Zamalek' &&
      apiTierRes.reviewUrl === 'https://search.google.com/local/writereview?placeid=ChIJMockPlaceFromApi999',
    'Places API tier resolves name + coords when ChIJ missing from redirected Maps URL'
  );

  // SSRF / non-Google host blocking
  const ssrfCases = [
    'http://169.254.169.254/latest/meta-data',
    'http://127.0.0.1:8080/admin',
    'http://localhost:3000',
    'https://evil.com/maps/place/Test',
    'javascript:alert(1)',
  ];
  for (const bad of ssrfCases) {
    assert(!validateGoogleMapsUrl(bad).ok, `Blocks unsafe/non-Google URL: ${bad}`);
  }

  const badRedirectRes = await resolveGoogleMapsReviewLink('https://maps.app.goo.gl/EvilRedirect', {
    fetchImpl: (async () =>
      new Response(null, {
        status: 302,
        headers: { location: 'http://169.254.169.254/latest/meta-data' },
      })) as typeof fetch,
  });
  assert(!badRedirectRes.ok, 'Blocks short-link redirect to cloud metadata IP (SSRF)');

  // 3. Ownership & Lock Enforcement
  const cardOwnedByA = {
    id: 'card-1',
    owner_id: 'user-a',
    batch_name: 'BATCH-1',
    status: 'active',
    target_locked: false,
  };
  const cardLocked = { ...cardOwnedByA, target_locked: true };
  const cardSuspended = { ...cardOwnedByA, status: 'suspended' };

  assert(
    canActorViewCard({ actorUserId: 'user-a', isSuperAdmin: false }, cardOwnedByA) === true,
    'Owner can view own card'
  );
  assert(
    canActorViewCard({ actorUserId: 'user-b', isSuperAdmin: false }, cardOwnedByA) === false,
    'Other merchant cannot view another merchant card'
  );
  assert(
    canActorEditCardTarget({ actorUserId: 'user-a', isSuperAdmin: false }, cardOwnedByA).allowed === true,
    'Owner can edit unlocked active card target'
  );
  assert(
    canActorEditCardTarget({ actorUserId: 'user-b', isSuperAdmin: false }, cardOwnedByA).allowed === false,
    'Other merchant cannot edit another merchant card target'
  );
  assert(
    canActorEditCardTarget({ actorUserId: 'user-a', isSuperAdmin: false }, cardLocked).allowed === false,
    'Owner cannot edit locked card target'
  );
  assert(
    canActorEditCardTarget({ actorUserId: 'admin-1', isSuperAdmin: true }, cardLocked).allowed === true,
    'Super-Admin can override locked card target'
  );
  assert(
    canActorEditCardTarget({ actorUserId: 'user-a', isSuperAdmin: false }, cardSuspended).allowed === false,
    'Owner cannot edit suspended card'
  );
  assert(
    canActorReportBrokenCard({ actorUserId: 'user-b', isSuperAdmin: false }, cardOwnedByA).allowed === false,
    'Other merchant cannot report fault on someone else card'
  );

  // 4. Rate Limit Burst Enforcement
  const { consumeRateLimit } = loadRateLimitWithMocks('197.55.10.22');
  const limitResults: boolean[] = [];
  for (let i = 0; i < 6; i++) {
    const r = await consumeRateLimit({
      scope: 'activation_verify_card',
      targetId: 'TESTCODE1',
      maxRequests: 5,
      windowSeconds: 900,
    });
    limitResults.push(r.allowed);
  }
  assert(
    limitResults.slice(0, 5).every(Boolean) && limitResults[5] === false,
    'Rate limiter allows first 5 activation attempts and blocks 6th burst attempt'
  );

  // 5. Static Migration RLS & Security Audit
  const phaseASql = fs.readFileSync(
    path.resolve(process.cwd(), 'supabase/migrations/20261206_kuwi_v2_phase_a.sql'),
    'utf8'
  );
  assert(
    /REVOKE UPDATE ON TABLE public\.cards FROM anon, authenticated/i.test(phaseASql),
    'Migration revokes direct UPDATE on public.cards from anon & authenticated'
  );
  assert(
    /Deny all client access to activation codes/i.test(phaseASql) &&
      /REVOKE ALL ON TABLE public\.card_activation_codes FROM anon, authenticated/i.test(phaseASql),
    'Migration locks card_activation_codes from all client access'
  );
  assert(
    /CREATE TABLE IF NOT EXISTS public\.card_target_changes/i.test(phaseASql) &&
      /CREATE TABLE IF NOT EXISTS public\.card_fault_reports/i.test(phaseASql) &&
      /ADD COLUMN IF NOT EXISTS region text/i.test(phaseASql) &&
      /ALTER COLUMN visitor_phone DROP NOT NULL/i.test(phaseASql),
    'Migration creates target audit log, fault reports, scans.region, and nullable visitor_phone'
  );

  // 6. Google Policy & Loyalty-Hidden Sales Check
  const navbarSrc = fs.readFileSync(path.resolve(process.cwd(), 'components/ui/SiteNavbar.tsx'), 'utf8');
  const footerSrc = fs.readFileSync(path.resolve(process.cwd(), 'components/ui/SiteFooter.tsx'), 'utf8');
  const homeSrc = fs.readFileSync(path.resolve(process.cwd(), 'app/page.tsx'), 'utf8');
  const activateSrc = fs.readFileSync(path.resolve(process.cwd(), 'components/cards/ActivateCardClient.tsx'), 'utf8');
  const privacySrc = fs.readFileSync(path.resolve(process.cwd(), 'app/privacy/page.tsx'), 'utf8');

  assert(!navbarSrc.includes('/restaurants'), 'Loyalty (/restaurants) hidden from SiteNavbar');
  assert(!footerSrc.includes("'/restaurants', label:"), 'Loyalty (/restaurants) hidden from SiteFooter product links');
  assert(!homeSrc.includes('/restaurants'), 'Loyalty (/restaurants) hidden from Home sales page');
  assert(!/GoogleIcon/i.test(activateSrc), 'ActivateCardClient has zero GoogleIcon usage');
  assert(privacySrc.includes('Cloudflare') && privacySrc.includes('GPS'), 'Privacy page discloses approximate Cloudflare geo tracking & no GPS');

  console.log(`\nSummary: ${passed} passed, ${failed} failed.`);
  if (failed > 0) process.exit(1);
}

runTests().catch((err) => {
  console.error('Test suite error:', err);
  process.exit(1);
});
