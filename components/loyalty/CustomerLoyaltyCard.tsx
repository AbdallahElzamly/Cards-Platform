'use client';

import React, { useEffect, useRef, useState, useTransition } from 'react';
import {
  LoyaltyVoucher,
  PublicLoyaltyMember,
  PublicLoyaltyProgram,
} from '@/types/loyalty';
import { parseRewardTermsAndMenu } from '@/lib/loyalty-menu';
import { validateSafeExternalUrl } from '@/lib/url-safety';
import {
  lookupOrRegisterAndStamp,
  stampReturningMemberAction,
  redeemVoucherAction,
  recoverMemberCardByPhoneAction,
  switchAccountAction,
} from '@/app/actions/loyalty';
import PinBottomSheet from './PinBottomSheet';
import GoldenVoucherCard from './GoldenVoucherCard';
import MiniConfetti from './MiniConfetti';
import {
  ArrowUpLeftIcon,
  CheckIcon,
  ChevronRightIcon,
  ExternalLinkIcon,
  GiftIcon,
  LockIcon,
  PhoneIcon,
  RefreshIcon,
  SparklesIcon,
  StoreIcon,
} from '@/components/ui/Icons';

interface CustomerLoyaltyCardProps {
  slug: string;
  program: PublicLoyaltyProgram;
  initialMember: PublicLoyaltyMember | null;
  initialActiveVoucher: LoyaltyVoucher | null;
  initialCooldown: boolean;
  remainingHours: number;
  remainingMinutes: number;
  tableCode?: string;
}

const ARABIC_INDIC = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];

function normalizePinInput(raw: string): string {
  return raw
    .replace(/[٠-٩]/g, (d) => String(ARABIC_INDIC.indexOf(d)))
    .replace(/\D/g, '')
    .slice(0, 4);
}

function getArabicOrdinalVisit(n: number): string {
  const map: Record<number, string> = {
    3: 'التالتة',
    4: 'الرابعة',
    5: 'الخامسة',
    6: 'السادسة',
    7: 'السابعة',
    8: 'التامنة',
    9: 'التاسعة',
    10: 'العاشرة',
    11: 'الـ 11',
    12: 'الـ 12',
  };
  return map[n] || `رقم ${n}`;
}

