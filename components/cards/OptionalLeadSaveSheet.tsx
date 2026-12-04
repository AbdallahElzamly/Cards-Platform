'use client';

import React, { useState, useTransition } from 'react';
import { submitCardLeadAction } from '@/app/actions/leads';
import { CloseIcon, DownloadIcon, UserPlusIcon } from '@/components/ui/Icons';

interface OptionalLeadSaveSheetProps {
  open: boolean;
  onClose: () => void;
  onDownloadContact: () => void;
  businessCardId: string;
  ownerName: string;
  leadSource?: string;
}

const CONSENT_TEXT =
  'بإرسال بياناتك اختيارياً، فإنك توافق على مشاركتها مع صاحب البطاقة للتواصل معك فقط وفق سياسة خصوصية KUWI.';

export default function OptionalLeadSaveSheet({
  open,
  onClose,
  onDownloadContact,
  businessCardId,
  ownerName,
  leadSource = 'direct',
}: OptionalLeadSaveSheetProps) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  if (!open) return null;

  const handleSkipAndSave = () => {
    setErrorMsg(null);
    onDownloadContact();
    onClose();
  };

  const handleSubmitAndSave = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!name.trim() && !phone.trim() && !email.trim()) {
      handleSkipAndSave();
      return;
    }

    const formData = new FormData();
    formData.set('business_card_id', businessCardId);
    formData.set('visitor_name', name.trim());
    formData.set('visitor_phone', phone.trim());
    formData.set('visitor_email', email.trim());
    formData.set('source', leadSource);
    formData.set('consent_given', '1');
    formData.set('consent_text', CONSENT_TEXT);

    startTransition(async () => {
      const res = await submitCardLeadAction(formData);
      if (!res.success) {
        setErrorMsg(res.error || 'تأكد من البيانات أو اضغط تخطي لحفظ الرقم مباشرة.');
        return;
      }
      onDownloadContact();
      onClose();
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="w-full sm:max-w-md kuwi-glass-strong rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 text-white flex flex-col gap-4 border border-white/15"
        dir="rtl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="text-base font-black text-white">حفظ جهة اتصال {ownerName}</h2>
            <p className="text-xs text-[#C8C8D6] mt-0.5 leading-relaxed">
              تقدر تحفظ الرقم فوراً بضغطة، أو تسيب بياناتك اختيارياً عشان يوصله رقمك هو كمان.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="w-11 h-11 rounded-xl bg-white/10 text-white flex items-center justify-center shrink-0 cursor-pointer"
          >
            <CloseIcon size={18} />
          </button>
        </div>

        {/* Prominent 1-Tap Skip: NEVER forced */}
        <button
          type="button"
          onClick={handleSkipAndSave}
          className="w-full min-h-[50px] px-4 py-3 kuwi-cta-lime rounded-2xl text-sm font-black flex items-center justify-center gap-2 cursor-pointer"
        >
          <DownloadIcon size={18} />
          <span>حفظ الرقم مباشرة (تخطي)</span>
        </button>

        <div className="flex items-center gap-2 text-[11px] text-[#9A9AB0]">
          <span className="flex-1 h-px bg-white/10" />
          <span>أو سيب بياناتك اختيارياً قبل الحفظ</span>
          <span className="flex-1 h-px bg-white/10" />
        </div>

        {errorMsg && (
          <div className="p-3 rounded-2xl bg-rose-500/15 border border-rose-500/40 text-rose-200 text-xs font-bold text-center">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmitAndSave} className="flex flex-col gap-2.5">
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="اسمك (اختياري)"
            className="w-full min-h-[46px] px-3.5 py-2.5 text-sm kuwi-input"
          />
          <input
            type="tel"
            dir="ltr"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="01012345678 (اختياري)"
            className="w-full min-h-[46px] px-3.5 py-2.5 text-sm font-mono text-left kuwi-input"
          />
          <input
            type="email"
            dir="ltr"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@example.com (اختياري)"
            className="w-full min-h-[46px] px-3.5 py-2.5 text-sm font-mono text-left kuwi-input"
          />

          <p className="text-[11px] text-[#9A9AB0] leading-relaxed px-1">{CONSENT_TEXT}</p>

          <button
            type="submit"
            disabled={isPending}
            className="w-full min-h-[48px] px-4 py-3 kuwi-cta-violet rounded-2xl text-sm font-bold flex items-center justify-center gap-2 cursor-pointer"
          >
            <UserPlusIcon size={17} />
            <span>{isPending ? 'جاري الإرسال والحفظ...' : 'إرسال بياناتي وحفظ جهة الاتصال'}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
