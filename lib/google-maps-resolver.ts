export interface GoogleMapsResolveSuccess {
  ok: true;
  placeId: string | null;
  placeName: string;
  reviewUrl: string;
  resolvedUrl: string;
  resolvedFromShortLink: boolean;
  source: 'direct_place_id' | 'places_api' | 'gpage_review' | 'maps_fallback';
}

export interface GoogleMapsResolveError {
  ok: false;
  error: string;
}

export type GoogleMapsResolveResult = GoogleMapsResolveSuccess | GoogleMapsResolveError;

export interface ResolveMapsOptions {
  fetchImpl?: typeof fetch;
  placesApiKey?: string;
}

const ALLOWED_GOOGLE_HOSTS = new Set([
  'maps.app.goo.gl',
  'goo.gl',
  'google.com',
  'www.google.com',
  'maps.google.com',
  'g.page',
  'search.google.com',
]);

const PRIVATE_OR_LOCAL_HOST_REGEX =
  /^(localhost|127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|0\.0\.0\.0|\[?::1\]?|\[?fe80:|\[?fc00:|\[?fd)/i;

function isAllowedGoogleHost(hostname: string): boolean {
  const lower = hostname.trim().toLowerCase().replace(/\.$/, '');
  if (!lower || PRIVATE_OR_LOCAL_HOST_REGEX.test(lower)) return false;
  if (ALLOWED_GOOGLE_HOSTS.has(lower)) return true;
  if (lower.endsWith('.google.com') || lower.endsWith('.google.com.eg')) return true;
  return false;
}

export function validateGoogleMapsUrl(rawUrl: string): { ok: true; url: URL } | { ok: false; error: string } {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed || trimmed.length > 2048) {
    return { ok: false, error: 'رابط خرائط جوجل غير صالح أو طويل جداً.' };
  }

  let candidate = trimmed;
  if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(candidate)) {
    if (
      /^(maps\.app\.goo\.gl|goo\.gl|g\.page|maps\.google\.com|www\.google\.com|google\.com|search\.google\.com)\//i.test(
        candidate
      )
    ) {
      candidate = `https://${candidate}`;
    } else {
      return { ok: false, error: 'أدخل رابط Google Maps أو Google Place ID صحيح.' };
    }
  }

  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return { ok: false, error: 'صيغة الرابط غير صحيحة.' };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { ok: false, error: 'الرابط لازم يبدأ بـ https://' };
  }

  if (parsed.username || parsed.password) {
    return { ok: false, error: 'رابط غير مسموح به.' };
  }

  if (!isAllowedGoogleHost(parsed.hostname)) {
    return { ok: false, error: 'الرابط لازم يكون من نطاق Google Maps الرسمي فقط.' };
  }

  return { ok: true, url: parsed };
}

function buildWriteReviewUrl(placeId: string): string {
  return `https://search.google.com/local/writereview?placeid=${encodeURIComponent(placeId)}`;
}

function extractPlaceIdFromUrl(parsed: URL): string | null {
  const qpPlaceId =
    parsed.searchParams.get('placeid') ||
    parsed.searchParams.get('query_place_id') ||
    parsed.searchParams.get('place_id');
  if (qpPlaceId && /^[A-Za-z0-9_-]{10,120}$/.test(qpPlaceId.trim())) {
    return qpPlaceId.trim();
  }

  const fullStr = parsed.toString();
  const chijMatch = fullStr.match(/\b(ChIJ[A-Za-z0-9_-]{10,110})\b/);
  if (chijMatch?.[1]) {
    return chijMatch[1];
  }

  const dataIdMatch = fullStr.match(/!1s(ChIJ[A-Za-z0-9_-]{10,110})/);
  if (dataIdMatch?.[1]) {
    return dataIdMatch[1];
  }

  return null;
}

function extractPlaceNameFromUrl(parsed: URL): string | null {
  const path = parsed.pathname;
  const placeMatch = path.match(/\/maps\/place\/([^/]+)/);
  if (placeMatch?.[1]) {
    try {
      const decoded = decodeURIComponent(placeMatch[1].replace(/\+/g, ' ')).trim();
      if (decoded && !decoded.startsWith('@')) {
        return decoded.slice(0, 120);
      }
    } catch {
      // ignore decode error
    }
  }

  const qParam = parsed.searchParams.get('q') || parsed.searchParams.get('query');
  if (qParam && !/^[-+]?\d+\.\d+,[-+]?\d+\.\d+$/.test(qParam.trim())) {
    return qParam.trim().slice(0, 120);
  }

  return null;
}

