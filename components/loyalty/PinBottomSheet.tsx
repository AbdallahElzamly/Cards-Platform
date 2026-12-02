'use client';

import React, { useEffect, useRef, useState } from 'react';
import { CloseIcon, GiftIcon, LockIcon } from '@/components/ui/Icons';

interface PinBottomSheetProps {
  open: boolean;
  mode: 'stamp' | 'redeem';
  primaryColor: string;
  isSubmitting: boolean;
  errorMsg: string | null;
  shakeKey: number;
  onClose: () => void;
  onCompletePin: (pin: string) => void;
}

const ARABIC_INDIC = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];

function normalizeSingleDigit(val: string): string {
  if (!val) return '';
  const ch = val.slice(-1);
  const idx = ARABIC_INDIC.indexOf(ch);
  if (idx !== -1) return String(idx);
  return /\d/.test(ch) ? ch : '';
}

function PinBoxesGroup({
  isSubmitting,
  hasErrorShake,
  onClose,
  onCompletePin,
}: {
  isSubmitting: boolean;
  hasErrorShake: boolean;
  onClose: () => void;
  onCompletePin: (pin: string) => void;
}) {
  const [digits, setDigits] = useState<string[]>(['', '', '', '']);
  const inputRefs = useRef<Array<HTMLInputElement | null>>([null, null, null, null]);

  useEffect(() => {
    const t = setTimeout(() => {
      inputRefs.current[0]?.focus();
    }, 60);
    return () => clearTimeout(t);
  }, []);

  const handleDigitChange = (index: number, rawValue: string) => {
    if (isSubmitting) return;
    const digit = normalizeSingleDigit(rawValue);

    const next = [...digits];
    next[index] = digit;
    setDigits(next);

    if (digit && index < 3) {
      inputRefs.current[index + 1]?.focus();
    }

    if (digit && next.every((d) => d.length === 1)) {
      onCompletePin(next.join(''));
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (isSubmitting) return;
    if (e.key === 'Backspace' && !digits[index] && index > 0) {
      const next = [...digits];
      next[index - 1] = '';
      setDigits(next);
      inputRefs.current[index - 1]?.focus();
    } else if (e.key === 'Escape') {
      onClose();
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLDivElement>) => {
    if (isSubmitting) return;
    const pasted = e.clipboardData.getData('text').trim();
    const converted = pasted
      .split('')
      .map((c) => normalizeSingleDigit(c))
      .filter(Boolean)
      .slice(0, 4);

    if (converted.length > 0) {
      e.preventDefault();
      const next = ['', '', '', ''];
      converted.forEach((d, idx) => {
        next[idx] = d;
      });
      setDigits(next);
      if (converted.length === 4) {
        onCompletePin(next.join(''));
      } else {
        inputRefs.current[converted.length]?.focus();
      }
    }
  };

  return (
    <div
      dir="ltr"
      onPaste={handlePaste}
      className={`flex items-center justify-center gap-3 mb-6 ${
        hasErrorShake ? 'animate-loyalty-shake' : ''
      }`}
    >
      {digits.map((digit, idx) => (
        <input
          key={idx}
          ref={(el) => {
            inputRefs.current[idx] = el;
          }}
          type="tel"
          inputMode="numeric"
          pattern="[0-9]*"
          autoComplete="one-time-code"
          maxLength={1}
          disabled={isSubmitting}
          value={digit}
          onChange={(e) => handleDigitChange(idx, e.target.value)}
          onKeyDown={(e) => handleKeyDown(idx, e)}
          aria-label={`الرقم ${idx + 1}`}
          className="w-15 h-16 bg-white/5 border-2 border-white/15 focus:border-[#C8FF2E] focus:bg-[#1B1B26] rounded-2xl text-center font-mono text-2xl font-black text-white focus:outline-none focus:ring-4 focus:ring-[#C8FF2E]/20 transition"
        />
      ))}
    </div>
  );
}

export default function PinBottomSheet({
  open,
  mode,
  isSubmitting,
  errorMsg,
  shakeKey,
  onClose,
  onCompletePin,
}: PinBottomSheetProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
      dir="rtl"
      onClick={() => !isSubmitting && onClose()}
    >
      <div
        className="w-full max-w-[430px] kuwi-glass-strong rounded-t-[2rem] sm:rounded-[2rem] p-6 pb-8 shadow-2xl text-white animate-loyalty-pop"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <div className="w-10" />
          <div className="w-12 h-1.5 bg-white/20 rounded-full" />
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            aria-label="إغلاق"
            className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/15 text-white flex items-center justify-center transition cursor-pointer"
          >
            <CloseIcon size={16} />
          </button>
        </div>

        <div className="text-center mb-6">
          <div className="w-14 h-14 rounded-2xl bg-[#7C3AED]/25 border border-[#C8FF2E]/45 text-[#C8FF2E] flex items-center justify-center mx-auto mb-3 shadow-md">
            {mode === 'redeem' ? <GiftIcon size={24} /> : <LockIcon size={24} />}
          </div>
          <h3 className="text-lg font-black text-white mb-1">
            {mode === 'redeem'
              ? 'كود الكاشير لتسليم الهدية المجانية'
              : 'أدخل كود الكاشير اليومي (4 أرقام)'}
          </h3>
          <p className="text-xs text-[#C8C8D6] leading-relaxed">
            {mode === 'redeem'
              ? 'اطلب من الكاشير كود النهاردة لتأكيد تسليم وجبتك المجانية.'
              : 'اسأل الكاشير عن كود النهاردة — الختم بيتسجل بالكود فقط.'}
          </p>
        </div>

        {errorMsg && (
          <div
            key={`err-${shakeKey}`}
            className="p-3.5 mb-5 bg-rose-500/15 border border-rose-500/40 text-rose-200 rounded-2xl text-xs font-bold text-center animate-loyalty-shake"
          >
            {errorMsg}
          </div>
        )}

        <PinBoxesGroup
          key={`pin-boxes-${shakeKey}`}
          isSubmitting={isSubmitting}
          hasErrorShake={shakeKey > 0 && Boolean(errorMsg)}
          onClose={onClose}
          onCompletePin={onCompletePin}
        />

        <div className="min-h-[48px] flex items-center justify-center">
          {isSubmitting ? (
            <div className="inline-flex items-center gap-2.5 text-sm font-bold text-[#C8FF2E] bg-[#C8FF2E]/10 border border-[#C8FF2E]/35 px-5 py-3 rounded-2xl w-full justify-center">
              <span className="w-4 h-4 border-2 border-[#C8FF2E]/30 border-t-[#C8FF2E] rounded-full animate-spin" />
              <span>جاري التحقق وتسجيل الختم...</span>
            </div>
          ) : (
            <p className="text-xs text-[#9A9AB0] font-medium text-center">
              بيتأكد أوتوماتيك بمجرد كتابة الرقم الرابع
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
