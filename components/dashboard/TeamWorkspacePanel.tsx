'use client';

import React, { useEffect, useState, useTransition } from 'react';
import {
  CardDesignLayout,
  CardSurfaceTheme,
  CardWithDetails,
  TeamMember,
  TeamRole,
} from '@/types/smart-cards';
import { CARD_DESIGN_LAYOUTS } from '@/lib/qr-contrast';
import {
  aggregateTeamAnalytics,
  canPerformTeamAction,
  getTeamRoleLabelAr,
} from '@/lib/teams';
import {
  getTeamWorkspaceAction,
  removeTeamMemberAction,
  saveAndApplyTeamTemplateAction,
  upsertTeamMemberAction,
} from '@/app/actions/teams';
import { CheckIcon, UsersIcon } from '@/components/ui/Icons';

interface TeamWorkspacePanelProps {
  companyId: string;
  companyName: string;
  companyCards: CardWithDetails[];
}

export default function TeamWorkspacePanel({
  companyId,
  companyName,
  companyCards,
}: TeamWorkspacePanelProps) {
  const [callerRole, setCallerRole] = useState<TeamRole | null>('owner');
  const [members, setMembers] = useState<TeamMember[]>([]);

  const [memberEmail, setMemberEmail] = useState('');
  const [memberName, setMemberName] = useState('');
  const [memberRole, setMemberRole] = useState<TeamRole>('member');
  const [assignedCardId, setAssignedCardId] = useState<string>(companyCards[0]?.id || '');

  const [templateName, setTemplateName] = useState('قالب الفريق الموحد');
  const [surfaceTheme, setSurfaceTheme] = useState<CardSurfaceTheme>('obsidian');
  const [designLayout, setDesignLayout] = useState<CardDesignLayout>('executive');
  const [companyDisplayName, setCompanyDisplayName] = useState(companyName);
  const [defaultWebsite, setDefaultWebsite] = useState('');
  const [applyToAllCards, setApplyToAllCards] = useState(true);

  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    let active = true;
    getTeamWorkspaceAction(companyId).then((res) => {
      if (!active || !res.success) return;
      setCallerRole(res.callerRole);
      setMembers(res.members);
      if (res.template) {
        setTemplateName(res.template.template_name);
        setSurfaceTheme(res.template.surface_theme);
        setDesignLayout(res.template.design_layout);
        if (res.template.company_display_name) {
          setCompanyDisplayName(res.template.company_display_name);
        }
        if (res.template.default_website) {
          setDefaultWebsite(res.template.default_website);
        }
      }
    });
    return () => {
      active = false;
    };
  }, [companyId]);

  const analytics = aggregateTeamAnalytics(companyCards);
  const canManageMembers = canPerformTeamAction(callerRole, 'manage_members');
  const canEditTemplates = canPerformTeamAction(callerRole, 'edit_templates');

  const handleAddMember = (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    setErrMsg(null);

    startTransition(async () => {
      const res = await upsertTeamMemberAction(companyId, {
        email: memberEmail,
        name: memberName,
        role: memberRole,
        assignedCardId: assignedCardId || null,
      });

      if (!res.success || !res.member) {
        setErrMsg(res.error || 'تعذر إضافة العضو.');
        return;
      }

      setMembers((prev) => {
        const filtered = prev.filter(
          (m) => m.member_email.toLowerCase() !== res.member!.member_email.toLowerCase()
        );
        return [...filtered, res.member!];
      });
      setMemberEmail('');
      setMemberName('');
      setStatusMsg('تم حفظ العضو وصلاحياته في الفريق بنجاح.');
    });
  };

  const handleRemoveMember = (memberId: string) => {
    setStatusMsg(null);
    setErrMsg(null);

    startTransition(async () => {
      const res = await removeTeamMemberAction(companyId, memberId);
      if (!res.success) {
        setErrMsg(res.error || 'تعذر إزالة العضو.');
        return;
      }
      setMembers((prev) => prev.filter((m) => m.id !== memberId));
      setStatusMsg('تمت إزالة العضو من الفريق.');
    });
  };

  const handleSaveTemplate = (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    setErrMsg(null);

    startTransition(async () => {
      const res = await saveAndApplyTeamTemplateAction(companyId, {
        templateName,
        surfaceTheme,
        designLayout,
        companyDisplayName,
        defaultWebsite,
        applyToAllCards,
      });

      if (!res.success) {
        setErrMsg(res.error || 'تعذر حفظ القالب.');
        return;
      }

      setStatusMsg(
        applyToAllCards
          ? `تم حفظ قالب الفريق وتطبيقه على ${res.updatedCardsCount || 0} بطاقة بنجاح!`
          : 'تم حفظ قالب الفريق الموحد.'
      );
    });
  };

  return (
    <div className="flex flex-col gap-6 pt-4 border-t border-white/10">
      {/* Team Analytics Summary */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-black text-white flex items-center gap-2">
            <UsersIcon size={18} className="text-[#C8FF2E]" />
            <span>تحليلات الفريق المجمّعة</span>
          </h3>
          {callerRole && (
            <span className="px-3 py-1 rounded-full bg-[#7C3AED]/20 border border-[#7C3AED]/45 text-[11px] font-bold text-[#C8FF2E]">
              دورك: {getTeamRoleLabelAr(callerRole)}
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-3.5 rounded-2xl bg-white/[0.04] border border-white/10">
            <div className="text-[11px] text-[#9A9AB0]">كروت الفريق</div>
            <div className="text-xl font-black font-mono text-white mt-0.5">
              {analytics.totalMembersCards}
            </div>
          </div>
          <div className="p-3.5 rounded-2xl bg-white/[0.04] border border-white/10">
            <div className="text-[11px] text-[#9A9AB0]">إجمالي الزيارات</div>
            <div className="text-xl font-black font-mono text-white mt-0.5">
              {analytics.totalScans}
            </div>
          </div>
          <div className="p-3.5 rounded-2xl bg-white/[0.04] border border-white/10">
            <div className="text-[11px] text-[#9A9AB0]">NFC / QR</div>
            <div className="text-sm font-black font-mono text-[#C8FF2E] mt-1">
              {analytics.totalNfcTaps} / {analytics.totalQrScans}
            </div>
          </div>
          <div className="p-3.5 rounded-2xl bg-white/[0.04] border border-white/10">
            <div className="text-[11px] text-[#9A9AB0]">العملاء ({analytics.conversionRate}%)</div>
            <div className="text-xl font-black font-mono text-emerald-300 mt-0.5">
              {analytics.totalLeads}
            </div>
          </div>
        </div>
      </div>

      {/* Shared Team Template */}
      {canEditTemplates && (
        <form
          onSubmit={handleSaveTemplate}
          className="p-4 sm:p-5 rounded-2xl bg-white/[0.04] border border-white/10 flex flex-col gap-3.5"
        >
          <div>
            <h4 className="text-sm font-black text-white">قالب الهوية الموحّد لأعضاء الفريق</h4>
            <p className="text-xs text-[#C8C8D6] mt-0.5">
              وحّد الثيم والتصميم واسم الشركة والموقع عبر كل بطاقات الموظفين بضغطة واحدة.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <input
              type="text"
              value={companyDisplayName}
              onChange={(e) => setCompanyDisplayName(e.target.value)}
              placeholder="اسم الشركة الموحّد"
              className="min-h-[44px] px-3.5 text-xs kuwi-input"
            />
            <input
              type="url"
              dir="ltr"
              value={defaultWebsite}
              onChange={(e) => setDefaultWebsite(e.target.value)}
              placeholder="https://company.com"
              className="min-h-[44px] px-3.5 text-xs font-mono text-left kuwi-input"
            />
            <select
              value={surfaceTheme}
              onChange={(e) => setSurfaceTheme(e.target.value as CardSurfaceTheme)}
              aria-label="ثيم الفريق"
              className="min-h-[44px] px-3 text-xs kuwi-input"
            >
              <option value="obsidian" className="bg-[#13131A]">أوبسيديان</option>
              <option value="titanium" className="bg-[#13131A]">تيتانيوم</option>
              <option value="pearl" className="bg-[#13131A]">لؤلؤي فاتح</option>
              <option value="emerald" className="bg-[#13131A]">زمردي</option>
              <option value="amber" className="bg-[#13131A]">ذهبي</option>
            </select>
            <select
              value={designLayout}
              onChange={(e) => setDesignLayout(e.target.value as CardDesignLayout)}
              aria-label="تخطيط بطاقة الفريق"
              className="min-h-[44px] px-3 text-xs kuwi-input"
            >
              {CARD_DESIGN_LAYOUTS.map((l) => (
                <option key={l.id} value={l.id} className="bg-[#13131A]">
                  {l.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <label className="min-h-[44px] flex items-center gap-2 text-xs text-[#C8C8D6] cursor-pointer">
              <input
                type="checkbox"
                checked={applyToAllCards}
                onChange={(e) => setApplyToAllCards(e.target.checked)}
                className="w-4 h-4 accent-[#C8FF2E]"
              />
              <span>تطبيق القالب فوراً على كل كروت الشركة الحالية</span>
            </label>

            <button
              type="submit"
              disabled={isPending}
              className="min-h-[44px] px-5 py-2 kuwi-cta-lime rounded-xl text-xs inline-flex items-center gap-1.5 cursor-pointer self-start"
            >
              <CheckIcon size={15} />
              <span>حفظ وتطبيق القالب</span>
            </button>
          </div>
        </form>
      )}

      {/* Team Members & Roles */}
      <div className="p-4 sm:p-5 rounded-2xl bg-white/[0.04] border border-white/10 flex flex-col gap-4">
        <h4 className="text-sm font-black text-white">أعضاء الفريق والصلاحيات وتعيين البطاقات</h4>

        {canManageMembers && (
          <form onSubmit={handleAddMember} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
            <input
              type="email"
              required
              dir="ltr"
              value={memberEmail}
              onChange={(e) => setMemberEmail(e.target.value)}
              placeholder="member@company.com"
              className="min-h-[44px] px-3 text-xs font-mono text-left kuwi-input"
            />
            <input
              type="text"
              value={memberName}
              onChange={(e) => setMemberName(e.target.value)}
              placeholder="اسم العضو"
              className="min-h-[44px] px-3 text-xs kuwi-input"
            />
            <select
              value={memberRole}
              onChange={(e) => setMemberRole(e.target.value as TeamRole)}
              aria-label="دور العضو"
              className="min-h-[44px] px-3 text-xs kuwi-input"
            >
              <option value="admin" className="bg-[#13131A]">مدير (Admin)</option>
              <option value="member" className="bg-[#13131A]">عضو (Member)</option>
              <option value="viewer" className="bg-[#13131A]">مشاهد (Viewer)</option>
            </select>
            <select
              value={assignedCardId}
              onChange={(e) => setAssignedCardId(e.target.value)}
              aria-label="تعيين بطاقة للعضو"
              className="min-h-[44px] px-3 text-xs kuwi-input"
            >
              <option value="" className="bg-[#13131A]">بدون بطاقة معينة</option>
              {companyCards.map((c) => (
                <option key={c.id} value={c.id} className="bg-[#13131A]">
                  {c.code} — {c.business_card?.full_name || 'غير معين'}
                </option>
              ))}
            </select>
            <button
              type="submit"
              disabled={isPending}
              className="min-h-[44px] px-4 py-2 kuwi-cta-violet rounded-xl text-xs cursor-pointer"
            >
              إضافة / تحديث
            </button>
          </form>
        )}

        {members.length === 0 ? (
          <p className="text-xs text-[#9A9AB0]">
            لم يتم إضافة أعضاء فريق إضافيين بعد. أضف إيميل أي زميل لمنحه صلاحية مدير أو عضو أو مشاهد.
          </p>
        ) : (
          <div className="flex flex-col gap-2">
            {members.map((m) => (
              <div
                key={m.id}
                className="p-3 rounded-xl bg-white/[0.03] border border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0">
                  <div className="font-bold text-white truncate">
                    {m.member_name || m.member_email}
                  </div>
                  <div className="text-[11px] font-mono text-[#9A9AB0]" dir="ltr">
                    {m.member_email}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-1 rounded-full bg-[#7C3AED]/20 text-[#C8FF2E] text-[11px] font-bold">
                    {getTeamRoleLabelAr(m.role)}
                  </span>
                  {canManageMembers && m.role !== 'owner' && (
                    <button
                      type="button"
                      onClick={() => handleRemoveMember(m.id)}
                      className="min-h-[36px] px-3 py-1 rounded-lg bg-rose-500/15 border border-rose-400/35 text-rose-200 font-bold cursor-pointer"
                    >
                      إزالة
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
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
    </div>
  );
}
