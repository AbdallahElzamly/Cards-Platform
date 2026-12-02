'use client';

import React, { Suspense, useCallback, useEffect, useState, useSyncExternalStore, useTransition } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  BusinessCard,
  CardDesignLayout,
  CardSurfaceTheme,
  PRIVACY_PRESET_FIELDS,
  PrivacyPreset,
  parseSocialLinks,
} from '@/types/smart-cards';
import { submitCardLeadAction } from '@/app/actions/leads';
import { updateCardPrivacyAction } from '@/app/actions/dashboard';
import { validateSafeExternalUrl } from '@/lib/url-safety';
import { buildCompactVCard } from '@/lib/vcard-compact';
import {
  REVIEW_PLATFORM_LABELS_AR,
  getActivePublicReviewLinks,
} from '@/lib/multi-reviews';
import CardPwaRegistrar from '@/components/cards/CardPwaRegistrar';
import OrderCardModal from '@/components/cards/OrderCardModal';
import OptionalLeadSaveSheet from '@/components/cards/OptionalLeadSaveSheet';
import ProfileQrCard from '@/components/cards/ProfileQrCard';
import KuwiBrandedLoader from '@/components/ui/KuwiBrandedLoader';
import { Toggle } from '@/components/ui/Toggle';
import {
  ArrowUpLeftIcon,
  CheckIcon,
  CloseIcon,
  CopyIcon,
  CreditCardIcon,
  DownloadIcon,
  EyeIcon,
  FacebookIcon,
  GitHubIcon,
  GlobeIcon,
  InstagramIcon,
  LinkedInIcon,
  MailIcon,
  MapPinIcon,
  PhoneIcon,
  QrCodeIcon,
  ShareIcon,
  StarIcon,
  TelegramIcon,
  TikTokIcon,
  UserPlusIcon,
  WalletIcon,
  WhatsAppIcon,
  XSocialIcon,
  YouTubeIcon,
} from '@/components/ui/Icons';

interface SmartBusinessCardClientProps {
  card: BusinessCard;
  cardId?: string;
  isOwner?: boolean;
  isFreeProfile?: boolean;
  isLost?: boolean;
  isActivatedJustNow?: boolean;
  leadSource?: string;
  publishedArticles?: Array<{ slug: string; title: string; excerpt: string }>;
}

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

function subscribeOnlineStatus(callback: () => void): () => void {
  window.addEventListener('online', callback);
  window.addEventListener('offline', callback);
  return () => {
    window.removeEventListener('online', callback);
    window.removeEventListener('offline', callback);
  };
}

function subscribeNoop(): () => void {
  return () => {};
}

function getWhatsAppUrl(raw: string | null | undefined): string | null {
  if (!raw) return null;
  let cleaned = raw.replace(/\D/g, '');
  if (cleaned.startsWith('00')) cleaned = cleaned.substring(2);
  if (cleaned.length === 11 && cleaned.startsWith('01')) {
    cleaned = '20' + cleaned.substring(1);
  } else if (cleaned.length === 10 && cleaned.startsWith('1')) {
    cleaned = '20' + cleaned;
  }
  if (cleaned.length < 10) return null;
  return `https://wa.me/${cleaned}`;
}

const THEME_PALETTES: Record<
  CardSurfaceTheme,
  {
    pageBg: string;
    cardBg: string;
    cardBorder: string;
    tileBg: string;
    tileHover: string;
    tileBorder: string;
    textPrimary: string;
    textSecondary: string;
    textMuted: string;
    primaryBtnBg: string;
    primaryBtnText: string;
    badgeBg: string;
    badgeText: string;
    inputBg: string;
  }
> = {
  obsidian: {
    pageBg: 'kuwi-ambient-bg',
    cardBg: 'bg-[#12121A]/90 backdrop-blur-2xl',
    cardBorder: 'border-white/12',
    tileBg: 'bg-white/[0.05]',
    tileHover: 'hover:bg-white/[0.09] hover:border-[#7C3AED]/50',
    tileBorder: 'border-white/10',
    textPrimary: 'text-white',
    textSecondary: 'text-[#C8C8D6]',
    textMuted: 'text-[#9A9AB0]',
    primaryBtnBg: 'kuwi-cta-lime',
    primaryBtnText: 'text-[#0B0B0F]',
    badgeBg: 'bg-[#7C3AED]/20 border-[#7C3AED]/45',
    badgeText: 'text-[#C8FF2E]',
    inputBg: 'kuwi-input',
  },
  titanium: {
    pageBg: 'bg-[#0B0B0F]',
    cardBg: 'bg-[#171922]/92 backdrop-blur-2xl',
    cardBorder: 'border-white/15',
    tileBg: 'bg-white/[0.06]',
    tileHover: 'hover:bg-white/[0.11]',
    tileBorder: 'border-white/12',
    textPrimary: 'text-white',
    textSecondary: 'text-[#C8C8D6]',
    textMuted: 'text-[#9A9AB0]',
    primaryBtnBg: 'bg-white hover:bg-neutral-200',
    primaryBtnText: 'text-[#0B0B0F]',
    badgeBg: 'bg-white/10 border-white/15',
    badgeText: 'text-[#C8C8D6]',
    inputBg: 'kuwi-input',
  },
  pearl: {
    pageBg: 'bg-[#EEF0F6]',
    cardBg: 'bg-white/95 backdrop-blur-xl',
    cardBorder: 'border-neutral-200',
    tileBg: 'bg-[#F7F8FB]',
    tileHover: 'hover:bg-neutral-100',
    tileBorder: 'border-neutral-200',
    textPrimary: 'text-[#0B0B0F]',
    textSecondary: 'text-neutral-700',
    textMuted: 'text-neutral-600',
    primaryBtnBg: 'kuwi-cta-violet',
    primaryBtnText: 'text-white',
    badgeBg: 'bg-neutral-100 border-neutral-200',
    badgeText: 'text-neutral-800',
    inputBg: 'bg-white border-neutral-300 text-[#0B0B0F] placeholder:text-neutral-500 rounded-2xl',
  },
  emerald: {
    pageBg: 'bg-[#0B0B0F]',
    cardBg: 'bg-[#0E1915]/92 backdrop-blur-2xl',
    cardBorder: 'border-emerald-400/25',
    tileBg: 'bg-emerald-950/45',
    tileHover: 'hover:bg-emerald-950/75',
    tileBorder: 'border-emerald-400/20',
    textPrimary: 'text-white',
    textSecondary: 'text-emerald-100',
    textMuted: 'text-emerald-300',
    primaryBtnBg: 'bg-emerald-400 hover:bg-emerald-300',
    primaryBtnText: 'text-[#0B0B0F]',
    badgeBg: 'bg-emerald-500/15 border-emerald-400/35',
    badgeText: 'text-emerald-300',
    inputBg: 'kuwi-input',
  },
  amber: {
    pageBg: 'bg-[#0B0B0F]',
    cardBg: 'bg-[#18140C]/92 backdrop-blur-2xl',
    cardBorder: 'border-amber-400/25',
    tileBg: 'bg-amber-950/35',
    tileHover: 'hover:bg-amber-950/60',
    tileBorder: 'border-amber-400/20',
    textPrimary: 'text-white',
    textSecondary: 'text-amber-100',
    textMuted: 'text-amber-300',
    primaryBtnBg: 'bg-amber-400 hover:bg-amber-300',
    primaryBtnText: 'text-[#0B0B0F]',
    badgeBg: 'bg-amber-500/15 border-amber-400/35',
    badgeText: 'text-amber-300',
    inputBg: 'kuwi-input',
  },
};

