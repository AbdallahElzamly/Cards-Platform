'use client';

import React, { useState } from 'react';
import { QrCodeIcon, RefreshIcon } from '@/components/ui/Icons';

export default function KuwiCardMockup() {
  const [side, setSide] = useState<'front' | 'back'>('front');

  return (
    <div className="w-full max-w-[400px] mx-auto flex flex-col items-center gap-4">
      <div
        aria-live="polite"
        className="relative w-full aspect-[1.586/1] rounded-[24px] p-5 sm:p-6 overflow-hidden border border-white/15 shadow-[0_28px_60px_-20px_rgba(124,58,237,0.55)] transition-transform duration-300 hover:-translate-y-1"
        style={{
          background:
            side === 'front'
              ? 'radial-gradient(110% 100% at 15% 0%, rgba(124,58,237,0.34) 0%, rgba(19,19,26,0.98) 55%, #0B0B0F 100%)'
              : 'radial-gradient(110% 100% at 85% 100%, rgba(200,255,46,0.16) 0%, rgba(19,19,26,0.98) 55%, #0B0B0F 100%)',
        }}
      >
        {/* Specular metallic rim */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-[24px] shadow-[inset_0_1px_0_rgba(255,255,255,0.22)]"
        />

        {side === 'front' ? (
          <div className="relative h-full flex flex-col justify-between text-right">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-8 h-8 rounded-lg bg-[#C8FF2E] text-[#0B0B0F] font-black text-sm flex items-center justify-center">
                  K
                </span>
                <div>
                  <span className="text-sm font-black tracking-tight text-white block leading-none">
                    KUWI
                  </span>
                  <span className="text-[10px] font-medium text-[#C8C8D6] tracking-wider">
                    SMART NFC CARD
                  </span>
                </div>
              </div>

              {/* NFC Wave Mark */}
              <div className="flex items-center gap-1.5 text-[#C8FF2E]" role="img" aria-label="تقنية NFC">
                <svg aria-hidden="true" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round">
                  <path d="M6.5 8.5a6 6 0 0 1 0 7" />
                  <path d="M10 6a9.5 9.5 0 0 1 0 12" />
                  <path d="M13.5 3.5a13 13 0 0 1 0 17" />
                </svg>
              </div>
            </div>

            <div className="flex items-end justify-between gap-3">
              <div>
                <div className="text-xs font-medium text-[#A78BFA] mb-1">لمسة NFC سريعة أو مسحة QR</div>
                <div className="text-lg sm:text-xl font-black text-white leading-tight">
                  كارتك الذكي مدى الحياة
                </div>
              </div>
              <div className="px-2.5 py-1 rounded-full bg-white/10 border border-white/15 text-[11px] font-bold text-[#C8FF2E] shrink-0">
                NFC + QR
              </div>
            </div>
          </div>
        ) : (
          <div className="relative h-full flex flex-col justify-between text-right">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#C8FF2E] px-2.5 py-1 rounded-full bg-[#C8FF2E]/10 border border-[#C8FF2E]/30">
                ضهر الكارت • QR احتياطي
              </span>
              <span className="text-xs font-mono text-[#C8C8D6]" dir="ltr">
                kuwi.card/demo
              </span>
            </div>

            <div className="flex items-center justify-between gap-4">
              <div className="flex-1">
                <div className="text-base font-black text-white mb-1">بديل QR جاهز بالكاميرا</div>
                <p className="text-xs text-[#C8C8D6] leading-relaxed">
                  لو الموبايل مفيهوش NFC، الكاميرا بتمسح الـ QR وتفتح بطاقتك في ثانية.
                </p>
              </div>
              <div className="w-20 h-20 rounded-2xl bg-white p-2 text-[#0B0B0F] flex items-center justify-center shrink-0 shadow-lg">
                <QrCodeIcon size={58} strokeWidth={1.6} />
              </div>
            </div>
          </div>
        )}
      </div>

      <button
        type="button"
        aria-pressed={side === 'back'}
        onClick={() => setSide((s) => (s === 'front' ? 'back' : 'front'))}
        className="min-h-[44px] px-4 py-2 rounded-full kuwi-glass-interactive text-xs font-bold text-[#C8C8D6] hover:text-white inline-flex items-center gap-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8FF2E] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0B0B0F]"
      >
        <RefreshIcon size={15} className="text-[#C8FF2E]" />
        <span>{side === 'front' ? 'اقلب الكارت: شوف الـ QR على الضهر' : 'ارجع للوش: شوف شريحة الـ NFC'}</span>
      </button>
    </div>
  );
}
