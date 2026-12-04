import Link from 'next/link';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { getServerSupabaseEnv } from '@/lib/env';
import { isSuperAdminEmail } from '@/lib/admin-auth';
import { getOrRefreshCardReviews } from '@/lib/card-reviews-service';
import { fetchChallengeBundleForCard } from '@/lib/challenge-service';
import { CHALLENGE_PLANS, COURSE_21D_LESSONS } from '@/lib/challenge-21d';
import { attachPermissionsToCards } from '@/lib/permissions-service';
import {
  formatPermissionLockNoticeAr,
  isFeatureEnabled,
} from '@/lib/feature-matrix';
import Course21DayPanel from '@/components/dashboard/Course21DayPanel';
import { Card, CardWithDetails, parseSocialLinks } from '@/types/smart-cards';

export const dynamic = 'force-dynamic';

interface CoursePageProps {
  searchParams: Promise<{ card?: string }>;
}

export default async function DashboardCoursePage({ searchParams }: CoursePageProps) {
  const env = getServerSupabaseEnv();
  if (!env.isAuthConfigured) {
    return (
      <div className="min-h-screen kuwi-ambient-bg flex items-center justify-center p-4 font-sans text-white" dir="rtl">
        <div className="max-w-md w-full kuwi-glass rounded-3xl p-8 text-center">
          <h1 className="text-xl font-black text-white mb-2">إعدادات البيئة غير مكتملة</h1>
          <p className="text-sm text-[#C8C8D6]">تأكد من ضبط مفاتيح Supabase في إعدادات السيرفر.</p>
        </div>
      </div>
    );
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || !user.email) {
    return (
      <div className="min-h-screen kuwi-ambient-bg flex items-center justify-center p-4 font-sans text-white" dir="rtl">
        <div className="max-w-md w-full kuwi-glass rounded-3xl p-8 text-center space-y-4">
          <h1 className="text-xl font-black text-white">تسجيل الدخول لكورس تحدي 21 يوم</h1>
          <p className="text-xs text-[#C8C8D6] leading-relaxed">
            سجّل الدخول بحسابك للوصول إلى الدروس اليومية، قائمة التطبيق، ومتابعة استرداد الـ 1000 ج.م.
          </p>
          <Link
            href="/auth/login?redirect=/dashboard/course"
            className="inline-flex min-h-[48px] items-center justify-center px-6 py-3 kuwi-cta-lime rounded-xl text-sm"
          >
            تسجيل الدخول الآن
          </Link>
        </div>
      </div>
    );
  }

  const isSuperAdmin = isSuperAdminEmail(user.email);
  const params = await searchParams;

  // Fetch user's cards; for Super-Admin also load sample platform review cards if they have none
  let rawCards: Card[] = [];
  try {
    const { data: ownCards } = await supabaseAdmin
      .from('cards')
      .select('*')
      .eq('owner_id', user.id)
      .order('created_at', { ascending: false })
      .limit(50);

    rawCards = ((ownCards || []) as Card[]).filter((c) => !c.deleted_at);

    if (isSuperAdmin && !rawCards.some((c) => c.product === 'review')) {
      const { data: platformReviewCards } = await supabaseAdmin
        .from('cards')
        .select('*')
        .eq('product', 'review')
        .order('created_at', { ascending: false })
        .limit(12);

      const seenIds = new Set(rawCards.map((c) => c.id));
      for (const rc of (platformReviewCards || []) as Card[]) {
        if (!rc.deleted_at && !seenIds.has(rc.id)) {
          rawCards.push(rc);
          seenIds.add(rc.id);
        }
      }
    }
  } catch (err) {
    console.error('DashboardCoursePage cards query error:', err);
  }

  // Prefer review cards first
  rawCards.sort((a, b) => {
    const aRev = a.product === 'review' ? 0 : 1;
    const bRev = b.product === 'review' ? 0 : 1;
    return aRev - bRev;
  });

  const selectedRaw =
    (params.card && rawCards.find((c) => c.id === params.card)) || rawCards[0] || null;

  let selectedWithPerms: CardWithDetails | null = null;
  let challengeBundle = null;

  if (selectedRaw) {
    const baseDetails: CardWithDetails[] = [selectedRaw];
    const withPerms = await attachPermissionsToCards({
      cards: baseDetails,
      userEmail: user.email,
    });
    selectedWithPerms = withPerms[0] || selectedRaw;

    const { data: bc } = await supabaseAdmin
      .from('business_cards')
      .select('*')
      .eq('card_id', selectedRaw.id)
      .maybeSingle();

    const socials = parseSocialLinks(bc?.social_links);
    const placeId = selectedRaw.google_place_id || socials.google_place_id || null;
    const placeName = selectedRaw.google_place_name || bc?.full_name || null;

    const reviewsBundle = await getOrRefreshCardReviews({
      cardId: selectedRaw.id,
      placeId,
      placeName,
      forceRefresh: false,
      actorUserId: user.id,
    });

    challengeBundle = await fetchChallengeBundleForCard({
      cardId: selectedRaw.id,
      cardCreatedAt: selectedRaw.created_at,
      reviewsBundle,
    });
  }

  const courseAllowed =
    isSuperAdmin ||
    !selectedWithPerms ||
    isFeatureEnabled(selectedWithPerms.effectivePermissions, 'course_21_day');

  return (
    <div className="min-h-screen kuwi-ambient-bg text-white font-sans p-4 sm:p-6 lg:p-8" dir="rtl">
      <div className="max-w-5xl mx-auto flex flex-col gap-6">
        {/* Top Navigation Shell */}
        <header className="kuwi-admin-surface p-5 sm:p-6 rounded-3xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-1.5">
              <span className="px-3 py-1 rounded-full bg-[#7C3AED] text-white text-xs font-bold">
                KUWI 21-DAY CHALLENGE
              </span>
              {isSuperAdmin && (
                <span className="px-2.5 py-1 rounded-full bg-[#C8FF2E]/15 border border-[#C8FF2E]/40 text-[#C8FF2E] text-[11px] font-bold">
                  معاينة المشرف العام
                </span>
              )}
            </div>
            <h1 className="text-xl sm:text-2xl font-black text-white">
              كورس تحدي الـ 21 يوم ومتابعة ضمان الـ 1000 ج.م
            </h1>
            <p className="text-xs text-[#C8C8D6] mt-1">
              دروس يومية عملية + دفتر تطبيق + مؤشر الاسترداد بعد 365 يوم.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Link
              href="/dashboard?view=personal"
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#1B1B26] hover:bg-[#232332] border border-white/15 text-xs font-bold text-white inline-flex items-center justify-center transition"
            >
              لوحة التحكم الشخصية
            </Link>
            {isSuperAdmin && (
              <Link
                href="/admin"
                className="min-h-[44px] px-4 py-2 kuwi-cta-lime rounded-xl text-xs inline-flex items-center justify-center"
              >
                مركز القيادة (/admin)
              </Link>
            )}
          </div>
        </header>

        {/* Card Switcher if multiple cards */}
        {rawCards.length > 1 && selectedRaw && (
          <div className="kuwi-admin-surface p-4 rounded-2xl flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-[#9A9AB0] ml-2">الكارت المعروض:</span>
            {rawCards.map((c) => {
              const active = c.id === selectedRaw.id;
              return (
                <Link
                  key={c.id}
                  href={`/dashboard/course?card=${c.id}`}
                  className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-mono font-bold border inline-flex items-center transition ${
                    active
                      ? 'bg-[#7C3AED] text-white border-[#C8FF2E]/50'
                      : 'bg-[#0B0B0F] text-[#C8C8D6] border-white/10 hover:text-white'
                  }`}
                >
                  {c.code} {c.google_place_name ? `· ${c.google_place_name}` : ''}
                </Link>
              );
            })}
          </div>
        )}

        {/* Interactive Course or Locked / Syllabus Fallback */}
        {!courseAllowed && selectedWithPerms ? (
          <div className="kuwi-admin-surface p-6 sm:p-8 rounded-3xl border border-amber-400/30 flex flex-col gap-3">
            <span className="w-fit px-3 py-1 rounded-full bg-amber-400/15 border border-amber-400/35 text-amber-300 text-xs font-bold">
              ميزة مقفولة على الباقة الحالية
            </span>
            <h2 className="text-lg font-black text-white">كورس تحدي الـ 21 يوم</h2>
            <p className="text-xs text-[#C8C8D6] leading-relaxed">
              {formatPermissionLockNoticeAr(selectedWithPerms.effectivePermissions, 'course_21_day')}
            </p>
          </div>
        ) : selectedRaw && challengeBundle ? (
          <Course21DayPanel
            key={selectedRaw.id}
            cardId={selectedRaw.id}
            cardCode={selectedRaw.code}
            initialBundle={challengeBundle}
          />
        ) : (
          /* Fallback when no cards exist yet — always renders useful, complete UI instead of blank */
          <div className="flex flex-col gap-6">
            <div className="kuwi-admin-surface p-6 rounded-3xl flex flex-col gap-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-black text-white">
                    محتوى كورس تحدي الـ 21 يوم (معاينة المنهج الكامل)
                  </h2>
                  <p className="text-xs text-[#C8C8D6] mt-1">
                    اربط كارت تقييمات جوجل بحسابك لتفعيل حفظ التقدم اليومي، سجل الصور الأسبوعي، ومؤشر الـ 1000 ج.م.
                  </p>
                </div>
                <Link
                  href={isSuperAdmin ? '/admin?tab=individuals' : '/dashboard?view=personal'}
                  className="min-h-[44px] px-5 py-2.5 kuwi-cta-lime rounded-xl text-xs inline-flex items-center justify-center shrink-0"
                >
                  {isSuperAdmin ? '+ تجهيز كارت تقييمات' : 'ربط كارت الآن'}
                </Link>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {(['plan_a', 'plan_premium'] as const).map((tier) => {
                  const spec = CHALLENGE_PLANS[tier];
                  return (
                    <div
                      key={tier}
                      className={`p-4 rounded-2xl border ${
                        tier === 'plan_premium'
                          ? 'bg-[#7C3AED]/15 border-[#C8FF2E]/40'
                          : 'bg-[#0B0B0F] border-white/10'
                      }`}
                    >
                      <div className="text-sm font-black text-white">{spec.nameAr}</div>
                      <div className="text-xs text-[#C8FF2E] font-mono mt-1">
                        شراء التاجر: {spec.traderBuyEgp} ج.م • بيع مقترح: {spec.traderSellRangeEgp}
                      </div>
                      <p className="text-xs text-[#C8C8D6] mt-2 leading-relaxed">{spec.summaryAr}</p>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="kuwi-admin-surface p-6 rounded-3xl flex flex-col gap-3">
              <h3 className="text-base font-black text-white">جدول الـ 21 درساً</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {COURSE_21D_LESSONS.map((lesson) => (
                  <div
                    key={lesson.day}
                    className="p-4 rounded-2xl bg-[#0B0B0F] border border-white/10 flex flex-col gap-1.5"
                  >
                    <span className="text-[11px] font-mono font-bold text-[#C8FF2E]">
                      اليوم {lesson.day} • {lesson.phaseAr} ({lesson.durationMin} د)
                    </span>
                    <div className="text-xs font-black text-white">{lesson.titleAr}</div>
                    <p className="text-[11px] text-[#9A9AB0] leading-relaxed">
                      {lesson.actionChecklistAr}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
