'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { CloseIcon, MenuIcon } from '@/components/ui/Icons';

interface SiteNavbarProps {
  activePath?: '/' | '/individuals' | '/business' | '/restaurants' | '/google-reviews';
  isAuthenticated?: boolean;
  ctaHref?: string;
  ctaLabel?: string;
}

const NAV_LINKS = [
  { href: '/individuals' as const, label: 'الأفراد' },
  { href: '/business' as const, label: 'الشركات' },
  { href: '/restaurants' as const, label: 'ولاء المطاعم' },
  { href: '/google-reviews' as const, label: 'تقييمات جوجل' },
];

export default function SiteNavbar({
  activePath = '/',
  isAuthenticated = false,
  ctaHref,
  ctaLabel,
}: SiteNavbarProps) {
  const [menuOpen, setMenuOpen] = useState(false);

  const primaryHref = ctaHref || (isAuthenticated ? '/dashboard' : '/auth/login?mode=signup');
  const primaryText = ctaLabel || (isAuthenticated ? 'لوحة التحكم' : 'ابدأ بطاقتك مجاناً');
  const isAnchor = primaryHref.startsWith('#');

  return (
    <header className="sticky top-3 z-40 px-3 sm:px-4">
      <nav
        aria-label="التنقل الرئيسي"
        className="max-w-6xl mx-auto kuwi-glass-strong rounded-2xl px-3.5 sm:px-5 py-2.5 flex items-center justify-between gap-2"
      >
        <Link href="/" className="flex items-center gap-2.5 shrink-0 min-h-[44px]">
          <span className="w-9 h-9 rounded-xl bg-[#C8FF2E] text-[#0B0B0F] font-black text-sm flex items-center justify-center shadow-[0_6px_18px_-6px_rgba(200,255,46,0.65)]">
            K
          </span>
          <span className="text-base font-black tracking-tight text-white">KUWI</span>
        </Link>

        {/* Desktop Links */}
        <div className="hidden md:flex items-center gap-6 text-xs font-medium text-[#C8C8D6]">
          {NAV_LINKS.map((item) => {
            const active = activePath === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`min-h-[44px] inline-flex items-center transition ${
                  active ? 'text-[#C8FF2E] font-bold' : 'hover:text-white'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </div>

        {/* Desktop & Mobile Actions */}
        <div className="flex items-center gap-2 shrink-0">
          {!isAuthenticated && (
            <Link
              href="/auth/login"
              className="hidden sm:inline-flex min-h-[44px] px-3.5 items-center text-xs font-medium text-[#C8C8D6] hover:text-white transition rounded-xl"
            >
              دخول
            </Link>
          )}

          {isAnchor ? (
            <a
              href={primaryHref}
              className="min-h-[44px] px-3.5 sm:px-4 py-2 kuwi-cta-lime text-xs rounded-xl inline-flex items-center justify-center whitespace-nowrap"
            >
              {primaryText}
            </a>
          ) : (
            <Link
              href={primaryHref}
              className="min-h-[44px] px-3.5 sm:px-4 py-2 kuwi-cta-lime text-xs rounded-xl inline-flex items-center justify-center whitespace-nowrap"
            >
              {primaryText}
            </Link>
          )}

          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-expanded={menuOpen}
            aria-label={menuOpen ? 'إغلاق القائمة' : 'فتح القائمة'}
            className="md:hidden w-11 h-11 rounded-xl bg-white/5 border border-white/10 text-white flex items-center justify-center active:scale-95 transition cursor-pointer"
          >
            {menuOpen ? <CloseIcon size={18} /> : <MenuIcon size={18} />}
          </button>
        </div>
      </nav>

      {/* Mobile Collapsible Menu (tested clean down to 360px) */}
      {menuOpen && (
        <div className="md:hidden max-w-6xl mx-auto mt-2 kuwi-glass-strong rounded-2xl p-3 flex flex-col gap-1.5 animate-loyalty-pop">
          {NAV_LINKS.map((item) => {
            const active = activePath === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMenuOpen(false)}
                className={`min-h-[44px] px-4 py-2.5 rounded-xl text-sm font-medium flex items-center justify-between transition ${
                  active
                    ? 'bg-[#7C3AED]/25 text-[#C8FF2E] border border-[#7C3AED]/45 font-bold'
                    : 'text-[#C8C8D6] hover:bg-white/5 hover:text-white'
                }`}
              >
                <span>{item.label}</span>
                <span className="text-xs text-[#9A9AB0]">←</span>
              </Link>
            );
          })}

          {!isAuthenticated && (
            <Link
              href="/auth/login"
              onClick={() => setMenuOpen(false)}
              className="min-h-[44px] px-4 py-2.5 rounded-xl text-sm font-medium text-white bg-white/5 border border-white/10 flex items-center justify-between mt-1"
            >
              <span>تسجيل الدخول لحسابك</span>
              <span className="text-xs text-[#C8FF2E]">دخول</span>
            </Link>
          )}
        </div>
      )}
    </header>
  );
}
