'use client';

import React, { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { BusinessCard, Card, parseSocialLinks } from '@/types/smart-cards';
import { saveActivationStepAction } from '@/app/actions/cards';
import StepByStepCardWizard, { WizardCardData } from '@/components/cards/StepByStepCardWizard';
import { CheckIcon, StarIcon } from '@/components/ui/Icons';

interface ActivateCardClientProps {
  card: Card;
  code: string;
  existingBusinessCard?: BusinessCard | null;
  currentUserEmail?: string | null;
}

export default function ActivateCardClient({
  card,
  code,
  existingBusinessCard,
  currentUserEmail,
}: ActivateCardClientProps) {
  const router = useRouter();
  const socials = parseSocialLinks(existingBusinessCard?.social_links);

  const [reviewUrl, setReviewUrl] = useState(card.target_url || '');
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  // Review-only physical card activation (1 step)
  if (card.product === 'review') {
    const handleReviewActivate = (e: React.FormEvent) => {
      e.preventDefault();
      setReviewError(null);
      startTransition(async () => {
        const res = await saveActivationStepAction({
          code,
          productType: 'review',
          targetUrl: reviewUrl,
        });
        if (!res.success) {
          setReviewError(res.error || 'تعذر حفظ رابط التقييم.');
          return;
        }
        router.replace('/dashboard');
        router.refresh();
      });
    };

    return (
      <div className="min-h-screen kuwi-ambient-bg flex items-center justify-center p-4 font-sans text-white" dir="rtl">
        <div className="max-w-md w-full kuwi-glass rounded-3xl p-6 sm:p-8 flex flex-col gap-5">
          <div className="inline-flex items-center gap-2 self-start px-3 py-1 rounded-full bg-[#7C3AED]/25 border border-[#7C3AED]/45 text-xs font-mono text-[#C8FF2E]">
            <StarIcon size={14} />
            <span>{code}</span>
          </div>
          <div>
            <h1 className="text-2xl font-black text-white mb-1.5">ربط كارت تقييمات جوجل</h1>
            <p className="text-sm text-[#C8C8D6] leading-relaxed">
              حط رابط تقييم مكانك على خرائط جوجل وهيربط مباشرة بالكارت.
            </p>
          </div>
          {reviewError && (
            <div className="p-3 rounded-2xl bg-rose-500/15 border border-rose-500/40 text-rose-200 text-xs font-bold text-center">
              {reviewError}
            </div>
          )}
          <form onSubmit={handleReviewActivate} className="flex flex-col gap-4">
            <input
              type="url"
              required
              dir="ltr"
              value={reviewUrl}
              onChange={(e) => setReviewUrl(e.target.value)}
              placeholder="https://g.page/r/..."
              className="w-full px-4 py-3 text-sm font-mono text-left kuwi-input"
            />
            <button
              type="submit"
              disabled={isPending}
              className="w-full min-h-[52px] kuwi-cta-lime rounded-2xl text-sm flex items-center justify-center gap-2 cursor-pointer"
            >
              <CheckIcon size={18} />
              <span>{isPending ? 'جاري التفعيل...' : 'تفعيل وحفظ الرابط'}</span>
            </button>
          </form>
        </div>
      </div>
    );
  }

  const handleSaveStep = async (patch: Partial<WizardCardData>) => {
    const res = await saveActivationStepAction({
      code,
      productType: 'business',
      ...patch,
    });
    return res;
  };

  return (
    <StepByStepCardWizard
      mode="activate"
      code={code}
      userEmail={currentUserEmail || null}
      existingSlug={existingBusinessCard?.slug || null}
      initialValues={{
        fullName: existingBusinessCard?.full_name || '',
        jobTitle: existingBusinessCard?.job_title || '',
        company: existingBusinessCard?.company || '',
        phone: existingBusinessCard?.phone || '',
        whatsapp: existingBusinessCard?.whatsapp || '',
        linkedin: socials.linkedin || '',
        instagram: socials.instagram || '',
        facebook: socials.facebook || '',
        tiktok: socials.tiktok || '',
        telegram: socials.telegram || '',
        x: socials.x || '',
        youtube: socials.youtube || '',
        website: existingBusinessCard?.website || '',
        surfaceTheme: socials.surface_theme || 'obsidian',
      }}
      onSaveStep={handleSaveStep}
    />
  );
}
