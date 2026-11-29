'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowUpLeftIcon } from '@/components/ui/Icons';

interface HelpArticle {
  id: string;
  category: string;
  question: string;
  answer: string;
  linkHref?: string;
  linkLabel?: string;
}

const HELP_CATEGORIES = [
  'الكل',
  'البداية والتفعيل',
  'الخصوصية والفقدان',
  'QR و vCard بدون نت',
  'الفرق والـ CRM',
] as const;

const HELP_ITEMS: HelpArticle[] = [
  {
    id: 'start-30s',
    category: 'البداية والتفعيل',
    question: 'إزاي أعمل بروفايل رقمي مجاني في أقل من 30 ثانية؟',
    answer:
      'ادخل على صفحة البداية السريعة، اكتب اسمك واسم شغلك ورابط التقييم لو عندك نشاط تجاري، واضغط إنشاء. حسابك وبروفايلك بيتفعلوا فوراً من غير انتظار تأكيد إيميل.',
    linkHref: '/start',
    linkLabel: 'افتح صفحة البداية السريعة',
  },
  {
    id: 'multi-profile',
    category: 'البداية والتفعيل',
    question: 'هل أقدر أعمل أكثر من بروفايل في نفس الحساب؟',
    answer:
      'أيوة، تقدر تنشئ حتى 5 بروفايلات مختلفة في حساب واحد (مثلاً بروفايل للشغل، بروفايل للعيادة، وبروفايل شخصي) وتبدّل بينهم وتحدد البروفايل الرئيسي من لوحة التحكم.',
    linkHref: '/dashboard',
    linkLabel: 'ادخل لوحة التحكم',
  },
  {
    id: 'privacy-modes',
    category: 'الخصوصية والفقدان',
    question: 'إيه الفرق بين وضع العمل والوضع الاجتماعي وإظهار الكل؟',
    answer:
      'وضع العمل بيظهر أرقام الشغل ولينكدإن ويخفي حساباتك الشخصية والمحافظ. الوضع الاجتماعي بيظهر واتساب والسوشيال ميديا ويخفي إيميل ولينكدإن. أي تغيير بيتطبق لحظياً على بطاقتك العامة.',
  },
  {
    id: 'lost-card',
    category: 'الخصوصية والفقدان',
    question: 'أعمل إيه لو الكارت بتاعي ضاع؟',
    answer:
      'من تبويب «الخصوصية والأمان» في لوحة التحكم، فعّل «وضع الفقدان» فوراً. هيظهر تنبيه أصفر واضح فوق بطاقتك لأي شخص يلمس الكارت عشان يتواصل معاك ويرجعه.',
  },
  {
    id: 'offline-qr-vcard',
    category: 'QR و vCard بدون نت',
    question: 'هل رمز الـ QR وملف جهة الاتصال شغالين لو الإنترنت فصل؟',
    answer:
      'أيوة، تقدر تولّد وتنزّل رمز الـ QR بصيغة PNG و SVG محلياً من المتصفح، وصفحة بطاقتك بتتحفظ للاستخدام بدون إنترنت مع ملف vCard مضغوط تحت 350 بايت متوافق مع شرائح NTAG215.',
    linkHref: '/nfc-compatibility',
    linkLabel: 'دليل توافق الموبايلات',
  },
  {
    id: 'qr-contrast',
    category: 'QR و vCard بدون نت',
    question: 'ليه النظام بيرفض بعض ألوان الـ QR المخصصة؟',
    answer:
      'عشان تضمن إن الكاميرا تقرا الكود من أول ثانية، KUWI بيشترط نسبة تباين WCAG لا تقل عن 4.5:1 وأن يكون لون مربعات الكود أغمق من لون الخلفية.',
  },
  {
    id: 'crm-webhooks',
    category: 'الفرق والـ CRM',
    question: 'إزاي أوصل العملاء الجدد بـ Zapier أو Google Sheets؟',
    answer:
      'من تبويب «أدوات النمو» في لوحة التحكم، أنشئ Webhook بعنوان Zapier Catch Hook أو أنشئ مفتاح API (Bearer Token) واسحب بياناتك من /api/v1/leads تلقائياً.',
  },
  {
    id: 'review-transparency',
    category: 'الفرق والـ CRM',
    question: 'هل KUWI بيفلتر العملاء غير الراضين قبل صفحة التقييم؟',
    answer:
      'لا نهائياً. KUWI بيلتزم بسياسة الشفافية الكاملة: كل منصات التقييم المفعلة (Google, Facebook, TripAdvisor أو غيرها) بتظهر للعميل بنفس الحجم والأولوية عشان يختار بحرية كاملة.',
  },
];

export default function HelpCenterClient() {
  const [query, setQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<string>('الكل');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return HELP_ITEMS.filter((item) => {
      if (activeCategory !== 'الكل' && item.category !== activeCategory) return false;
      if (!q) return true;
      return (
        item.question.toLowerCase().includes(q) ||
        item.answer.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
      );
    });
  }, [query, activeCategory]);

  return (
    <div className="flex flex-col gap-6">
      <div className="kuwi-glass rounded-3xl p-4 sm:p-5 flex flex-col gap-3.5">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="ابحث عن أي سؤال (مثال: NFC، الخصوصية، vCard، Zapier)..."
          className="w-full min-h-[48px] px-4 text-sm kuwi-input"
        />

        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {HELP_CATEGORIES.map((cat) => {
            const active = activeCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setActiveCategory(cat)}
                className={`min-h-[42px] px-3.5 py-1.5 rounded-xl text-xs font-bold border shrink-0 cursor-pointer transition ${
                  active
                    ? 'bg-[#7C3AED] border-[#C8FF2E]/45 text-white'
                    : 'bg-white/5 border-white/10 text-[#C8C8D6] hover:text-white'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="kuwi-glass rounded-3xl p-8 text-center text-sm text-[#C8C8D6]">
          لم يتم العثور على نتائج مطابقة. جرب كلمة بحث أبسط أو اختر «الكل».
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((item) => (
            <article
              key={item.id}
              className="kuwi-glass rounded-3xl p-5 sm:p-6 flex flex-col justify-between gap-4"
            >
              <div className="flex flex-col gap-2">
                <span className="self-start px-2.5 py-0.5 rounded-full bg-[#7C3AED]/20 border border-[#7C3AED]/40 text-[11px] font-bold text-[#C8FF2E]">
                  {item.category}
                </span>
                <h2 className="text-base font-black text-white leading-snug">{item.question}</h2>
                <p className="text-xs sm:text-sm text-[#C8C8D6] leading-relaxed">{item.answer}</p>
              </div>

              {item.linkHref && (
                <Link
                  href={item.linkHref}
                  className="min-h-[40px] self-start inline-flex items-center gap-1.5 text-xs font-bold text-[#C8FF2E] hover:underline"
                >
                  <span>{item.linkLabel || 'المزيد'}</span>
                  <ArrowUpLeftIcon size={14} />
                </Link>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