function extractCoordsFromUrl(parsed: URL): { lat: number; lng: number } | null {
  const str = parsed.toString();
  const atMatch = str.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/);
  if (atMatch) {
    const lat = Number(atMatch[1]);
    const lng = Number(atMatch[2]);
    if (Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180) {
      return { lat, lng };
    }
  }
  const bangMatch = str.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/);
  if (bangMatch) {
    const lat = Number(bangMatch[1]);
    const lng = Number(bangMatch[2]);
    if (Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180) {
      return { lat, lng };
    }
  }
  return null;
}

function extractGPageReviewUrl(parsed: URL): string | null {
  if (parsed.hostname.toLowerCase() !== 'g.page') return null;
  const match = parsed.pathname.match(/^\/r\/([A-Za-z0-9_-]{4,80})(?:\/review)?\/?$/i);
  if (!match?.[1]) return null;
  return `https://g.page/r/${match[1]}/review`;
}

function isShortGoogleHost(hostname: string): boolean {
  const h = hostname.toLowerCase();
  return h === 'maps.app.goo.gl' || h === 'goo.gl';
}

async function lookupPlaceViaApi(params: {
  queryText: string;
  coords: { lat: number; lng: number } | null;
  apiKey: string;
  fetchImpl: typeof fetch;
}): Promise<{ placeId: string; displayName: string } | null> {
  try {
    const body: Record<string, unknown> = {
      textQuery: params.queryText,
      maxResultCount: 1,
    };
    if (params.coords) {
      body.locationBias = {
        circle: {
          center: { latitude: params.coords.lat, longitude: params.coords.lng },
          radius: 250.0,
        },
      };
    }

    const res = await params.fetchImpl('https://places.googleapis.com/v1/places:searchText', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': params.apiKey,
        'X-Goog-FieldMask': 'places.id,places.displayName',
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(5000),
    });

    if (!res.ok) return null;
    const data = (await res.json()) as {
      places?: Array<{ id?: string; displayName?: { text?: string } }>;
    };
    const first = data?.places?.[0];
    if (!first?.id) return null;
    return {
      placeId: first.id,
      displayName: first.displayName?.text?.trim() || params.queryText,
    };
  } catch {
    return null;
  }
}

async function lookupPlaceNameById(params: {
  placeId: string;
  apiKey: string;
  fetchImpl: typeof fetch;
}): Promise<string | null> {
  try {
    const res = await params.fetchImpl(
      `https://places.googleapis.com/v1/places/${encodeURIComponent(params.placeId)}`,
      {
        method: 'GET',
        headers: {
          'X-Goog-Api-Key': params.apiKey,
          'X-Goog-FieldMask': 'displayName',
        },
        signal: AbortSignal.timeout(5000),
      }
    );
    if (!res.ok) return null;
    const data = (await res.json()) as { displayName?: { text?: string } };
    return data?.displayName?.text?.trim() || null;
  } catch {
    return null;
  }
}

/**
 * Resolves a pasted Google Maps link (including maps.app.goo.gl short links), g.page/r link,
 * or raw Place ID into a canonical review link and human-readable Place Name preview.
 * Strict SSRF protections: Google host allowlist, max 5 redirect hops, 5s timeout.
 */
