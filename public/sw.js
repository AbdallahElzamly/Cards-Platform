const STATIC_CACHE = 'kuwi-static-v3';
const CARD_PAGES_CACHE = 'kuwi-card-pages-v1';
const CARD_MEDIA_CACHE = 'kuwi-card-media-v1';
const ACTIVE_CACHES = [STATIC_CACHE, CARD_PAGES_CACHE, CARD_MEDIA_CACHE];

const PRECACHE_ICONS = [
  '/offline',
  '/nfc-compatibility',
  '/help',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/apple-touch-icon.png',
];

const BYPASS_PREFIXES = [
  '/admin',
  '/dashboard',
  '/org',
  '/auth',
  '/activate',
  '/q/',
  '/l/',
  '/api/upload-avatar',
  '/api/health',
];

function shouldBypass(pathname) {
  return BYPASS_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}

function buildOfflineCardHtml() {
  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>وضع عدم الاتصال | KUWI</title>
  <style>
    body { margin: 0; min-height: 100vh; display: flex; align-items: center; justify-content: center; background: radial-gradient(60% 45% at 85% 0%, rgba(124, 58, 237, 0.22) 0%, rgba(11, 11, 15, 0) 70%), #0B0B0F; color: #FFFFFF; font-family: system-ui, -apple-system, sans-serif; padding: 20px; }
    .box { max-width: 390px; width: 100%; background: rgba(19, 19, 26, 0.92); border: 1px solid rgba(124, 58, 237, 0.45); border-radius: 24px; padding: 28px 24px; text-align: center; box-shadow: 0 20px 50px -20px rgba(0, 0, 0, 0.9); }
    .mark { width: 52px; height: 52px; border-radius: 16px; background: #C8FF2E; color: #0B0B0F; font-weight: 900; font-size: 22px; display: inline-flex; align-items: center; justify-content: center; margin-bottom: 14px; }
    .badge { display: inline-block; padding: 5px 12px; border-radius: 999px; background: rgba(124, 58, 237, 0.22); border: 1px solid rgba(124, 58, 237, 0.45); color: #C8FF2E; font-size: 11px; font-weight: 700; margin-bottom: 12px; }
    h1 { font-size: 19px; font-weight: 900; margin: 0 0 8px; }
    p { font-size: 13px; color: #C8C8D6; line-height: 1.7; margin: 0 0 20px; }
    button { width: 100%; min-height: 48px; padding: 12px 22px; border-radius: 14px; border: 0; background: #C8FF2E; color: #0B0B0F; font-weight: 800; font-size: 14px; cursor: pointer; }
  </style>
</head>
<body>
  <div class="box">
    <div class="mark">K</div>
    <div><span class="badge">وضع عدم الاتصال • KUWI</span></div>
    <h1>مفيش اتصال بالإنترنت حالياً</h1>
    <p>البطاقة دي لسه ما اتحفظتش محلياً. اتصل بالنت ثانية واحدة وأعد فتح الصفحة عشان تفضل شغالة معاك بدون شبكة.</p>
    <button onclick="location.reload()">إعادة المحاولة</button>
  </div>
</body>
</html>`;
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(STATIC_CACHE)
      .then((cache) => cache.addAll(PRECACHE_ICONS))
      .catch(() => {})
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => !ACTIVE_CACHES.includes(key))
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

async function cacheCardPackage(payload) {
  const origin = self.location.origin;
  const pageUrl = typeof payload?.pageUrl === 'string' ? payload.pageUrl : '';
  const vcardUrl = typeof payload?.vcardUrl === 'string' ? payload.vcardUrl : '';
  const manifestUrl = typeof payload?.manifestUrl === 'string' ? payload.manifestUrl : '';
  const avatarUrl = typeof payload?.avatarUrl === 'string' ? payload.avatarUrl : '';
  const assetUrls = Array.isArray(payload?.assetUrls) ? payload.assetUrls : [];

  const pageCache = await caches.open(CARD_PAGES_CACHE);
  const staticCache = await caches.open(STATIC_CACHE);
  const mediaCache = await caches.open(CARD_MEDIA_CACHE);

  const tasks = [];

  if (pageUrl) {
    try {
      const parsed = new URL(pageUrl, origin);
      if (parsed.origin === origin && parsed.pathname.startsWith('/c/')) {
        const canonical = parsed.origin + parsed.pathname;
        tasks.push(
          fetch(canonical, {
            credentials: 'same-origin',
            headers: { 'X-KUWI-SW-PRECACHE': '1' },
          })
            .then((res) => {
              if (res && res.ok) {
                return pageCache.put(canonical, res.clone());
              }
              return undefined;
            })
            .catch(() => {})
        );
      }
    } catch {
      // ignore invalid url
    }
  }

  for (const apiUrl of [vcardUrl, manifestUrl]) {
    if (!apiUrl) continue;
    try {
      const parsed = new URL(apiUrl, origin);
      if (
        parsed.origin === origin &&
        (parsed.pathname.startsWith('/api/vcard/') ||
          parsed.pathname.startsWith('/api/card-manifest/'))
      ) {
        const canonical = parsed.origin + parsed.pathname;
        tasks.push(
          fetch(canonical, { credentials: 'same-origin' })
            .then((res) => {
              if (res && res.ok) {
                return pageCache.put(canonical, res.clone());
              }
              return undefined;
            })
            .catch(() => {})
        );
      }
    } catch {
      // ignore invalid url
    }
  }

  for (const rawAsset of assetUrls) {
    if (typeof rawAsset !== 'string') continue;
    try {
      const parsed = new URL(rawAsset, origin);
      if (
        parsed.origin === origin &&
        (parsed.pathname.startsWith('/_next/static/') || parsed.pathname.startsWith('/icons/'))
      ) {
        tasks.push(
          staticCache.match(parsed.href).then((existing) => {
            if (existing) return undefined;
            return fetch(parsed.href, { credentials: 'same-origin' })
              .then((res) => (res && res.ok ? staticCache.put(parsed.href, res.clone()) : undefined))
              .catch(() => {});
          })
        );
      }
    } catch {
      // ignore invalid asset url
    }
  }

  if (avatarUrl && avatarUrl.startsWith('https://')) {
    tasks.push(
      mediaCache.match(avatarUrl).then((existing) => {
        if (existing) return undefined;
        return fetch(avatarUrl, { mode: 'cors' })
          .then((res) => {
            if (res && res.ok) {
              return mediaCache.put(avatarUrl, res.clone());
            }
            return undefined;
          })
          .catch(() =>
            fetch(avatarUrl, { mode: 'no-cors' })
              .then((opaqueRes) => {
                if (opaqueRes) {
                  return mediaCache.put(avatarUrl, opaqueRes.clone());
                }
                return undefined;
              })
              .catch(() => {})
          );
      })
    );
  }

  await Promise.all(tasks);
}

self.addEventListener('message', (event) => {
  const data = event.data;
  if (!data || data.type !== 'CACHE_CARD_PAGE') return;

  const source = event.source;
  event.waitUntil(
    cacheCardPackage(data).then(() => {
      if (source && typeof source.postMessage === 'function') {
        source.postMessage({ type: 'CARD_CACHED', pageUrl: data.pageUrl });
      }
    })
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  const isSameOrigin = url.origin === self.location.origin;

  if (isSameOrigin && shouldBypass(url.pathname)) {
    return;
  }

  // 1. Next.js static bundles & PWA icons -> Cache-First
  if (
    isSameOrigin &&
    (url.pathname.startsWith('/_next/static/') ||
      url.pathname.startsWith('/icons/') ||
      url.pathname === '/favicon.ico')
  ) {
    event.respondWith(
      caches.open(STATIC_CACHE).then(async (cache) => {
        const cached = await cache.match(request);
        if (cached) return cached;
        const response = await fetch(request);
        if (response && response.ok) {
          cache.put(request, response.clone()).catch(() => {});
        }
        return response;
      })
    );
    return;
  }

  // 2. Public card pages (/c/[slug]) -> Network-First with Canonical Cache Fallback
  if (isSameOrigin && url.pathname.startsWith('/c/')) {
    const canonicalUrl = url.origin + url.pathname;
    const isLostMode = url.searchParams.get('lost') === 'true';
    const isRsc = request.headers.get('RSC') === '1' || url.searchParams.has('_rsc');

    event.respondWith(
      caches.open(CARD_PAGES_CACHE).then(async (cache) => {
        try {
          const networkRes = await fetch(request);
          if (networkRes && networkRes.ok) {
            if (request.mode === 'navigate' && !isLostMode) {
              cache.put(canonicalUrl, networkRes.clone()).catch(() => {});
            } else if (isRsc) {
              cache.put(request, networkRes.clone()).catch(() => {});
            }
          }
          return networkRes;
        } catch {
          const exactMatch = await cache.match(request);
          if (exactMatch) return exactMatch;

          const canonicalMatch = await cache.match(canonicalUrl);
          if (canonicalMatch) return canonicalMatch;

          if (request.mode === 'navigate') {
            return new Response(buildOfflineCardHtml(), {
              status: 503,
              headers: { 'Content-Type': 'text/html; charset=utf-8' },
            });
          }

          return new Response('', { status: 503 });
        }
      })
    );
    return;
  }

  // 3. Card vCard & Manifest endpoints -> Network-First with Cache Fallback
  if (
    isSameOrigin &&
    (url.pathname.startsWith('/api/vcard/') || url.pathname.startsWith('/api/card-manifest/'))
  ) {
    const canonicalUrl = url.origin + url.pathname;
    event.respondWith(
      caches.open(CARD_PAGES_CACHE).then(async (cache) => {
        try {
          const networkRes = await fetch(request);
          if (networkRes && networkRes.ok) {
            cache.put(canonicalUrl, networkRes.clone()).catch(() => {});
          }
          return networkRes;
        } catch {
          const cached = (await cache.match(request)) || (await cache.match(canonicalUrl));
          if (cached) return cached;
          return new Response('Offline', { status: 503 });
        }
      })
    );
    return;
  }

  // 4. Cached card avatars & Supabase public storage images -> Network-First with Media Cache Fallback
  if (
    request.destination === 'image' &&
    (url.protocol === 'https:' || isSameOrigin) &&
    (url.pathname.includes('/storage/v1/object/public/') || isSameOrigin)
  ) {
    event.respondWith(
      caches.open(CARD_MEDIA_CACHE).then(async (cache) => {
        try {
          const networkRes = await fetch(request);
          if (networkRes && (networkRes.ok || networkRes.type === 'opaque')) {
            cache.put(request, networkRes.clone()).catch(() => {});
          }
          return networkRes;
        } catch {
          const cached = await cache.match(request);
          if (cached) return cached;
          return new Response('', { status: 504 });
        }
      })
    );
  }
});
