'use client';

import React, { useEffect, useState, useTransition } from 'react';
import { CardLead, LeadFollowupLog } from '@/types/smart-cards';
import {
  DEFAULT_FOLLOWUP_BODY,
  DEFAULT_FOLLOWUP_SUBJECT,
  renderFollowupTemplate,
} from '@/lib/lead-followup';
import {
  getLeadFollowupConfigAction,
  sendLeadFollowupAction,
  saveLeadFollowupTemplateAction,
} from '@/app/actions/lead-followup';
import { CheckIcon, MailIcon } from '@/components/ui/Icons';

interface LeadFollowupPanelProps {
  cardId: string;
  ownerName: string;
  companyName: string;
  cardPublicUrl: string;
  leads: CardLead[];
}

export default function LeadFollowupPanel({
  cardId,
  ownerName,
  companyName,
  cardPublicUrl,
  leads,
}: LeadFollowupPanelProps) {
  const [subject, setSubject] = useState(DEFAULT_FOLLOWUP_SUBJECT);
  const [body, setBody] = useState(DEFAULT_FOLLOWUP_BODY);
  const [autoSendEnabled, setAutoSendEnabled] = useState(false);
  const [delayMinutes, setDelayMinutes] = useState(0);
  const [resendConfigured, setResendConfigured] = useState(false);
  const [logs, setLogs] = useState<LeadFollowupLog[]>([]);

  const [testRecipientName, setTestRecipientName] = useState('');
  const [testRecipientEmail, setTestRecipientEmail] = useState('');
  const [mailtoFallback, setMailtoFallback] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    let active = true;
    getLeadFollowupConfigAction(cardId).then((res) => {
      if (!active || !res.success) return;
      setSubject(res.template.subject);
      setBody(res.template.body);
      setAutoSendEnabled(res.template.auto_send_enabled);
      setDelayMinutes(res.template.delay_minutes || 0);
      setLogs(res.logs);
      setResendConfigured(res.resendConfigured);
    });
    return () => {
      active = false;
    };
  }, [cardId]);

  const previewSubject = renderFollowupTemplate(subject, {
    visitor_name: testRecipientName || leads[0]?.visitor_name || 'كريم',
    owner_name: ownerName,
    company: companyName,
    card_url: cardPublicUrl,
  });

  const previewBody = renderFollowupTemplate(body, {
    visitor_name: testRecipientName || leads[0]?.visitor_name || 'كريم',
    owner_name: ownerName,
    company: companyName,
    card_url: cardPublicUrl,
  });

  const handleSaveTemplate = (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    setErrMsg(null);

    startTransition(async () => {
      const res = await saveLeadFollowupTemplateAction(cardId, {
        subject,
        body,
        autoSendEnabled,
        delayMinutes,
      });
      if (!res.success) {
        setErrMsg(res.error || 'تعذر حفظ القالب.');
        return;
      }
      setStatusMsg('تم حفظ قالب رسالة المتابعة بنجاح.');
    });
  };

  const handleSendFollowup = (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    setErrMsg(null);
    setMailtoFallback(null);

    startTransition(async () => {
      const res = await sendLeadFollowupAction(cardId, {
        recipientName: testRecipientName || 'ضيفنا العزيز',
        recipientEmail: testRecipientEmail,
        subjectTemplate: subject,
        bodyTemplate: body,
        ownerName,
        company: companyName,
        cardUrl: cardPublicUrl,
      });

      if (!res.success) {
        setErrMsg(res.error || 'تعذر إرسال رسالة المتابعة.');
        return;
      }

      if (res.log) {
        setLogs((prev) => [res.log!, ...prev].slice(0, 10));
      }

      if (res.deliveryMode === 'resend') {
        setStatusMsg('تم إرسال رسالة المتابعة بالبريد الإلكتروني بنجاح!');
      } else {
        setMailtoFallback(res.mailtoHref || null);
        setStatusMsg(
          'تم تسجيل المتابعة في السجل! تقدر تفتح تطبيق الإيميل مباشرة لإرسالها الآن.'
        );
      }
    });
  };

  const leadsWithEmail = leads.filter((l) => Boolean(l.visitor_email?.trim()));

  return (
    <section className="kuwi-glass p-5 sm:p-6 rounded-3xl flex flex-col gap-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="w-10 h-10 rounded-2xl bg-[#7C3AED]/25 border border-[#7C3AED]/45 text-[#C8FF2E] flex items-center justify-center shrink-0">
            <MailIcon size={18} />
          </span>
          <div>
            <h3 className="text-base font-black text-white">
              أتمتة رسائل المتابعة بالبريد الإلكتروني
            </h3>
            <p className="text-xs text-[#C8C8D6] mt-0.5 leading-relaxed">
              عدّل قالب رسالة الشكر والمتابعة للعملاء اللي سابوا إيميلاتهم — المتغيرات المتاحة:{' '}
              <code className="font-mono text-[#C8FF2E]" dir="ltr">
                {'{{visitor_name}}'}
              </code>
              ,{' '}
              <code className="font-mono text-[#C8FF2E]" dir="ltr">
                {'{{owner_name}}'}
              </code>
              ,{' '}
              <code className="font-mono text-[#C8FF2E]" dir="ltr">
                {'{{company}}'}
              </code>
              ,{' '}
              <code className="font-mono text-[#C8FF2E]" dir="ltr">
                {'{{card_url}}'}
              </code>
            </p>
          </div>
        </div>

        <span
          className={`px-3 py-1.5 rounded-full border text-[11px] font-bold self-start shrink-0 ${
            resendConfigured
              ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-300'
              : 'bg-white/5 border-white/15 text-[#C8C8D6]'
          }`}
        >
          {resendConfigured ? 'Resend Email مفعّل' : 'وضع السجل + mailto الجاهز'}
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <form onSubmit={handleSaveTemplate} className="lg:col-span-7 flex flex-col gap-3">
          <div>
            <label className="block text-xs font-bold text-[#C8C8D6] mb-1">عنوان الإيميل</label>
            <input
              type="text"
              required
              maxLength={160}
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2 text-xs kuwi-input"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#C8C8D6] mb-1">نص الرسالة</label>
            <textarea
              rows={5}
              required
              maxLength={3000}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              className="w-full px-3.5 py-2.5 text-xs kuwi-input leading-relaxed"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="min-h-[44px] px-3.5 py-2 rounded-xl bg-white/[0.04] border border-white/10 flex items-center justify-between gap-2 cursor-pointer">
              <span className="text-xs font-bold text-white">تفعيل المتابعة التلقائية</span>
              <input
                type="checkbox"
                checked={autoSendEnabled}
                onChange={(e) => setAutoSendEnabled(e.target.checked)}
                className="w-4 h-4 accent-[#C8FF2E]"
              />
            </label>

            <div>
              <select
                value={delayMinutes}
                onChange={(e) => setDelayMinutes(Number(e.target.value))}
                aria-label="توقيت الإرسال بعد تسجيل العميل"
                className="w-full min-h-[44px] px-3.5 text-xs kuwi-input"
              >
                <option value={0} className="bg-[#13131A]">
                  إرسال فوري
                </option>
                <option value={15} className="bg-[#13131A]">
                  بعد 15 دقيقة
                </option>
                <option value={60} className="bg-[#13131A]">
                  بعد ساعة واحدة
                </option>
                <option value={1440} className="bg-[#13131A]">
                  بعد 24 ساعة
                </option>
              </select>
            </div>
          </div>

          <button
            type="submit"
            disabled={isPending}
            className="min-h-[46px] px-5 py-2 kuwi-cta-violet rounded-xl text-xs inline-flex items-center gap-1.5 self-start cursor-pointer"
          >
            <CheckIcon size={15} />
            <span>{isPending ? 'جاري الحفظ...' : 'حفظ قالب المتابعة'}</span>
          </button>
        </form>

        <div className="lg:col-span-5 flex flex-col gap-3">
          <div className="p-4 rounded-2xl bg-white/[0.04] border border-white/10 flex flex-col gap-2">
            <span className="text-[11px] font-bold text-[#C8FF2E]">معاينة الرسالة للعميل</span>
            <div className="text-xs font-black text-white">{previewSubject}</div>
            <pre className="text-xs text-[#C8C8D6] whitespace-pre-wrap font-sans leading-relaxed m-0">
              {previewBody}
            </pre>
          </div>

          <form
            onSubmit={handleSendFollowup}
            className="p-4 rounded-2xl bg-white/[0.04] border border-white/10 flex flex-col gap-2.5"
          >
            <span className="text-xs font-black text-white">إرسال متابعة الآن أو تجربة القالب</span>
            {leadsWithEmail.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {leadsWithEmail.slice(0, 4).map((l) => (
                  <button
                    key={l.id}
                    type="button"
                    onClick={() => {
                      setTestRecipientName(l.visitor_name);
                      setTestRecipientEmail(l.visitor_email || '');
                    }}
                    className="min-h-[36px] px-2.5 py-1 rounded-lg bg-[#7C3AED]/20 border border-[#7C3AED]/45 text-[11px] font-bold text-white cursor-pointer"
                  >
                    {l.visitor_name}
                  </button>
                ))}
              </div>
            )}
            <input
              type="text"
              value={testRecipientName}
              onChange={(e) => setTestRecipientName(e.target.value)}
              placeholder="اسم المستلم"
              className="w-full min-h-[44px] px-3 text-xs kuwi-input"
            />
            <input
              type="email"
              required
              dir="ltr"
              value={testRecipientEmail}
              onChange={(e) => setTestRecipientEmail(e.target.value)}
              placeholder="client@example.com"
              className="w-full min-h-[44px] px-3 text-xs font-mono text-left kuwi-input"
            />
            <button
              type="submit"
              disabled={isPending}
              className="min-h-[44px] px-4 py-2 kuwi-cta-lime rounded-xl text-xs cursor-pointer"
            >
              {isPending ? 'جاري التجهيز...' : 'إرسال رسالة المتابعة'}
            </button>

            {mailtoFallback && (
              <a
                href={mailtoFallback}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-white/10 border border-white/20 text-xs font-bold text-[#C8FF2E] flex items-center justify-center"
              >
                فتح في تطبيق الإيميل للإرسال اليدوي ↗
              </a>
            )}
          </form>
        </div>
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

      {logs.length > 0 && (
        <div className="pt-2 border-t border-white/10 flex flex-col gap-2">
          <span className="text-xs font-bold text-[#9A9AB0]">آخر رسائل المتابعة المسجلة</span>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {logs.slice(0, 4).map((log) => (
              <div
                key={log.id}
                className="p-3 rounded-xl bg-white/[0.03] border border-white/10 flex items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0">
                  <div className="font-bold text-white truncate">{log.recipient_name}</div>
                  <div className="text-[11px] text-[#9A9AB0] font-mono truncate" dir="ltr">
                    {log.recipient_email}
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-white/10 text-[10px] font-bold text-[#C8FF2E] shrink-0">
                  {log.delivery_mode === 'resend' ? 'تم الإرسال' : 'مسجّل'}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
