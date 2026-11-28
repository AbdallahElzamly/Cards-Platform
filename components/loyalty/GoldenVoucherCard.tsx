'use client';

import React, { useEffect, useState } from 'react';
import { LoyaltyVoucher } from '@/types/loyalty';
import { GiftIcon, LockIcon } from '@/components/ui/Icons';

interface GoldenVoucherCardProps {
  firstName: string;
  voucher: LoyaltyVoucher;
  rewardTerms: string;
  onRequestRedeem: () => void;
}

export default function GoldenVoucherCard({
  firstName,
  voucher,
  rewardTerms,
  onRequestRedeem,
}: GoldenVoucherCardProps) {
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    const initialTick = setTimeout(() => setNow(new Date()), 0);
    const interval = setInterval(() => setNow(new Date()), 1000);
    return () => {
      clearTimeout(initialTick);
      clearInterval(interval);
    };
  }, []);

  const liveTime = now
    ? now.toLocaleTimeString('en-GB', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false,
      })
    : '--:--:--';

  const liveDate = now
    ? now.toLocaleDateString('ar-EG', {
        weekday: 'short',
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      })
    : '';

  return (
    <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#7C3AED]/45 via-[#171426] to-[#0B0B0F] p-5 text-white shadow-2xl border border-[#C8FF2E]/70">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 w-24 bg-[#C8FF2E]/15 blur-md animate-loyalty-shimmer"
      />

      {/* Live Anti-Screenshot Bar */}
      <div className="relative flex items-center justify-between gap-2 bg-black/45 backdrop-blur-md px-3.5 py-2.5 rounded-2xl mb-4 border border-white/15">
        <div className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-[#C8FF2E] animate-ping" />
          <span className="text-xs font-bold text-[#C8FF2E]">قسيمة حية ومباشرة</span>
        </div>
        <div dir="ltr" className="text-right">
          <span className="font-mono text-sm font-black tracking-widest text-white block leading-none">
            {liveTime}
          </span>
          {liveDate && (
            <span className="text-[10px] text-[#C8C8D6] block mt-0.5 font-sans" dir="rtl">
              {liveDate}
            </span>
          )}
        </div>
      </div>

      {/* Voucher Details */}
      <div className="relative text-center mb-4">
        <div className="w-12 h-12 rounded-2xl bg-[#C8FF2E] text-[#0B0B0F] flex items-center justify-center mx-auto mb-2.5 shadow-lg">
          <GiftIcon size={24} />
        </div>
        <p className="text-xs font-bold text-[#C8FF2E] mb-1">
          مبروك يا {firstName}!
        </p>
        <h3 className="text-xl font-black tracking-tight text-white mb-1">
          {voucher.reward_title}
        </h3>
        {rewardTerms && (
          <p className="text-xs text-[#C8C8D6] leading-relaxed mb-3">{rewardTerms}</p>
        )}

        <div className="inline-flex items-center gap-2 bg-white/10 border border-white/15 px-4 py-1.5 rounded-xl">
          <span className="text-xs text-[#C8C8D6]">كود القسيمة:</span>
          <span dir="ltr" className="font-mono text-sm font-black tracking-widest text-[#C8FF2E]">
            {voucher.voucher_code}
          </span>
        </div>
      </div>

      {/* Cashier Warning + Burn CTA */}
      <div className="relative pt-3 border-t border-white/15">
        <p className="text-xs font-bold text-center text-[#0B0B0F] bg-[#C8FF2E]/90 py-1.5 px-3 rounded-xl mb-2.5">
          للكاشير فقط — لا تضغط إلا قدام الكاشير
        </p>
        <button
          type="button"
          onClick={onRequestRedeem}
          className="w-full min-h-[52px] py-3.5 px-4 kuwi-cta-lime rounded-2xl text-sm flex items-center justify-center gap-2 cursor-pointer"
        >
          <LockIcon size={17} />
          <span>تأكيد تسليم الهدية المجانية (كود الكاشير)</span>
        </button>
      </div>
    </div>
  );
}
