'use client';

import React, { useMemo, useState, useTransition } from 'react';
import { CardLead, LeadStage } from '@/types/smart-cards';
import {
  buildLeadsCsv,
  computeLeadScore,
  getLeadScoreTierAr,
  getLeadStageLabelAr,
  sanitizeTagsList,
} from '@/lib/lead-scoring';
import { updateLeadCrmAction } from '@/app/actions/crm-api';
import { CheckIcon, DownloadIcon, PhoneIcon, WhatsAppIcon } from '@/components/ui/Icons';

export interface CrmLeadItem extends CardLead {
  cardCode: string;
  ownerName: string;
}

interface LeadsCrmPanelProps {
  leads: CrmLeadItem[];
  cardSlug?: string;
}

const STAGES: LeadStage[] = ['new', 'contacted', 'qualified', 'won', 'archived'];

export default function LeadsCrmPanel({ leads, cardSlug }: LeadsCrmPanelProps) {
  const [localOverrides, setLocalOverrides] = useState<
    Record<string, { stage: LeadStage; tags: string[]; crm_notes: string; lead_score: number }>
  >({});
  const [searchQuery, setSearchQuery] = useState('');
  const [stageFilter, setStageFilter] = useState<LeadStage | 'all'>('all');
  const [editingLeadId, setEditingLeadId] = useState<string | null>(null);

  const [editStage, setEditStage] = useState<LeadStage>('new');
  const [editTagsInput, setEditTagsInput] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const mergedLeads = useMemo(() => {
    return leads.map((l) => {
      const ov = localOverrides[l.id];
      const stage: LeadStage = ov?.stage || l.stage || 'new';
      const tags = ov?.tags || l.tags || [];
      const crmNotes = ov?.crm_notes ?? l.crm_notes ?? '';
      const score =
        ov?.lead_score ??
        (typeof l.lead_score === 'number'
          ? l.lead_score
          : computeLeadScore({ ...l, stage, tags }));
      return {
        ...l,
        stage,
        tags,
        crm_notes: crmNotes,
        lead_score: score,
      };
    });
  }, [leads, localOverrides]);

  const filteredLeads = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return mergedLeads.filter((l) => {
      if (stageFilter !== 'all' && l.stage !== stageFilter) return false;
      if (!q) return true;
      return (
        l.visitor_name.toLowerCase().includes(q) ||
        (l.visitor_phone || '').toLowerCase().includes(q) ||
        (l.visitor_email || '').toLowerCase().includes(q) ||
        (l.tags || []).some((t) => t.toLowerCase().includes(q)) ||
        (l.crm_notes || '').toLowerCase().includes(q)
      );
    });
  }, [mergedLeads, searchQuery, stageFilter]);

  const startEditing = (lead: CrmLeadItem & { stage: LeadStage; tags: string[]; crm_notes: string }) => {
    setEditingLeadId(lead.id);
    setEditStage(lead.stage);
    setEditTagsInput((lead.tags || []).join(', '));
    setEditNotes(lead.crm_notes || '');
    setStatusMsg(null);
    setErrMsg(null);
  };

  const handleSaveCrm = (leadId: string) => {
    const tags = sanitizeTagsList(editTagsInput);
    setStatusMsg(null);
    setErrMsg(null);

    startTransition(async () => {
      const res = await updateLeadCrmAction(leadId, {
        stage: editStage,
        tags,
        crmNotes: editNotes,
      });

      if (!res.success) {
        setErrMsg(res.error || 'تعذر تحديث بيانات العميل.');
        return;
      }

      setLocalOverrides((prev) => ({
        ...prev,
        [leadId]: {
          stage: res.stage || editStage,
          tags: res.tags || tags,
          crm_notes: editNotes,
          lead_score: res.leadScore ?? 50,
        },
      }));
      setEditingLeadId(null);
      setStatusMsg('تم حفظ الوسوم وتقييم العميل (0-100) والملاحظات بنجاح.');
    });
  };

  const handleExportCsv = () => {
    const csv = buildLeadsCsv(filteredLeads);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'kuwi-crm-leads.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="kuwi-glass p-5 sm:p-7 rounded-3xl flex flex-col gap-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-black text-white mb-1">
            العملاء والـ CRM المصغّر ({filteredLeads.length})
          </h2>
          <p className="text-xs text-[#C8C8D6]">
            رتّب عملاءك بالوسوم والمراحل والتقييم الذكي (0–100) مع تصدير CSV آمن للإكسل.
          </p>
        </div>

        {mergedLeads.length > 0 && (
          <button
            type="button"
            onClick={handleExportCsv}
            className="min-h-[44px] px-4 py-2 kuwi-cta-lime rounded-xl text-xs inline-flex items-center gap-1.5 cursor-pointer self-start"
          >
            <DownloadIcon size={15} />
            <span>تنزيل CSV آمن</span>
          </button>
        )}
      </div>

      {/* Filters */}
      {mergedLeads.length > 0 && (
        <div className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="بحث بالاسم أو الرقم أو الوسم..."
            className="flex-1 min-h-[44px] px-3.5 text-xs kuwi-input"
          />
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setStageFilter('all')}
              className={`min-h-[40px] px-3 rounded-xl text-xs font-bold border shrink-0 cursor-pointer ${
                stageFilter === 'all'
                  ? 'bg-[#7C3AED] border-[#C8FF2E]/45 text-white'
                  : 'bg-white/5 border-white/10 text-[#C8C8D6]'
              }`}
            >
              الكل
            </button>
            {STAGES.map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStageFilter(st)}
                className={`min-h-[40px] px-3 rounded-xl text-xs font-bold border shrink-0 cursor-pointer ${
                  stageFilter === st
                    ? 'bg-[#7C3AED] border-[#C8FF2E]/45 text-white'
                    : 'bg-white/5 border-white/10 text-[#C8C8D6]'
                }`}
              >
                {getLeadStageLabelAr(st)}
              </button>
            ))}
          </div>
        </div>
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

      {filteredLeads.length === 0 ? (
        <div className="p-6 sm:p-8 rounded-2xl bg-white/[0.03] border border-dashed border-white/15 text-center flex flex-col items-center gap-3">
          <p className="text-sm font-black text-white">لا يوجد عملاء مطابقين حالياً</p>
          <p className="text-xs text-[#C8C8D6] max-w-md leading-relaxed">
            لما عميل يضغط «سيب رقمك» على بطاقتك أو تمسح كارت ورقي بالـ OCR، هيظهر هنا بالتقييم والوسوم.
          </p>
          {cardSlug && (
            <a
              href={`/c/${cardSlug}`}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[44px] px-4 py-2 kuwi-cta-violet rounded-xl text-xs inline-flex items-center gap-1.5"
            >
              <span>افتح بطاقتك وجربها بنفسك ↗</span>
            </a>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {filteredLeads.map((lead) => {
            const phoneVal = lead.visitor_phone || '';
            const cleanWa = phoneVal.replace(/\D/g, '').replace(/^0/, '20');
            const tier = getLeadScoreTierAr(lead.lead_score);
            const isEditing = editingLeadId === lead.id;

            return (
              <div
                key={lead.id}
                className="p-4 rounded-2xl bg-white/[0.04] border border-white/10 flex flex-col gap-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-black text-white">{lead.visitor_name}</span>
                      <span className={`px-2 py-0.5 rounded-full border text-[11px] font-bold ${tier.colorClass}`}>
                        {lead.lead_score}/100 • {tier.label}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-white/10 text-[11px] font-bold text-[#C8C8D6]">
                        {getLeadStageLabelAr(lead.stage)}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-3 mt-1 text-xs text-[#C8C8D6]">
                      <span className="font-mono text-[#C8FF2E]" dir="ltr">
                        {lead.visitor_phone}
                      </span>
                      {lead.visitor_email && (
                        <span className="font-mono" dir="ltr">
                          {lead.visitor_email}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {phoneVal && (
                      <>
                        <a
                          href={`https://wa.me/${cleanWa}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="min-h-[40px] px-3 py-1.5 bg-emerald-500/15 text-emerald-300 border border-emerald-500/35 rounded-xl text-xs font-bold inline-flex items-center gap-1"
                        >
                          <WhatsAppIcon size={13} />
                          <span>واتساب</span>
                        </a>
                        <a
                          href={`tel:${phoneVal}`}
                          className="min-h-[40px] px-3 py-1.5 bg-white/5 text-white border border-white/10 rounded-xl text-xs font-bold inline-flex items-center gap-1"
                        >
                          <PhoneIcon size={13} />
                          <span>اتصال</span>
                        </a>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        isEditing
                          ? setEditingLeadId(null)
                          : startEditing({
                              ...lead,
                              crm_notes: lead.crm_notes || '',
                            })
                      }
                      className="min-h-[40px] px-3 py-1.5 rounded-xl bg-[#7C3AED]/20 border border-[#7C3AED]/45 text-xs font-bold text-[#C8FF2E] cursor-pointer"
                    >
                      {isEditing ? 'إغلاق' : 'وسوم وملاحظات'}
                    </button>
                  </div>
                </div>

                {(lead.visitor_note || lead.crm_notes) && (
                  <div className="text-xs text-[#C8C8D6] bg-white/[0.03] rounded-xl p-2.5 leading-relaxed">
                    {lead.visitor_note && <div>رسالة العميل: {lead.visitor_note}</div>}
                    {lead.crm_notes && (
                      <div className="text-[#C8FF2E] mt-1">ملاحظة داخلية: {lead.crm_notes}</div>
                    )}
                  </div>
                )}

                {lead.tags && lead.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {lead.tags.map((tag) => (
                      <span
                        key={tag}
                        className="px-2.5 py-0.5 rounded-full bg-[#7C3AED]/20 border border-[#7C3AED]/35 text-[11px] font-bold text-white"
                      >
                        #{tag}
                      </span>
                    ))}
                  </div>
                )}

                {isEditing && (
                  <div className="pt-3 border-t border-white/10 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-bold text-[#9A9AB0] mb-1">
                        المرحلة
                      </label>
                      <select
                        value={editStage}
                        onChange={(e) => setEditStage(e.target.value as LeadStage)}
                        className="w-full min-h-[42px] px-3 text-xs kuwi-input"
                      >
                        {STAGES.map((st) => (
                          <option key={st} value={st} className="bg-[#13131A]">
                            {getLeadStageLabelAr(st)}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-[#9A9AB0] mb-1">
                        الوسوم (مفصولة بفاصلة)
                      </label>
                      <input
                        type="text"
                        value={editTagsInput}
                        onChange={(e) => setEditTagsInput(e.target.value)}
                        placeholder="عميل مهم, معرض القاهرة"
                        className="w-full min-h-[42px] px-3 text-xs kuwi-input"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-[#9A9AB0] mb-1">
                        ملاحظة CRM داخلية
                      </label>
                      <input
                        type="text"
                        value={editNotes}
                        onChange={(e) => setEditNotes(e.target.value)}
                        placeholder="اتصل تاني يوم الأحد..."
                        className="w-full min-h-[42px] px-3 text-xs kuwi-input"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => handleSaveCrm(lead.id)}
                        className="min-h-[42px] px-5 py-1.5 kuwi-cta-lime rounded-xl text-xs inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <CheckIcon size={14} />
                        <span>{isPending ? 'جاري الحفظ...' : 'حفظ التحديث'}</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
