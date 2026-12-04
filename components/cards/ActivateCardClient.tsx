'use client';

import React, { useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { BusinessCard, Card, parseSocialLinks } from '@/types/smart-cards';
import {
  confirmGoogleReviewSetupAction,
  previewGoogleReviewSetupAction,
  saveActivationStepAction,
} from '@/app/actions/cards';
import StepByStepCardWizard, { WizardCardData } from '@/components/cards/StepByStepCardWizard';
import { ArrowUpLeftIcon, CheckIcon, MapPinIcon, ShieldIcon } from '@/components/ui/Icons';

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

  // Google-review first-open activation state
  const [activationCode, setActivationCode] = useState('');
  const [mapsInput, setMapsInput] = useState(card.target_url || '');
  const [preview, setPreview] = useState<{
    placeName: string;
    placeId: string | null;
    reviewUrl: string;
    resolvedFromShortLink: boolean;
  } | null>(null);
  const [authMode, setAuthMode] = useState<'signup' | 'signin'>('signup');
  const [accountEmail, setAccountEmail] = useState(currentUserEmail || '');
  const [accountPassword, setAccountPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [activatedPlace, setActivatedPlace] = useState<{
    placeName: string;
    reviewUrl: string;
  } | null>(null);
  const [isPending, startTransition] = useTransition();

  if (card.product === 'review') {
    const handlePreview = (e: React.FormEvent) => {
      e.preventDefault();
      setReviewError(null);
      startTransition(async () => {
        const res = await previewGoogleReviewSetupAction({
          code,
          activationCode,
          mapsInput,
        });
        if (!res.success || !res.preview) {
          setReviewError(res.error || 'تعذر التحقق من الكود أو رابط خرائط جوجل.');
          return;
        }
        setPreview(res.preview);
      });
    };

    const handleConfirm = () => {
      setReviewError(null);
      startTransition(async () => {
        const res = await confirmGoogleReviewSetupAction({
          code,
          activationCode,
          mapsInput,
          authMode: currentUserEmail ? undefined : authMode,
          email: currentUserEmail ? undefined : accountEmail,
          password: currentUserEmail ? undefined : accountPassword,
          displayName: currentUserEmail ? undefined : displayName || preview?.placeName,
        });
        if (!res.success) {
          setReviewError(res.error || 'تعذر تفعيل الكارت.');
          return;
        }
        setActivatedPlace({
          placeName: res.placeName || preview?.placeName || 'نشاطك التجاري',
          reviewUrl: res.reviewUrl || preview?.reviewUrl || '',
        });
        router.refresh();
      });
    };

    if (activatedPlace) {
      return (
        <div
          className="min-h-screen kuwi-ambient-bg flex items-center justify-center p-4 font-sans text-white"
          dir="rtl"
        >
          <div className="max-w-md w-full kuwi-glass rounded-3xl p-6 sm:p-8 flex flex-col gap-5 text-center">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-[#C8FF2E] text-[#0B0B0F] flex items-center justify-center shadow-[0_8px_24px_-6px_rgba(200,255,46,0.5)]">
              <CheckIcon size={28} />
            </div>
            <div>
              <h1 className="text-2xl font-black text-white mb-1.5">الكارت اتفعّل بنجاح!</h1>
              <p className="text-sm text-[#C8C8D6] leading-relaxed">
                أي عميل هيمسح الكارت بـ NFC أو QR هيروح مباشرة لصفحة تقييم:
              </p>
              <div className="mt-3 p-3 rounded-2xl bg-white/5 border border-white/10 text-[#C8FF2E] font-bold text-sm">
                {activatedPlace.placeName}
              </div>
            </div>
            <Link
              href="/dashboard"
              className="w-full min-h-[52px] kuwi-cta-lime rounded-2xl text-sm flex items-center justify-center gap-2"
            >
              <span>افتح لوحة التحكم</span>
              <ArrowUpLeftIcon size={16} />
            </Link>
          </div>
        </div>
      );
    }

    return (
      <div
        className="min-h-screen kuwi-ambient-bg flex items-center justify-center p-4 font-sans text-white"
        dir="rtl"
      >
        <div className="max-w-md w-full kuwi-glass rounded-3xl p-5 sm:p-8 flex flex-col gap-5">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#7C3AED]/25 border border-[#7C3AED]/45 text-xs font-mono text-[#C8FF2E]">
              <MapPinIcon size={14} />
              <span>{code}</span>
            </span>
            <span className="text-[11px] text-[#9A9AB0] font-bold">
              {preview ? 'الخطوة 2 من 2: التأكيد' : 'الخطوة 1 من 2: الكود والرابط'}
            </span>
          </div>

          <div>
            <h1 className="text-2xl font-black text-white mb-1.5">تفعيل كارت تقييمات المكان</h1>
            <p className="text-sm text-[#C8C8D6] leading-relaxed">
              اكتب كود التفعيل السري المطبوع مع الكارت، والصق رابط مكانك من خرائط جوجل (يدعم الروابط المختصرة{' '}
              <span dir="ltr" className="font-mono text-white">
                maps.app.goo.gl
              </span>
              ).
            </p>
          </div>

          {reviewError && (
            <div className="p-3.5 rounded-2xl bg-rose-500/15 border border-rose-500/40 text-rose-200 text-xs font-bold text-center leading-relaxed">
              {reviewError}
            </div>
          )}

          {!preview ? (
            <form onSubmit={handlePreview} className="flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-[#C8C8D6] flex items-center gap-1.5">
                  <ShieldIcon size={14} />
                  <span>كود التفعيل السري (مطلوب مرة واحدة)</span>
                </label>
                <input
                  type="text"
                  required
                  dir="ltr"
                  autoComplete="off"
                  value={activationCode}
                  onChange={(e) => setActivationCode(e.target.value.toUpperCase())}
                  placeholder="KW-XXXX-XXXX"
                  className="w-full min-h-[48px] px-4 py-3 text-sm font-mono text-left kuwi-input tracking-wider uppercase"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-[#C8C8D6]">
                  رابط مكانك على خرائط جوجل
                </label>
                <input
                  type="text"
                  required
                  dir="ltr"
                  value={mapsInput}
                  onChange={(e) => setMapsInput(e.target.value)}
                  placeholder="https://maps.app.goo.gl/..."
                  className="w-full min-h-[48px] px-4 py-3 text-sm font-mono text-left kuwi-input"
                />
              </div>

              <button
                type="submit"
                disabled={isPending}
                className="w-full min-h-[52px] kuwi-cta-lime rounded-2xl text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>{isPending ? 'جاري فحص الرابط...' : 'معاينة اسم المكان'}</span>
                <ArrowUpLeftIcon size={16} />
              </button>
            </form>
          ) : (
            <div className="flex flex-col gap-4">
              <div className="p-4 rounded-2xl bg-[#1B1B26] border border-[#C8FF2E]/40 flex flex-col gap-2">
                <span className="text-[11px] font-bold text-[#C8FF2E]">تم التعرف على المكان:</span>
                <div className="text-lg font-black text-white">{preview.placeName}</div>
                {preview.placeId && (
                  <div className="text-[11px] font-mono text-[#9A9AB0] break-all" dir="ltr">
                    Place ID: {preview.placeId}
                  </div>
                )}
                <div className="text-[11px] font-mono text-[#C8C8D6] break-all pt-1 border-t border-white/10" dir="ltr">
                  {preview.reviewUrl}
                </div>
              </div>

              {!currentUserEmail && !card.owner_id && (
                <div className="p-4 rounded-2xl bg-white/5 border border-white/10 flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-white">اربط الكارت بحسابك للتعديل لاحقاً</span>
                    <div className="flex gap-1 bg-black/30 p-1 rounded-xl">
                      <button
                        type="button"
                        onClick={() => setAuthMode('signup')}
                        className={`min-h-[36px] px-2.5 rounded-lg text-[11px] font-bold cursor-pointer ${
                          authMode === 'signup' ? 'bg-[#7C3AED] text-white' : 'text-[#9A9AB0]'
                        }`}
                      >
                        حساب جديد
                      </button>
                      <button
                        type="button"
                        onClick={() => setAuthMode('signin')}
                        className={`min-h-[36px] px-2.5 rounded-lg text-[11px] font-bold cursor-pointer ${
                          authMode === 'signin' ? 'bg-[#7C3AED] text-white' : 'text-[#9A9AB0]'
                        }`}
                      >
                        عندي حساب
                      </button>
                    </div>
                  </div>

                  {authMode === 'signup' && (
                    <input
                      type="text"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="اسم النشاط أو المسؤول (اختياري)"
                      className="w-full min-h-[44px] px-3.5 py-2 text-sm kuwi-input"
                    />
                  )}
                  <input
                    type="email"
                    required
                    dir="ltr"
                    value={accountEmail}
                    onChange={(e) => setAccountEmail(e.target.value)}
                    placeholder="merchant@example.com"
                    className="w-full min-h-[44px] px-3.5 py-2 text-sm text-left font-mono kuwi-input"
                  />
                  <input
                    type="password"
                    required
                    minLength={6}
                    dir="ltr"
                    value={accountPassword}
                    onChange={(e) => setAccountPassword(e.target.value)}
                    placeholder="كلمة السر (6 خانات على الأقل)"
                    className="w-full min-h-[44px] px-3.5 py-2 text-sm text-left kuwi-input"
                  />
                </div>
              )}

              {currentUserEmail && (
                <div className="text-xs text-[#C8C8D6] bg-white/5 border border-white/10 rounded-xl px-3.5 py-2.5">
                  سيتم ربط الكارت بالحساب:{' '}
                  <span className="font-mono text-white" dir="ltr">
                    {currentUserEmail}
                  </span>
                </div>
              )}

              <div className="flex flex-col sm:flex-row gap-2.5">
                <button
                  type="button"
                  disabled={isPending}
                  onClick={handleConfirm}
                  className="flex-1 min-h-[52px] kuwi-cta-lime rounded-2xl text-sm flex items-center justify-center gap-2 cursor-pointer"
                >
                  <CheckIcon size={18} />
                  <span>{isPending ? 'جاري التفعيل...' : 'تأكيد وربط الكارت'}</span>
                </button>
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => {
                    setPreview(null);
                    setReviewError(null);
                  }}
                  className="min-h-[48px] px-4 py-3 kuwi-glass-interactive rounded-2xl text-xs font-bold text-[#C8C8D6] cursor-pointer"
                >
                  تعديل الرابط
                </button>
              </div>
            </div>
          )}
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