const QUICK_PRIVACY_TOGGLES: Array<{ key: string; label: string }> = [
  { key: 'phone', label: 'الموبايل' },
  { key: 'whatsapp', label: 'واتساب' },
  { key: 'email', label: 'الإيميل' },
  { key: 'linkedin', label: 'LinkedIn' },
  { key: 'instagram', label: 'Instagram' },
  { key: 'facebook', label: 'Facebook' },
  { key: 'vodafone_cash', label: 'فودافون كاش' },
  { key: 'instapay', label: 'InstaPay' },
];

function getQuickPrivacyIcon(key: string) {
  switch (key) {
    case 'phone':
      return <PhoneIcon size={15} />;
    case 'whatsapp':
      return <WhatsAppIcon size={15} />;
    case 'email':
      return <MailIcon size={15} />;
    case 'linkedin':
      return <LinkedInIcon size={15} />;
    case 'instagram':
      return <InstagramIcon size={15} />;
    case 'facebook':
      return <FacebookIcon size={15} />;
    case 'vodafone_cash':
      return <WalletIcon size={15} />;
    default:
      return <CreditCardIcon size={15} />;
  }
}

function SmartBusinessCardInner({
  card,
  cardId,
  isOwner = false,
  isFreeProfile = false,
  isLost: isLostProp = false,
  isActivatedJustNow = false,
  leadSource = 'direct',
  publishedArticles = [],
}: SmartBusinessCardClientProps) {
  const searchParams = useSearchParams();
  const isLost = Boolean(isLostProp) || searchParams.get('lost') === 'true';

  const socials = parseSocialLinks(card.social_links);
  const themeKey: CardSurfaceTheme =
    socials.surface_theme && THEME_PALETTES[socials.surface_theme]
      ? socials.surface_theme
      : 'obsidian';
  const palette = THEME_PALETTES[themeKey];
  const designLayout: CardDesignLayout = socials.design_layout || 'classic';
  const isExecutiveLayout = designLayout === 'executive';
  const isSplitGlassLayout = designLayout === 'split_glass';
  const isCompactBioLayout = designLayout === 'compact_bio';
  const isCreatorGridLayout = designLayout === 'creator_grid';

  // Instant live privacy state for owner bar
  const [visibleFields, setVisibleFields] = useState<Record<string, boolean>>({
    ...PRIVACY_PRESET_FIELDS.full,
    ...(socials.visible_fields || {}),
  });
  const [privacyPreset, setPrivacyPreset] = useState<PrivacyPreset>(
    socials.privacy_preset || 'full'
  );
  const [privacyModeActive, setPrivacyModeActive] = useState<boolean>(
    Boolean(socials.privacy_mode_active)
  );
  const [privacyDrawerOpen, setPrivacyDrawerOpen] = useState(false);
  const [privacySaving, setPrivacySaving] = useState(false);

  const [visitorName, setVisitorName] = useState('');
  const [visitorPhone, setVisitorPhone] = useState('');
  const [visitorEmail, setVisitorEmail] = useState('');
  const [visitorNote, setVisitorNote] = useState('');
  const [hpField, setHpField] = useState('');
  const [leadOpen, setLeadOpen] = useState(false);
  const [leadSuccess, setLeadSuccess] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [saveContactSheetOpen, setSaveContactSheetOpen] = useState(false);
  const [orderModalOpen, setOrderModalOpen] = useState(false);
  const [imageError, setImageError] = useState(false);
  const [offlineReady, setOfflineReady] = useState(false);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [showIosInstallTip, setShowIosInstallTip] = useState(false);
  const [isPending, startTransition] = useTransition();

  const isOffline = useSyncExternalStore(
    subscribeOnlineStatus,
    () => !navigator.onLine,
    () => false
  );

  const isStandalone = useSyncExternalStore(
    subscribeNoop,
    () =>
      window.matchMedia('(display-mode: standalone)').matches ||
      Boolean((navigator as Navigator & { standalone?: boolean }).standalone),
    () => false
  );

  const isIOS = useSyncExternalStore(
    subscribeNoop,
    () => /iPad|iPhone|iPod/.test(navigator.userAgent) && !('MSStream' in window),
    () => false
  );

  useEffect(() => {
    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    const handleAppInstalled = () => {
      setInstallPrompt(null);
      setShowIosInstallTip(false);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const handleInstallApp = async () => {
    if (installPrompt) {
      await installPrompt.prompt();
      const choice = await installPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        setInstallPrompt(null);
      }
      return;
    }
    if (isIOS) {
      setShowIosInstallTip((prev) => !prev);
    }
  };

  const handleCardCached = useCallback(() => {
    setOfflineReady(true);
  }, []);

  const trackChannelEvent = (
    eventType:
      | 'call'
      | 'whatsapp'
      | 'linkedin'
      | 'instagram'
      | 'facebook'
      | 'save_contact'
      | 'email'
      | 'website'
      | 'google_review'
      | 'other'
  ) => {
    if (isOwner || !cardId || typeof navigator === 'undefined') return;
    try {
      const payload = JSON.stringify({ cardId, eventType, source: leadSource });
      if (navigator.sendBeacon) {
        navigator.sendBeacon(
          '/api/card-event',
          new Blob([payload], { type: 'application/json' })
        );
      } else {
        void fetch('/api/card-event', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: payload,
          keepalive: true,
        });
      }
    } catch {
      // Non-blocking telemetry
    }
  };

  const persistPrivacyInstant = async (
    nextFields: Record<string, boolean>,
    nextPreset: PrivacyPreset,
    nextActive: boolean
  ) => {
    if (!isOwner || !cardId) return;
    setPrivacySaving(true);
    try {
      await updateCardPrivacyAction(cardId, {
        visibleFields: nextFields,
        preset: nextPreset,
        privacyModeActive: nextActive,
      });
    } finally {
      setPrivacySaving(false);
    }
  };

  const handlePresetSwitch = (preset: PrivacyPreset) => {
    const nextFields = { ...PRIVACY_PRESET_FIELDS[preset] };
    const nextActive = preset !== 'full';
    setPrivacyPreset(preset);
    setPrivacyModeActive(nextActive);
    setVisibleFields(nextFields);
    void persistPrivacyInstant(nextFields, preset, nextActive);
  };

  const handleTogglePrivacyMaster = () => {
    if (privacyModeActive) {
      handlePresetSwitch('full');
    } else {
      handlePresetSwitch('work');
    }
  };

  const handleToggleSingleField = (key: string) => {
    const nextFields = {
      ...visibleFields,
      [key]: visibleFields[key] === false,
    };
    setVisibleFields(nextFields);
    void persistPrivacyInstant(nextFields, privacyPreset, true);
  };

  const isFieldVisible = (key: string) => visibleFields[key] !== false;

  const phone1 = card.phone && isFieldVisible('phone') ? card.phone : null;
  const phone2 = socials.phone2 && isFieldVisible('phone2') ? String(socials.phone2) : null;
  const whatsappUrl = isFieldVisible('whatsapp')
    ? getWhatsAppUrl(card.whatsapp || card.phone)
    : null;
  const emailVisible = Boolean(card.email && isFieldVisible('email'));
  const contactTileCount =
    (phone1 ? 1 : 0) + (whatsappUrl ? 1 : 0) + (phone2 ? 1 : 0) + (emailVisible ? 1 : 0);
  const emailSpansFull = emailVisible && contactTileCount % 2 === 1;

  const rawGoogleReview = card.google_review_url || socials.google_review_url;
  const safeGoogleReview = rawGoogleReview
    ? validateSafeExternalUrl(String(rawGoogleReview))
    : null;
  const googleReviewUrl =
    safeGoogleReview?.ok && isFieldVisible('google_review_url') ? safeGoogleReview.url : null;

  const profileUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/c/${card.slug}`
      : `${process.env.NEXT_PUBLIC_APP_URL || 'https://kuwi-liart.vercel.app'}/c/${card.slug}`;

  const copyValue = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const handleShare = async () => {
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: card.full_name,
          text: card.job_title ? `${card.full_name} — ${card.job_title}` : card.full_name,
          url: profileUrl,
        });
        return;
      } catch {
        // user dismissed native share sheet
      }
    }
    copyValue(profileUrl, 'share_url');
  };

  const handleLeadSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!visitorName.trim() || !visitorPhone.trim()) return;

    if (isOffline) {
      setErrorMsg(
        'أنت حالياً بدون إنترنت — يمكنك حفظ جهة الاتصال أو الاتصال مباشرة.'
      );
      return;
    }

    const formData = new FormData();
    formData.set('business_card_id', card.id);
    formData.set('visitor_name', visitorName);
    formData.set('visitor_phone', visitorPhone);
    if (visitorEmail.trim()) {
      formData.set('visitor_email', visitorEmail.trim());
    }
    formData.set('visitor_note', visitorNote);
    formData.set('source', leadSource);
    formData.set('b_check', hpField);

    startTransition(async () => {
      const res = await submitCardLeadAction(formData);
      if (!res.success) {
        setErrorMsg(res.error || 'تعذر إرسال البيانات');
      } else {
        setLeadSuccess(true);
        setVisitorName('');
        setVisitorPhone('');
        setVisitorEmail('');
        setVisitorNote('');
        setHpField('');
      }
    });
  };

  const socialItems = [
    {
      key: 'linkedin',
      eventType: 'linkedin' as const,
      label: 'لينكدإن',
      sub: 'LinkedIn',
      url: socials.linkedin,
      icon: <LinkedInIcon size={20} />,
    },
    {
      key: 'instagram',
      eventType: 'instagram' as const,
      label: 'إنستجرام',
      sub: 'Instagram',
      url: socials.instagram,
      icon: <InstagramIcon size={20} />,
    },
    {
      key: 'facebook',
      eventType: 'facebook' as const,
      label: 'فيسبوك',
      sub: 'Facebook',
      url: socials.facebook,
      icon: <FacebookIcon size={20} />,
    },
    {
      key: 'tiktok',
      eventType: 'other' as const,
      label: 'تيك توك',
      sub: 'TikTok',
      url: socials.tiktok,
      icon: <TikTokIcon size={20} />,
    },
    {
      key: 'telegram',
      eventType: 'other' as const,
      label: 'تيليجرام',
      sub: 'Telegram',
      url: socials.telegram,
      icon: <TelegramIcon size={20} />,
    },
    {
      key: 'x',
      eventType: 'other' as const,
      label: 'منصة إكس',
      sub: 'X',
      url: socials.x,
      icon: <XSocialIcon size={20} />,
    },
    {
      key: 'youtube',
      eventType: 'other' as const,
      label: 'يوتيوب',
      sub: 'YouTube',
      url: socials.youtube,
      icon: <YouTubeIcon size={20} />,
    },
    {
      key: 'github',
      eventType: 'other' as const,
      label: 'جيت هاب',
      sub: 'GitHub',
      url: socials.github,
      icon: <GitHubIcon size={20} />,
    },
    {
      key: 'website',
      eventType: 'website' as const,
      label: 'الموقع الإلكتروني',
      sub: 'Website',
      url: card.website || undefined,
      icon: <GlobeIcon size={20} />,
    },
    {
      key: 'location_url',
      eventType: 'other' as const,
      label: 'الموقع على الخريطة',
      sub: 'Google Maps',
      url: socials.location_url,
      icon: <MapPinIcon size={20} />,
    },
    {
      key: 'custom_link_url',
      eventType: 'other' as const,
      label: socials.custom_link_title || 'معرض الأعمال / السيرة الذاتية',
      sub: 'Portfolio',
      url: socials.custom_link_url,
      icon: <GlobeIcon size={20} />,
    },
  ].filter((item) => Boolean(item.url) && isFieldVisible(item.key));

  const triggerContactDownload = useCallback(() => {
    if (!isOffline) {
      const link = document.createElement('a');
      link.href = `/api/vcard/${encodeURIComponent(card.slug)}`;
      link.download = `${card.slug}.vcf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      return;
    }

    const compact = buildCompactVCard({
      fullName: card.full_name,
      phone: phone1 || (isFieldVisible('whatsapp') ? card.whatsapp : null) || phone2,
      company: card.company,
      jobTitle: card.job_title,
      email: emailVisible ? card.email : null,
      profileUrl,
    });
    const blob = new Blob([compact.vcard], { type: 'text/vcard;charset=utf-8' });
    const blobUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = blobUrl;
    link.download = `${card.slug}.vcf`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(blobUrl);
  }, [isOffline, card.slug, card.full_name, card.whatsapp, card.company, card.job_title, card.email, phone1, phone2, isFieldVisible, emailVisible, profileUrl]);

  const handleSaveContactClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    trackChannelEvent('save_contact');
    setSaveContactSheetOpen(true);
  };

  return (
    <div
      className={`min-h-screen ${palette.pageBg} flex flex-col items-center justify-start pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))] px-3 sm:p-6 font-sans antialiased gap-3`}
      dir="rtl"
    >
      <CardPwaRegistrar
        slug={card.slug}
        avatarUrl={card.avatar_url}
        onCached={handleCardCached}
      />

      {/* Activation Celebration Banner with Direct Dashboard Button (Item 12) */}
      {isActivatedJustNow && (
        <div className="w-full max-w-[430px] kuwi-glass border-[#C8FF2E]/50 rounded-3xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-loyalty-pop">
          <div>
            <div className="text-sm font-black text-[#C8FF2E]">
              🎉 بطاقتك اتفعّلت وشغالة دلوقتي!
            </div>
            <p className="text-xs text-[#C8C8D6] mt-0.5">
              تقدر تعدّل بياناتك أو تشوف إحصائياتك من لوحة التحكم.
            </p>
          </div>
          <Link
            href="/dashboard"
            className="min-h-[44px] px-4 py-2 kuwi-cta-lime rounded-xl text-xs inline-flex items-center justify-center gap-1.5 shrink-0"
          >
            <span>افتح لوحة التحكم</span>
            <ArrowUpLeftIcon size={14} />
          </Link>
        </div>
      )}

      {/* Owner-Only Instant Privacy Mode & Dashboard Floating Bar (Item 15) */}
      {isOwner && (
        <div className="w-full max-w-[430px] kuwi-glass-strong rounded-3xl p-3.5 flex flex-col gap-3 text-white">
          <div className="flex flex-col gap-2">
            <div
              onClick={handleTogglePrivacyMaster}
              className={`w-full min-h-[44px] ps-3.5 pe-1 py-1 rounded-xl text-xs font-bold flex items-center justify-between gap-2 border transition-colors duration-150 cursor-pointer select-none ${
                privacyModeActive
                  ? 'bg-white/[0.08] text-white border-[#A3E635]/40'
                  : 'bg-white/5 text-[#C8C8D6] border-white/10 hover:text-white'
              }`}
            >
              <span className="inline-flex items-center gap-2 min-w-0">
                <EyeIcon size={15} className={`shrink-0 ${privacyModeActive ? 'text-[#A3E635]' : 'text-[#9A9AB0]'}`} />
                <span id="card-owner-privacy-label" className="truncate">
                  {privacyModeActive ? 'وضع الخصوصية: مفعّل' : 'وضع الخصوصية'}
                </span>
              </span>
              <Toggle
                size="sm"
                checked={privacyModeActive}
                onChange={handleTogglePrivacyMaster}
                ariaLabelledBy="card-owner-privacy-label"
                stopPropagation
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setPrivacyDrawerOpen((v) => !v)}
                className="min-h-[44px] px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-xs font-bold text-[#C8C8D6] hover:text-white cursor-pointer"
              >
                {privacyDrawerOpen ? 'إخفاء الحقول' : 'تخصيص سريع'}
              </button>
              <Link
                href="/dashboard"
                className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#C8FF2E] text-[#0B0B0F] text-xs font-bold inline-flex items-center justify-center gap-1"
              >
                <span>لوحة التحكم</span>
              </Link>
            </div>
          </div>

          {/* Instant 1-Tap Presets Segmented Selector */}
          <div
            role="radiogroup"
            aria-label="وضع الظهور السريع"
            className="grid grid-cols-3 gap-1 p-1 rounded-2xl bg-white/[0.05] border border-white/10"
          >
            {(
              [
                { id: 'work', label: 'وضع العمل' },
                { id: 'social', label: 'وضع اجتماعي' },
                { id: 'full', label: 'إظهار الكل' },
              ] as const
            ).map((preset) => {
              const active = privacyPreset === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => handlePresetSwitch(preset.id)}
                  className={`min-h-[44px] px-2 py-2 rounded-xl text-xs font-bold transition-colors duration-150 cursor-pointer ${
                    active
                      ? 'bg-[#A3E635] text-[#0B0B0F] shadow-sm'
                      : 'bg-transparent text-[#C8C8D6] hover:text-white'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>

          {privacyDrawerOpen && (
            <div
              data-testid="card-owner-privacy-grid"
              className="pt-2.5 border-t border-white/10 grid grid-cols-2 gap-2"
            >
              {QUICK_PRIVACY_TOGGLES.map((t) => {
                const shown = visibleFields[t.key] !== false;
                const labelId = `card-owner-field-${t.key}`;
                return (
                  <div
                    key={t.key}
                    onClick={() => handleToggleSingleField(t.key)}
                    className={`min-h-[48px] ps-2.5 pe-1 py-1.5 rounded-2xl border flex items-center justify-between gap-1.5 transition-colors duration-150 cursor-pointer select-none ${
                      shown
                        ? 'bg-white/[0.06] border-[#A3E635]/35 text-white'
                        : 'bg-white/[0.02] border-white/10 text-[#9A9AB0]'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 min-w-0 flex-1">
                      <span className={`shrink-0 ${shown ? 'text-[#A3E635]' : 'text-[#717185]'}`}>
                        {getQuickPrivacyIcon(t.key)}
                      </span>
                      <span
                        id={labelId}
                        className="text-[11px] font-bold leading-tight line-clamp-2 min-w-0"
                      >
                        {t.label}
                      </span>
                    </div>
                    <Toggle
                      size="sm"
                      checked={shown}
                      onChange={() => handleToggleSingleField(t.key)}
                      ariaLabelledBy={labelId}
                      stopPropagation
                    />
                  </div>
                );
              })}
            </div>
          )}

          {privacySaving && (
            <div className="text-[11px] text-[#C8FF2E] text-center">جاري تحديث البطاقة لحظياً...</div>
          )}
        </div>
      )}

      {/* Main Card */}
      <main
        className={`w-full max-w-[430px] overflow-hidden ${palette.cardBg} border ${palette.cardBorder} rounded-3xl p-4 sm:p-6 flex flex-col gap-4 sm:gap-5 shadow-2xl`}
      >
        {isSplitGlassLayout && (
          <div className="h-3 -mx-4 sm:-mx-6 -mt-4 sm:-mt-6 bg-gradient-to-l from-[#7C3AED] via-[#A78BFA] to-[#C8FF2E]" />
        )}
        {isLost && (
          <div
            role="alert"
            className="p-4 rounded-2xl bg-amber-400 text-[#0B0B0F] border-2 border-amber-300 shadow-lg flex flex-col gap-3 text-right"
          >
            <div className="flex items-start gap-2.5">
              <span className="text-lg leading-none shrink-0" aria-hidden="true">
                ⚠️
              </span>
              <div className="min-w-0">
                <div className="text-sm font-black leading-snug">
                  تنبيه هام: هذه البطاقة مبلغ عن فقدانها
                </div>
                <p className="text-xs font-bold mt-1 leading-relaxed opacity-90">
                  إذا عثرت على هذه البطاقة، يرجى التواصل فوراً مع {card.full_name} لإعادتها.
                </p>
              </div>
            </div>
            {(phone1 || whatsappUrl) && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {phone1 && (
                  <a
                    href={`tel:${phone1}`}
                    onClick={() => trackChannelEvent('call')}
                    className="min-h-[44px] px-3 py-2 rounded-xl bg-[#0B0B0F] text-white text-xs font-bold flex items-center justify-center gap-1.5"
                  >
                    <PhoneIcon size={14} />
                    <span>اتصال بصاحب البطاقة</span>
                  </a>
                )}
                {whatsappUrl && (
                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => trackChannelEvent('whatsapp')}
                    className="min-h-[44px] px-3 py-2 rounded-xl bg-emerald-950 text-emerald-200 text-xs font-bold flex items-center justify-center gap-1.5"
                  >
                    <WhatsAppIcon size={14} />
                    <span>واتساب فوري</span>
                  </a>
                )}
              </div>
            )}
          </div>
        )}

        {/* Top Utility Bar */}
        <div className="flex items-center justify-between">
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-bold ${palette.badgeBg} ${palette.badgeText}`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                isOffline ? 'bg-amber-400' : 'bg-[#C8FF2E]'
              }`}
            />
            <span>
              {isOffline
                ? 'بدون نت'
                : isFreeProfile
                ? 'KUWI • بروفايل مجاني'
                : offlineReady
                ? 'KUWI NFC • شغال بدون نت'
                : 'KUWI NFC'}
            </span>
          </span>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setQrModalOpen(true)}
              aria-label="عرض رمز QR"
              className={`w-11 h-11 rounded-xl border ${palette.tileBorder} ${palette.tileBg} ${palette.tileHover} ${palette.textPrimary} flex items-center justify-center transition active:scale-[0.98] cursor-pointer`}
            >
              <QrCodeIcon size={18} />
            </button>
            <button
              type="button"
              onClick={handleShare}
              aria-label="مشاركة الكارت"
              className={`w-11 h-11 rounded-xl border ${palette.tileBorder} ${palette.tileBg} ${palette.tileHover} ${palette.textPrimary} flex items-center justify-center transition active:scale-[0.98] cursor-pointer`}
            >
              {copiedKey === 'share_url' ? <CheckIcon size={18} /> : <ShareIcon size={18} />}
            </button>
          </div>
        </div>

        {/* Executive Identity Header */}
        <section
          className={
            isExecutiveLayout
              ? 'flex items-center gap-4 text-right'
              : 'flex flex-col items-center text-center'
          }
        >
          <div
            className={`${
              isExecutiveLayout ? 'w-20 h-20 text-xl shrink-0' : 'w-24 h-24 text-2xl mb-4'
            } rounded-full border ${palette.cardBorder} ${palette.tileBg} overflow-hidden flex items-center justify-center font-black ${palette.textPrimary}`}
          >
            {card.avatar_url && !imageError ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={card.avatar_url}
                alt={card.full_name}
                onError={() => setImageError(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <span>{card.full_name ? card.full_name.trim().charAt(0).toUpperCase() : 'K'}</span>
            )}
          </div>

          <div className="min-w-0 flex-1">
            <h1
              className={`text-2xl font-black ${palette.textPrimary} tracking-tight`}
              style={{ textWrap: 'balance' }}
            >
              {card.full_name}
            </h1>

            {(card.job_title || card.company) && (
              <p className={`text-sm font-medium ${palette.textMuted} mt-1`}>
                {[card.job_title, card.company].filter(Boolean).join(' • ')}
              </p>
            )}

            {card.bio && isFieldVisible('bio') && !isCompactBioLayout && (
              <p
                className={`text-sm ${palette.textSecondary} mt-3 leading-relaxed max-w-[34ch]`}
                style={{ textWrap: 'pretty' }}
              >
                {card.bio}
              </p>
            )}
          </div>
        </section>

        {/* Primary Conversion Action: Save Contact (.vcf) */}
        <div className="flex flex-col gap-3">
          <a
            href={`/api/vcard/${card.slug}`}
            onClick={handleSaveContactClick}
            className={`w-full min-h-[54px] py-3.5 px-4 ${palette.primaryBtnBg} ${palette.primaryBtnText} font-bold rounded-2xl text-base flex items-center justify-center gap-2.5 transition active:scale-[0.98]`}
          >
            <DownloadIcon size={19} />
            <span>{isOffline ? 'حفظ جهة الاتصال (بدون نت)' : 'حفظ جهة الاتصال'}</span>
          </a>

          {/* Direct Call / WhatsApp / Email Tactile Grid */}
          <div className="grid grid-cols-2 gap-2.5">
            {phone1 && (
              <a
                href={`tel:${phone1}`}
                onClick={() => trackChannelEvent('call')}
                className={`min-h-[52px] p-3 rounded-2xl border ${palette.tileBorder} ${palette.tileBg} ${palette.tileHover} ${palette.textPrimary} flex items-center justify-between transition active:scale-[0.98]`}
              >
                <div className="flex flex-col text-right min-w-0">
                  <span className="text-xs font-bold">اتصال مباشر</span>
                  <span className={`text-xs font-mono truncate ${palette.textMuted}`} dir="ltr">
                    {phone1}
                  </span>
                </div>
                <PhoneIcon size={18} className={palette.textMuted} />
              </a>
            )}

            {whatsappUrl && (
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => trackChannelEvent('whatsapp')}
                className={`min-h-[52px] p-3 rounded-2xl border ${palette.tileBorder} ${palette.tileBg} ${palette.tileHover} ${palette.textPrimary} flex items-center justify-between transition active:scale-[0.98]`}
              >
                <div className="flex flex-col text-right">
                  <span className="text-xs font-bold">واتساب</span>
                  <span className={`text-xs ${palette.textMuted}`}>محادثة فورية</span>
                </div>
                <WhatsAppIcon size={18} className="text-emerald-400" />
              </a>
            )}

            {phone2 && (
              <a
                href={`tel:${phone2}`}
                onClick={() => trackChannelEvent('call')}
                className={`min-h-[52px] p-3 rounded-2xl border ${palette.tileBorder} ${palette.tileBg} ${palette.tileHover} ${palette.textPrimary} flex items-center justify-between transition active:scale-[0.98]`}
              >
                <div className="flex flex-col text-right min-w-0">
                  <span className="text-xs font-bold">الرقم الثاني</span>
                  <span className={`text-xs font-mono truncate ${palette.textMuted}`} dir="ltr">
                    {phone2}
                  </span>
                </div>
                <PhoneIcon size={18} className={palette.textMuted} />
              </a>
            )}

            {emailVisible && card.email && (
              <a
                href={`mailto:${card.email}`}
                onClick={() => trackChannelEvent('email')}
                className={`${emailSpansFull ? 'col-span-2 ' : ''}min-h-[52px] p-3 rounded-2xl border ${palette.tileBorder} ${palette.tileBg} ${palette.tileHover} ${palette.textPrimary} flex items-center justify-between gap-2 transition active:scale-[0.98]`}
              >
                <div className="flex flex-col text-right min-w-0 flex-1 overflow-hidden">
                  <span className="text-xs font-bold">الإيميل</span>
                  <span className={`text-xs font-mono truncate ${palette.textMuted}`} dir="ltr">
                    {card.email}
                  </span>
                </div>
                <MailIcon size={18} className={`${palette.textMuted} shrink-0`} />
              </a>
            )}
          </div>
        </div>

        {/* Equal-Prominence Multi-Platform Review Links (Customer Chooses Freely) */}
        {(() => {
          const activeReviews =
            socials.visible_fields?.google_review_url === false
              ? []
              : getActivePublicReviewLinks(socials.review_links, googleReviewUrl);

          if (activeReviews.length === 0) return null;

          return (
            <section className="flex flex-col gap-2" aria-label="منصات التقييم المتاحة">
              <div className="flex items-center justify-between px-1">
                <span className={`text-xs font-bold ${palette.textMuted}`}>
                  شاركنا تقييمك على المنصة اللي تفضّلها
                </span>
              </div>
              <div
                className={
                  activeReviews.length === 1
                    ? 'grid grid-cols-1 gap-2'
                    : 'grid grid-cols-2 gap-2'
                }
              >
                {activeReviews.map((rev) => {
                  const platformName =
                    rev.platform === 'other' && rev.label
                      ? rev.label
                      : REVIEW_PLATFORM_LABELS_AR[rev.platform];
                  return (
                    <a
                      key={rev.id}
                      href={rev.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() =>
                        trackChannelEvent(
                          rev.platform === 'google' ? 'google_review' : 'other'
                        )
                      }
                      className={`min-h-[54px] px-3.5 py-3 rounded-2xl border ${palette.tileBorder} ${palette.tileBg} ${palette.tileHover} ${palette.textPrimary} flex items-center justify-between gap-2 transition active:scale-[0.98]`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <StarIcon size={17} className="text-[#C8FF2E] shrink-0" />
                        <span className="text-xs font-black truncate">{platformName}</span>
                      </div>
                      <ArrowUpLeftIcon size={15} className="text-[#C8FF2E] shrink-0" />
                    </a>
                  );
                })}
              </div>
            </section>
          );
        })()}

        {/* Social & Professional Links List */}
        {socialItems.length > 0 && (
          <section className="flex flex-col gap-2">
            <h2 className={`text-xs font-bold ${palette.textMuted} px-1`}>
              الحسابات والروابط الرسمية
            </h2>
            <div className={isCreatorGridLayout ? 'grid grid-cols-2 gap-2' : 'flex flex-col gap-2'}>
              {socialItems.map((item) => (
                <a
                  key={item.key}
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => trackChannelEvent(item.eventType)}
                  className={`min-h-[52px] ${isCreatorGridLayout ? 'px-3 py-2.5' : 'px-4 py-3'} rounded-2xl border ${palette.tileBorder} ${palette.tileBg} ${palette.tileHover} ${palette.textPrimary} flex items-center justify-between transition active:scale-[0.98]`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className={palette.textSecondary}>{item.icon}</span>
                    <div className="flex flex-col text-right min-w-0">
                      <span className="text-sm font-bold truncate">{item.label}</span>
                      {!isCreatorGridLayout && (
                        <span className={`text-xs ${palette.textMuted}`}>{item.sub}</span>
                      )}
                    </div>
                  </div>
                  <ArrowUpLeftIcon size={16} className={`${palette.textMuted} shrink-0`} />
                </a>
              ))}
            </div>
          </section>
        )}

        {/* Digital Wallets & Fast Payments */}
        {((card.vodafone_cash && isFieldVisible('vodafone_cash')) ||
          (card.instapay_url && isFieldVisible('instapay'))) && (
          <section className="flex flex-col gap-2">
            <h2 className={`text-xs font-bold ${palette.textMuted} px-1`}>
              الدفع والتحويل السريع
            </h2>
            <div className="flex flex-col gap-2">
              {card.instapay_url && isFieldVisible('instapay') && (
                <a
                  href={card.instapay_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`min-h-[52px] px-4 py-3 rounded-2xl border ${palette.tileBorder} ${palette.tileBg} ${palette.tileHover} ${palette.textPrimary} flex items-center justify-between transition active:scale-[0.98]`}
                >
                  <div className="flex items-center gap-3">
                    <WalletIcon size={18} className={palette.textSecondary} />
                    <span className="text-sm font-bold">تحويل عبر InstaPay</span>
                  </div>
                  <ArrowUpLeftIcon size={16} className={palette.textMuted} />
                </a>
              )}

              {card.vodafone_cash && isFieldVisible('vodafone_cash') && (
                <button
                  type="button"
                  onClick={() => copyValue(card.vodafone_cash || '', 'vf_cash')}
                  className={`min-h-[52px] px-4 py-3 rounded-2xl border ${palette.tileBorder} ${palette.tileBg} ${palette.tileHover} ${palette.textPrimary} flex items-center justify-between transition active:scale-[0.98] cursor-pointer`}
                >
                  <div className="flex items-center gap-3">
                    <WalletIcon size={18} className={palette.textSecondary} />
                    <div className="flex flex-col text-right">
                      <span className="text-sm font-bold">محفظة فودافون كاش</span>
                      <span className={`text-xs font-mono ${palette.textMuted}`} dir="ltr">
                        {card.vodafone_cash}
                      </span>
                    </div>
                  </div>
                  <span className={`text-xs font-bold flex items-center gap-1 ${palette.textSecondary}`}>
                    {copiedKey === 'vf_cash' ? (
                      <>
                        <CheckIcon size={15} />
                        <span>تم النسخ</span>
                      </>
                    ) : (
                      <>
                        <CopyIcon size={15} />
                        <span>نسخ</span>
                      </>
                    )}
                  </span>
                </button>
              )}
            </div>
          </section>
        )}

        {/* Owner-Approved Published Profile Articles */}
        {publishedArticles.length > 0 && (
          <section className="flex flex-col gap-2">
            <h2 className={`text-xs font-bold ${palette.textMuted} px-1`}>
              مقالات ونصائح من {card.company || card.full_name}
            </h2>
            <div className="flex flex-col gap-2">
              {publishedArticles.map((art) => (
                <Link
                  key={art.slug}
                  href={`/blog/${encodeURIComponent(art.slug)}`}
                  className={`min-h-[52px] px-4 py-3 rounded-2xl border ${palette.tileBorder} ${palette.tileBg} ${palette.tileHover} ${palette.textPrimary} flex items-center justify-between gap-2 transition active:scale-[0.98]`}
                >
                  <div className="min-w-0 text-right">
                    <div className="text-xs font-black truncate">{art.title}</div>
                    <div className={`text-[11px] ${palette.textMuted} line-clamp-1`}>
                      {art.excerpt}
                    </div>
                  </div>
                  <ArrowUpLeftIcon size={15} className="text-[#C8FF2E] shrink-0" />
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* Two-Way Lead Capture */}
        <section className={`rounded-2xl border ${palette.tileBorder} ${palette.tileBg} p-4`}>
          {!leadOpen && !leadSuccess ? (
            <button
              type="button"
              onClick={() => setLeadOpen(true)}
              className={`w-full min-h-[48px] flex items-center justify-between ${palette.textPrimary} cursor-pointer`}
            >
              <div className="flex items-center gap-2.5">
                <UserPlusIcon size={18} className={palette.textMuted} />
                <div className="text-right">
                  <div className="text-sm font-bold">سيب رقمك لـ {card.full_name}</div>
                  <div className={`text-xs ${palette.textMuted}`}>
                    اكتب اسمك ورقمك عشان نتواصل معاك
                  </div>
                </div>
              </div>
              <span className={`text-xs font-bold px-3 py-1.5 rounded-xl border ${palette.cardBorder}`}>
                إرسال
              </span>
            </button>
          ) : leadSuccess ? (
            <div className="py-2 text-center">
              <p className={`text-sm font-bold ${palette.textPrimary}`}>
                تم إرسال بياناتك إلى {card.full_name} بنجاح ✓
              </p>
            </div>
          ) : (
            <form onSubmit={handleLeadSubmit} className="flex flex-col gap-3">
              <div className="flex items-center justify-between mb-1">
                <span className={`text-sm font-bold ${palette.textPrimary}`}>
                  أرسل بيانات التواصل الخاصة بك
                </span>
                <button
                  type="button"
                  onClick={() => setLeadOpen(false)}
                  aria-label="إغلاق"
                  className={`w-10 h-10 flex items-center justify-center ${palette.textMuted} cursor-pointer`}
                >
                  <CloseIcon size={16} />
                </button>
              </div>

              {errorMsg && (
                <div className="p-2.5 bg-rose-500/15 border border-rose-500/35 text-rose-200 rounded-xl text-xs text-center">
                  {errorMsg}
                </div>
              )}

              <input
                type="text"
                name="b_check"
                value={hpField}
                onChange={(e) => setHpField(e.target.value)}
                tabIndex={-1}
                autoComplete="off"
                aria-hidden="true"
                className="hidden"
              />
              <input
                type="text"
                required
                maxLength={80}
                value={visitorName}
                onChange={(e) => setVisitorName(e.target.value)}
                placeholder="اسمك الكامل"
                className={`w-full min-h-[48px] px-3.5 py-2.5 border rounded-xl text-base sm:text-sm focus:outline-none ${palette.inputBg}`}
              />
              <input
                type="tel"
                required
                maxLength={20}
                dir="ltr"
                value={visitorPhone}
                onChange={(e) => setVisitorPhone(e.target.value)}
                placeholder="رقم الموبايل (010...)"
                aria-label="رقم الموبايل"
                className={`w-full min-h-[48px] px-3.5 py-2.5 border rounded-xl text-base sm:text-sm font-mono text-left focus:outline-none ${palette.inputBg}`}
              />
              <input
                type="email"
                maxLength={120}
                dir="ltr"
                value={visitorEmail}
                onChange={(e) => setVisitorEmail(e.target.value)}
                placeholder="الإيميل (اختياري للمتابعة)"
                aria-label="البريد الإلكتروني"
                className={`w-full min-h-[48px] px-3.5 py-2.5 border rounded-xl text-base sm:text-sm font-mono text-left focus:outline-none ${palette.inputBg}`}
              />
              <input
                type="text"
                maxLength={500}
                value={visitorNote}
                onChange={(e) => setVisitorNote(e.target.value)}
                placeholder="الشركة أو ملاحظة قصيرة (اختياري)"
                className={`w-full min-h-[48px] px-3.5 py-2.5 border rounded-xl text-base sm:text-sm focus:outline-none ${palette.inputBg}`}
              />
              <p className={`text-[11px] leading-relaxed ${palette.textMuted}`}>
                بإرسال اسمك ورقم موبايلك، أنت بتوافق على مشاركتهم مع صاحب البطاقة للتواصل معاك وفقاً لـ{' '}
                <Link
                  href="/privacy"
                  className={`underline font-bold inline-flex items-center py-1 ${palette.textSecondary}`}
                >
                  سياسة الخصوصية
                </Link>
                .
              </p>
              <button
                type="submit"
                disabled={isPending}
                className={`w-full min-h-[48px] py-2.5 ${palette.primaryBtnBg} ${palette.primaryBtnText} font-bold rounded-xl text-sm transition active:scale-[0.98] cursor-pointer`}
              >
                {isPending ? 'جاري الحفظ...' : 'إرسال بياناتي الآن'}
              </button>
            </form>
          )}
        </section>

        {/* PWA Install Prompt */}
        {!isStandalone && (installPrompt || isIOS) && (
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={handleInstallApp}
              className={`w-full min-h-[46px] px-4 py-2.5 rounded-2xl border ${palette.tileBorder} ${palette.tileBg} ${palette.tileHover} ${palette.textPrimary} text-xs font-bold flex items-center justify-center gap-2 transition cursor-pointer`}
            >
              <span>حفظ البطاقة على الشاشة الرئيسية (تشتغل بدون نت)</span>
            </button>
            {showIosInstallTip && isIOS && (
              <div
                className={`p-3 rounded-2xl border ${palette.tileBorder} ${palette.tileBg} text-xs ${palette.textSecondary} leading-relaxed text-center`}
              >
                على iPhone: اضغط زر المشاركة (Share) تحت ثم اختر{' '}
                <strong className={palette.textPrimary}>Add to Home Screen</strong>.
              </div>
            )}
          </div>
        )}

        {/* Footer */}
        {isFreeProfile ? (
          <footer className="pt-2 border-t border-white/10 flex flex-col gap-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="inline-flex items-center gap-2 min-w-0">
                <span className="w-6 h-6 rounded-lg bg-[#C8FF2E] text-[#0B0B0F] font-black text-xs flex items-center justify-center shrink-0">
                  K
                </span>
                <span className={`text-xs font-bold truncate ${palette.textSecondary}`}>
                  بروفايل مجاني من KUWI
                </span>
              </div>

              <button
                type="button"
                onClick={() => setOrderModalOpen(true)}
                className="min-h-[44px] px-4 py-2 kuwi-cta-lime rounded-xl text-xs inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
              >
                <CreditCardIcon size={15} />
                <span>اطلب كارتك</span>
              </button>
            </div>

            <div className="flex items-center justify-between text-[11px]">
              <span className={palette.textMuted}>اعمل صفحتك الرقمية في دقيقة</span>
              <Link href="/free" className={`${palette.textSecondary} hover:underline font-bold py-1`}>
                اعمل بروفايلك المجاني ←
              </Link>
            </div>
          </footer>
        ) : (
          <footer className="pt-1 flex items-center justify-between text-xs">
            <span className={palette.textMuted}>مدعوم بواسطة KUWI</span>
            <Link href="/free" className={`${palette.textSecondary} hover:underline font-bold`}>
              اعمل بروفايلك المجاني
            </Link>
          </footer>
        )}
      </main>

      <OptionalLeadSaveSheet
        open={saveContactSheetOpen}
        onClose={() => setSaveContactSheetOpen(false)}
        onDownloadContact={triggerContactDownload}
        businessCardId={card.id}
        ownerName={card.full_name}
        leadSource={leadSource}
      />

      {isFreeProfile && (
        <OrderCardModal
          open={orderModalOpen}
          onClose={() => setOrderModalOpen(false)}
          sourceCardId={cardId}
          sourceSlug={card.slug}
          sourceSurface="public_profile"
          defaultName={isOwner ? card.full_name : ''}
          defaultPhone={isOwner ? card.whatsapp || card.phone || '' : ''}
          isOwner={isOwner}
        />
      )}

      {/* QR Modal */}
      {qrModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4"
          onClick={() => setQrModalOpen(false)}
        >
          <div
            className="w-full max-w-[340px] kuwi-glass-strong rounded-3xl p-6 text-center shadow-2xl text-white"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <span className="text-sm font-black text-white">امسح الرمز لفتح الكارت</span>
              <button
                type="button"
                onClick={() => setQrModalOpen(false)}
                aria-label="إغلاق"
                className="w-10 h-10 rounded-xl bg-white/10 text-white flex items-center justify-center cursor-pointer"
              >
                <CloseIcon size={16} />
              </button>
            </div>

            <div className="mb-4">
              <ProfileQrCard
                url={profileUrl}
                filenameSlug={card.slug}
                size={220}
                qrConfig={socials.qr_config}
              />
            </div>

            <p className="text-sm font-black text-white mb-1">{card.full_name}</p>
            <p className="text-xs text-[#C8C8D6] font-mono truncate mb-4" dir="ltr">
              {profileUrl}
            </p>

            <button
              type="button"
              onClick={() => copyValue(profileUrl, 'modal_url')}
              className="w-full min-h-[48px] py-2.5 kuwi-cta-lime rounded-xl text-sm flex items-center justify-center gap-2 cursor-pointer"
            >
              {copiedKey === 'modal_url' ? (
                <>
                  <CheckIcon size={16} />
                  <span>تم نسخ الرابط</span>
                </>
              ) : (
                <>
                  <CopyIcon size={16} />
                  <span>نسخ رابط الكارت</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function SmartBusinessCardClient(props: SmartBusinessCardClientProps) {
  return (
    <Suspense fallback={<KuwiBrandedLoader message="جاري تحميل البطاقة الذكية..." />}>
      <SmartBusinessCardInner {...props} />
    </Suspense>
  );
}
