'use client';

import React, { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { ReviewPlatformLink } from '@/types/smart-cards';
import {
  REVIEW_PLATFORM_LABELS_AR,
  REVIEW_POLICY_NOTE_AR,
  normalizeReviewLinks,
} from '@/lib/multi-reviews';
import { updateCardReviewLinksAction } from '@/app/actions/dashboard';
import { CheckIcon, ShieldIcon, StarIcon } from '@/components/ui/Icons';

interface MultiPlatformReviewsPanelProps {
  cardId: string;
  initialReviewLinks?: ReviewPlatformLink[] | null;
  fallbackGoogleUrl?: string | null;
}

export default function MultiPlatformReviewsPanel({
  cardId,
  initialReviewLinks,
  fallbackGoogleUrl,
}: MultiPlatformReviewsPanelProps) {
  const router = useRouter();
  const [links, setLinks] = useState<ReviewPlatformLink[]>(() =>
    normalizeReviewLinks(initialReviewLinks, fallbackGoogleUrl)
  );
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const updateRow = (
    platform: ReviewPlatformLink['platform'],
    patch: Partial<ReviewPlatformLink>
  ) => {
    setLinks((prev) =>
      prev.map((row) => (row.platform === platform ? { ...row, ...patch } : row))
    );
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    setErrMsg(null);

    startTransition(async () => {
      const res = await updateCardReviewLinksAction(cardId, links);
      if (!res.success || !res.reviewLinks) {
        setErrMsg(res.error || 'تعذر حفظ روابط التقييم.');
        return;
      }
      setLinks(res.reviewLinks);
      setStatusMsg('تم حفظ روابط التقييمات بنجاح — ستظهر جميع المنصات المفعلة بتساوٍ كامل للعميل.');
      router.refresh();
    });
  };

  return (
    <section className="kuwi-glass rounded-3xl p-5 sm:p-6 flex flex-col gap-5">
      <div className="flex items-start gap-3">
        <span className="w-10 h-10 rounded-2xl bg-[#7C3AED]/25 border border-[#7C3AED]/45 text-[#C8FF2E] flex items-center justify-center shrink-0">
          <StarIcon size={18} />
        </span>
        <div>
          <h3 className="text-base font-black text-white">
            روابط التقييم متعددة المنصات (Google + Facebook + TripAdvisor)
          </h3>
          <p className="text-xs text-[#C8C8D6] mt-0.5 leading-relaxed">
            Google هو الخيار الافتراضي الأساسي، وتقدر تفعّل أي منصة إضافية يختار العميل التقييم عليها مباشرة.
          </p>
        </div>
      </div>

      {/* Explicit Anti-Gating Policy Notice */}
      <div
        role="note"
        className="p-4 rounded-2xl bg-[#C8FF2E]/10 border border-[#C8FF2E]/40 flex items-start gap-3"
      >
        <ShieldIcon size={18} className="text-[#C8FF2E] shrink-0 mt-0.5" />
        <p className="text-xs text-white leading-relaxed font-bold">{REVIEW_POLICY_NOTE_AR}</p>
      </div>

      <form onSubmit={handleSave} className="flex flex-col gap-3">
        {links.map((row) => {
          const isGoogle = row.platform === 'google';
          return (
            <div
              key={row.platform}
              className="p-4 rounded-2xl bg-white/[0.04] border border-white/10 flex flex-col gap-3"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-black text-white">
                    {REVIEW_PLATFORM_LABELS_AR[row.platform]}
                  </span>
                  {isGoogle && (
                    <span className="px-2 py-0.5 rounded-full bg-[#7C3AED]/25 border border-[#7C3AED]/45 text-[10px] font-bold text-[#C8FF2E]">
                      الافتراضي
                    </span>
                  )}
                </div>

                <label className="min-h-[40px] px-3 py-1.5 rounded-xl bg-white/5 border border-white/10 inline-flex items-center gap-2 cursor-pointer text-xs font-bold text-[#C8C8D6]">
                  <input
                    type="checkbox"
                    checked={row.enabled}
                    onChange={(e) => updateRow(row.platform, { enabled: e.target.checked })}
                    className="w-4 h-4 accent-[#C8FF2E]"
                  />
                  <span>إظهار في البروفايل</span>
                </label>
              </div>

              {row.platform === 'other' && (
                <input
                  type="text"
                  maxLength={40}
                  value={row.label || ''}
                  onChange={(e) => updateRow(row.platform, { label: e.target.value })}
                  placeholder="اسم المنصة (مثال: Vezeeta أو Elmenus)"
                  className="w-full min-h-[44px] px-3.5 text-xs kuwi-input"
                />
              )}

              <input
                type="url"
                dir="ltr"
                value={row.url}
                onChange={(e) =>
                  updateRow(row.platform, {
                    url: e.target.value,
                    enabled: e.target.value.trim() ? row.enabled : false,
                  })
                }
                placeholder={
                  isGoogle
                    ? 'https://g.page/r/...'
                    : row.platform === 'facebook'
                    ? 'https://www.facebook.com/yourpage/reviews'
                    : row.platform === 'tripadvisor'
                    ? 'https://www.tripadvisor.com/...'
                    : 'https://...'
                }
                className="w-full min-h-[44px] px-3.5 text-xs font-mono text-left kuwi-input"
              />
            </div>
          );
        })}

        {statusMsg && (
          <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-400/35 text-xs font-bold text-emerald-200">
            {statusMsg}
          </div>
        )}
        {errMsg && (
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-400/35 text-xs font-bold text-rose-200">
            {errMsg}
          </div>
        )}

        <button
          type="submit"
          disabled={isPending}
          className="min-h-[48px] px-6 py-2.5 kuwi-cta-lime rounded-xl text-xs inline-flex items-center gap-2 self-start cursor-pointer"
        >
          <CheckIcon size={15} />
          <span>{isPending ? 'جاري الحفظ...' : 'حفظ روابط التقييمات'}</span>
        </button>
      </form>
    </section>
  );
}