export async function resolveGoogleMapsReviewLink(
  input: string,
  options: ResolveMapsOptions = {}
): Promise<GoogleMapsResolveResult> {
  const trimmed = (input || '').trim();
  if (!trimmed) {
    return { ok: false, error: 'من فضلك الصق رابط المكان من خرائط جوجل.' };
  }

  const fetchImpl = options.fetchImpl || fetch;
  const placesApiKey = (options.placesApiKey ?? process.env.GOOGLE_PLACES_API_KEY ?? '').trim();

  // Direct raw Place ID support (ChIJ...)
  if (/^ChIJ[A-Za-z0-9_-]{10,110}$/.test(trimmed)) {
    const apiName = placesApiKey
      ? await lookupPlaceNameById({ placeId: trimmed, apiKey: placesApiKey, fetchImpl })
      : null;
    return {
      ok: true,
      placeId: trimmed,
      placeName: apiName || `مكان جوجل (${trimmed.slice(0, 12)}…)`,
      reviewUrl: buildWriteReviewUrl(trimmed),
      resolvedUrl: buildWriteReviewUrl(trimmed),
      resolvedFromShortLink: false,
      source: 'direct_place_id',
    };
  }

  const initialValidation = validateGoogleMapsUrl(trimmed);
  if (!initialValidation.ok) {
    return initialValidation;
  }

  let currentUrl = initialValidation.url;
  let resolvedFromShortLink = false;

  if (isShortGoogleHost(currentUrl.hostname)) {
    resolvedFromShortLink = true;
    const maxHops = 5;
    for (let hop = 0; hop < maxHops; hop++) {
      let res: Response;
      try {
        res = await fetchImpl(currentUrl.toString(), {
          method: 'GET',
          redirect: 'manual',
          headers: {
            'User-Agent': 'KUWI-MapsResolver/1.0',
          },
          signal: AbortSignal.timeout(5000),
        });
      } catch {
        return {
          ok: false,
          error: 'تعذر فتح الرابط المختصر حالياً. تأكد من الرابط أو افتحه وانسخ الرابط الكامل.',
        };
      }

      if (res.status >= 300 && res.status < 400) {
        const location = res.headers.get('location');
        if (!location) break;

        let nextCandidate: string;
        try {
          nextCandidate = new URL(location, currentUrl).toString();
        } catch {
          return { ok: false, error: 'الرابط المختصر يحوّل إلى عنوان غير صالح.' };
        }

        const hopValidation = validateGoogleMapsUrl(nextCandidate);
        if (!hopValidation.ok) {
          return { ok: false, error: 'الرابط المختصر يحوّل إلى موقع غير مسموح به.' };
        }

        currentUrl = hopValidation.url;
        if (!isShortGoogleHost(currentUrl.hostname)) {
          break;
        }
      } else {
        break;
      }
    }

    if (isShortGoogleHost(currentUrl.hostname)) {
      return {
        ok: false,
        error: 'لم نتمكن من فك الرابط المختصر. افتحه في المتصفح وانسخ رابط خرائط جوجل الكامل.',
      };
    }
  }

  // Tier 1: Direct Place ID inside URL
  const directPlaceId = extractPlaceIdFromUrl(currentUrl);
  const urlPlaceName = extractPlaceNameFromUrl(currentUrl);
  if (directPlaceId) {
    const verifiedName =
      urlPlaceName ||
      (placesApiKey
        ? await lookupPlaceNameById({ placeId: directPlaceId, apiKey: placesApiKey, fetchImpl })
        : null);
    return {
      ok: true,
      placeId: directPlaceId,
      placeName: verifiedName || `مكان جوجل (${directPlaceId.slice(0, 12)}…)`,
      reviewUrl: buildWriteReviewUrl(directPlaceId),
      resolvedUrl: currentUrl.toString(),
      resolvedFromShortLink,
      source: 'direct_place_id',
    };
  }

  // Tier 2: Official Places API text search using decoded place name + coordinates
  const coords = extractCoordsFromUrl(currentUrl);
  if (placesApiKey && urlPlaceName) {
    const apiFound = await lookupPlaceViaApi({
      queryText: urlPlaceName,
      coords,
      apiKey: placesApiKey,
      fetchImpl,
    });
    if (apiFound) {
      return {
        ok: true,
        placeId: apiFound.placeId,
        placeName: apiFound.displayName,
        reviewUrl: buildWriteReviewUrl(apiFound.placeId),
        resolvedUrl: currentUrl.toString(),
        resolvedFromShortLink,
        source: 'places_api',
      };
    }
  }

  // Tier 3: g.page/r/<token> review link
  const gpageReview = extractGPageReviewUrl(currentUrl);
  if (gpageReview) {
    return {
      ok: true,
      placeId: null,
      placeName: urlPlaceName || 'صفحة تقييم جوجل (g.page)',
      reviewUrl: gpageReview,
      resolvedUrl: currentUrl.toString(),
      resolvedFromShortLink,
      source: 'gpage_review',
    };
  }

  // Tier 4: Keyless Maps fallback (with decoded Place Name or CID)
  const cid = currentUrl.searchParams.get('cid');
  if (cid && /^\d{5,30}$/.test(cid)) {
    const cidUrl = `https://maps.google.com/?cid=${cid}`;
    return {
      ok: true,
      placeId: null,
      placeName: urlPlaceName || `نشاط تجاري على جوجل (#${cid.slice(-6)})`,
      reviewUrl: cidUrl,
      resolvedUrl: currentUrl.toString(),
      resolvedFromShortLink,
      source: 'maps_fallback',
    };
  }

  if (urlPlaceName || currentUrl.pathname.includes('/maps')) {
    return {
      ok: true,
      placeId: null,
      placeName: urlPlaceName || 'موقع على خرائط جوجل',
      reviewUrl: currentUrl.toString(),
      resolvedUrl: currentUrl.toString(),
      resolvedFromShortLink,
      source: 'maps_fallback',
    };
  }

  return {
    ok: false,
    error: 'الرابط لا يشير إلى صفحة مكان واضحة على خرائط جوجل. انسخ رابط المشاركة من تطبيق خرائط جوجل.',
  };
}
