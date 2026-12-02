'use client';

import React, { useState, useTransition } from 'react';
import { QrCustomConfig } from '@/types/smart-cards';
import {
  CURATED_QR_PRESETS,
  DEFAULT_QR_CONFIG,
  validateQrColors,
} from '@/lib/qr-contrast';
import { updateCardQrConfigAction } from '@/app/actions/dashboard';
import ProfileQrCard from '@/components/cards/ProfileQrCard';
import { CheckIcon } from '@/components/ui/Icons';

interface QrCustomizerPanelProps {
  cardId: string;
  cardPublicUrl: string;
  filenameSlug: string;
  initialConfig?: QrCustomConfig | null;
  onSaved?: (saved: QrCustomConfig) => void;
}

export default function QrCustomizerPanel({
  cardId,
  cardPublicUrl,
  filenameSlug,
  initialConfig,
  onSaved,
}: QrCustomizerPanelProps) {
  const [fgColor, setFgColor] = useState(
    initialConfig?.fgColor || DEFAULT_QR_CONFIG.fgColor
  );
  const [bgColor, setBgColor] = useState(
    initialConfig?.bgColor || DEFAULT_QR_CONFIG.bgColor
  );
  const [frameLabel, setFrameLabel] = useState(initialConfig?.frameLabel || '');
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [isPending, startTransition] = useTransition();

  const contrast = validateQrColors(fgColor, bgColor);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    if (!contrast.valid) {
      setStatusMsg({ type: 'err', text: contrast.messageAr });
      return;
    }

    startTransition(async () => {
      const res = await updateCardQrConfigAction(cardId, {
        fgColor: fgColor.toUpperCase(),
        bgColor: bgColor.toUpperCase(),
        margin: 3,
        frameLabel: frameLabel.trim().slice(0, 40),
      });
      if (!res.success || !res.qrConfig) {
        setStatusMsg({
          type: 'err',
          text: res.error || 'تعذر حفظ تصميم رمز الـ QR.',
        });
        return;
      }
      setStatusMsg({
        type: 'ok',
        text: 'تم حفظ ألوان رمز الـ QR وسيظهر تلقائياً في التحميل والمشاركة.',
      });
      if (onSaved) onSaved(res.qrConfig);
    });
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-5 kuwi-glass p-6 rounded-3xl flex flex-col items-center text-center gap-4">
        <h3 className="text-base font-black text-white">معاينة وتنزيل الـ QR</h3>
        <ProfileQrCard
          url={cardPublicUrl}
          filenameSlug={filenameSlug}
          size={210}
          qrConfig={
            contrast.valid
              ? { fgColor, bgColor, margin: 3, frameLabel }
              : DEFAULT_QR_CONFIG
          }
        />
      </div>

      <form
        onSubmit={handleSave}
        className="lg:col-span-7 kuwi-glass p-5 sm:p-6 rounded-3xl flex flex-col gap-5"
      >
        <div>
          <h3 className="text-base font-black text-white">تخصيص ألوان الـ QR وفحص التباين</h3>
          <p className="text-xs text-[#C8C8D6] mt-1">
            اختار ألوان مناسبة لهويتك، والنظام بيفحص التباين أوتوماتيك عشان تفضل الكاميرا تقراه بسرعة.
          </p>
        </div>

        <div>
          <span className="block text-xs font-bold text-[#C8C8D6] mb-2">ألوان جاهزة مضمونة</span>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {CURATED_QR_PRESETS.map((preset) => {
              const active =
                fgColor.toUpperCase() === preset.fgColor.toUpperCase() &&
                bgColor.toUpperCase() === preset.bgColor.toUpperCase();
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    setFgColor(preset.fgColor);
                    setBgColor(preset.bgColor);
                    setStatusMsg(null);
                  }}
                  className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-bold flex items-center gap-2 transition cursor-pointer ${
                    active
                      ? 'border-[#C8FF2E] bg-[#7C3AED]/25 text-white'
                      : 'border-white/12 bg-white/[0.04] text-[#C8C8D6] hover:border-white/30'
                  }`}
                >
                  <span
                    className="w-5 h-5 rounded-md border border-white/20 shrink-0 flex items-center justify-center"
                    style={{ backgroundColor: preset.bgColor }}
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-sm"
                      style={{ backgroundColor: preset.fgColor }}
                    />
                  </span>
                  <span className="truncate">{preset.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className="block text-xs font-bold text-[#C8C8D6] mb-1">
              لون المربعات (الغامق)
            </label>
            <div className="flex items-center gap-2">
              <input
                type="color"
                aria-label="اختيار لون مربعات الـ QR"
                value={contrast.isInverted || contrast.contrastRatio === 0 ? '#0B0B0F' : fgColor}
                onChange={(e) => setFgColor(e.target.value.toUpperCase())}
                className="w-11 h-11 rounded-xl bg-transparent border border-white/20 cursor-pointer shrink-0"
              />
              <input
                type="text"
                dir="ltr"
                maxLength={7}
                value={fgColor}
                onChange={(e) => setFgColor(e.target.value)}
                placeholder="#0B0B0F"
                className="flex-1 min-h-[44px] px-3 text-xs font-mono uppercase kuwi-input text-left"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#C8C8D6] mb-1">
              لون الخلفية (الفاتح)
            </label>
            <div className="flex items-center gap-2">
              <input
                type="color"
                aria-label="اختيار لون خلفية الـ QR"
                value={bgColor.startsWith('#') && bgColor.length === 7 ? bgColor : '#FFFFFF'}
                onChange={(e) => setBgColor(e.target.value.toUpperCase())}
                className="w-11 h-11 rounded-xl bg-transparent border border-white/20 cursor-pointer shrink-0"
              />
              <input
                type="text"
                dir="ltr"
                maxLength={7}
                value={bgColor}
                onChange={(e) => setBgColor(e.target.value)}
                placeholder="#FFFFFF"
                className="flex-1 min-h-[44px] px-3 text-xs font-mono uppercase kuwi-input text-left"
              />
            </div>
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-[#C8C8D6] mb-1">
            جملة صغيرة تحت الـ QR (اختياري)
          </label>
          <input
            type="text"
            maxLength={40}
            value={frameLabel}
            onChange={(e) => setFrameLabel(e.target.value)}
            placeholder="مثال: امسح الكود لحفظ رقمي"
            className="w-full min-h-[44px] px-3.5 py-2 text-xs kuwi-input"
          />
        </div>

        <div
          role="status"
          aria-live="polite"
          className={`p-3.5 rounded-2xl border text-xs font-bold leading-relaxed ${
            contrast.valid
              ? 'bg-emerald-500/10 border-emerald-400/35 text-emerald-200'
              : 'bg-rose-500/15 border-rose-400/45 text-rose-200'
          }`}
        >
          {contrast.messageAr}
        </div>

        {statusMsg && (
          <div
            className={`p-3 rounded-xl border text-xs font-bold ${
              statusMsg.type === 'ok'
                ? 'bg-[#C8FF2E]/10 border-[#C8FF2E]/45 text-[#C8FF2E]'
                : 'bg-rose-500/15 border-rose-400/45 text-rose-200'
            }`}
          >
            {statusMsg.text}
          </div>
        )}

        <button
          type="submit"
          disabled={isPending || !contrast.valid}
          className="min-h-[48px] px-6 py-2.5 kuwi-cta-lime rounded-xl text-xs inline-flex items-center justify-center gap-2 self-start cursor-pointer disabled:opacity-50"
        >
          <CheckIcon size={15} />
          <span>{isPending ? 'جاري الحفظ...' : 'حفظ تصميم الـ QR'}</span>
        </button>
      </form>
    </div>
  );
}
