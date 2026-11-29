'use client';

import React, { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { compressAvatarImage } from '@/lib/image-compress';
import { parseBusinessCardText } from '@/lib/ocr-contact-parser';
import {
  createLeadFromOcrAction,
  extractBusinessCardOcrAction,
} from '@/app/actions/ocr-lead';
import { CheckIcon, SparklesIcon, UserPlusIcon } from '@/components/ui/Icons';

interface BusinessCardOcrScannerProps {
  cardId: string;
}

export default function BusinessCardOcrScanner({ cardId }: BusinessCardOcrScannerProps) {
  const router = useRouter();
  const [pastedText, setPastedText] = useState('');
  const [visitorName, setVisitorName] = useState('');
  const [visitorPhone, setVisitorPhone] = useState('');
  const [visitorEmail, setVisitorEmail] = useState('');
  const [visitorNote, setVisitorNote] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const handleImagePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setStatusMsg(null);
    setErrMsg(null);

    try {
      const compressed = await compressAvatarImage(file, 1024, 0.85);
      startTransition(async () => {
        const res = await extractBusinessCardOcrAction({
          imageBase64: compressed.dataUrl,
          mimeType: compressed.contentType,
          pastedText: pastedText || undefined,
        });

        if (!res.success || !res.parsed) {
          setErrMsg(res.error || 'تعذر قراءة الصورة.');
          return;
        }

        setVisitorName(res.parsed.fullName);
        setVisitorPhone(res.parsed.phone);
        setVisitorEmail(res.parsed.email);
        setVisitorNote(res.parsed.note);
        setStatusMsg(res.noticeAr || 'تم استخراج البيانات — راجعها قبل الحفظ.');
      });
    } catch {
      setErrMsg('تعذر قراءة الملف المختار.');
    }
  };

  const handleParseText = () => {
    setStatusMsg(null);
    setErrMsg(null);
    if (pastedText.trim().length < 4) {
      setErrMsg('الصق نص الكارت الورقي أو تفاصيل التواصل أولاً.');
      return;
    }

    const parsed = parseBusinessCardText(pastedText);
    setVisitorName(parsed.fullName);
    setVisitorPhone(parsed.phone);
    setVisitorEmail(parsed.email);
    setVisitorNote(parsed.note);
    setStatusMsg('تم تحليل النص وتعبئة الحقول تلقائياً — راجعها ثم احفظ العميل.');
  };

  const handleSaveLead = (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    setErrMsg(null);

    startTransition(async () => {
      const res = await createLeadFromOcrAction(cardId, {
        visitorName,
        visitorPhone,
        visitorEmail: visitorEmail || undefined,
        visitorNote: visitorNote || undefined,
        tags: ['كارت ورقي'],
      });

      if (!res.success) {
        setErrMsg(res.error || 'تعذر حفظ جهة الاتصال.');
        return;
      }

      setVisitorName('');
      setVisitorPhone('');
      setVisitorEmail('');
      setVisitorNote('');
      setPastedText('');
      setStatusMsg('تم إضافة جهة الاتصال إلى الـ CRM بنجاح ✓');
      router.refresh();
    });
  };

  return (
    <section className="kuwi-glass p-5 sm:p-6 rounded-3xl flex flex-col gap-4">
      <div className="flex items-start gap-3">
        <span className="w-10 h-10 rounded-2xl bg-[#C8FF2E]/15 border border-[#C8FF2E]/40 text-[#C8FF2E] flex items-center justify-center shrink-0">
          <UserPlusIcon size={18} />
        </span>
        <div>
          <h3 className="text-base font-black text-white">
            ماسح كروت الأعمال الورقية (OCR → Lead)
          </h3>
          <p className="text-xs text-[#C8C8D6] mt-0.5 leading-relaxed">
            صوّر أي كارت ورقي أو الصق بياناته عشان يتحول تلقائياً لعميل جديد في الـ CRM.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-5 flex flex-col gap-3">
          <label className="block">
            <span className="block text-xs font-bold text-[#C8C8D6] mb-1.5">
              1. تصوير أو رفع صورة الكارت الورقي
            </span>
            <input
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handleImagePick}
              className="w-full text-xs text-[#C8C8D6] file:py-2.5 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-[#7C3AED] file:text-white hover:file:brightness-110 cursor-pointer"
            />
          </label>

          <div>
            <label className="block text-xs font-bold text-[#C8C8D6] mb-1">
              أو الصق نص الكارت هنا للتحليل الفوري بدون إنترنت:
            </label>
            <textarea
              rows={3}
              value={pastedText}
              onChange={(e) => setPastedText(e.target.value)}
              placeholder={'أحمد محمود\nمدير مبيعات - شركة النيل\n01012345678\nahmed@nile.eg'}
              className="w-full px-3.5 py-2 text-xs kuwi-input"
            />
          </div>

          <button
            type="button"
            onClick={handleParseText}
            disabled={isPending}
            className="min-h-[44px] px-4 py-2 kuwi-glass-interactive rounded-xl text-xs font-bold text-[#C8FF2E] inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <SparklesIcon size={14} />
            <span>استخراج البيانات من النص</span>
          </button>
        </div>

        <form onSubmit={handleSaveLead} className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-[#C8C8D6] mb-1">الاسم *</label>
            <input
              type="text"
              required
              value={visitorName}
              onChange={(e) => setVisitorName(e.target.value)}
              placeholder="الاسم المستخرج"
              className="w-full min-h-[44px] px-3.5 text-xs kuwi-input"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#C8C8D6] mb-1">الموبايل *</label>
            <input
              type="tel"
              required
              dir="ltr"
              value={visitorPhone}
              onChange={(e) => setVisitorPhone(e.target.value)}
              placeholder="010..."
              className="w-full min-h-[44px] px-3.5 text-xs font-mono text-left kuwi-input"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#C8C8D6] mb-1">الإيميل</label>
            <input
              type="email"
              dir="ltr"
              value={visitorEmail}
              onChange={(e) => setVisitorEmail(e.target.value)}
              placeholder="contact@company.com"
              className="w-full min-h-[44px] px-3.5 text-xs font-mono text-left kuwi-input"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#C8C8D6] mb-1">الوظيفة / الشركة</label>
            <input
              type="text"
              value={visitorNote}
              onChange={(e) => setVisitorNote(e.target.value)}
              placeholder="ملاحظة أو المسمى"
              className="w-full min-h-[44px] px-3.5 text-xs kuwi-input"
            />
          </div>

          <div className="sm:col-span-2">
            <button
              type="submit"
              disabled={isPending}
              className="min-h-[46px] px-5 py-2 kuwi-cta-lime rounded-xl text-xs inline-flex items-center gap-1.5 cursor-pointer"
            >
              <CheckIcon size={15} />
              <span>{isPending ? 'جاري الحفظ...' : 'حفظ في قائمة العملاء (CRM)'}</span>
            </button>
          </div>
        </form>
      </div>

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
    </section>
  );
}
