'use client';

import React, { useEffect, useState, useTransition } from 'react';
import Link from 'next/link';
import { submitCardOrderRequestAction } from '@/app/actions/free-profile';
import type { CardOrderSurface } from '@/types/smart-cards';
import { CheckIcon, CloseIcon, CreditCardIcon, WhatsAppIcon } from '@/components/ui/Icons';

interface OrderCardModalProps {
  open: boolean;
  onClose: () => void;
  sourceCardId?: string;
  sourceSlug?: string;
  sourceSurface: CardOrderSurface;
  defaultName?: string;
  defaultPhone?: string;
  isOwner?: boolean;
}

export default function OrderCardModal({
  open,
  onClose,
  sourceCardId,
  sourceSlug,
  sourceSurface,
  defaultName = '',
  defaultPhone = '',
  isOwner = false,
}: OrderCardModalProps) {
  const [requesterName, setRequesterName] = useState(defaultName);
  const [requesterPhone, setRequesterPhone] = useState(defaultPhone);
  const [requesterNote, setRequesterNote] = useState('');
  const [hpField, setHpField] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submittedData, setSubmittedData] = useState<{
    requestCode: string;
    whatsappHref: string;
    deduplicated?: boolean;
  } | null>(null);
  const [isPending, startTransition] = useTransition();

  const handleClose = () => {
    setErrorMsg(null);
    onClose();
  };

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setErrorMsg(null);
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMsg(null);

    startTransition(async () => {
      const res = await submitCardOrderRequestAction({
        sourceCardId,
        sourceSlug,
        sourceSurface,
        requesterName,
        requesterPhone,
        requesterNote,
        bCheck: hpField,
      });

      if (!res.success || !res.whatsappHref) {
        setErrorMsg(res.error || 'تعذر تسجيل طلبك، اتأكد من البيانات وجرب تاني.');
        return;
      }

      setSubmittedData({
        requestCode: res.requestCode || 'KUWI',
        whatsappHref: res.whatsappHref,
        deduplicated: res.deduplicated,
      });
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="order-card-modal-title"
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-end sm:items-center justify-center p-3 sm:p-4 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
      dir="rtl"
      onClick={handleClose}
    >
      <div
        className="w-full max-w-[440px] kuwi-glass-strong rounded-3xl p-5 sm:p-6 text-white shadow-2xl animate-loyalty-pop"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 mb-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-10 h-10 rounded-2xl bg-[#7C3AED]/25 border border-[#7C3AED]/50 text-[#C8FF2E] flex items-center justify-center shrink-0">
              <CreditCardIcon size={19} />
            </span>
            <div className="min-w-0">
              <h2 id="order-card-modal-title" className="text-base sm:text-lg font-black text-white">
                اطلب كارتك الذكي من KUWI
              </h2>
              <p className="text-xs text-[#C8C8D6] mt-0.5">
                {isOwner
                  ? 'اربط نفس بروفايلك المجاني بكارت KUWI الذكي (NFC + QR).'
                  : 'سجّل بياناتك وهنجهزلك كارتك الذكي بنفس البساطة.'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            aria-label="إغلاق نافذة الطلب"
            className="w-11 h-11 rounded-xl bg-white/5 border border-white/10 text-[#C8C8D6] hover:text-white flex items-center justify-center shrink-0 cursor-pointer transition"
          >
            <CloseIcon size={18} />
          </button>
        </div>

        {submittedData ? (
          <div className="flex flex-col gap-4 py-2 text-center">
            <div className="w-14 h-14 rounded-2xl bg-[#C8FF2E]/15 border border-[#C8FF2E]/45 text-[#C8FF2E] mx-auto flex items-center justify-center">
              <CheckIcon size={26} />
            </div>

            <div>
              <div className="text-base font-black text-white">
                {submittedData.deduplicated
                  ? 'طلبك متسجل بالفعل وجاهز للمتابعة ✓'
                  : 'تم تسجيل طلب كارتك بنجاح ✓'}
              </div>
              <p className="text-xs text-[#C8C8D6] mt-1.5 leading-relaxed">
                رقم طلبك:{' '}
                <span className="font-mono font-bold text-[#C8FF2E]" dir="ltr">
                  #{submittedData.requestCode}
                </span>
                . فريق KUWI هيتواصل معاك لتأكيد التوصيل وتجهيز الكارت.
              </p>
            </div>

            <a
              href={submittedData.whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full min-h-[50px] py-3 px-4 kuwi-cta-lime rounded-2xl text-sm flex items-center justify-center gap-2"
            >
              <WhatsAppIcon size={18} />
              <span>كمّل التأكيد على واتساب</span>
            </a>

            <button
              type="button"
              onClick={handleClose}
              className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-white/5 border border-white/10 text-xs font-bold text-[#C8C8D6] hover:text-white cursor-pointer"
            >
              رجوع للبروفايل
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
            {errorMsg && (
              <div className="p-3 rounded-2xl bg-rose-500/15 border border-rose-500/40 text-rose-200 text-xs font-bold text-center animate-loyalty-shake">
                {errorMsg}
              </div>
            )}

            <input
              type="text"
              name="b_check"
              value={hpField}
              onChange={(e) => setHpField(e.target.value)}
              tabIndex={-1}
              autoComplete="off"
              aria-hidden="true"
              className="hidden"
            />

            <div>
              <label htmlFor="order-requester-name" className="block text-xs font-medium text-[#C8C8D6] mb-1.5">
                الاسم اللي هيتواصل معاك الفريق بيه
              </label>
              <input
                id="order-requester-name"
                type="text"
                required
                minLength={2}
                maxLength={80}
                autoComplete="name"
                value={requesterName}
                onChange={(e) => setRequesterName(e.target.value)}
                placeholder="مثال: أحمد سمير"
                className="w-full px-3.5 py-3 text-base sm:text-sm kuwi-input"
              />
            </div>

            <div>
              <label htmlFor="order-requester-phone" className="block text-xs font-medium text-[#C8C8D6] mb-1.5">
                رقم الموبايل (واتساب / اتصال)
              </label>
              <input
                id="order-requester-phone"
                type="tel"
                required
                dir="ltr"
                inputMode="numeric"
                autoComplete="tel"
                maxLength={20}
                value={requesterPhone}
                onChange={(e) => setRequesterPhone(e.target.value)}
                placeholder="01012345678"
                className="w-full px-3.5 py-3 text-base sm:text-sm font-mono text-left kuwi-input"
              />
            </div>

            <div>
              <label htmlFor="order-requester-note" className="block text-xs font-medium text-[#C8C8D6] mb-1.5">
                المحافظة أو ملاحظة قصيرة (اختياري)
              </label>
              <input
                id="order-requester-note"
                type="text"
                maxLength={300}
                value={requesterNote}
                onChange={(e) => setRequesterNote(e.target.value)}
                placeholder="مثال: القاهرة — مدينة نصر"
                className="w-full px-3.5 py-3 text-base sm:text-sm kuwi-input"
              />
            </div>

            <p className="text-[11px] text-[#9A9AB0] leading-relaxed">
              بإرسال الطلب، بتوافق على استخدام رقمك للتواصل بخصوص تجهيز الكارت وفقاً لـ{' '}
              <Link href="/privacy" className="underline font-bold text-[#C8C8D6] hover:text-white">
                سياسة الخصوصية
              </Link>
              .
            </p>

            <button
              type="submit"
              disabled={isPending}
              className="w-full min-h-[52px] py-3 px-4 kuwi-cta-lime rounded-2xl text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              <CreditCardIcon size={17} />
              <span>{isPending ? 'جاري تسجيل طلبك...' : 'تأكيد طلب الكارت'}</span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
