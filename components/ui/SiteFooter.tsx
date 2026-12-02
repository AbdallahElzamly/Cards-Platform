'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

const LEGAL_LINKS = [
  { href: '/nfc-compatibility', label: 'توافق الهواتف' },
  { href: '/help', label: 'مركز المساعدة' },
  { href: '/blog', label: 'المدونة' },
  { href: '/terms', label: 'الشروط والأحكام' },
  { href: '/privacy', label: 'سياسة الخصوصية' },
  { href: '/refund', label: 'سياسة الاسترجاع' },
  { href: '/contact', label: 'تواصل معنا' },
];

const PRODUCT_LINKS = [
  { href: '/individuals', label: 'الأفراد' },
  { href: '/business', label: 'الشركات' },
  { href: '/restaurants', label: 'ولاء المطاعم' },
  { href: '/google-reviews', label: 'تقييمات جوجل' },
  { href: '/blog', label: 'المدونة' },
];

const MARKETING_AND_LEGAL_ROUTES = new Set([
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
]);

export default function SiteFooter() {
  const pathname = usePathname() || '/';
  const isDashboard = pathname === '/dashboard' || pathname.startsWith('/dashboard/');
  const isMarketingOrLegal =
    MARKETING_AND_LEGAL_ROUTES.has(pathname) || pathname.startsWith('/blog/');

  return (
    <footer
      dir="rtl"
      className={`w-full border-t border-white/10 bg-[#0B0B0F]/90 text-xs text-[#9A9AB0] font-sans ${
        isDashboard
          ? 'pt-6 px-4 sm:px-6 pb-[calc(6.5rem+env(safe-area-inset-bottom))] lg:pb-8'
          : isMarketingOrLegal
          ? 'py-8 px-4 sm:px-6'
          : 'py-4 px-4 sm:px-6 pb-[max(1rem,env(safe-area-inset-bottom))]'
      }`}
    >
      <div className="max-w-6xl mx-auto flex flex-col gap-4">
        {isMarketingOrLegal && (
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pb-3 border-b border-white/10">
            <span className="text-center sm:text-right text-[#C8C8D6] font-bold">
              KUWI Smart Cards © 2026 جميع الحقوق محفوظة — مصر
            </span>
            <nav aria-label="روابط المنتجات" className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1">
              {PRODUCT_LINKS.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="hover:text-white transition min-h-[44px] inline-flex items-center px-1"
                >
                  {item.label}
                </Link>
              ))}
            </nav>
          </div>
        )}

        <div className="flex flex-col sm:flex-row items-center justify-between gap-2.5">
          {!isMarketingOrLegal && (
            <span className="text-[11px] text-[#9A9AB0] text-center sm:text-right">
              KUWI Smart Cards © 2026 — مصر
            </span>
          )}

          <nav
            aria-label="الروابط القانونية والتواصل"
            className="flex flex-wrap items-center justify-center gap-x-4 sm:gap-x-6 gap-y-1"
          >
            {LEGAL_LINKS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="hover:text-[#C8FF2E] text-[#C8C8D6] transition min-h-[44px] inline-flex items-center px-1"
              >
                {item.label}
              </Link>
            ))}
          </nav>

          {isMarketingOrLegal && (
            <span className="text-[11px] text-[#9A9AB0] text-center sm:text-left">
              كروت NFC + QR الذكية
            </span>
          )}
        </div>
      </div>
    </footer>
  );
}
