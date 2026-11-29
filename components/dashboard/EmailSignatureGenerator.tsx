'use client';

import React, { useState } from 'react';
import {
  buildEmailSignatureHtml,
  buildEmailSignaturePlainText,
  buildSignatureQrImageUrl,
} from '@/lib/email-signature';
import { appendQrSourceParam } from '@/lib/qr-download';
import { CheckIcon, CopyIcon } from '@/components/ui/Icons';

interface EmailSignatureGeneratorProps {
  fullName: string;
  jobTitle?: string | null;
  company?: string | null;
  phone?: string | null;
  email?: string | null;
  slug: string;
  cardPublicUrl: string;
  origin: string;
}

export default function EmailSignatureGenerator({
  fullName,
  jobTitle,
  company,
  phone,
  email,
  slug,
  cardPublicUrl,
  origin,
}: EmailSignatureGeneratorProps) {
  const [styleVariant, setStyleVariant] = useState<'light' | 'dark'>('light');
  const [copiedMode, setCopiedMode] = useState<'rich' | 'html' | null>(null);

  const qrImageUrl = buildSignatureQrImageUrl(origin, slug);
  const trackedUrl = appendQrSourceParam(cardPublicUrl);

  const input = {
    fullName,
    jobTitle,
    company,
    phone,
    email,
    cardUrl: cardPublicUrl,
    qrImageUrl,
    styleVariant,
  };

  const signatureHtml = buildEmailSignatureHtml(input);
  const signaturePlain = buildEmailSignaturePlainText(input);

  const handleCopyRichSignature = async () => {
    try {
      if (typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
        const htmlBlob = new Blob([signatureHtml], { type: 'text/html' });
        const textBlob = new Blob([signaturePlain], { type: 'text/plain' });
        await navigator.clipboard.write([
          new ClipboardItem({
            'text/html': htmlBlob,
            'text/plain': textBlob,
          }),
        ]);
      } else {
        await navigator.clipboard.writeText(signatureHtml);
      }
      setCopiedMode('rich');
      setTimeout(() => setCopiedMode(null), 2500);
    } catch {
      await navigator.clipboard.writeText(signatureHtml);
      setCopiedMode('html');
      setTimeout(() => setCopiedMode(null), 2500);
    }
  };

  const handleCopyHtmlSource = async () => {
    await navigator.clipboard.writeText(signatureHtml);
    setCopiedMode('html');
    setTimeout(() => setCopiedMode(null), 2500);
  };

  const isDark = styleVariant === 'dark';

  return (
    <section className="kuwi-glass p-5 sm:p-6 rounded-3xl flex flex-col gap-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-black text-white">
            مولّد توقيع البريد الإلكتروني (Email Signature + QR)
          </h3>
          <p className="text-xs text-[#C8C8D6] mt-0.5">
            انسخ التوقيع مباشرة في إعدادات Gmail أو Outlook أو Apple Mail مع رابط بطاقتك ورمز الـ QR.
          </p>
        </div>

        <div className="inline-flex rounded-xl bg-white/5 border border-white/10 p-1 self-start">
          <button
            type="button"
            onClick={() => setStyleVariant('light')}
            className={`min-h-[38px] px-3 rounded-lg text-xs font-bold cursor-pointer transition ${
              styleVariant === 'light' ? 'bg-white text-[#0B0B0F]' : 'text-[#C8C8D6]'
            }`}
          >
            خلفية فاتحة
          </button>
          <button
            type="button"
            onClick={() => setStyleVariant('dark')}
            className={`min-h-[38px] px-3 rounded-lg text-xs font-bold cursor-pointer transition ${
              styleVariant === 'dark' ? 'bg-[#7C3AED] text-white' : 'text-[#C8C8D6]'
            }`}
          >
            خلفية داكنة
          </button>
        </div>
      </div>

      {/* Pure React JSX Visual Preview (no dangerouslySetInnerHTML) */}
      <div className="p-4 rounded-2xl bg-[#E8EAF2]/10 border border-white/10 overflow-x-auto">
        <div
          dir="rtl"
          className={`max-w-[480px] rounded-2xl border p-4 flex items-center justify-between gap-4 ${
            isDark
              ? 'bg-[#0B0B0F] border-[#7C3AED] text-white'
              : 'bg-white border-[#E2E4EC] text-[#0B0B0F]'
          }`}
        >
          <div className="min-w-0 flex-1 flex flex-col gap-1 text-right">
            <div className="text-base font-black truncate">{fullName || 'عضو KUWI'}</div>
            {(jobTitle || company) && (
              <div className={`text-xs truncate ${isDark ? 'text-[#C8C8D6]' : 'text-neutral-600'}`}>
                {[jobTitle, company].filter(Boolean).join(' • ')}
              </div>
            )}
            {phone && (
              <div className="text-xs font-mono" dir="ltr">
                {phone}
              </div>
            )}
            {email && (
              <div
                className={`text-xs font-mono ${isDark ? 'text-[#C8C8D6]' : 'text-neutral-600'}`}
                dir="ltr"
              >
                {email}
              </div>
            )}
            <div className="pt-1">
              <a
                href={trackedUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={`inline-block px-3 py-1.5 rounded-lg text-xs font-bold ${
                  isDark ? 'bg-[#C8FF2E] text-[#0B0B0F]' : 'bg-[#7C3AED] text-white'
                }`}
              >
                بطاقتي الرقمية ←
              </a>
            </div>
          </div>

          <div className="w-[84px] h-[84px] rounded-xl bg-white border border-neutral-200 p-1 shrink-0 flex items-center justify-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={qrImageUrl}
              alt="QR Signature"
              width={74}
              height={74}
              className="w-full h-full object-contain rounded-lg"
            />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={handleCopyRichSignature}
          className="min-h-[46px] px-4 py-2 kuwi-cta-lime rounded-xl text-xs inline-flex items-center justify-center gap-2 cursor-pointer"
        >
          {copiedMode === 'rich' ? <CheckIcon size={15} /> : <CopyIcon size={15} />}
          <span>
            {copiedMode === 'rich'
              ? 'تم النسخ — الصقه في Gmail / Outlook'
              : 'نسخ التوقيع المرئي لـ Gmail / Outlook'}
          </span>
        </button>

        <button
          type="button"
          onClick={handleCopyHtmlSource}
          className="min-h-[46px] px-4 py-2 kuwi-glass-interactive rounded-xl text-xs font-bold text-white inline-flex items-center justify-center gap-2 cursor-pointer"
        >
          {copiedMode === 'html' ? <CheckIcon size={15} className="text-[#C8FF2E]" /> : <CopyIcon size={15} />}
          <span>{copiedMode === 'html' ? 'تم نسخ كود HTML' : 'نسخ كود HTML للمطورين'}</span>
        </button>
      </div>
    </section>
  );
}
