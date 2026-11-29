'use client';

import React, { useEffect, useState, useTransition } from 'react';
import { MeetingNoteRecord } from '@/types/smart-cards';
import { isMeetingNotesFeatureEnabled } from '@/lib/meeting-notes';
import {
  createMeetingNoteAction,
  deleteMeetingNoteAction,
  listMeetingNotesAction,
} from '@/app/actions/meeting-notes';
import { ShieldIcon, SparklesIcon } from '@/components/ui/Icons';

interface MeetingNotesPanelProps {
  cardId: string;
}

export default function MeetingNotesPanel({ cardId }: MeetingNotesPanelProps) {
  const featureEnabled = isMeetingNotesFeatureEnabled();
  const [consentConfirmed, setConsentConfirmed] = useState(false);
  const [notes, setNotes] = useState<MeetingNoteRecord[]>([]);
  const [title, setTitle] = useState('');
  const [transcriptText, setTranscriptText] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    if (!featureEnabled) return;
    let active = true;
    listMeetingNotesAction().then((res) => {
      if (!active || !res.success) return;
      setNotes(res.notes);
    });
    return () => {
      active = false;
    };
  }, [featureEnabled]);

  // Strictly hidden by default when feature flag is OFF
  if (!featureEnabled) {
    return null;
  }

  const handleSummarize = (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    setErrMsg(null);

    startTransition(async () => {
      const res = await createMeetingNoteAction({
        cardId,
        title,
        transcriptText,
        consentConfirmed,
      });

      if (!res.success || !res.note) {
        setErrMsg(res.error || 'تعذر حفظ وتلخيص الملاحظة.');
        return;
      }

      setNotes((prev) => [res.note!, ...prev]);
      setTitle('');
      setTranscriptText('');
      setStatusMsg('تم حفظ الملخص النصي بدون تخزين أي صوتيات.');
    });
  };

  const handleDelete = (id: string) => {
    setStatusMsg(null);
    setErrMsg(null);
    startTransition(async () => {
      const res = await deleteMeetingNoteAction(id);
      if (res.success) {
        setNotes((prev) => prev.filter((n) => n.id !== id));
        setStatusMsg('تم حذف الملاحظة نهائياً من قاعدة البيانات.');
      }
    });
  };

  return (
    <section className="kuwi-glass rounded-3xl p-5 sm:p-6 flex flex-col gap-4 border-[#7C3AED]/45">
      <div className="flex items-start gap-3">
        <span className="w-10 h-10 rounded-2xl bg-[#7C3AED]/25 border border-[#7C3AED]/45 text-[#C8FF2E] flex items-center justify-center shrink-0">
          <SparklesIcon size={18} />
        </span>
        <div>
          <h3 className="text-base font-black text-white">
            ملخصات المكالمات والاجتماعات بالذكاء الاصطناعي (نص فقط)
          </h3>
          <p className="text-xs text-[#C8C8D6] mt-0.5 leading-relaxed">
            لا يتم تسجيل أو حفظ أي ملف صوتي نهائياً على خوادم KUWI — يتم تلخيص النص المدخل فقط بعد موافقة صريحة مع إمكانية الحذف الفوري في أي وقت.
          </p>
        </div>
      </div>

      {/* Explicit Consent Screen */}
      {!consentConfirmed ? (
        <div className="p-4 rounded-2xl bg-amber-400/10 border border-amber-400/40 flex flex-col gap-3">
          <div className="flex items-start gap-2.5">
            <ShieldIcon size={18} className="text-amber-300 shrink-0 mt-0.5" />
            <div className="text-xs text-white leading-relaxed">
              <strong>شاشة الموافقة الصريحة والخصوصية:</strong> قبل إدخال أي تفاصيل اجتماع أو مكالمة، أقر بأن جميع المشاركين قد وافقوا على كتابة وتلخيص محاور الاجتماع نصياً، مع العلم أن النظام لا يسجل أو يخزن أي ملفات صوتية.
            </div>
          </div>
          <button
            type="button"
            onClick={() => setConsentConfirmed(true)}
            className="min-h-[44px] px-4 py-2 kuwi-cta-lime rounded-xl text-xs self-start cursor-pointer"
          >
            أؤكد موافقة الأطراف وأوافق على المتابعة
          </button>
        </div>
      ) : (
        <form onSubmit={handleSummarize} className="flex flex-col gap-3">
          <input
            type="text"
            required
            maxLength={100}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="عنوان الاجتماع أو المكالمة"
            className="w-full min-h-[44px] px-3.5 text-xs kuwi-input"
          />
          <textarea
            rows={4}
            required
            maxLength={4000}
            value={transcriptText}
            onChange={(e) => setTranscriptText(e.target.value)}
            placeholder="الصق النص أو نقاط النقاش المطلوب تلخيصها..."
            className="w-full px-3.5 py-2.5 text-xs kuwi-input"
          />
          <button
            type="submit"
            disabled={isPending}
            className="min-h-[46px] px-5 py-2 kuwi-cta-violet rounded-xl text-xs self-start cursor-pointer"
          >
            {isPending ? 'جاري التلخيص...' : 'تلخيص وحفظ الملاحظة النصية'}
          </button>
        </form>
      )}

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

      {notes.length > 0 && (
        <div className="flex flex-col gap-2.5 pt-2 border-t border-white/10">
          {notes.map((n) => (
            <div
              key={n.id}
              className="p-3.5 rounded-2xl bg-white/[0.04] border border-white/10 flex flex-col gap-2 text-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-black text-white">{n.title}</span>
                <button
                  type="button"
                  onClick={() => handleDelete(n.id)}
                  className="min-h-[36px] px-3 py-1 rounded-lg bg-rose-500/15 border border-rose-400/35 text-rose-200 font-bold cursor-pointer"
                >
                  حذف نهائي
                </button>
              </div>
              <p className="text-[#C8C8D6] leading-relaxed">{n.summary_text}</p>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
