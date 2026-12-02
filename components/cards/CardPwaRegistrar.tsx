'use client';

import { useEffect } from 'react';

interface CardPwaRegistrarProps {
  slug: string;
  avatarUrl?: string | null;
  onCached?: () => void;
}

function collectCurrentPageStaticAssets(): string[] {
  const origin = window.location.origin;
  const urls = new Set<string>();

  const nodes = document.querySelectorAll('link[rel="stylesheet"][href], script[src]');
  nodes.forEach((node) => {
    const raw = node.getAttribute('href') || node.getAttribute('src');
    if (!raw) return;
    try {
      const parsed = new URL(raw, origin);
      if (
        parsed.origin === origin &&
        (parsed.pathname.startsWith('/_next/static/') || parsed.pathname.startsWith('/icons/'))
      ) {
        urls.add(parsed.href);
      }
    } catch {
      // ignore malformed URL
    }
  });

  if (typeof performance !== 'undefined' && typeof performance.getEntriesByType === 'function') {
    const entries = performance.getEntriesByType('resource');
    for (const entry of entries) {
      try {
        const parsed = new URL(entry.name, origin);
        if (
          parsed.origin === origin &&
          (parsed.pathname.startsWith('/_next/static/') || parsed.pathname.startsWith('/icons/'))
        ) {
          urls.add(parsed.href);
        }
      } catch {
        // ignore
      }
    }
  }

  return Array.from(urls);
}

export default function CardPwaRegistrar({
  slug,
  avatarUrl,
  onCached,
}: CardPwaRegistrarProps) {
  useEffect(() => {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
      return;
    }

    let cancelled = false;
    const encodedSlug = encodeURIComponent(slug);
    const origin = window.location.origin;
    const pageUrl = `${origin}/c/${encodedSlug}`;
    const vcardUrl = `${origin}/api/vcard/${encodedSlug}`;
    const manifestUrl = `${origin}/api/card-manifest/${encodedSlug}`;

    const handleMessage = (event: MessageEvent) => {
      if (cancelled) return;
      if (event.data && event.data.type === 'CARD_CACHED') {
        onCached?.();
      }
    };

    navigator.serviceWorker.addEventListener('message', handleMessage);

    const registerAndCache = async () => {
      try {
        await navigator.serviceWorker.register('/sw.js', {
          scope: '/',
          updateViaCache: 'none',
        });

        const readyReg = await navigator.serviceWorker.ready;
        if (cancelled) return;

        const targetWorker = navigator.serviceWorker.controller || readyReg.active;
        if (!targetWorker) return;

        const assetUrls = collectCurrentPageStaticAssets();
        targetWorker.postMessage({
          type: 'CACHE_CARD_PAGE',
          pageUrl,
          vcardUrl,
          manifestUrl,
          avatarUrl: avatarUrl && avatarUrl.startsWith('https://') ? avatarUrl : null,
          assetUrls,
        });
      } catch (err) {
        console.error('Card PWA registration error:', err);
      }
    };

    registerAndCache();

    return () => {
      cancelled = true;
      navigator.serviceWorker.removeEventListener('message', handleMessage);
    };
  }, [slug, avatarUrl, onCached]);

  return null;
}