export default function CustomerLoyaltyCard({
  slug,
  program,
  initialMember,
  initialActiveVoucher,
  initialCooldown,
  remainingHours,
  remainingMinutes,
  tableCode,
}: CustomerLoyaltyCardProps) {
  const [member, setMember] = useState<PublicLoyaltyMember | null>(initialMember);
  const [activeVoucher, setActiveVoucher] = useState<LoyaltyVoucher | null>(
    initialActiveVoucher
  );
  const [isCooldown, setIsCooldown] = useState<boolean>(initialCooldown);
  const [remHours, setRemHours] = useState<number>(remainingHours);
  const [remMins, setRemMins] = useState<number>(remainingMinutes);

  // Entry mode: ONLY new-customer flow shown first; returning recovery is a subtle link
  const [entryMode, setEntryMode] = useState<'new' | 'recover'>('new');
  const [firstName, setFirstName] = useState('');
  const [phone, setPhone] = useState('');
  const [firstVisitPin, setFirstVisitPin] = useState('');
  const [consentAccepted, setConsentAccepted] = useState(true);
  const [formError, setFormError] = useState<string | null>(null);
  const [suggestNewTab, setSuggestNewTab] = useState(false);

  // PIN Bottom Sheet (for returning stamps & voucher redemption)
  const [pinSheetOpen, setPinSheetOpen] = useState(false);
  const [pinMode, setPinMode] = useState<'stamp' | 'redeem'>('stamp');
  const [pinError, setPinError] = useState<string | null>(null);
  const [shakeKey, setShakeKey] = useState(0);

  // Feedback, Celebration & 6-Second Menu Redirect
  const [bannerSuccess, setBannerSuccess] = useState<string | null>(null);
  const [menuCountdown, setMenuCountdown] = useState<number | null>(null);
  const [isAutoRecovering, setIsAutoRecovering] = useState(false);
  const [isPending, startTransition] = useTransition();
  const autoRecoveredRef = useRef(false);

  const storageKey = `kuwi_loyalty_member_${slug}`;
  const parsedReward = parseRewardTermsAndMenu(program.reward_terms, program.menu_url);
  const safeMenuCheck = parsedReward.menuUrl
    ? validateSafeExternalUrl(parsedReward.menuUrl)
    : null;
  const menuUrl = safeMenuCheck?.ok ? safeMenuCheck.url : '';
  const cleanRewardTerms = parsedReward.terms;

  const stampsTotal = Math.min(Math.max(program.stamps_required || 6, 3), 12);
  const currentStamps = member?.current_stamps || 0;
  const remainingVisits = Math.max(0, stampsTotal - currentStamps);
  const isNearGoal = currentStamps >= Math.max(2, stampsTotal - 2) && currentStamps < stampsTotal;

  const headlineCopy = `اجمع ${stampsTotal - 1} زيارات.. وزيارتك ${getArabicOrdinalVisit(stampsTotal)} هدية مجانية`;

  // Save remembered phone in localStorage when authenticated
  const rememberPhoneOnDevice = (rawPhone: string, name?: string) => {
    try {
      if (typeof window === 'undefined' || !rawPhone.trim()) return;
      window.localStorage.setItem(
        storageKey,
        JSON.stringify({ phone: rawPhone.trim(), firstName: name || '' })
      );
    } catch {
      // Ignore storage quota errors
    }
  };

  // On mount: if cookie didn't load a member, check localStorage so returning visitors aren't asked for their phone again
  useEffect(() => {
    if (member || autoRecoveredRef.current || typeof window === 'undefined') return;
    autoRecoveredRef.current = true;
    try {
      const saved = window.localStorage.getItem(storageKey);
      if (!saved) return;
      const parsed = JSON.parse(saved) as { phone?: string };
      if (!parsed?.phone) return;
      window.setTimeout(() => {
        setIsAutoRecovering(true);
        void recoverMemberCardByPhoneAction(slug, parsed.phone!)
          .then((res) => {
            if (res.success && res.member) {
              setMember(res.member);
              setActiveVoucher(res.activeVoucher || null);
              setIsCooldown(res.status === 'cooldown');
              setRemHours(res.remainingHours || 0);
              setRemMins(res.remainingMinutes || 0);
            }
          })
          .finally(() => setIsAutoRecovering(false));
      }, 0);
    } catch {
      // ignore malformed localStorage
    }
  }, [member, slug, storageKey]);

  // 6-Second Automatic Countdown Redirect to Restaurant Menu after stamping
  useEffect(() => {
    if (!menuUrl || menuCountdown === null) return;
    if (menuCountdown <= 0) {
      window.location.assign(menuUrl);
      return;
    }
    const timer = window.setTimeout(() => {
      setMenuCountdown((prev) => (prev !== null ? prev - 1 : null));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [menuCountdown, menuUrl]);

  const isCelebrationActive = Boolean(member && (remainingVisits > 0 || activeVoucher));

  // Step 1 (New Customer): Phone + MANDATORY Cashier 4-Digit Code right on the first screen
  const handleNewCustomerStamp = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSuggestNewTab(false);
    setBannerSuccess(null);

    if (!phone.trim()) {
      setFormError('اكتب رقم موبايلك الأول عشان نحفظ أختامك.');
      return;
    }
    if (!consentAccepted) {
      setFormError('وافق على حفظ رقمك عشان نسجّل أختامك.');
      return;
    }
    const cleanPin = normalizePinInput(firstVisitPin);
    if (cleanPin.length !== 4) {
      setFormError('لازم تكتب كود الكاشير اليومي (4 أرقام) — رقم الموبايل لوحده ما بيضيفش ختم.');
      return;
    }

    startTransition(async () => {
      const res = await lookupOrRegisterAndStamp(
        slug,
        firstName,
        phone,
        cleanPin,
        tableCode,
        consentAccepted
      );

      if (!res.success || !res.member) {
        setFormError(res.error || 'تعذر تسجيل الختم، راجع كود الكاشير وجرب تاني.');
        setShakeKey((k) => k + 1);
        return;
      }

      rememberPhoneOnDevice(phone, res.member.first_name);
      setMember(res.member);
      setActiveVoucher(res.activeVoucher || null);
      setFirstVisitPin('');

      if (res.status === 'cooldown') {
        setIsCooldown(true);
        setRemHours(res.remainingHours || 0);
        setRemMins(res.remainingMinutes || 0);
      } else if (res.status === 'voucher_unlocked' || res.status === 'active_voucher') {
        setIsCooldown(false);
        setBannerSuccess(`مبروك! وصلت للزيارة ${getArabicOrdinalVisit(stampsTotal)} وهديتك جاهزة 🎉`);
        if (menuUrl) setMenuCountdown(6);
      } else {
        setIsCooldown(false);
        setBannerSuccess('اتسجلت زيارتك واتضاف ختم النهاردة بنجاح! 🎉');
        if (menuUrl) setMenuCountdown(6);
      }
    });
  };

  // Recover returning customer card by phone ONLY (no stamp without Cashier PIN)
  const handleRecoverCard = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSuggestNewTab(false);
    setBannerSuccess(null);

    if (!phone.trim()) {
      setFormError('اكتب رقم موبايلك اللي سجّلت بيه قبل كده.');
      return;
    }

    startTransition(async () => {
      const res = await recoverMemberCardByPhoneAction(slug, phone);
      if (!res.success || !res.member) {
        setFormError(res.error || 'مالقيناش بطاقة مسجلة بالرقم ده.');
        if (res.notFoundInProgram) {
          setSuggestNewTab(true);
        }
        return;
      }

      rememberPhoneOnDevice(phone, res.member.first_name);
      setMember(res.member);
      setActiveVoucher(res.activeVoucher || null);
      setIsCooldown(res.status === 'cooldown');
      setRemHours(res.remainingHours || 0);
      setRemMins(res.remainingMinutes || 0);
      setBannerSuccess(`أهلاً بعودتك يا ${res.member.first_name}! أختامك جاهزة ✨`);
    });
  };

  // Returning member PIN bottom-sheet completion (stamp or redeem voucher)
  const handleCompletePin = (enteredPin: string) => {
    setPinError(null);

    startTransition(async () => {
      if (pinMode === 'redeem' && activeVoucher) {
        const res = await redeemVoucherAction(slug, activeVoucher.id, enteredPin, tableCode);
        if (!res.success) {
          setPinError(res.error || 'كود الكاشير غلط، جرب تاني.');
          setShakeKey((k) => k + 1);
          return;
        }

        if (res.member !== undefined) setMember(res.member);
        setActiveVoucher(null);
        setIsCooldown(res.status === 'cooldown');
        setRemHours(res.remainingHours || 0);
        setRemMins(res.remainingMinutes || 0);
        setPinSheetOpen(false);
        setBannerSuccess('تم تسليم الهدية بنجاح ✅ — بدأت دورتك الجديدة!');
        return;
      }

      const res = await stampReturningMemberAction(slug, enteredPin, tableCode);
      if (!res.success) {
        setPinError(res.error || 'كود الكاشير غلط، جرب تاني.');
        setShakeKey((k) => k + 1);
        return;
      }

      if (res.member) setMember(res.member);
      if (res.activeVoucher !== undefined) setActiveVoucher(res.activeVoucher || null);

      if (res.status === 'cooldown') {
        setIsCooldown(true);
        setRemHours(res.remainingHours || 0);
        setRemMins(res.remainingMinutes || 0);
        setBannerSuccess(null);
      } else if (res.status === 'voucher_unlocked' || res.status === 'active_voucher') {
        setIsCooldown(false);
        setBannerSuccess(`مبروك! وصلت للزيارة ${getArabicOrdinalVisit(stampsTotal)} وهديتك جاهزة 🎉`);
        if (menuUrl) setMenuCountdown(6);
      } else {
        setIsCooldown(false);
        setBannerSuccess('اتسجل ختم زيارتك النهاردة بنجاح! 🎉');
        if (menuUrl) setMenuCountdown(6);
      }

      setPinSheetOpen(false);
    });
  };

  const handleSwitchAccount = () => {
    try {
      if (typeof window !== 'undefined') {
        window.localStorage.removeItem(storageKey);
      }
    } catch {
      // ignore
    }
    startTransition(async () => {
      await switchAccountAction(slug);
      setMember(null);
      setActiveVoucher(null);
      setIsCooldown(false);
      setBannerSuccess(null);
      setFormError(null);
      setMenuCountdown(null);
      setSuggestNewTab(false);
      setFirstName('');
      setPhone('');
      setFirstVisitPin('');
      setEntryMode('new');
    });
  };

  return (
    <div
      className="min-h-screen kuwi-ambient-bg text-white flex items-start sm:items-center justify-center py-4 px-3 sm:p-6 relative font-sans"
      dir="rtl"
    >
      <MiniConfetti active={isCelebrationActive} />

      <div className="w-full max-w-[430px] kuwi-glass rounded-[2rem] overflow-hidden flex flex-col relative z-10 shadow-2xl">
        {/* Glossy Brand Header */}
        <div className="px-6 pt-7 pb-6 text-center relative overflow-hidden border-b border-white/10 bg-gradient-to-b from-[#7C3AED]/30 via-[#161326] to-[#12121A]">
          {tableCode && (
            <span className="inline-block mb-3 bg-white/10 border border-white/15 text-[#C8FF2E] text-xs font-bold px-3.5 py-1 rounded-full">
              طاولة #{tableCode}
            </span>
          )}

          {program.logo_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={program.logo_url}
              alt={program.business_name}
              className="w-16 h-16 rounded-2xl object-cover mx-auto mb-3 border border-white/25 bg-white"
            />
          ) : (
            <div className="w-14 h-14 rounded-2xl bg-[#7C3AED]/30 border border-[#C8FF2E]/40 text-[#C8FF2E] flex items-center justify-center mx-auto mb-3">
              <StoreIcon size={26} />
            </div>
          )}

          <h1 className="text-2xl font-black tracking-tight text-white mb-1.5">
            {program.business_name}
          </h1>

          {member ? (
            <div className="inline-flex items-center gap-2 bg-white/10 border border-white/15 px-3.5 py-1 rounded-full mt-1">
              <span className="w-2 h-2 rounded-full bg-[#C8FF2E]" />
              <p className="text-xs text-white font-bold">
                أهلاً {member.first_name} • الختم {currentStamps} من {stampsTotal}
              </p>
            </div>
          ) : (
            <div className="inline-flex items-center gap-1.5 mt-1 bg-[#C8FF2E]/15 border border-[#C8FF2E]/40 text-[#C8FF2E] text-xs font-bold px-4 py-1.5 rounded-full">
              <GiftIcon size={14} />
              <span>{headlineCopy}</span>
            </div>
          )}
        </div>

        {/* Main Card Body */}
        <div className="p-5 sm:p-6 flex-1 flex flex-col gap-4">
          {bannerSuccess && (
            <div className="p-4 bg-[#C8FF2E]/15 border border-[#C8FF2E]/45 text-[#C8FF2E] rounded-2xl text-xs font-bold text-center animate-loyalty-pop">
              {bannerSuccess}
            </div>
          )}

          {/* 6-Second Automatic Menu Redirect Countdown Card (Item 24) */}
          {menuUrl && menuCountdown !== null && (
            <div className="p-4 rounded-2xl bg-[#7C3AED]/20 border border-[#C8FF2E]/50 flex flex-col gap-3 animate-loyalty-pop">
              <div className="flex items-center justify-between gap-2 text-xs font-bold text-[#C8FF2E]">
                <span>جاري فتح المنيو في {menuCountdown}...</span>
                <span className="font-mono text-white">{menuCountdown} ث</span>
              </div>
              <div className="w-full h-2 rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full bg-[#C8FF2E] transition-all duration-1000"
                  style={{ width: `${Math.max(0, Math.round((menuCountdown / 6) * 100))}%` }}
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <a
                  href={menuUrl}
                  className="min-h-[46px] px-3 py-2 kuwi-cta-lime rounded-xl text-xs flex items-center justify-center gap-1.5"
                >
                  <span>روح دلوقتي</span>
                  <ExternalLinkIcon size={14} />
                </a>
                <button
                  type="button"
                  onClick={() => setMenuCountdown(null)}
                  className="min-h-[46px] px-3 py-2 kuwi-glass-interactive rounded-xl text-xs font-bold text-white cursor-pointer"
                >
                  خليك هنا
                </button>
              </div>
            </div>
          )}

          {isAutoRecovering && !member ? (
            <div className="py-10 text-center text-xs font-bold text-[#C8C8D6]">
              جاري استرجاع بطاقتك تلقائياً من جهازك...
            </div>
          ) : member ? (
            /* ================= ACTIVE MEMBER VIEW ================= */
            <div className="flex flex-col gap-4">
              {activeVoucher && activeVoucher.status === 'active' && (
                <GoldenVoucherCard
                  firstName={member.first_name}
                  voucher={activeVoucher}
                  rewardTerms={cleanRewardTerms}
                  onRequestRedeem={() => {
                    setPinMode('redeem');
                    setPinError(null);
                    setPinSheetOpen(true);
                  }}
                />
              )}

              {isCooldown && !activeVoucher && (
                <div className="bg-emerald-500/15 border border-emerald-400/35 rounded-2xl p-4 text-center">
                  <div className="text-emerald-300 font-bold text-sm mb-1">
                    زيارتك النهاردة اتسجلت بالفعل ✓
                  </div>
                  <p className="text-xs text-[#C8C8D6] leading-relaxed">
                    تقدر تختم زيارتك الجاية بعد{' '}
                    <span className="font-bold text-white">{remHours} ساعة</span> و{' '}
                    <span className="font-bold text-white">{remMins} دقيقة</span>.
                  </p>
                </div>
              )}

              {!activeVoucher && (
                <div className="rounded-2xl p-4 bg-white/[0.04] border border-white/10 text-center">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold text-[#C8C8D6]">
                      نسبة التقدم للهدية ({currentStamps}/{stampsTotal})
                    </span>
                    <span className="text-xs font-bold text-[#0B0B0F] bg-[#C8FF2E] px-2.5 py-0.5 rounded-full font-mono">
                      {Math.round((currentStamps / stampsTotal) * 100)}%
                    </span>
                  </div>

                  <p className="text-sm font-black text-white mb-3">
                    {remainingVisits === 0
                      ? 'هديتك المجانية جاهزة للاستلام الآن! 🎁'
                      : remainingVisits === 1
                      ? 'فاضلك زيارة واحدة وتاخد الهدية المجانية! 🔥'
                      : `فاضلك ${remainingVisits} زيارات وتاخد هديتك مجاناً`}
                  </p>

                  <div className="w-full h-2.5 bg-white/10 rounded-full overflow-hidden p-0.5">
                    <div
                      className="h-full rounded-full transition-all duration-700"
                      style={{
                        width: `${Math.min(100, Math.round((currentStamps / stampsTotal) * 100))}%`,
                        background: isNearGoal
                          ? 'linear-gradient(90deg, #7C3AED 0%, #C8FF2E 100%)'
                          : '#C8FF2E',
                      }}
                    />
                  </div>
                </div>
              )}

              {/* Exact stampsTotal Stamp Slots with Last Slot as Gift */}
              <div className="grid grid-cols-3 gap-2.5">
                {Array.from({ length: stampsTotal }).map((_, idx) => {
                  const num = idx + 1;
                  const filled = num <= currentStamps;
                  const isFinalGift = num === stampsTotal;

                  return (
                    <div
                      key={num}
                      className={`min-h-[92px] rounded-2xl border flex flex-col items-center justify-center p-2.5 transition select-none ${
                        filled
                          ? isFinalGift
                            ? 'bg-[#C8FF2E] border-[#C8FF2E] text-[#0B0B0F] shadow-lg'
                            : 'bg-[#7C3AED]/30 border-[#C8FF2E]/60 text-white'
                          : isFinalGift
                          ? 'bg-[#C8FF2E]/10 border-[#C8FF2E]/45 border-dashed text-[#C8FF2E]'
                          : 'bg-white/[0.03] border-white/15 border-dashed text-[#9A9AB0]'
                      }`}
                    >
                      {filled ? (
                        isFinalGift ? (
                          <GiftIcon size={26} />
                        ) : (
                          <span className="w-9 h-9 rounded-full bg-[#C8FF2E] text-[#0B0B0F] flex items-center justify-center font-black">
                            <CheckIcon size={18} />
                          </span>
                        )
                      ) : isFinalGift ? (
                        <GiftIcon size={22} />
                      ) : (
                        <span className="font-mono text-lg font-black">{num}</span>
                      )}

                      <span className="text-[11px] font-bold mt-2">
                        {isFinalGift ? 'الهدية 🎁' : `زيارة ${num}`}
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* Returning Stamp CTA */}
              {!isCooldown && !activeVoucher && (
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => {
                    setPinMode('stamp');
                    setPinError(null);
                    setPinSheetOpen(true);
                  }}
                  className="w-full min-h-[54px] py-3.5 px-6 kuwi-cta-lime rounded-2xl text-base flex items-center justify-center gap-2 cursor-pointer"
                >
                  <LockIcon size={18} />
                  <span>اختم زيارتي بكود الكاشير</span>
                </button>
              )}

              {/* Persistent Menu Button when countdown isn't active */}
              {menuUrl && menuCountdown === null && (
                <a
                  href={menuUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full min-h-[48px] py-3 px-4 kuwi-cta-violet rounded-2xl text-sm flex items-center justify-center gap-2"
                >
                  <span>تصفح المنيو واطلب دلوقتي</span>
                  <ExternalLinkIcon size={15} />
                </a>
              )}

              <div className="bg-white/[0.04] rounded-2xl p-3.5 text-center border border-white/10">
                <p className="text-xs font-bold text-white mb-0.5">
                  🎁 المكافأة: {program.reward_title}
                </p>
                <p className="text-[11px] text-[#C8C8D6] leading-relaxed">
                  بتتحسب الزيارة عند حد أدنى {program.min_bill_egp} ج.م
                  {cleanRewardTerms ? ` • ${cleanRewardTerms}` : ''}
                </p>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-white/10 text-xs text-[#9A9AB0]">
                <span>
                  آخر زيارة:{' '}
                  {member.last_visit_at
                    ? new Date(member.last_visit_at).toLocaleDateString('ar-EG', {
                        month: 'short',
                        day: 'numeric',
                      })
                    : 'اليوم'}
                </span>
                <button
                  type="button"
                  disabled={isPending}
                  onClick={handleSwitchAccount}
                  className="min-h-[40px] px-2 text-rose-300 hover:text-rose-200 font-bold cursor-pointer"
                >
                  تبديل الرقم / مش أنا؟
                </button>
              </div>
            </div>
          ) : entryMode === 'recover' ? (
            /* ================= RECOVERY FLOW (ASK ONLY FOR PHONE) ================= */
            <div className="flex flex-col gap-4">
              <div className="p-4 rounded-2xl bg-[#7C3AED]/15 border border-[#7C3AED]/40 flex items-start gap-3">
                <span className="w-9 h-9 rounded-xl bg-[#7C3AED]/30 text-[#C8FF2E] flex items-center justify-center shrink-0">
                  <RefreshIcon size={18} />
                </span>
                <div>
                  <h2 className="text-sm font-black text-white">استرجاع أختامي برقم الموبايل</h2>
                  <p className="text-xs text-[#C8C8D6] mt-0.5 leading-relaxed">
                    اكتب رقم موبايلك اللي سجّلت بيه قبل كده وهنفتحلك كل أختامك فوراً.
                  </p>
                </div>
              </div>

              {formError && (
                <div className="p-3.5 bg-rose-500/15 border border-rose-500/40 text-rose-200 rounded-2xl text-xs font-bold text-center animate-loyalty-shake">
                  <p>{formError}</p>
                  {suggestNewTab && (
                    <button
                      type="button"
                      onClick={() => {
                        setEntryMode('new');
                        setFormError(null);
                        setSuggestNewTab(false);
                      }}
                      className="mt-2.5 min-h-[40px] px-4 py-1.5 kuwi-cta-lime rounded-xl text-xs cursor-pointer"
                    >
                      سجّل كعميل جديد بهذا الرقم
                    </button>
                  )}
                </div>
              )}

              <form onSubmit={handleRecoverCard} className="flex flex-col gap-4">
                <div>
                  <label className="block text-xs font-bold text-[#C8C8D6] mb-1.5">
                    رقم موبايلك المسجل
                  </label>
                  <input
                    type="tel"
                    required
                    dir="ltr"
                    inputMode="numeric"
                    autoComplete="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="01xxxxxxxxx"
                    className="w-full min-h-[54px] px-4 py-3 text-base font-mono text-left kuwi-input"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isPending}
                  className="w-full min-h-[54px] kuwi-cta-lime rounded-2xl text-base flex items-center justify-center gap-2 cursor-pointer"
                >
                  <PhoneIcon size={18} />
                  <span>{isPending ? 'جاري البحث عن أختامك...' : 'افتح كارتي وأختامي'}</span>
                </button>
              </form>

              <button
                type="button"
                onClick={() => {
                  setEntryMode('new');
                  setFormError(null);
                  setSuggestNewTab(false);
                }}
                className="min-h-[44px] text-xs font-bold text-[#C8C8D6] hover:text-white inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <ChevronRightIcon size={15} />
                <span>رجوع للتسجيل كعميل جديد</span>
              </button>
            </div>
          ) : (
            /* ================= NEW CUSTOMER FLOW FIRST (PHONE + MANDATORY CASHIER CODE) ================= */
            <div className="flex flex-col gap-4">
              {/* Clear 1-line explanation + icon */}
              <div className="p-3.5 rounded-2xl bg-[#7C3AED]/15 border border-[#7C3AED]/40 flex items-center gap-3">
                <span className="w-9 h-9 rounded-xl bg-[#7C3AED]/30 text-[#C8FF2E] flex items-center justify-center shrink-0">
                  <SparklesIcon size={18} />
                </span>
                <div>
                  <div className="text-sm font-black text-white">أول مرة تزورنا؟</div>
                  <p className="text-xs text-[#C8C8D6]">
                    سجل رقمك وخد كود الكاشير عشان تختم أول زيارة ليك.
                  </p>
                </div>
              </div>

              {/* Exact Stamp Counter Preview (6 slots with last slot = gift) */}
              <div className="bg-white/[0.04] border border-white/10 rounded-2xl p-4">
                <div className="flex items-center justify-between gap-1.5 mb-2.5">
                  {Array.from({ length: stampsTotal }).map((_, idx) => {
                    const isGift = idx + 1 === stampsTotal;
                    return (
                      <div
                        key={idx}
                        className={`flex-1 h-11 rounded-xl border flex items-center justify-center text-xs font-black ${
                          isGift
                            ? 'bg-[#C8FF2E]/15 border-[#C8FF2E]/60 text-[#C8FF2E]'
                            : 'bg-white/[0.03] border-white/15 border-dashed text-[#C8C8D6] font-mono'
                        }`}
                      >
                        {isGift ? '🎁' : idx + 1}
                      </div>
                    );
                  })}
                </div>
                <p className="text-xs text-center text-[#C8C8D6] font-bold">
                  هديتك: <span className="text-[#C8FF2E]">{program.reward_title}</span>
                </p>
              </div>

              {formError && (
                <div className="p-3.5 bg-rose-500/15 border border-rose-500/40 text-rose-200 rounded-2xl text-xs font-bold text-center animate-loyalty-shake">
                  {formError}
                </div>
              )}

              <form onSubmit={handleNewCustomerStamp} className="flex flex-col gap-3.5">
                <div>
                  <label className="block text-xs font-bold text-[#C8C8D6] mb-1">
                    اسمك الأول (اختياري)
                  </label>
                  <input
                    type="text"
                    maxLength={30}
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    placeholder="مثال: أحمد"
                    className="w-full min-h-[48px] px-4 py-2.5 text-sm kuwi-input"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#C8C8D6] mb-1">
                    رقم موبايلك (هيتحفظ على الجهاز ومش هيتطلب تاني)
                  </label>
                  <input
                    type="tel"
                    required
                    dir="ltr"
                    inputMode="numeric"
                    autoComplete="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="01xxxxxxxxx"
                    className="w-full min-h-[52px] px-4 py-2.5 text-base font-mono text-left kuwi-input"
                  />
                </div>

                {/* Mandatory Cashier Code right in Step 1 (Item 22) */}
                <div className="p-3.5 rounded-2xl bg-[#C8FF2E]/10 border border-[#C8FF2E]/40 flex flex-col gap-2">
                  <div className="flex items-center gap-2 text-xs font-black text-[#C8FF2E]">
                    <LockIcon size={15} />
                    <span>كود الكاشير اليومي (4 أرقام — إجباري للختم)</span>
                  </div>
                  <p className="text-[11px] text-[#C8C8D6]">
                    اسأل الكاشير على الكود — رقم الموبايل لوحده ما بيضيفش ختم.
                  </p>
                  <input
                    type="tel"
                    required
                    dir="ltr"
                    inputMode="numeric"
                    maxLength={4}
                    value={firstVisitPin}
                    onChange={(e) => setFirstVisitPin(normalizePinInput(e.target.value))}
                    placeholder="••••"
                    className="w-full min-h-[52px] px-4 py-2.5 text-center font-mono text-2xl font-black tracking-[0.5em] kuwi-input"
                  />
                </div>

                <label className="flex items-start gap-2.5 bg-white/[0.03] p-3 rounded-xl border border-white/10 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={consentAccepted}
                    onChange={(e) => setConsentAccepted(e.target.checked)}
                    className="mt-0.5 w-4 h-4 accent-[#C8FF2E] cursor-pointer"
                  />
                  <span className="text-[11px] text-[#C8C8D6] leading-relaxed">
                    موافق على حفظ رقمي في {program.business_name} لحفظ أختامي والتواصل بعروض المكان.
                  </span>
                </label>

                <button
                  type="submit"
                  disabled={isPending}
                  className="w-full min-h-[54px] py-3.5 kuwi-cta-lime rounded-2xl text-base flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>{isPending ? 'جاري التحقق والختم...' : 'اختم زيارتي الأولى'}</span>
                  <ArrowUpLeftIcon size={18} />
                </button>

                <p className="text-center text-[11px] text-[#9A9AB0]">
                  بتتحسب الزيارة عند حد أدنى {program.min_bill_egp} ج.م
                </p>
              </form>

              {/* Subtle Link to Recovery Flow (Item 20) */}
              <div className="pt-2 border-t border-white/10 text-center">
                <button
                  type="button"
                  onClick={() => {
                    setEntryMode('recover');
                    setFormError(null);
                    setSuggestNewTab(false);
                  }}
                  className="min-h-[44px] px-3 py-2 text-xs font-bold text-[#A78BFA] hover:text-[#C8FF2E] inline-flex items-center justify-center gap-1.5 cursor-pointer transition"
                >
                  <RefreshIcon size={14} />
                  <span>عندي أختام قبل كده — استرجع كارتي برقمي</span>
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="py-3 bg-black/30 border-t border-white/10 text-center text-[11px] text-[#9A9AB0] font-bold">
          كارت ولاء إلكتروني سريع • مدعوم من KUWI
        </div>
      </div>

      <PinBottomSheet
        open={pinSheetOpen}
        mode={pinMode}
        primaryColor="#7C3AED"
        isSubmitting={isPending}
        errorMsg={pinError}
        shakeKey={shakeKey}
        onClose={() => setPinSheetOpen(false)}
        onCompletePin={handleCompletePin}
      />
    </div>
  );
}
