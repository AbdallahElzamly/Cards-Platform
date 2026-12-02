import { AchievementItem, CardWithDetails, parseSocialLinks } from '@/types/smart-cards';

export interface AchievementsInput {
  cards: CardWithDetails[];
  totalScans: number;
  totalLeads: number;
}

/**
 * Evaluates subtle, playful digital-card usage milestones.
 * Zero review-gating incentives; zero intrusive popups.
 */
export function evaluateAchievements(input: AchievementsInput): AchievementItem[] {
  const activeProfiles = input.cards.filter((c) => Boolean(c.business_card?.is_active)).length;
  const hasCustomQr = input.cards.some((c) => {
    const s = parseSocialLinks(c.business_card?.social_links);
    return Boolean(s.qr_config?.fgColor || s.qr_config?.frameLabel);
  });

  return [
    {
      key: 'first_profile',
      titleAr: 'أول خطوة رقمية',
      descriptionAr: 'تفعيل أول بروفايل KUWI بنجاح',
      unlocked: activeProfiles >= 1,
      progressText: `${Math.min(activeProfiles, 1)}/1`,
    },
    {
      key: 'first_10_scans',
      titleAr: 'بداية الحركة',
      descriptionAr: 'وصول البطاقة إلى 10 زيارات حقيقية',
      unlocked: input.totalScans >= 10,
      progressText: `${Math.min(input.totalScans, 10)}/10`,
    },
    {
      key: 'first_lead',
      titleAr: 'أول تواصل مسجّل',
      descriptionAr: 'استقبال أول عميل شارك بياناته معاك',
      unlocked: input.totalLeads >= 1,
      progressText: `${Math.min(input.totalLeads, 1)}/1`,
    },
    {
      key: 'multi_profile',
      titleAr: 'أكتر من واجهة',
      descriptionAr: 'إنشاء بروفايلين أو أكثر في نفس الحساب',
      unlocked: activeProfiles >= 2,
      progressText: `${Math.min(activeProfiles, 2)}/2`,
    },
    {
      key: 'custom_qr',
      titleAr: 'هوية QR مخصّصة',
      descriptionAr: 'تخصيص ألوان الـ QR بتباين واضح للكاميرا',
      unlocked: hasCustomQr,
      progressText: hasCustomQr ? 'مكتمل' : 'متاح',
    },
    {
      key: 'networker_50',
      titleAr: 'صاحب شبكة قوية',
      descriptionAr: 'تحقيق 50 زيارة عبر NFC و QR والرابط',
      unlocked: input.totalScans >= 50,
      progressText: `${Math.min(input.totalScans, 50)}/50`,
    },
  ];
}
