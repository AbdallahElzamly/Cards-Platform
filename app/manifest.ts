import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'KUWI Smart Cards',
    short_name: 'KUWI',
    description: 'منصة البروفايلات الرقمية وكروت الأعمال الذكية عبر NFC و QR في مصر',
    start_url: '/',
    display: 'standalone',
    dir: 'rtl',
    lang: 'ar-EG',
    background_color: '#0B0B0F',
    theme_color: '#7C3AED',
    shortcuts: [
      {
        name: 'لوحة التحكم',
        short_name: 'اللوحة',
        url: '/dashboard',
        icons: [{ src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' }],
      },
      {
        name: 'بروفايل سريع في 30 ثانية',
        short_name: 'ابدأ الآن',
        url: '/start',
        icons: [{ src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' }],
      },
      {
        name: 'اعمل بروفايلك المجاني',
        short_name: 'بروفايل مجاني',
        url: '/free',
        icons: [{ src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' }],
      },
    ],
    icons: [
      {
        src: '/icons/icon-192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icons/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icons/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
  };
}
