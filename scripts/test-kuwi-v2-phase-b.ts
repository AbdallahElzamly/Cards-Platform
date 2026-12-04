import fs from 'node:fs';
import path from 'node:path';
import {
  computeBaselineComparison,
  fetchGooglePlaceReviewsReadOnly,
  isCacheFresh,
  parseGooglePlacesV1Response,
} from '../lib/google-places-reviews';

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

async function runTests() {
  console.log('=== KUWI v2 Phase B Verification Suite ===\n');

  // 1. parseGooglePlacesV1Response
  const sampleApiJson = {
    id: 'ChIJN1t_tDeuEmsRUsoyG83frY4',
    displayName: { text: 'كافيه المعادي' },
    rating: 4.67,
    userRatingCount: 142,
    reviews: [
      {
        rating: 5,
        relativePublishTimeDescription: 'منذ يومين',
        publishTime: '2026-12-01T10:00:00Z',
        text: { text: 'مكان ممتاز وخدمة سريعة جداً' },
        authorAttribution: { displayName: 'أحمد محمود' },
      },
      {
        rating: 99,
        relativePublishTimeDescription: 'منذ أسبوع',
        originalText: { text: 'تجربة لطيفة   مع القهوة' },
        authorAttribution: {},
      },
    ],
  };

  const parsed = parseGooglePlacesV1Response(sampleApiJson, 'ChIJFallback');
  assert(
    Boolean(
      parsed &&
        parsed.placeId === 'ChIJN1t_tDeuEmsRUsoyG83frY4' &&
        parsed.placeName === 'كافيه المعادي' &&
        parsed.rating === 4.67 &&
        parsed.reviewCount === 142 &&
        parsed.recentReviews.length === 2
    ),
    'parseGooglePlacesV1Response extracts displayName, rating, userRatingCount, and recent reviews'
  );
  assert(
    Boolean(
      parsed &&
        parsed.recentReviews[0].authorName === 'أحمد محمود' &&
        parsed.recentReviews[1].rating === 5 &&
        parsed.recentReviews[1].authorName === 'عميل' &&
        parsed.recentReviews[1].text === 'تجربة لطيفة مع القهوة'
    ),
    'parseGooglePlacesV1Response clamps ratings, normalizes whitespace, and defaults missing author'
  );

  // 2. fetchGooglePlaceReviewsReadOnly
  const origKey = process.env.GOOGLE_PLACES_API_KEY;
  delete process.env.GOOGLE_PLACES_API_KEY;
  const noKeyRes = await fetchGooglePlaceReviewsReadOnly({
    placeId: 'ChIJN1t_tDeuEmsRUsoyG83frY4',
    apiKey: '',
  });
  assert(!noKeyRes.ok && noKeyRes.code === 'NO_API_KEY', 'Returns NO_API_KEY when GOOGLE_PLACES_API_KEY is missing');

  const badIdRes = await fetchGooglePlaceReviewsReadOnly({
    placeId: 'bad id!',
    apiKey: 'fake-key',
  });
  assert(!badIdRes.ok && badIdRes.code === 'INVALID_PLACE_ID', 'Rejects malformed Google Place ID');

  let capturedFieldMask = '';
  const liveRes = await fetchGooglePlaceReviewsReadOnly({
    placeId: 'ChIJN1t_tDeuEmsRUsoyG83frY4',
    apiKey: 'fake-server-key',
    fetchImpl: (async (_url: string | URL | Request, init?: RequestInit) => {
      const hdrs = (init?.headers || {}) as Record<string, string>;
      capturedFieldMask = hdrs['X-Goog-FieldMask'] || '';
      return new Response(JSON.stringify(sampleApiJson), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }) as typeof fetch,
  });
  assert(
    liveRes.ok &&
      liveRes.snapshot.reviewCount === 142 &&
      capturedFieldMask.includes('rating') &&
      capturedFieldMask.includes('userRatingCount') &&
      capturedFieldMask.includes('reviews'),
    'Calls official Places API v1 with FieldMask including rating, userRatingCount, and reviews'
  );

  const quotaRes = await fetchGooglePlaceReviewsReadOnly({
    placeId: 'ChIJN1t_tDeuEmsRUsoyG83frY4',
    apiKey: 'fake-server-key',
    fetchImpl: (async () => new Response('rate limited', { status: 429 })) as typeof fetch,
  });
  assert(!quotaRes.ok && quotaRes.code === 'QUOTA_EXCEEDED', 'Maps HTTP 429 cleanly to QUOTA_EXCEEDED');

  if (origKey !== undefined) {
    process.env.GOOGLE_PLACES_API_KEY = origKey;
  }

  // 3. Cache TTL helper
  const now = Date.UTC(2026, 11, 3, 5, 0, 0);
  assert(isCacheFresh(new Date(now + 60_000).toISOString(), now) === true, 'Cache fresh before expiresAt');
  assert(isCacheFresh(new Date(now - 60_000).toISOString(), now) === false, 'Cache expired after expiresAt');
  assert(isCacheFresh(null, now) === false, 'Null expiresAt treated as expired');

  // 4. Baseline vs Now comparison
  const capturedAt = new Date(now - 10 * 86_400_000).toISOString();
  const comp = computeBaselineComparison({
    baselineRating: 4.1,
    baselineReviewCount: 100,
    baselineCapturedAt: capturedAt,
    currentRating: 4.5,
    currentReviewCount: 125,
    nowMs: now,
  });
  assert(
    comp.reviewCountDelta === 25 &&
      comp.ratingDelta === 0.4 &&
      comp.daysSinceBaseline === 10 &&
      comp.avgNewReviewsPerDay === 2.5,
    'computeBaselineComparison computes review delta, rating delta, days, and avg/day accurately'
  );

  // 5. Static Migration RLS & Security Audit
  const phaseBSql = fs.readFileSync(
    path.resolve(process.cwd(), 'supabase/migrations/20261207_kuwi_v2_phase_b.sql'),
    'utf8'
  );
  assert(
    /CREATE TABLE IF NOT EXISTS public\.card_review_baselines/i.test(phaseBSql) &&
      /CREATE TABLE IF NOT EXISTS public\.card_place_reviews_cache/i.test(phaseBSql),
    'Phase B migration creates card_review_baselines and card_place_reviews_cache'
  );
  assert(
    /REVOKE INSERT, UPDATE, DELETE ON TABLE public\.card_review_baselines FROM anon, authenticated/i.test(
      phaseBSql
    ) &&
      /REVOKE INSERT, UPDATE, DELETE ON TABLE public\.card_place_reviews_cache FROM anon, authenticated/i.test(
        phaseBSql
      ),
    'Phase B migration revokes client writes on baselines and cache'
  );
  assert(
    /owner_id IS NOT NULL AND owner_id = auth\.uid\(\)/i.test(phaseBSql),
    'Phase B migration enforces strict owner_id SELECT RLS'
  );

  // 6. Disabled GBP Reply Placeholder, Design Note & Google Policy Compliance
  const clientReviewsPanel = fs.readFileSync(
    path.resolve(process.cwd(), 'components/dashboard/GoogleReviewsOverviewPanel.tsx'),
    'utf8'
  );
  const adminReviewsPanel = fs.readFileSync(
    path.resolve(process.cwd(), 'components/admin/AdminClientReviewsPanel.tsx'),
    'utf8'
  );
  const designNote = fs.readFileSync(
    path.resolve(process.cwd(), 'docs/gbp-oauth-design-note.md'),
    'utf8'
  );

  assert(
    clientReviewsPanel.includes('disabled') &&
      clientReviewsPanel.includes('aria-disabled="true"') &&
      clientReviewsPanel.includes('GBP OAuth'),
    'Client panel renders disabled GBP OAuth reply placeholder'
  );
  assert(
    adminReviewsPanel.includes('disabled') &&
      adminReviewsPanel.includes('aria-disabled="true"'),
    'Admin panel renders disabled GBP OAuth reply placeholder'
  );
  assert(
    designNote.includes('business.manage') && designNote.includes('OAuth 2.0'),
    'GBP OAuth design note documents scopes and architecture'
  );
  assert(
    !/GoogleIcon|StarIcon/i.test(clientReviewsPanel) &&
      !/GoogleIcon|StarIcon/i.test(adminReviewsPanel),
    'Phase B panels contain zero Google logo or star imagery'
  );

  console.log(`\nSummary: ${passed} passed, ${failed} failed.`);
  if (failed > 0) process.exit(1);
}

runTests().catch((err) => {
  console.error('Phase B test error:', err);
  process.exit(1);
});
