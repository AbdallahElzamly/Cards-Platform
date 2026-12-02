'use client';

import React, { useEffect, useState, useTransition } from 'react';
import { createAdditionalProfileAction, setPrimaryProfileAction } from '@/app/actions/profiles';
import { MAX_PROFILES_PER_ACCOUNT } from '@/lib/free-profile';
import { CardWithDetails, parseSocialLinks } from '@/types/smart-cards';
import { CheckIcon, CloseIcon, PlusIcon } from '@/components/ui/Icons';

interface ProfileSwitcherBarProps {
  profiles: CardWithDetails[];
  selectedCardId: string;
  isSuperAdmin?: boolean;
  onSelectProfile: (cardId: string) => void;
  onProfilesUpdated: (newSelectedCardId?: string) => void;
}

export default function ProfileSwitcherBar({
  profiles,
  selectedCardId,
  isSuperAdmin = false,
  onSelectProfile,
  onProfilesUpdated,
}: ProfileSwitcherBarProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [profileLabel, setProfileLabel] = useState('');
  const [fullName, setFullName] = useState('');
  const [company, setCompany] = useState('');
  const [phone, setPhone] = useState('');
  const [googleReviewUrl, setGoogleReviewUrl] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    if (!modalOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setModalOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [modalOpen]);

  const canCreateMore = isSuperAdmin || profiles.length < MAX_PROFILES_PER_ACCOUNT;

  const selectedProfile = profiles.find((p) => p.id === selectedCardId) || profiles[0];
  const selectedSocials = parseSocialLinks(selectedProfile?.business_card?.social_links);
  const isSelectedPrimary = Boolean(
    selectedProfile?.business_card?.is_primary || selectedSocials.is_primary
  );

  const handleSetPrimary = () => {
    if (!selectedProfile) return;
    setErrorMsg(null);
    startTransition(async () => {
      const res = await setPrimaryProfileAction(selectedProfile.id);
      if (!res.success) {
        setErrorMsg(res.error || 'تعذر تعيين البروفايل الأساسي.');
        return;
      }
      onProfilesUpdated(selectedProfile.id);
    });
  };

  const handleCreateSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMsg(null);

    startTransition(async () => {
      const res = await createAdditionalProfileAction({
        profileLabel,
        fullName,
        company,
        phone,
        googleReviewUrl,
      });

      if (!res.success || !res.cardId) {
        setErrorMsg(res.error || 'تعذر إنشاء البروفايل الجديد.');
        return;
      }

      setProfileLabel('');
      setFullName('');
      setCompany('');
      setPhone('');
      setGoogleReviewUrl('');
      setModalOpen(false);
      onProfilesUpdated(res.cardId);
    });
  };

  return (
    <>
      <section
        aria-label="التبديل السريع بين البروفايلات"
        className="kuwi-glass rounded-3xl p-3.5 sm:p-4 flex flex-col gap-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="text-xs font-black text-white">بروفايلات حسابك</span>
            <span className="px-2 py-0.5 rounded-full bg-white/5 border border-white/10 text-[11px] font-mono text-[#C8C8D6]" dir="ltr">
              {profiles.length}
              {!isSuperAdmin ? ` / ${MAX_PROFILES_PER_ACCOUNT}` : ''}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {profiles.length > 1 && selectedProfile && !isSelectedPrimary && (
              <button
                type="button"
                disabled={isPending}
                onClick={handleSetPrimary}
                className="min-h-[40px] px-3 py-1.5 rounded-xl bg-white/5 border border-white/10 hover:border-[#C8FF2E]/45 text-[11px] font-bold text-[#C8FF2E] cursor-pointer transition disabled:opacity-50"
              >
                تعيين كأساسي
              </button>
            )}

            {canCreateMore && (
              <button
                type="button"
                onClick={() => {
                  setErrorMsg(null);
                  setModalOpen(true);
                }}
                className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition"
              >
                <PlusIcon size={14} />
                <span>بروفايل جديد</span>
              </button>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {profiles.map((p) => {
            const soc = parseSocialLinks(p.business_card?.social_links);
            const label =
              p.business_card?.profile_label ||
              soc.profile_label ||
              p.business_card?.full_name ||
              p.code;
            const initial = (p.business_card?.full_name || label || 'K').trim().charAt(0).toUpperCase();
            const isPrimary = Boolean(p.business_card?.is_primary || soc.is_primary);
            const active = p.id === selectedCardId;

            return (
              <button
                key={p.id}
                type="button"
                onClick={() => onSelectProfile(p.id)}
                className={`min-h-[44px] px-3 py-2 rounded-2xl border flex items-center gap-2 shrink-0 transition cursor-pointer ${
                  active
                    ? 'bg-[#C8FF2E]/15 border-[#C8FF2E] text-white'
                    : 'bg-white/[0.04] border-white/10 text-[#C8C8D6] hover:text-white hover:border-white/25'
                }`}
              >
                <span
                  className={`w-7 h-7 rounded-xl text-xs font-black flex items-center justify-center shrink-0 ${
                    active ? 'bg-[#C8FF2E] text-[#0B0B0F]' : 'bg-[#7C3AED]/30 text-white'
                  }`}
                >
                  {initial}
                </span>
                <span className="text-xs font-bold max-w-[140px] truncate">{label}</span>
                {isPrimary && (
                  <span className="px-1.5 py-0.5 rounded-md bg-white/10 text-[10px] font-bold text-[#C8FF2E]">
                    أساسي
                  </span>
                )}
                {active && <CheckIcon size={13} className="text-[#C8FF2E] shrink-0" />}
              </button>
            );
          })}
        </div>
      </section>

      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-profile-modal-title"
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-end sm:items-center justify-center p-3 sm:p-4 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
          dir="rtl"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="w-full max-w-[440px] kuwi-glass-strong rounded-3xl p-5 sm:p-6 text-white shadow-2xl animate-loyalty-pop"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 mb-4">
              <div>
                <h2 id="add-profile-modal-title" className="text-base sm:text-lg font-black text-white">
                  إضافة بروفايل جديد لحسابك
                </h2>
                <p className="text-xs text-[#C8C8D6] mt-0.5">
                  افصل بين شغلك وحياتك الشخصية أو أنشئ بروفايل لمشروع تاني.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="إغلاق"
                className="w-11 h-11 rounded-xl bg-white/5 border border-white/10 text-[#C8C8D6] hover:text-white flex items-center justify-center shrink-0 cursor-pointer"
              >
                <CloseIcon size={18} />
              </button>
            </div>

            {errorMsg && (
              <div className="mb-3 p-3 rounded-2xl bg-rose-500/15 border border-rose-500/40 text-rose-200 text-xs font-bold text-center">
                {errorMsg}
              </div>
            )}

            <form onSubmit={handleCreateSubmit} className="flex flex-col gap-3.5">
              <div>
                <label htmlFor="new-prof-label" className="block text-xs font-medium text-[#C8C8D6] mb-1">
                  اسم التصنيف (مثال: عمل / شخصي / العيادة)
                </label>
                <input
                  id="new-prof-label"
                  type="text"
                  maxLength={30}
                  value={profileLabel}
                  onChange={(e) => setProfileLabel(e.target.value)}
                  placeholder="العمل"
                  className="w-full px-3.5 py-2.5 text-base sm:text-sm kuwi-input"
                />
              </div>

              <div>
                <label htmlFor="new-prof-name" className="block text-xs font-medium text-[#C8C8D6] mb-1">
                  الاسم اللي هيظهر على البروفايل *
                </label>
                <input
                  id="new-prof-name"
                  type="text"
                  required
                  minLength={2}
                  maxLength={80}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="مثال: د. سارة محمود"
                  className="w-full px-3.5 py-2.5 text-base sm:text-sm kuwi-input"
                />
              </div>

              <div>
                <label htmlFor="new-prof-company" className="block text-xs font-medium text-[#C8C8D6] mb-1">
                  المحل أو الشركة (اختياري)
                </label>
                <input
                  id="new-prof-company"
                  type="text"
                  maxLength={80}
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                  placeholder="اسم المكان أو الشركة"
                  className="w-full px-3.5 py-2.5 text-base sm:text-sm kuwi-input"
                />
              </div>

              <div>
                <label htmlFor="new-prof-phone" className="block text-xs font-medium text-[#C8C8D6] mb-1">
                  رقم الموبايل (اختياري)
                </label>
                <input
                  id="new-prof-phone"
                  type="tel"
                  dir="ltr"
                  inputMode="numeric"
                  maxLength={20}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="01012345678"
                  className="w-full px-3.5 py-2.5 text-base sm:text-sm font-mono text-left kuwi-input"
                />
              </div>

              <div>
                <label htmlFor="new-prof-review" className="block text-xs font-medium text-[#C8C8D6] mb-1">
                  رابط تقييمات جوجل (اختياري)
                </label>
                <input
                  id="new-prof-review"
                  type="url"
                  dir="ltr"
                  value={googleReviewUrl}
                  onChange={(e) => setGoogleReviewUrl(e.target.value)}
                  placeholder="https://g.page/r/..."
                  className="w-full px-3.5 py-2.5 text-base sm:text-sm font-mono text-left kuwi-input"
                />
              </div>

              <button
                type="submit"
                disabled={isPending}
                className="w-full min-h-[50px] py-3 px-4 kuwi-cta-lime rounded-2xl text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 mt-1"
              >
                <PlusIcon size={16} />
                <span>{isPending ? 'جاري الإنشاء...' : 'إنشاء البروفايل الآن'}</span>
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
