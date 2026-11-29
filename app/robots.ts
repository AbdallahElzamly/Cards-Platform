import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  const baseUrl = (process.env.NEXT_PUBLIC_APP_URL || 'https://kuwi.eg').replace(/\/+$/, '');
  return {
    rules: [
      {
        userAgent: '*',
        allow: [
          '/',
          '/free',
          '/start',
          '/individuals',
          '/business',
          '/restaurants',
          '/google-reviews',
          '/nfc-compatibility',
          '/help',
          '/blog',
          '/tap-guide',
        ],
        disallow: ['/admin', '/dashboard', '/api/', '/auth/'],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
