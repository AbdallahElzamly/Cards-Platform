import type { MetadataRoute } from 'next';
import { STATIC_BLOG_ARTICLES } from '@/lib/blog-content';

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = (process.env.NEXT_PUBLIC_APP_URL || 'https://kuwi.eg').replace(/\/+$/, '');
  const now = new Date();

  const staticRoutes = [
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
    '/terms',
    '/privacy',
    '/refund',
    '/contact',
  ];

  return [
    ...staticRoutes.map((route) => ({
      url: `${baseUrl}${route}`,
      lastModified: now,
      changeFrequency: 'weekly' as const,
      priority: route === '/' ? 1 : 0.7,
    })),
    ...STATIC_BLOG_ARTICLES.map((post) => ({
      url: `${baseUrl}/blog/${encodeURIComponent(post.slug)}`,
      lastModified: now,
      changeFrequency: 'monthly' as const,
      priority: 0.6,
    })),
  ];
}
