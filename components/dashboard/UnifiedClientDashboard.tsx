'use client';

import React, { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  CardDesignLayout,
  CardStatus,
  CardSurfaceTheme,
  CardWithDetails,
  Company,
  PRIVACY_PRESET_FIELDS,
  PrivacyPreset,
  QrCustomConfig,
  parseSocialLinks,
} from '@/types/smart-cards';
import {
  claimCardByCodeInDashboardAction,
  reassignCardCustodyAction,
  updateBusinessCardAction,
  updateCardGoogleReviewAction,
  updateCardPrivacyAction,
  updateCardStatusModeAction,
  updateReviewCardTargetUrlAction,
} from '@/app/actions/dashboard';
import { merchantSignOutAction } from '@/app/actions/auth';
import { compressAvatarImage } from '@/lib/image-compress';
import { isFreeDigitalProfile } from '@/lib/free-profile';
import { buildCompactVCard } from '@/lib/vcard-compact';
import { CARD_DESIGN_LAYOUTS } from '@/lib/qr-contrast';
import IndividualOnboardingWizard from './IndividualOnboardingWizard';
import PerCardAnalyticsPanel from './PerCardAnalyticsPanel';
import ProfileSwitcherBar from './ProfileSwitcherBar';
import QrCustomizerPanel from './QrCustomizerPanel';
import ReviewsAssistantPanel from './ReviewsAssistantPanel';
import LeadFollowupPanel from './LeadFollowupPanel';
import EmailSignatureGenerator from './EmailSignatureGenerator';
import TeamWorkspacePanel from './TeamWorkspacePanel';
import LiveCardMiniPreview, { CARD_THEME_PRESETS } from '@/components/cards/LiveCardMiniPreview';
import OrderCardModal from '@/components/cards/OrderCardModal';
import {
  ArrowUpLeftIcon,
  BuildingIcon,
  CheckIcon,
  CloseIcon,
  CopyIcon,
  CreditCardIcon,
  DownloadIcon,
  EditIcon,
  EyeIcon,
  HomeIcon,
  PhoneIcon,
  QrCodeIcon,
  ShieldIcon,
  SparklesIcon,
  StarIcon,
  UsersIcon,
  WalletIcon,
  WhatsAppIcon,
} from '@/components/ui/Icons';

interface UnifiedClientDashboardProps {
  cards: CardWithDetails[];
  companies: Company[];
  fleetCards: CardWithDetails[];
  loyaltyPrograms: Array<{ id: string; slug: string; business_name: string }>;
  userEmail: string;
  defaultDisplayName?: string;
  isSuperAdmin: boolean;
  canAccessLoyalty?: boolean;
}

type SectionKey = 'overview' | 'edit' | 'privacy' | 'share_qr' | 'leads' | 'growth' | 'companies';

const PRIVACY_FIELD_ITEMS: Array<{ key: string; label: string }> = [
  { key: 'phone', label: 'الموبايل الأساسي' },
  { key: 'phone2', label: 'الموبايل الإضافي' },
  { key: 'whatsapp', label: 'واتساب' },
  { key: 'email', label: 'الإيميل' },
  { key: 'website', label: 'الموقع' },
  { key: 'linkedin', label: 'LinkedIn' },
  { key: 'instagram', label: 'Instagram' },
  { key: 'facebook', label: 'Facebook' },
  { key: 'tiktok', label: 'TikTok' },
  { key: 'telegram', label: 'Telegram' },
  { key: 'vodafone_cash', label: 'فودافون كاش' },
  { key: 'instapay', label: 'InstaPay' },
  { key: 'google_review_url', label: 'رابط تقييم جوجل' },
  { key: 'bio', label: 'النبذة التعريفية' },
];

export default function UnifiedClientDashboard({
  cards,
  companies,
  fleetCards,
  loyaltyPrograms,
  userEmail,
  defaultDisplayName = '',
  isSuperAdmin,
  canAccessLoyalty = false,
}: UnifiedClientDashboardProps) {
  const router = useRouter();

  const hasFleetAccess = isSuperAdmin || companies.length > 0;
  const hasLoyaltyAccess =
    Boolean(canAccessLoyalty) && (isSuperAdmin || loyaltyPrograms.length > 0);
  const isZeroCardIndividual =
    cards.length === 0 && !hasFleetAccess && !hasLoyaltyAccess && !isSuperAdmin;

  const allManageableCards = Array.from(
    new Map([...cards, ...fleetCards].map((c) => [c.id, c])).values()
  );

  // Default landing is ALWAYS Overview (Item 13)
  const [activeSection, setActiveSection] = useState<SectionKey>(
    cards.length === 0 && companies.length > 0 ? 'companies' : 'overview'
  );
  const [selectedCardId, setSelectedCardId] = useState<string>(allManageableCards[0]?.id || '');

  const selectedCard =
    allManageableCards.find((c) => c.id === selectedCardId) || allManageableCards[0] || null;
  const selectedSocials = parseSocialLinks(selectedCard?.business_card?.social_links);

  // Controlled editor fields for live side-by-side preview
  const [fullName, setFullName] = useState(selectedCard?.business_card?.full_name || '');
  const [profileLabel, setProfileLabel] = useState(
    selectedCard?.business_card?.profile_label || selectedSocials.profile_label || ''
  );
  const [jobTitle, setJobTitle] = useState(selectedCard?.business_card?.job_title || '');
  const [companyField, setCompanyField] = useState(selectedCard?.business_card?.company || '');
  const [bio, setBio] = useState(selectedCard?.business_card?.bio || '');
  const [phone, setPhone] = useState(selectedCard?.business_card?.phone || '');
  const [phone2, setPhone2] = useState(selectedSocials.phone2 || '');
  const [whatsapp, setWhatsapp] = useState(selectedCard?.business_card?.whatsapp || '');
  const [email, setEmail] = useState(selectedCard?.business_card?.email || '');
  const [website, setWebsite] = useState(selectedCard?.business_card?.website || '');
  const [linkedin, setLinkedin] = useState(selectedSocials.linkedin || '');
  const [instagram, setInstagram] = useState(selectedSocials.instagram || '');
  const [facebook, setFacebook] = useState(selectedSocials.facebook || '');
  const [tiktok, setTiktok] = useState(selectedSocials.tiktok || '');
  const [telegram, setTelegram] = useState(selectedSocials.telegram || '');
  const [xHandle, setXHandle] = useState(selectedSocials.x || '');
  const [youtube, setYoutube] = useState(selectedSocials.youtube || '');
  const [locationUrl, setLocationUrl] = useState(selectedSocials.location_url || '');
  const [customLinkTitle, setCustomLinkTitle] = useState(selectedSocials.custom_link_title || '');
  const [customLinkUrl, setCustomLinkUrl] = useState(selectedSocials.custom_link_url || '');
  const [vodafoneCash, setVodafoneCash] = useState(selectedCard?.business_card?.vodafone_cash || '');
  const [instapayUrl, setInstapayUrl] = useState(selectedCard?.business_card?.instapay_url || '');
  const [googleReviewUrl, setGoogleReviewUrl] = useState(
    selectedCard?.business_card?.google_review_url || selectedSocials.google_review_url || ''
  );
  const [tapOpensGoogleReview, setTapOpensGoogleReview] = useState<boolean>(
    Boolean(selectedSocials.tap_opens_google_review)
  );

  const [avatarUrl, setAvatarUrl] = useState<string>(
    selectedCard?.business_card?.avatar_url || ''
  );
  const [surfaceTheme, setSurfaceTheme] = useState<CardSurfaceTheme>(
    selectedSocials.surface_theme || 'obsidian'
  );
  const [designLayout, setDesignLayout] = useState<CardDesignLayout>(
    selectedSocials.design_layout || 'classic'
  );
  const [qrConfig, setQrConfig] = useState<QrCustomConfig | null>(
    selectedSocials.qr_config || null
  );

  // Instant Privacy state
  const [privacyPreset, setPrivacyPreset] = useState<PrivacyPreset>(
    selectedSocials.privacy_preset || 'full'
  );
  const [privacyModeActive, setPrivacyModeActive] = useState<boolean>(
    Boolean(selectedSocials.privacy_mode_active)
  );
  const [visibleFields, setVisibleFields] = useState<Record<string, boolean>>({
    ...PRIVACY_PRESET_FIELDS.full,
    ...(selectedSocials.visible_fields || {}),
  });
  const [quickPrivacyOpen, setQuickPrivacyOpen] = useState(false);

  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [claimCodeInput, setClaimCodeInput] = useState('');
  const [selectedCompanyId, setSelectedCompanyId] = useState<string>(companies[0]?.id || '');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [cardStatus, setCardStatus] = useState<CardStatus>(selectedCard?.status || 'active');
  const [lostModeStatus, setLostModeStatus] = useState<{
    state: 'idle' | 'saving' | 'saved' | 'error';
    text?: string;
  }>({ state: 'idle' });
  const [googleReviewExpanded, setGoogleReviewExpanded] = useState<boolean>(
    Boolean(
      selectedCard?.product === 'review' ||
        (selectedCard?.business_card?.google_review_url || selectedSocials.google_review_url || '').trim()
    )
  );
  const [orderModalOpen, setOrderModalOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  if (isZeroCardIndividual) {
    return (
      <IndividualOnboardingWizard
        userEmail={userEmail}
        defaultName={defaultDisplayName}
      />
    );
  }

  const handleCardSelect = (id: string) => {
    setSelectedCardId(id);
    const found = allManageableCards.find((c) => c.id === id);
    const soc = parseSocialLinks(found?.business_card?.social_links);
    setFullName(found?.business_card?.full_name || '');
    setProfileLabel(found?.business_card?.profile_label || soc.profile_label || '');
    setJobTitle(found?.business_card?.job_title || '');
    setCompanyField(found?.business_card?.company || '');
    setBio(found?.business_card?.bio || '');
    setPhone(found?.business_card?.phone || '');
    setPhone2(soc.phone2 || '');
    setWhatsapp(found?.business_card?.whatsapp || '');
    setEmail(found?.business_card?.email || '');
    setWebsite(found?.business_card?.website || '');
    setLinkedin(soc.linkedin || '');
    setInstagram(soc.instagram || '');
    setFacebook(soc.facebook || '');
    setTiktok(soc.tiktok || '');
    setTelegram(soc.telegram || '');
    setXHandle(soc.x || '');
    setYoutube(soc.youtube || '');
    setLocationUrl(soc.location_url || '');
    setCustomLinkTitle(soc.custom_link_title || '');
    setCustomLinkUrl(soc.custom_link_url || '');
    setVodafoneCash(found?.business_card?.vodafone_cash || '');
    setInstapayUrl(found?.business_card?.instapay_url || '');
    setGoogleReviewUrl(found?.business_card?.google_review_url || soc.google_review_url || '');
    setTapOpensGoogleReview(Boolean(soc.tap_opens_google_review));
    setAvatarUrl(found?.business_card?.avatar_url || '');
    setSurfaceTheme(soc.surface_theme || 'obsidian');
    setDesignLayout(soc.design_layout || 'classic');
    setQrConfig(soc.qr_config || null);
    setPrivacyPreset(soc.privacy_preset || 'full');
    setPrivacyModeActive(Boolean(soc.privacy_mode_active));
    setVisibleFields({
      ...PRIVACY_PRESET_FIELDS.full,
      ...(soc.visible_fields || {}),
    });
    setCardStatus(found?.status || 'active');
    setLostModeStatus({ state: 'idle' });
    setGoogleReviewExpanded(
      Boolean(
        found?.product === 'review' ||
          (found?.business_card?.google_review_url || soc.google_review_url || '').trim()
      )
    );
  };

  const copyText = (val: string, key: string) => {
    navigator.clipboard.writeText(val);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const persistPrivacyInstant = (
    nextFields: Record<string, boolean>,
    nextPreset: PrivacyPreset,
    nextActive: boolean,
    bannerText?: string
  ) => {
    if (!selectedCard) return;
    setVisibleFields(nextFields);
    setPrivacyPreset(nextPreset);
    setPrivacyModeActive(nextActive);
    setErrorMsg(null);

    startTransition(async () => {
      const res = await updateCardPrivacyAction(selectedCard.id, {
        visibleFields: nextFields,
        preset: nextPreset,
        privacyModeActive: nextActive,
      });
      if (!res.success) {
        setErrorMsg(res.error || 'تعذر حفظ إعدادات الخصوصية.');
      } else if (bannerText) {
        setSuccessMsg(bannerText);
        router.refresh();
      }
    });
  };

  const handleApplyPreset = (preset: PrivacyPreset) => {
    const nextFields = { ...PRIVACY_PRESET_FIELDS[preset] };
    const nextActive = preset !== 'full';
    const label =
      preset === 'work'
        ? 'تم تفعيل وضع العمل (بيانات الشغل ولينكدإن فقط) على البطاقة فوراً.'
        : preset === 'social'
        ? 'تم تفعيل الوضع الاجتماعي على البطاقة فوراً.'
        : 'تم إظهار كل البيانات والروابط على البطاقة.';
    persistPrivacyInstant(nextFields, preset, nextActive, label);
  };

  const handleTogglePrivacyMaster = () => {
    if (privacyModeActive) {
      handleApplyPreset('full');
    } else {
      handleApplyPreset('work');
    }
  };

  const handleToggleSingleField = (key: string) => {
    const nextFields = {
      ...visibleFields,
      [key]: visibleFields[key] === false,
    };
    persistPrivacyInstant(nextFields, privacyPreset, true);
  };

  const handleImageFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 10 * 1024 * 1024) {
      setErrorMsg('حجم الصورة كبير جداً، الحد الأقصى 10 ميجابايت.');
      return;
    }

    setUploadingAvatar(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      const compressed = await compressAvatarImage(file, 512, 0.82);

      const uploadForm = new FormData();
      uploadForm.append(
        'file',
        new File([compressed.blob], `avatar-${selectedCard?.id || 'profile'}.jpg`, {
          type: compressed.contentType,
        })
      );
      if (selectedCard?.id) {
        uploadForm.append('cardId', selectedCard.id);
      }

      const resp = await fetch('/api/upload-avatar', {
        method: 'POST',
        body: uploadForm,
      });

      if (resp.ok) {
        const json = (await resp.json()) as { success?: boolean; url?: string };
        if (json.url) {
          setAvatarUrl(json.url);
          return;
        }
      }

      if (compressed.dataUrl.length <= 350_000) {
        setAvatarUrl(compressed.dataUrl);
      } else {
        setErrorMsg('تعذر رفع الصورة، جرب صورة أصغر.');
      }
    } catch {
      setErrorMsg('تعذر قراءة الصورة المختارة، جرب صورة JPG أو PNG.');
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleBusinessSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!selectedCard || uploadingAvatar) return;
    setErrorMsg(null);
    setSuccessMsg(null);

    const formData = new FormData();
    formData.set('full_name', fullName);
    formData.set('profile_label', profileLabel);
    formData.set('job_title', jobTitle);
    formData.set('company', companyField);
    formData.set('bio', bio);
    formData.set('phone', phone);
    formData.set('phone2', phone2);
    formData.set('whatsapp', whatsapp);
    formData.set('email', email);
    formData.set('website', website);
    formData.set('linkedin', linkedin);
    formData.set('instagram', instagram);
    formData.set('facebook', facebook);
    formData.set('tiktok', tiktok);
    formData.set('telegram', telegram);
    formData.set('x', xHandle);
    formData.set('youtube', youtube);
    formData.set('location_url', locationUrl);
    formData.set('custom_link_title', customLinkTitle);
    formData.set('custom_link_url', customLinkUrl);
    formData.set('vodafone_cash', vodafoneCash);
    formData.set('instapay_url', instapayUrl);
    formData.set('google_review_url', googleReviewUrl);
    formData.set('tap_opens_google_review', tapOpensGoogleReview ? 'true' : 'false');
    formData.set('avatar_url', avatarUrl);
    formData.set('surface_theme', surfaceTheme);
    formData.set('design_layout', designLayout);
    formData.set(
      'social_links_json',
      JSON.stringify({
        surface_theme: surfaceTheme,
        design_layout: designLayout,
        qr_config: qrConfig || undefined,
        visible_fields: visibleFields,
        privacy_preset: privacyPreset,
        privacy_mode_active: privacyModeActive,
      })
    );

    startTransition(async () => {
      try {
        const res = await updateBusinessCardAction(selectedCard.id, formData);
        if (!res.success) {
          setErrorMsg(res.error || 'تعذر حفظ التعديلات.');
          return;
        }
        setSuccessMsg('تم حفظ وتحديث بطاقتك بنجاح — جاري فتح البطاقة.');
        if (res.slug) {
          router.push(`/c/${encodeURIComponent(res.slug)}?activated=1`);
        } else {
          router.refresh();
        }
      } catch {
        setErrorMsg('حصلت مشكلة مؤقتة أثناء الحفظ، جرب تاني.');
      }
    });
  };

  const handleSaveGoogleReview = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCard) return;
    setErrorMsg(null);
    setSuccessMsg(null);

    startTransition(async () => {
      const res = await updateCardGoogleReviewAction(
        selectedCard.id,
        googleReviewUrl,
        tapOpensGoogleReview
      );
      if (!res.success) {
        setErrorMsg(res.error || 'تعذر حفظ رابط تقييم جوجل.');
      } else {
        setSuccessMsg('تم حفظ رابط تقييمات جوجل بنجاح.');
        router.refresh();
      }
    });
  };

  const handleClaimCard = (e: React.FormEvent) => {
    e.preventDefault();
    if (!claimCodeInput.trim() || !isSuperAdmin) return;
    setErrorMsg(null);
    setSuccessMsg(null);

    startTransition(async () => {
      const res = await claimCardByCodeInDashboardAction(claimCodeInput);
      if (!res.success) {
        setErrorMsg(res.error || 'تعذر تفعيل الكارت.');
      } else {
        setSuccessMsg(`تم ربط الكارت (${claimCodeInput.toUpperCase()}) بنجاح.`);
        setClaimCodeInput('');
        router.refresh();
      }
    });
  };

  const handleStatusChange = (status: CardStatus) => {
    if (!selectedCard) return;
    const prevStatus = cardStatus;
    setErrorMsg(null);
    setSuccessMsg(null);
    setCardStatus(status);
    setLostModeStatus({ state: 'saving', text: 'جاري حفظ حالة البطاقة...' });

    startTransition(async () => {
      try {
        const res = await updateCardStatusModeAction(selectedCard.id, status);
        if (!res.success) {
          setCardStatus(prevStatus);
          const errText = res.error || 'تعذر حفظ حالة البطاقة.';
          setLostModeStatus({ state: 'error', text: errText });
          setErrorMsg(errText);
        } else {
          const confirmedStatus = res.status || status;
          setCardStatus(confirmedStatus);
          const okText =
            confirmedStatus === 'lost'
              ? 'تم الحفظ — تنبيه الفقدان ظاهر الآن على بطاقتك العامة لأي زائر.'
              : 'تم الحفظ — البطاقة عادت للوضع النشط الطبيعي.';
          setLostModeStatus({ state: 'saved', text: okText });
          setSuccessMsg(okText);
          router.refresh();
        }
      } catch {
        setCardStatus(prevStatus);
        const netErr = 'تعذر الاتصال بالسيرفر لحفظ حالة البطاقة، حاول مجدداً.';
        setLostModeStatus({ state: 'error', text: netErr });
        setErrorMsg(netErr);
      }
    });
  };

  const handleCustodyReassign = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!selectedCard) return;
    const formData = new FormData(e.currentTarget);
    const clearLeads = formData.get('clear_leads') === 'on';

    startTransition(async () => {
      const res = await reassignCardCustodyAction(selectedCard.id, formData, clearLeads);
      if (!res.success) {
        setErrorMsg(res.error || 'تعذر تحديث عهدة الموظف.');
      } else {
        setSuccessMsg('تم تحديث بيانات الموظف وعهدة الكارت بنجاح.');
        router.refresh();
      }
    });
  };

  const handleReviewUrlSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!selectedCard) return;
    const formData = new FormData(e.currentTarget);
    const targetUrl = formData.get('target_url')?.toString() || '';

    startTransition(async () => {
      const res = await updateReviewCardTargetUrlAction(selectedCard.id, targetUrl);
      if (!res.success) {
        setErrorMsg(res.error || 'تعذر حفظ الرابط.');
      } else {
        setSuccessMsg('تم حفظ رابط التقييم بنجاح.');
        router.refresh();
      }
    });
  };

  const allCombinedLeads = allManageableCards.flatMap((c) =>
    (c.leads || []).map((l) => ({
      ...l,
      cardCode: c.code,
      ownerName: c.business_card?.full_name || c.code,
    }))
  );

  const handleExportLeads = () => {
    const headers = ['card_code', 'card_owner', 'visitor_name', 'visitor_phone', 'visitor_note', 'created_at'];
    const rows = allCombinedLeads.map((l) => [
      l.cardCode,
      l.ownerName,
      l.visitor_name,
      l.visitor_phone,
      l.visitor_note || '',
      l.created_at,
    ]);
    const csvContent =
      '\uFEFF' + [headers.join(','), ...rows.map((r) => r.map((v) => `"${v}"`).join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'kuwi-contacts.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const totalScans = allManageableCards.reduce((acc, c) => acc + (c.scan_count || 0), 0);
  const selectedCompany = companies.find((c) => c.id === selectedCompanyId) || companies[0] || null;
  const currentCompanyCards = selectedCompany
    ? fleetCards.filter((c) => c.batch_name === selectedCompany.batch_name)
    : [];

  const origin =
    typeof window !== 'undefined'
      ? window.location.origin
      : process.env.NEXT_PUBLIC_APP_URL || 'https://kuwi-liart.vercel.app';

  const cardPublicUrl = selectedCard?.business_card?.slug
    ? `${origin}/c/${selectedCard.business_card.slug}`
    : `${origin}/q/${selectedCard?.code || ''}`;

  const navItems: Array<{ id: SectionKey; label: string; shortLabel: string; icon: React.ReactNode }> = [
    {
      id: 'overview',
      label: 'نظرة عامة والإحصائيات',
      shortLabel: 'الرئيسية',
      icon: <HomeIcon size={17} />,
    },
    {
      id: 'edit',
      label: 'تعديل البطاقة',
      shortLabel: 'تعديل',
      icon: <EditIcon size={17} />,
    },
    {
      id: 'privacy',
      label: 'الخصوصية والأمان',
      shortLabel: 'الخصوصية',
      icon: <ShieldIcon size={17} />,
    },
    {
      id: 'share_qr',
      label: 'رمز الـ QR والمشاركة',
      shortLabel: 'QR',
      icon: <QrCodeIcon size={17} />,
    },
    {
      id: 'leads',
      label: `من تواصل معي (${allCombinedLeads.length})`,
      shortLabel: 'العملاء',
      icon: <UsersIcon size={17} />,
    },
    {
      id: 'growth',
      label: 'أدوات النمو والتقييمات',
      shortLabel: 'الأدوات',
      icon: <SparklesIcon size={17} />,
    },
  ];

  if (hasFleetAccess) {
    navItems.push({
      id: 'companies',
      label: `أسطول الشركة (${companies.length})`,
      shortLabel: 'الشركة',
      icon: <BuildingIcon size={17} />,
    });
  }

  const showGoogleReviewControls =
    selectedCard?.product === 'review' || Boolean(googleReviewUrl.trim());
  const activePrivacyFieldItems = PRIVACY_FIELD_ITEMS.filter(
    (item) => item.key !== 'google_review_url' || showGoogleReviewControls
  );
  const isSelectedCardFree = isFreeDigitalProfile(selectedCard, selectedSocials);

  return (
    <div
      className="min-h-screen kuwi-ambient-bg text-white font-sans antialiased pb-[calc(6.25rem+env(safe-area-inset-bottom))] lg:pb-10"
      dir="rtl"
    >
      {isSuperAdmin && (
        <div className="max-w-7xl mx-auto px-3.5 pt-4 sm:px-6 lg:px-8">
          <div className="kuwi-glass px-4 py-3 sm:px-5 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="px-2.5 py-1 rounded-full bg-[#C8FF2E]/15 border border-[#C8FF2E]/40 text-[#C8FF2E] text-[11px] font-bold">
                وضع البطاقة الشخصية للمشرف
              </span>
              <span className="text-xs text-[#C8C8D6]">
                العودة لمركز التحكم الشامل لإدارة كل الأنظمة.
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href="/admin"
                className="min-h-[44px] px-4 py-2 kuwi-cta-lime rounded-xl text-xs inline-flex items-center gap-1.5"
              >
                <span>مركز التحكم الشامل (Admin)</span>
                <ArrowUpLeftIcon size={14} />
              </Link>
            </div>
          </div>
        </div>
      )}

      <div className="max-w-7xl mx-auto p-3.5 sm:p-6 lg:p-8 flex flex-col lg:flex-row gap-6">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:block w-68 shrink-0">
          <div className="kuwi-glass rounded-3xl p-5 flex flex-col justify-between gap-6 sticky top-6">
            <div className="flex flex-col gap-5">
              <div className="flex items-center gap-2.5">
                <span className="w-10 h-10 rounded-xl bg-[#C8FF2E] text-[#0B0B0F] font-black text-base flex items-center justify-center">
                  K
                </span>
                <div className="min-w-0">
                  <div className="text-sm font-black text-white truncate">
                    {selectedCard?.business_card?.full_name || 'بطاقتي الذكية'}
                  </div>
                  <div className="text-xs text-[#9A9AB0] font-mono truncate" dir="ltr">
                    {userEmail}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 p-3 rounded-2xl bg-white/[0.04] border border-white/10 text-center">
                <div>
                  <div className="text-lg font-black font-mono text-white">{totalScans}</div>
                  <div className="text-[11px] text-[#C8C8D6]">زيارة حقيقية</div>
                </div>
                <div className="border-r border-white/10">
                  <div className="text-lg font-black font-mono text-[#C8FF2E]">
                    {allCombinedLeads.length}
                  </div>
                  <div className="text-[11px] text-[#C8C8D6]">تواصل معك</div>
                </div>
              </div>

              <nav className="flex flex-col gap-1.5" aria-label="أقسام اللوحة">
                {navItems.map((item) => {
                  const active = activeSection === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setActiveSection(item.id)}
                      className={`min-h-[46px] px-3.5 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2.5 transition cursor-pointer ${
                        active
                          ? 'bg-[#7C3AED] text-white border border-[#C8FF2E]/45 shadow-md'
                          : 'text-[#C8C8D6] hover:bg-white/5 hover:text-white'
                      }`}
                    >
                      {item.icon}
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </nav>
            </div>

            <div className="flex flex-col gap-2 pt-4 border-t border-white/10">
              {hasLoyaltyAccess && (
                <Link
                  href={
                    loyaltyPrograms.length === 1
                      ? `/dashboard/loyalty/${encodeURIComponent(loyaltyPrograms[0].slug)}`
                      : loyaltyPrograms.length > 1
                      ? '/dashboard/loyalty'
                      : '/admin?tab=loyalty'
                  }
                  className="min-h-[44px] px-3.5 py-2 kuwi-glass-interactive rounded-xl text-xs font-bold text-[#C8FF2E] flex items-center justify-between"
                >
                  <span className="truncate">
                    {loyaltyPrograms.length === 1
                      ? `ولاء: ${loyaltyPrograms[0].business_name}`
                      : `أنظمة الولاء (${loyaltyPrograms.length})`}
                  </span>
                  <ArrowUpLeftIcon size={15} />
                </Link>
              )}

              <form action={merchantSignOutAction}>
                <button
                  type="submit"
                  className="w-full min-h-[44px] px-3.5 py-2 text-[#C8C8D6] hover:text-rose-300 hover:bg-rose-500/10 font-bold rounded-xl text-xs text-right transition cursor-pointer"
                >
                  تسجيل الخروج
                </button>
              </form>
            </div>
          </div>
        </aside>

        {/* Main Content */}
        <main className="flex-1 flex flex-col gap-5 min-w-0">
          {/* Mobile Header */}
          <div className="lg:hidden kuwi-glass rounded-2xl px-4 py-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-9 h-9 rounded-xl bg-[#C8FF2E] text-[#0B0B0F] font-black text-sm flex items-center justify-center shrink-0">
                K
              </span>
              <div className="min-w-0">
                <div className="text-sm font-black text-white truncate">
                  {selectedCard?.business_card?.full_name || 'بطاقتي الذكية'}
                </div>
                <div className="text-[11px] text-[#9A9AB0] truncate font-mono" dir="ltr">
                  {userEmail}
                </div>
              </div>
            </div>

            <form action={merchantSignOutAction}>
              <button
                type="submit"
                className="min-h-[44px] px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-xs font-bold text-[#C8C8D6] cursor-pointer"
              >
                خروج
              </button>
            </form>
          </div>

          {successMsg && (
            <div className="p-4 bg-[#C8FF2E]/15 border border-[#C8FF2E]/45 text-[#C8FF2E] rounded-2xl text-xs font-bold text-center">
              {successMsg}
            </div>
          )}

          {errorMsg && (
            <div className="p-4 bg-rose-500/15 border border-rose-500/45 text-rose-200 rounded-2xl text-xs font-bold text-center">
              {errorMsg}
            </div>
          )}

          {/* Quick Multi-Profile Switcher */}
          {cards.length > 0 && activeSection !== 'companies' && (
            <ProfileSwitcherBar
              profiles={cards}
              selectedCardId={selectedCard?.id || ''}
              isSuperAdmin={isSuperAdmin}
              onSelectProfile={handleCardSelect}
              onProfilesUpdated={(newId) => {
                if (newId) setSelectedCardId(newId);
                router.refresh();
              }}
            />
          )}

          {/* Top Bar: Card Selector + Link + Fast Privacy Mode Toggle & Presets (Item 15) */}
          {selectedCard && activeSection !== 'companies' && (
            <div className="kuwi-glass p-4 sm:p-5 rounded-3xl flex flex-col gap-3.5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                {allManageableCards.length > 1 ? (
                  <div className="flex-1 min-w-0">
                    <select
                      value={selectedCard.id}
                      onChange={(e) => handleCardSelect(e.target.value)}
                      className="w-full px-3.5 py-2 text-xs font-mono font-bold kuwi-input"
                    >
                      {allManageableCards.map((c) => (
                        <option key={c.id} value={c.id} className="bg-[#13131A] text-white">
                          [{c.code}] {c.business_card?.full_name || c.product}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <div className="min-w-0">
                    <span className="text-xs text-[#9A9AB0] block">رابط بطاقتك النشطة</span>
                    <span className="text-xs font-mono text-[#C8C8D6] truncate block" dir="ltr">
                      {cardPublicUrl}
                    </span>
                  </div>
                )}

                <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
                  {selectedCard.business_card?.slug && (
                    <Link
                      href={`/c/${selectedCard.business_card.slug}`}
                      target="_blank"
                      className="min-h-[44px] px-3.5 py-2 kuwi-cta-lime rounded-xl text-xs flex items-center justify-center gap-1.5 sm:order-4"
                    >
                      <span>معاينة بطاقتي</span>
                      <ArrowUpLeftIcon size={14} />
                    </Link>
                  )}

                  <button
                    type="button"
                    onClick={() => copyText(cardPublicUrl, 'top_copy')}
                    className="min-h-[44px] px-3.5 py-2 kuwi-glass-interactive rounded-xl text-xs font-bold text-white flex items-center justify-center gap-1.5 cursor-pointer sm:order-3"
                  >
                    {copiedKey === 'top_copy' ? <CheckIcon size={14} className="text-[#C8FF2E]" /> : <CopyIcon size={14} />}
                    <span>{copiedKey === 'top_copy' ? 'اتنسخ الرابط' : 'نسخ الرابط'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleTogglePrivacyMaster}
                    className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 border transition cursor-pointer sm:order-1 ${
                      privacyModeActive
                        ? 'bg-[#7C3AED] border-[#C8FF2E]/60 text-white'
                        : 'bg-white/5 border-white/10 text-[#C8C8D6] hover:text-white'
                    }`}
                  >
                    <EyeIcon size={15} className="text-[#C8FF2E] shrink-0" />
                    <span className="truncate">{privacyModeActive ? 'الخصوصية: مفعّلة' : 'وضع الخصوصية'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setQuickPrivacyOpen((v) => !v)}
                    className="min-h-[44px] px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-xs font-bold text-[#C8C8D6] hover:text-white cursor-pointer sm:order-2"
                  >
                    تبديل سريع
                  </button>
                </div>
              </div>

              {/* Instant 1-Tap Presets Strip (always 1 tap away) */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2.5 border-t border-white/10">
                <span className="text-xs text-[#9A9AB0] font-medium">
                  وضع الظهور الآن (يطبّق فوراً على البطاقة):
                </span>
                <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 sm:pb-0 sm:flex-wrap">
                  {(
                    [
                      { id: 'work', label: 'وضع العمل (لينكدإن فقط)' },
                      { id: 'social', label: 'الوضع الاجتماعي' },
                      { id: 'full', label: 'إظهار الكل' },
                    ] as const
                  ).map((p) => {
                    const active = privacyPreset === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => handleApplyPreset(p.id)}
                        className={`min-h-[44px] px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer shrink-0 ${
                          active
                            ? 'bg-[#C8FF2E]/15 border-[#C8FF2E] text-[#C8FF2E]'
                            : 'bg-white/[0.04] border-white/10 text-[#C8C8D6] hover:text-white'
                        }`}
                      >
                        {p.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {quickPrivacyOpen && (
                <div className="pt-2 border-t border-white/10 flex flex-wrap gap-1.5">
                  {activePrivacyFieldItems.map((item) => {
                    const shown = visibleFields[item.key] !== false;
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => handleToggleSingleField(item.key)}
                        className={`min-h-[44px] px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                          shown
                            ? 'bg-[#7C3AED]/25 border-[#7C3AED] text-white'
                            : 'bg-white/5 border-white/10 text-[#9A9AB0] line-through'
                        }`}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* ================= TAB 1: OVERVIEW (DEFAULT LANDING) ================= */}
          {activeSection === 'overview' && selectedCard && (
            <div className="flex flex-col gap-5">
              {isSelectedCardFree && (
                <div className="kuwi-glass rounded-3xl p-4 sm:p-5 border-[#7C3AED]/45 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
                  <div className="flex items-start gap-3 min-w-0">
                    <span className="w-10 h-10 rounded-xl bg-[#C8FF2E] text-[#0B0B0F] font-black text-base flex items-center justify-center shrink-0">
                      K
                    </span>
                    <div className="min-w-0">
                      <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#7C3AED]/25 border border-[#7C3AED]/45 text-[11px] font-bold text-[#C8FF2E] mb-1">
                        بروفايل مجاني • KUWI
                      </div>
                      <p className="text-xs sm:text-sm text-[#C8C8D6] leading-relaxed">
                        بروفايلك الرقمي شغّال أونلاين دلوقتي. وقت ما تحب تربطه بكارت KUWI الذكي، اطلب كارتك بضغطة واحدة.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setOrderModalOpen(true)}
                    className="min-h-[46px] px-5 py-2.5 kuwi-cta-lime rounded-2xl text-xs sm:text-sm inline-flex items-center justify-center gap-2 shrink-0 cursor-pointer"
                  >
                    <CreditCardIcon size={16} />
                    <span>اطلب كارتك</span>
                  </button>
                </div>
              )}
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
                {/* Live Card Preview */}
                <div className="xl:col-span-5 flex flex-col gap-3">
                  <LiveCardMiniPreview
                    fullName={fullName}
                    jobTitle={jobTitle}
                    company={companyField}
                    bio={bio}
                    phone={phone}
                    whatsapp={whatsapp}
                    avatarUrl={avatarUrl}
                    theme={surfaceTheme}
                    designLayout={designLayout}
                    linkedin={linkedin}
                    instagram={instagram}
                    facebook={facebook}
                    tiktok={tiktok}
                    telegram={telegram}
                    x={xHandle}
                    youtube={youtube}
                    website={website}
                    visibleFields={visibleFields}
                  />
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setActiveSection('edit')}
                      className="min-h-[46px] px-4 kuwi-cta-violet rounded-2xl text-xs flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <EditIcon size={15} />
                      <span>تعديل البيانات</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveSection('privacy')}
                      className="min-h-[46px] px-4 kuwi-glass-interactive rounded-2xl text-xs font-bold text-white flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <ShieldIcon size={15} className="text-[#C8FF2E]" />
                      <span>الخصوصية والفقدان</span>
                    </button>
                  </div>
                </div>

                {/* Quick Summary & Commercial Review Card */}
                <div className="xl:col-span-7 flex flex-col gap-5">
                  <div className="kuwi-glass rounded-3xl p-5 flex items-center justify-between gap-4">
                    <div>
                      <span className="text-xs text-[#9A9AB0] block">ملخص البطاقة المختارة</span>
                      <div className="text-lg font-black text-white mt-0.5">
                        {selectedCard.business_card?.full_name || 'بطاقتي الذكية'}
                      </div>
                      <div className="text-xs text-[#C8C8D6] mt-0.5">
                        إجمالي الزيارات المسجلة: <span className="font-mono font-bold text-[#C8FF2E]">{selectedCard.scan_count || 0}</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveSection('share_qr')}
                      className="min-h-[44px] px-4 py-2 kuwi-cta-lime rounded-xl text-xs shrink-0 cursor-pointer"
                    >
                      QR & vCard
                    </button>
                  </div>

                  {showGoogleReviewControls && (
                    <div className="kuwi-glass rounded-3xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <span className="w-10 h-10 rounded-2xl bg-[#7C3AED]/25 border border-[#7C3AED]/45 text-[#C8FF2E] flex items-center justify-center shrink-0">
                          <StarIcon size={18} />
                        </span>
                        <div>
                          <div className="text-sm font-black text-white">رابط تقييمات جوجل</div>
                          <div className="text-xs text-[#C8C8D6]">
                            {googleReviewUrl
                              ? tapOpensGoogleReview
                                ? 'لمسة الكارت بتفتح تقييمات جوجل مباشرة'
                                : 'ظاهر كزر تقييم على بطاقتك'
                              : 'مخصص لأصحاب النشاطات التجارية (مطعم، عيادة، كافيه)'}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setActiveSection('edit')}
                        className="min-h-[44px] px-4 py-2 kuwi-glass-interactive rounded-xl text-xs font-bold text-[#C8FF2E] shrink-0 cursor-pointer"
                      >
                        {googleReviewUrl ? 'تعديل الرابط' : 'إضافة الرابط'}
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Per-Card Analytics (Views, NFC vs QR, Link Clicks, Conversion, Cities, iOS/Android, Period Filter) */}
              <PerCardAnalyticsPanel rawAnalytics={selectedCard.rawAnalytics} />
            </div>
          )}

          {/* ================= TAB 2: 4-SECTION EDITOR + SIDE LIVE PREVIEW ================= */}
          {activeSection === 'edit' && selectedCard && (
            <>
              {selectedCard.product === 'business' ? (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                  <form
                    key={selectedCard.id}
                    onSubmit={handleBusinessSubmit}
                    className="lg:col-span-7 flex flex-col gap-5"
                  >
                    {/* Section 1: Basics + Mini Card Thumbnail Theme Picker */}
                    <section className="kuwi-glass rounded-3xl p-5 sm:p-6 flex flex-col gap-5">
                      <div>
                        <h1 className="text-lg font-black text-white">1. البيانات الأساسية والمظهر</h1>
                        <p className="text-xs text-[#C8C8D6] mt-0.5">
                          اختار شكل البطاقة اللي يعجبك وعدّل اسمك وصورتك.
                        </p>
                      </div>

                      {/* Thumbnail Theme Picker (actual miniature cards instead of dots) */}
                      <div>
                        <label className="block text-xs font-bold text-[#C8C8D6] mb-2.5">
                          ثيم البطاقة (معاينة مصغرة)
                        </label>
                        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                          {(Object.keys(CARD_THEME_PRESETS) as CardSurfaceTheme[]).map((themeKey) => {
                            const preset = CARD_THEME_PRESETS[themeKey];
                            const selected = surfaceTheme === themeKey;
                            return (
                              <button
                                key={themeKey}
                                type="button"
                                onClick={() => setSurfaceTheme(themeKey)}
                                className={`min-h-[82px] p-2 rounded-2xl border flex flex-col justify-between gap-2 text-right transition cursor-pointer ${
                                  selected
                                    ? 'border-[#C8FF2E] ring-2 ring-[#C8FF2E]/35 bg-white/10'
                                    : 'border-white/12 bg-white/[0.03] hover:border-white/30'
                                }`}
                              >
                                <div
                                  className={`w-full h-10 rounded-xl bg-gradient-to-br ${preset.thumbHeader} border border-white/15 p-1.5 flex items-center justify-between`}
                                >
                                  <span
                                    className="w-3.5 h-3.5 rounded-full"
                                    style={{ backgroundColor: preset.thumbAccent }}
                                  />
                                  <div className="flex flex-col gap-1 items-end">
                                    <span className="w-6 h-1 rounded-full bg-white/60" />
                                    <span className="w-4 h-1 rounded-full bg-white/35" />
                                  </div>
                                </div>
                                <span className="text-[11px] font-bold text-white truncate block">
                                  {preset.label}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Design Layout Picker */}
                      <div>
                        <label className="block text-xs font-bold text-[#C8C8D6] mb-2">
                          تخطيط وترتيب البطاقة (5 تصميمات)
                        </label>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                          {CARD_DESIGN_LAYOUTS.map((layout) => {
                            const active = designLayout === layout.id;
                            return (
                              <button
                                key={layout.id}
                                type="button"
                                onClick={() => setDesignLayout(layout.id)}
                                className={`min-h-[54px] p-3 rounded-2xl border text-right transition cursor-pointer ${
                                  active
                                    ? 'border-[#C8FF2E] bg-[#7C3AED]/20 text-white'
                                    : 'border-white/12 bg-white/[0.03] text-[#C8C8D6] hover:border-white/30'
                                }`}
                              >
                                <div className="text-xs font-black">{layout.label}</div>
                                <div className="text-[11px] text-[#9A9AB0] mt-0.5 leading-snug">
                                  {layout.description}
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Avatar Upload */}
                      <div className="flex items-center gap-4">
                        {avatarUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={avatarUrl}
                            alt="Avatar"
                            className="w-16 h-16 rounded-full object-cover border border-white/20 shrink-0"
                          />
                        ) : (
                          <div className="w-16 h-16 rounded-full bg-white/10 border border-white/15 flex items-center justify-center text-xs text-[#C8C8D6] font-bold shrink-0">
                            صورة
                          </div>
                        )}
                        <div className="flex-1 flex flex-col gap-2 min-w-0">
                          <input
                            type="file"
                            accept="image/*"
                            onChange={handleImageFileChange}
                            className="w-full text-xs text-[#C8C8D6] file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-[#7C3AED] file:text-white hover:file:brightness-110 cursor-pointer"
                          />
                          {avatarUrl && (
                            <button
                              type="button"
                              onClick={() => setAvatarUrl('')}
                              className="self-start text-xs font-bold text-rose-300 hover:text-rose-200 cursor-pointer"
                            >
                              حذف الصورة الحالية
                            </button>
                          )}
                          {uploadingAvatar && (
                            <span className="text-xs text-[#C8FF2E]">جاري ضغط ورفع الصورة...</span>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        <div>
                          <label className="block text-xs font-bold text-[#C8C8D6] mb-1">
                            الاسم الكامل
                          </label>
                          <input
                            type="text"
                            required
                            value={fullName}
                            onChange={(e) => setFullName(e.target.value)}
                            className="w-full px-4 py-2.5 text-sm kuwi-input"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-[#C8C8D6] mb-1">
                            تصنيف البروفايل (اختياري)
                          </label>
                          <input
                            type="text"
                            maxLength={30}
                            value={profileLabel}
                            onChange={(e) => setProfileLabel(e.target.value)}
                            placeholder="مثال: العمل / شخصي / العيادة"
                            className="w-full px-4 py-2.5 text-sm kuwi-input"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-[#C8C8D6] mb-1">
                            المسمى الوظيفي
                          </label>
                          <input
                            type="text"
                            value={jobTitle}
                            onChange={(e) => setJobTitle(e.target.value)}
                            className="w-full px-4 py-2.5 text-sm kuwi-input"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-[#C8C8D6] mb-1">
                            الشركة / النشاط
                          </label>
                          <input
                            type="text"
                            value={companyField}
                            onChange={(e) => setCompanyField(e.target.value)}
                            className="w-full px-4 py-2.5 text-sm kuwi-input"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="block text-xs font-bold text-[#C8C8D6] mb-1">
                            نبذة تعريفية قصيرة
                          </label>
                          <textarea
                            rows={2}
                            value={bio}
                            onChange={(e) => setBio(e.target.value)}
                            className="w-full px-4 py-2.5 text-sm kuwi-input"
                          />
                        </div>
                      </div>
                    </section>

                    {/* Section 2: Contact */}
                    <section className="kuwi-glass rounded-3xl p-5 sm:p-6 flex flex-col gap-4">
                      <h2 className="text-lg font-black text-white">2. بيانات التواصل</h2>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        <div>
                          <label className="block text-xs font-bold text-[#C8C8D6] mb-1">
                            رقم الموبايل الأساسي
                          </label>
                          <input
                            type="tel"
                            dir="ltr"
                            value={phone}
                            onChange={(e) => setPhone(e.target.value)}
                            className="w-full px-4 py-2.5 text-sm font-mono text-left kuwi-input"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-[#C8C8D6] mb-1">
                            رقم موبايل إضافي (اختياري)
                          </label>
                          <input
                            type="tel"
                            dir="ltr"
                            value={phone2}
                            onChange={(e) => setPhone2(e.target.value)}
                            className="w-full px-4 py-2.5 text-sm font-mono text-left kuwi-input"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-[#C8C8D6] mb-1">
                            رقم الواتساب
                          </label>
                          <input
                            type="tel"
                            dir="ltr"
                            value={whatsapp}
                            onChange={(e) => setWhatsapp(e.target.value)}
                            className="w-full px-4 py-2.5 text-sm font-mono text-left kuwi-input"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-[#C8C8D6] mb-1">
                            البريد الإلكتروني
                          </label>
                          <input
                            type="email"
                            dir="ltr"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            className="w-full px-4 py-2.5 text-sm font-mono text-left kuwi-input"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-[#C8C8D6] mb-1">
                            الموقع الإلكتروني
                          </label>
                          <input
                            type="text"
                            dir="ltr"
                            value={website}
                            onChange={(e) => setWebsite(e.target.value)}
                            placeholder="https://..."
                            className="w-full px-4 py-2.5 text-xs font-mono text-left kuwi-input"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-[#C8C8D6] mb-1">
                            موقع الخريطة (Google Maps)
                          </label>
                          <input
                            type="text"
                            dir="ltr"
                            value={locationUrl}
                            onChange={(e) => setLocationUrl(e.target.value)}
                            placeholder="https://maps.app.goo.gl/..."
                            className="w-full px-4 py-2.5 text-xs font-mono text-left kuwi-input"
                          />
                        </div>
                      </div>
                    </section>

                    {/* Section 3: Social */}
                    <section className="kuwi-glass rounded-3xl p-5 sm:p-6 flex flex-col gap-4">
                      <h2 className="text-lg font-black text-white">3. الحسابات الاجتماعية</h2>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        <div>
                          <label className="block text-xs font-bold text-[#C8C8D6] mb-1">LinkedIn</label>
                          <input
                            type="text"
                            dir="ltr"
                            value={linkedin}
                            onChange={(e) => setLinkedin(e.target.value)}
                            placeholder="@username أو الرابط"
                            className="w-full px-4 py-2.5 text-xs font-mono text-left kuwi-input"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-[#C8C8D6] mb-1">Instagram</label>
                          <input
                            type="text"
                            dir="ltr"
                            value={instagram}
                            onChange={(e) => setInstagram(e.target.value)}
                            placeholder="@username"
                            className="w-full px-4 py-2.5 text-xs font-mono text-left kuwi-input"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-[#C8C8D6] mb-1">Facebook</label>
                          <input
                            type="text"
                            dir="ltr"
                            value={facebook}
                            onChange={(e) => setFacebook(e.target.value)}
                            placeholder="اسم الحساب أو الرابط"
                            className="w-full px-4 py-2.5 text-xs font-mono text-left kuwi-input"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-[#C8C8D6] mb-1">TikTok</label>
                          <input
                            type="text"
                            dir="ltr"
                            value={tiktok}
                            onChange={(e) => setTiktok(e.target.value)}
                            placeholder="@username"
                            className="w-full px-4 py-2.5 text-xs font-mono text-left kuwi-input"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-[#C8C8D6] mb-1">Telegram</label>
                          <input
                            type="text"
                            dir="ltr"
                            value={telegram}
                            onChange={(e) => setTelegram(e.target.value)}
                            placeholder="@username"
                            className="w-full px-4 py-2.5 text-xs font-mono text-left kuwi-input"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-[#C8C8D6] mb-1">X / YouTube</label>
                          <input
                            type="text"
                            dir="ltr"
                            value={xHandle}
                            onChange={(e) => setXHandle(e.target.value)}
                            placeholder="@username"
                            className="w-full px-4 py-2.5 text-xs font-mono text-left kuwi-input"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-[#C8C8D6] mb-1">
                            عنوان رابط إضافي (مثل CV)
                          </label>
                          <input
                            type="text"
                            value={customLinkTitle}
                            onChange={(e) => setCustomLinkTitle(e.target.value)}
                            placeholder="معرض الأعمال"
                            className="w-full px-4 py-2.5 text-xs kuwi-input"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-[#C8C8D6] mb-1">
                            الرابط الإضافي
                          </label>
                          <input
                            type="text"
                            dir="ltr"
                            value={customLinkUrl}
                            onChange={(e) => setCustomLinkUrl(e.target.value)}
                            placeholder="https://..."
                            className="w-full px-4 py-2.5 text-xs font-mono text-left kuwi-input"
                          />
                        </div>
                      </div>
                    </section>

                    {/* Section 4: Payments & Optional Commercial Google Review Link */}
                    <section className="kuwi-glass rounded-3xl p-5 sm:p-6 flex flex-col gap-4">
                      <h2 className="text-lg font-black text-white">4. الدفع والتحويل السريع</h2>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        <div>
                          <label className="block text-xs font-bold text-[#C8C8D6] mb-1">
                            محفظة فودافون كاش
                          </label>
                          <input
                            type="text"
                            dir="ltr"
                            value={vodafoneCash}
                            onChange={(e) => setVodafoneCash(e.target.value)}
                            placeholder="010xxxxxxxx"
                            className="w-full px-4 py-2.5 text-sm font-mono text-left kuwi-input"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-[#C8C8D6] mb-1">
                            رابط InstaPay
                          </label>
                          <input
                            type="text"
                            dir="ltr"
                            value={instapayUrl}
                            onChange={(e) => setInstapayUrl(e.target.value)}
                            placeholder="https://ipn.eg/S/..."
                            className="w-full px-4 py-2.5 text-xs font-mono text-left kuwi-input"
                          />
                        </div>

                        <div className="sm:col-span-2 pt-3 border-t border-white/10 flex flex-col gap-2.5">
                          <button
                            type="button"
                            onClick={() => setGoogleReviewExpanded((v) => !v)}
                            className="min-h-[44px] px-3.5 py-2 rounded-2xl bg-white/[0.04] border border-white/10 flex items-center justify-between gap-2 text-right cursor-pointer"
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-[#C8C8D6]">
                                خيار إضافي للنشاطات التجارية (كافيه، عيادة، مطعم): رابط تقييمات جوجل
                              </div>
                              <div className="text-[11px] text-[#9A9AB0] mt-0.5">
                                للكارت الشخصي سيبه فاضي وهيفتح البروفايل عادي.
                              </div>
                            </div>
                            <span className="text-xs font-bold text-[#C8FF2E] shrink-0">
                              {googleReviewExpanded ? 'إخفاء' : 'إظهار'}
                            </span>
                          </button>

                          {googleReviewExpanded && (
                            <div className="flex flex-col gap-2.5 pt-1">
                              <input
                                type="url"
                                dir="ltr"
                                value={googleReviewUrl}
                                onChange={(e) => setGoogleReviewUrl(e.target.value)}
                                placeholder="https://g.page/r/..."
                                className="w-full px-4 py-2.5 text-xs font-mono text-left kuwi-input"
                              />
                              <label className="min-h-[44px] px-3.5 py-2 rounded-2xl bg-white/[0.04] border border-white/10 flex items-center justify-between gap-3 cursor-pointer">
                                <span className="text-xs text-[#C8C8D6]">
                                  توجيه لمسة الكارت (NFC/QR) مباشرة لصفحة تقييم جوجل بدل البروفايل
                                </span>
                                <input
                                  type="checkbox"
                                  checked={tapOpensGoogleReview}
                                  onChange={(e) => setTapOpensGoogleReview(e.target.checked)}
                                  className="w-5 h-5 accent-[#C8FF2E] cursor-pointer shrink-0"
                                />
                              </label>
                            </div>
                          )}
                        </div>
                      </div>
                    </section>

                    <button
                      type="submit"
                      disabled={isPending || uploadingAvatar}
                      className="w-full min-h-[54px] py-3.5 px-8 kuwi-cta-lime rounded-2xl text-base flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                    >
                      <CheckIcon size={18} />
                      <span>
                        {uploadingAvatar
                          ? 'جاري رفع الصورة...'
                          : isPending
                          ? 'جاري الحفظ...'
                          : 'حفظ التعديلات وفتح البطاقة'}
                      </span>
                    </button>
                  </form>

                  {/* Sticky Side-by-Side Live Preview on Desktop */}
                  <aside className="lg:col-span-5 lg:sticky lg:top-6 flex flex-col gap-2.5">
                    <div className="text-xs font-bold text-[#C8C8D6] px-1">
                      معاينة حية لبطاقتك أثناء التعديل
                    </div>
                    <LiveCardMiniPreview
                      fullName={fullName}
                      jobTitle={jobTitle}
                      company={companyField}
                      bio={bio}
                      phone={phone}
                      whatsapp={whatsapp}
                      avatarUrl={avatarUrl}
                      theme={surfaceTheme}
                      designLayout={designLayout}
                      linkedin={linkedin}
                      instagram={instagram}
                      facebook={facebook}
                      tiktok={tiktok}
                      telegram={telegram}
                      x={xHandle}
                      youtube={youtube}
                      website={website}
                      visibleFields={visibleFields}
                    />
                  </aside>
                </div>
              ) : (
                <div className="kuwi-glass p-6 sm:p-8 rounded-3xl flex flex-col gap-5">
                  <h1 className="text-lg font-black text-white">تعديل رابط تقييمات جوجل</h1>
                  <form onSubmit={handleReviewUrlSubmit} className="flex flex-col gap-4">
                    <input
                      type="url"
                      name="target_url"
                      required
                      dir="ltr"
                      defaultValue={selectedCard.target_url || ''}
                      placeholder="https://g.page/r/..."
                      className="w-full px-4 py-3 text-sm font-mono text-left kuwi-input"
                    />
                    <button
                      type="submit"
                      disabled={isPending}
                      className="min-h-[48px] py-2.5 px-6 kuwi-cta-lime rounded-2xl text-sm self-start cursor-pointer"
                    >
                      حفظ الرابط
                    </button>
                  </form>
                </div>
              )}
            </>
          )}

          {/* ================= TAB 3: PRIVACY & LOST CARD + GOOGLE REVIEW SETTING ================= */}
          {activeSection === 'privacy' && selectedCard && (
            <div className="flex flex-col gap-5">
              <div className="kuwi-glass p-5 sm:p-7 rounded-3xl flex flex-col gap-5">
                <div>
                  <h2 className="text-lg font-black text-white mb-1">
                    إعدادات الخصوصية السريعة
                  </h2>
                  <p className="text-xs text-[#C8C8D6]">
                    أي تغيير بتضغط عليه هنا بيطبق على بطاقتك العامة في نفس اللحظة من غير ما تفتح التعديل.
                  </p>
                </div>

                {/* 3 One-Tap Presets */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {(
                    [
                      {
                        id: 'work',
                        title: 'وضع العمل (Work)',
                        desc: 'بيظهر لينكدإن وأرقام الشغل ويخفي إنستجرام وفيسبوك والمحافظ.',
                      },
                      {
                        id: 'social',
                        title: 'الوضع الاجتماعي',
                        desc: 'بيظهر واتساب والسوشيال ميديا ويخفي إيميل ولينكدإن.',
                      },
                      {
                        id: 'full',
                        title: 'الوضع الكامل',
                        desc: 'بيظهر كل الحقول والروابط المضافة على بطاقتك.',
                      },
                    ] as const
                  ).map((preset) => {
                    const active = privacyPreset === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => handleApplyPreset(preset.id)}
                        className={`min-h-[84px] p-4 rounded-2xl border text-right flex flex-col gap-1 transition cursor-pointer ${
                          active
                            ? 'bg-[#7C3AED]/25 border-[#C8FF2E]'
                            : 'bg-white/[0.04] border-white/10 hover:border-white/25'
                        }`}
                      >
                        <div className="text-sm font-black text-white flex items-center justify-between">
                          <span>{preset.title}</span>
                          {active && <CheckIcon size={16} className="text-[#C8FF2E]" />}
                        </div>
                        <p className="text-xs text-[#C8C8D6] leading-relaxed">{preset.desc}</p>
                      </button>
                    );
                  })}
                </div>

                {/* Per-field 1-tap show/hide switches */}
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                  {activePrivacyFieldItems.map(({ key, label }) => {
                    const shown = visibleFields[key] !== false;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => handleToggleSingleField(key)}
                        className={`min-h-[48px] px-3 py-2.5 rounded-2xl border text-xs font-bold flex items-center justify-between gap-2 transition cursor-pointer ${
                          shown
                            ? 'bg-[#C8FF2E]/12 border-[#C8FF2E]/45 text-white'
                            : 'bg-white/[0.03] border-white/10 text-[#9A9AB0]'
                        }`}
                      >
                        <span className="truncate min-w-0">{label}</span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] shrink-0 ${
                            shown ? 'bg-[#C8FF2E] text-[#0B0B0F]' : 'bg-white/10 text-[#C8C8D6]'
                          }`}
                        >
                          {shown ? 'ظاهر' : 'مخفي'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Lost Card Mode (Prominent Tactile Toggle + Visible Inline Save Confirmation) */}
              <div className="kuwi-glass p-5 sm:p-7 rounded-3xl flex flex-col gap-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="text-base font-black text-white">
                      وضع البطاقة المفقودة (Lost Mode)
                    </h3>
                    <p className="text-xs text-[#C8C8D6] mt-0.5 leading-relaxed">
                      لو الكارت ضاع، فعّل الوضع ده عشان أي حد يفتح البطاقة أو يمسحها يشوف رسالة استرداد برقمك فوراً.
                    </p>
                  </div>
                  <span
                    className={`px-3 py-1 rounded-full text-xs font-bold border shrink-0 ${
                      cardStatus === 'lost'
                        ? 'bg-amber-400/15 border-amber-400/50 text-amber-300'
                        : 'bg-[#C8FF2E]/15 border-[#C8FF2E]/40 text-[#C8FF2E]'
                    }`}
                  >
                    {cardStatus === 'lost' ? 'مفقودة — تنبيه الاسترداد ظاهر' : 'نشطة بشكل طبيعي'}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    disabled={isPending || (selectedCard.status === 'suspended' && !isSuperAdmin)}
                    onClick={() => handleStatusChange('active')}
                    className={`min-h-[48px] px-4 py-3 rounded-2xl border text-xs font-bold flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-50 ${
                      cardStatus !== 'lost'
                        ? 'bg-[#C8FF2E]/15 border-[#C8FF2E] text-[#C8FF2E]'
                        : 'bg-white/[0.04] border-white/10 text-[#C8C8D6] hover:text-white'
                    }`}
                  >
                    {cardStatus !== 'lost' && <CheckIcon size={15} />}
                    <span>نشطة بشكل طبيعي</span>
                  </button>

                  <button
                    type="button"
                    disabled={isPending || (selectedCard.status === 'suspended' && !isSuperAdmin)}
                    onClick={() => handleStatusChange('lost')}
                    className={`min-h-[48px] px-4 py-3 rounded-2xl border text-xs font-bold flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-50 ${
                      cardStatus === 'lost'
                        ? 'bg-amber-400 text-[#0B0B0F] border-amber-300 shadow-md'
                        : 'bg-white/[0.04] border-white/10 text-[#C8C8D6] hover:border-amber-400/40 hover:text-amber-300'
                    }`}
                  >
                    {cardStatus === 'lost' && <CheckIcon size={15} />}
                    <span>مفقودة — إظهار تنبيه الاسترداد</span>
                  </button>
                </div>

                {lostModeStatus.state !== 'idle' && lostModeStatus.text && (
                  <div
                    role="status"
                    className={`p-3.5 rounded-2xl border text-xs font-bold flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                      lostModeStatus.state === 'error'
                        ? 'bg-rose-500/15 border-rose-500/40 text-rose-200'
                        : lostModeStatus.state === 'saving'
                        ? 'bg-white/5 border-white/15 text-[#C8C8D6]'
                        : 'bg-emerald-500/15 border-emerald-500/40 text-emerald-200'
                    }`}
                  >
                    <span>{lostModeStatus.text}</span>
                    {lostModeStatus.state === 'saved' &&
                      cardStatus === 'lost' &&
                      selectedCard.business_card?.slug && (
                        <Link
                          href={`/c/${selectedCard.business_card.slug}`}
                          target="_blank"
                          className="min-h-[38px] px-3 py-1.5 rounded-xl bg-amber-400 text-[#0B0B0F] font-bold inline-flex items-center justify-center gap-1 shrink-0"
                        >
                          <span>معاينة التنبيه على البطاقة</span>
                          <ArrowUpLeftIcon size={13} />
                        </Link>
                      )}
                  </div>
                )}
              </div>

              {/* Optional Commercial Google Review Link (Collapsed by default on personal cards) */}
              <div className="kuwi-glass p-5 sm:p-7 rounded-3xl flex flex-col gap-4">
                <button
                  type="button"
                  onClick={() => setGoogleReviewExpanded((v) => !v)}
                  className="w-full flex items-center justify-between gap-3 text-right cursor-pointer"
                >
                  <div>
                    <h3 className="text-base font-black text-white">
                      لأصحاب النشاطات التجارية (كافيه، عيادة، مطعم): رابط تقييم جوجل
                    </h3>
                    <p className="text-xs text-[#C8C8D6] mt-0.5 leading-relaxed">
                      للكارت الشخصي سيبه فاضي وهيفتح البروفايل عادي. الخانة دي لعملاء KUWI من أصحاب المطاعم والعيادات عشان الكارت يفتح صفحة التقييم مباشرة.
                    </p>
                  </div>
                  <span className="min-h-[36px] px-3 py-1.5 rounded-xl bg-white/5 border border-white/10 text-xs font-bold text-[#C8FF2E] shrink-0">
                    {googleReviewExpanded ? 'إخفاء' : 'إعداد'}
                  </span>
                </button>

                {googleReviewExpanded && (
                  <form onSubmit={handleSaveGoogleReview} className="flex flex-col gap-3 pt-2 border-t border-white/10">
                    <input
                      type="url"
                      dir="ltr"
                      value={googleReviewUrl}
                      onChange={(e) => setGoogleReviewUrl(e.target.value)}
                      placeholder="https://g.page/r/..."
                      className="w-full px-4 py-2.5 text-sm font-mono text-left kuwi-input"
                    />
                    <label className="min-h-[46px] px-4 py-2.5 rounded-2xl bg-white/[0.04] border border-white/10 flex items-center justify-between gap-3 cursor-pointer">
                      <span className="text-xs font-bold text-white">
                        افتح رابط تقييم جوجل فوراً عند لمسة الكارت (بدل البروفايل)
                      </span>
                      <input
                        type="checkbox"
                        checked={tapOpensGoogleReview}
                        onChange={(e) => setTapOpensGoogleReview(e.target.checked)}
                        className="w-5 h-5 accent-[#C8FF2E] cursor-pointer shrink-0"
                      />
                    </label>
                    <button
                      type="submit"
                      disabled={isPending}
                      className="min-h-[46px] px-6 py-2.5 kuwi-cta-violet rounded-xl text-xs self-start cursor-pointer"
                    >
                      حفظ رابط جوجل
                    </button>
                  </form>
                )}
              </div>
            </div>
          )}

          {/* ================= TAB 4: QR CODE & VCARD (NFC LINKING STRICTLY ADMIN-ONLY) ================= */}
          {activeSection === 'share_qr' && selectedCard && (
            <div className="flex flex-col gap-6">
              <QrCustomizerPanel
                key={`qr-${selectedCard.id}`}
                cardId={selectedCard.id}
                cardPublicUrl={cardPublicUrl}
                filenameSlug={selectedCard.business_card?.slug || selectedCard.code}
                initialConfig={qrConfig}
                onSaved={(saved) => {
                  setQrConfig(saved);
                  setSuccessMsg('تم تحديث ألوان رمز الـ QR بنجاح.');
                  router.refresh();
                }}
              />

              <div className={`grid grid-cols-1 ${isSuperAdmin ? 'md:grid-cols-2' : ''} gap-6`}>
                <div className="kuwi-glass p-6 sm:p-8 rounded-3xl flex flex-col items-center text-center gap-4 max-w-lg mx-auto w-full">
                  <h2 className="text-lg font-black text-white">المشاركة وملفات الاتصال (vCard)</h2>
                  <p className="text-xs text-[#C8C8D6]">
                    انسخ رابط البطاقة أو حمّل ملف جهة الاتصال المضغوط لشرائح NFC والعمل بدون نت.
                  </p>

                  <div className="w-full flex flex-col gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => copyText(cardPublicUrl, 'qr_copy')}
                    className="w-full min-h-[48px] py-2.5 px-4 kuwi-cta-lime rounded-xl text-xs flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {copiedKey === 'qr_copy' ? <CheckIcon size={15} /> : <CopyIcon size={15} />}
                    <span>{copiedKey === 'qr_copy' ? 'تم نسخ الرابط' : 'نسخ رابط البطاقة'}</span>
                  </button>

                  {selectedCard.business_card?.slug && (
                    <>
                      <a
                        href={`/api/vcard/${selectedCard.business_card.slug}`}
                        className="w-full min-h-[48px] py-2.5 px-4 kuwi-glass-interactive rounded-xl text-xs font-bold text-white flex items-center justify-center gap-2"
                      >
                        <DownloadIcon size={15} />
                        <span>تحميل ملف جهة الاتصال الكامل (.vcf)</span>
                      </a>
                      <a
                        href={`/api/vcard/${selectedCard.business_card.slug}?compact=1`}
                        className="w-full min-h-[48px] py-2.5 px-4 rounded-xl bg-[#7C3AED]/20 border border-[#7C3AED]/45 hover:bg-[#7C3AED]/30 text-xs font-bold text-[#C8FF2E] flex items-center justify-between gap-2 transition"
                      >
                        <span className="inline-flex items-center gap-2">
                          <DownloadIcon size={15} />
                          <span>vCard مضغوط لشرائح NTAG215</span>
                        </span>
                        <span className="font-mono text-[11px]" dir="ltr">
                          {
                            buildCompactVCard({
                              fullName: selectedCard.business_card.full_name,
                              phone: selectedCard.business_card.phone || selectedCard.business_card.whatsapp,
                              company: selectedCard.business_card.company,
                              jobTitle: selectedCard.business_card.job_title,
                              email: selectedCard.business_card.email,
                              profileUrl: cardPublicUrl,
                            }).byteLength
                          }{' '}
                          / 350 B
                        </span>
                      </a>

                      <div className="pt-2 border-t border-white/10 flex flex-col gap-2 text-right">
                        <div className="flex items-center justify-between gap-2 text-xs font-bold text-white">
                          <span className="inline-flex items-center gap-1.5">
                            <WalletIcon size={14} className="text-[#C8FF2E]" />
                            <span>هياكل Apple & Google Wallet (JSON)</span>
                          </span>
                        </div>
                        <p className="text-[11px] text-[#9A9AB0] leading-relaxed">
                          ملفات بنية المحفظة الجاهزة للمطورين (التفعيل الفعلي على الموبايل يتطلب توقيع شهادات Apple / Google Issuer كما في دليل التوثيق).
                        </p>
                        <div className="grid grid-cols-2 gap-2">
                          <a
                            href={`/api/wallet/${selectedCard.business_card.slug}?provider=apple`}
                            className="min-h-[44px] px-3 py-2 rounded-xl bg-white/5 border border-white/15 hover:bg-white/10 text-[11px] font-bold text-white flex items-center justify-center gap-1.5 transition"
                          >
                            <DownloadIcon size={13} />
                            <span>Apple pass.json</span>
                          </a>
                          <a
                            href={`/api/wallet/${selectedCard.business_card.slug}?provider=google`}
                            className="min-h-[44px] px-3 py-2 rounded-xl bg-white/5 border border-white/15 hover:bg-white/10 text-[11px] font-bold text-white flex items-center justify-center gap-1.5 transition"
                          >
                            <DownloadIcon size={13} />
                            <span>Google Wallet JSON</span>
                          </a>
                        </div>
                      </div>
                    </>
                  )}
                </div>
              </div>

              {/* Strictly Admin Only: Physical NFC Code Linking */}
              {isSuperAdmin && (
                <div className="kuwi-glass p-6 sm:p-8 rounded-3xl flex flex-col justify-between gap-6">
                  <div>
                    <span className="inline-block px-2.5 py-1 rounded-full bg-[#7C3AED]/25 text-[#C8FF2E] text-[11px] font-bold mb-2">
                      أداة المشرف فقط
                    </span>
                    <h2 className="text-lg font-black text-white mb-1.5">
                      ربط بطاقة NFC مطبوعة بالكود
                    </h2>
                    <p className="text-xs text-[#C8C8D6] leading-relaxed">
                      أدخل الكود المطبوع على البطاقة لربطها مباشرة.
                    </p>
                  </div>

                  <form onSubmit={handleClaimCard} className="flex flex-col gap-3">
                    <input
                      type="text"
                      dir="ltr"
                      value={claimCodeInput}
                      onChange={(e) => setClaimCodeInput(e.target.value)}
                      placeholder="AW6E4K"
                      className="w-full px-4 py-2.5 text-sm font-mono uppercase text-center kuwi-input"
                    />
                    <button
                      type="submit"
                      disabled={isPending}
                      className="w-full min-h-[48px] py-2.5 kuwi-cta-violet rounded-xl text-xs cursor-pointer"
                    >
                      تفعيل وربط الكارت المطبوع
                    </button>
                  </form>
                </div>
              )}
              </div>

              {selectedCard.business_card?.slug && (
                <EmailSignatureGenerator
                  key={`sig-${selectedCard.id}`}
                  fullName={selectedCard.business_card.full_name}
                  jobTitle={selectedCard.business_card.job_title}
                  company={selectedCard.business_card.company}
                  phone={selectedCard.business_card.phone || selectedCard.business_card.whatsapp}
                  email={selectedCard.business_card.email}
                  slug={selectedCard.business_card.slug}
                  cardPublicUrl={cardPublicUrl}
                  origin={origin}
                />
              )}
            </div>
          )}

          {/* ================= TAB 5: LEADS ================= */}
          {activeSection === 'leads' && (
            <div className="flex flex-col gap-6">
              {selectedCard && (
                <LeadFollowupPanel
                  key={`followup-${selectedCard.id}`}
                  cardId={selectedCard.id}
                  ownerName={selectedCard.business_card?.full_name || 'فريق العمل'}
                  companyName={selectedCard.business_card?.company || 'KUWI'}
                  cardPublicUrl={cardPublicUrl}
                  leads={selectedCard.leads || []}
                />
              )}
              <div className="kuwi-glass p-5 sm:p-7 rounded-3xl flex flex-col gap-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="text-lg font-black text-white mb-1">
                    الأشخاص اللي شاركوا أرقامهم معاك ({allCombinedLeads.length})
                  </h2>
                  <p className="text-xs text-[#C8C8D6]">
                    أي زائر ساب اسمه ورقمه من بطاقتك هيظهر هنا فوراً.
                  </p>
                </div>
                {allCombinedLeads.length > 0 && (
                  <button
                    type="button"
                    onClick={handleExportLeads}
                    className="min-h-[44px] px-4 py-2 kuwi-cta-lime rounded-xl text-xs cursor-pointer"
                  >
                    تنزيل ملف Excel (CSV)
                  </button>
                )}
              </div>

              {allCombinedLeads.length === 0 ? (
                <div className="p-6 sm:p-8 rounded-2xl bg-white/[0.03] border border-dashed border-white/15 text-center flex flex-col items-center gap-3">
                  <p className="text-sm font-black text-white">لسه مفيش عملاء سابوا أرقامهم</p>
                  <p className="text-xs text-[#C8C8D6] max-w-md leading-relaxed">
                    لما عميل يضغط «سيب رقمك» على بطاقتك، هتلاقي رقمه هنا مع أزرار واتساب واتصال وتصدير Excel.
                  </p>
                  {selectedCard?.business_card?.slug && (
                    <a
                      href={`/c/${selectedCard.business_card.slug}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[44px] px-4 py-2 kuwi-cta-violet rounded-xl text-xs inline-flex items-center gap-1.5"
                    >
                      <span>افتح بطاقتك وجربها بنفسك ↗</span>
                    </a>
                  )}
                </div>
              ) : (
                <>
                  {/* Mobile Stacked Lead Cards */}
                  <div className="md:hidden flex flex-col gap-3">
                    {allCombinedLeads.map((lead) => {
                      const cleanWa = lead.visitor_phone.replace(/\D/g, '').replace(/^0/, '20');
                      return (
                        <div
                          key={lead.id}
                          className="p-4 rounded-2xl bg-white/[0.04] border border-white/10 flex flex-col gap-3"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="text-sm font-black text-white truncate">
                                {lead.visitor_name}
                              </div>
                              <div className="text-xs font-mono text-[#C8FF2E] mt-0.5" dir="ltr">
                                {lead.visitor_phone}
                              </div>
                            </div>
                          </div>
                          {lead.visitor_note && (
                            <p className="text-xs text-[#C8C8D6] leading-relaxed">
                              {lead.visitor_note}
                            </p>
                          )}
                          <div className="grid grid-cols-2 gap-2">
                            <a
                              href={`https://wa.me/${cleanWa}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="min-h-[44px] px-3 py-2 bg-emerald-500/15 text-emerald-300 border border-emerald-500/35 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5"
                            >
                              <WhatsAppIcon size={14} />
                              <span>واتساب</span>
                            </a>
                            <a
                              href={`tel:${lead.visitor_phone}`}
                              className="min-h-[44px] px-3 py-2 bg-white/5 text-white border border-white/10 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5"
                            >
                              <PhoneIcon size={14} />
                              <span>اتصال</span>
                            </a>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Desktop Leads Table */}
                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-right text-xs">
                      <thead>
                        <tr className="border-b border-white/10 text-[#9A9AB0]">
                          <th className="pb-3 pr-2">الاسم</th>
                          <th className="pb-3 px-2">الموبايل</th>
                          <th className="pb-3 px-2">ملاحظة</th>
                          <th className="pb-3 pl-2 text-left">تواصل فوري</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/10">
                        {allCombinedLeads.map((lead) => {
                          const cleanWa = lead.visitor_phone.replace(/\D/g, '').replace(/^0/, '20');
                          return (
                            <tr key={lead.id}>
                              <td className="py-3.5 pr-2 font-bold text-white">
                                {lead.visitor_name}
                              </td>
                              <td className="py-3.5 px-2 font-mono text-[#C8C8D6]" dir="ltr">
                                {lead.visitor_phone}
                              </td>
                              <td className="py-3.5 px-2 text-[#9A9AB0]">
                                {lead.visitor_note || '—'}
                              </td>
                              <td className="py-3.5 pl-2 text-left">
                                <div className="inline-flex items-center gap-1.5">
                                  <a
                                    href={`https://wa.me/${cleanWa}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="min-h-[40px] px-3 py-1.5 bg-emerald-500/15 text-emerald-300 border border-emerald-500/35 rounded-lg font-bold inline-flex items-center gap-1"
                                  >
                                    <WhatsAppIcon size={13} />
                                    <span>واتساب</span>
                                  </a>
                                  <a
                                    href={`tel:${lead.visitor_phone}`}
                                    className="min-h-[40px] px-3 py-1.5 bg-white/5 text-white border border-white/10 rounded-lg font-bold inline-flex items-center gap-1"
                                  >
                                    <PhoneIcon size={13} />
                                    <span>اتصال</span>
                                  </a>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
              </div>
            </div>
          )}

          {/* ================= TAB 5B: GROWTH & AI ASSISTANT TOOLS ================= */}
          {activeSection === 'growth' && selectedCard && (
            <div className="flex flex-col gap-6">
              <ReviewsAssistantPanel
                key={`reviews-${selectedCard.id}`}
                cardId={selectedCard.id}
                initialPlaceId={selectedSocials.google_place_id || ''}
              />
            </div>
          )}

          {/* ================= TAB 6: AUTHORIZED COMPANY FLEET ================= */}
          {activeSection === 'companies' && hasFleetAccess && selectedCompany && (
            <div className="kuwi-glass p-5 sm:p-7 rounded-3xl flex flex-col gap-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-white/10">
                <div>
                  {companies.length > 1 ? (
                    <select
                      value={selectedCompany.id}
                      onChange={(e) => setSelectedCompanyId(e.target.value)}
                      className="min-h-[44px] px-4 py-2 text-sm font-bold kuwi-input"
                    >
                      {companies.map((co) => (
                        <option key={co.id} value={co.id} className="bg-[#13131A] text-white">
                          {co.name} ({co.batch_name})
                        </option>
                      ))}
                    </select>
                  ) : (
                    <>
                      <h2 className="text-xl font-black text-white">{selectedCompany.name}</h2>
                      <p className="text-xs text-[#C8C8D6] font-mono mt-0.5">
                        دفعة الأسطول: {selectedCompany.batch_name} • الكروت: {currentCompanyCards.length}
                      </p>
                    </>
                  )}
                </div>

                <Link
                  href={`/org/${selectedCompany.slug}`}
                  className="min-h-[44px] px-4 py-2 kuwi-cta-lime rounded-xl text-xs inline-flex items-center gap-1.5"
                >
                  <span>بوابة إدارة عهدة الموظفين</span>
                  <ArrowUpLeftIcon size={14} />
                </Link>
              </div>

              {selectedCard && (
                <div className="p-5 rounded-2xl bg-white/[0.04] border border-white/10">
                  <h3 className="text-sm font-black text-white mb-3">
                    نقل وتحديث عهدة كارت ({selectedCard.code}) لموظف
                  </h3>
                  <form onSubmit={handleCustodyReassign} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <input
                      type="text"
                      name="full_name"
                      required
                      defaultValue={selectedCard.business_card?.full_name || ''}
                      placeholder="اسم الموظف"
                      className="px-3.5 py-2 text-xs kuwi-input"
                    />
                    <input
                      type="text"
                      name="job_title"
                      defaultValue={selectedCard.business_card?.job_title || ''}
                      placeholder="المسمى الوظيفي"
                      className="px-3.5 py-2 text-xs kuwi-input"
                    />
                    <input
                      type="tel"
                      name="phone"
                      dir="ltr"
                      defaultValue={selectedCard.business_card?.phone || ''}
                      placeholder="رقم الموبايل"
                      className="px-3.5 py-2 text-xs font-mono text-left kuwi-input"
                    />
                    <label className="sm:col-span-2 flex items-center gap-2 cursor-pointer min-h-[44px]">
                      <input type="checkbox" name="clear_leads" className="w-4 h-4 accent-[#C8FF2E]" />
                      <span className="text-xs text-rose-300 font-bold">
                        مسح سجل العملاء السابق عند نقل الكارت لموظف جديد
                      </span>
                    </label>
                    <button
                      type="submit"
                      disabled={isPending}
                      className="min-h-[44px] px-4 py-2 kuwi-cta-violet rounded-xl text-xs cursor-pointer"
                    >
                      حفظ عهدة الموظف
                    </button>
                  </form>
                </div>
              )}

              <div className="overflow-x-auto">
                <table className="w-full text-right text-xs">
                  <thead>
                    <tr className="border-b border-white/10 text-[#9A9AB0]">
                      <th className="py-3 pr-2">الكود</th>
                      <th className="py-3 px-2">الموظف الحالي</th>
                      <th className="py-3 px-2">المسحات</th>
                      <th className="py-3 px-2">Leads</th>
                      <th className="py-3 pl-2 text-left">تعديل</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/10">
                    {currentCompanyCards.map((fc) => (
                      <tr key={fc.id}>
                        <td className="py-3 pr-2 font-mono font-bold text-white">{fc.code}</td>
                        <td className="py-3 px-2 font-bold text-[#C8C8D6]">
                          {fc.business_card?.full_name || 'غير معين'}
                        </td>
                        <td className="py-3 px-2 font-mono text-white">{fc.scan_count || 0}</td>
                        <td className="py-3 px-2 font-mono font-bold text-[#C8FF2E]">
                          {fc.leads?.length || 0}
                        </td>
                        <td className="py-3 pl-2 text-left">
                          <button
                            type="button"
                            onClick={() => {
                              handleCardSelect(fc.id);
                              setActiveSection('edit');
                            }}
                            className="min-h-[40px] px-3 py-1.5 kuwi-cta-violet rounded-lg text-xs cursor-pointer"
                          >
                            تعديل
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <TeamWorkspacePanel
                key={`team-${selectedCompany.id}`}
                companyId={selectedCompany.id}
                companyName={selectedCompany.name}
                companyCards={currentCompanyCards}
              />
            </div>
          )}
        </main>
      </div>

      {/* Floating Visible Toast Notification (always visible above mobile bottom bar) */}
      {(successMsg || errorMsg) && (
        <div
          role="status"
          className="fixed bottom-[calc(5.25rem+env(safe-area-inset-bottom))] lg:bottom-6 inset-x-3.5 z-50 max-w-md mx-auto pointer-events-auto"
        >
          <div
            className={`kuwi-glass-strong rounded-2xl px-4 py-3 border shadow-2xl flex items-center justify-between gap-3 text-xs font-bold ${
              errorMsg
                ? 'border-rose-500/60 text-rose-200'
                : 'border-[#C8FF2E]/60 text-[#C8FF2E]'
            }`}
          >
            <span className="leading-relaxed">{errorMsg || successMsg}</span>
            <button
              type="button"
              onClick={() => {
                setSuccessMsg(null);
                setErrorMsg(null);
              }}
              aria-label="إغلاق الإشعار"
              className="w-9 h-9 rounded-xl bg-white/10 text-white flex items-center justify-center shrink-0 cursor-pointer"
            >
              <CloseIcon size={14} />
            </button>
          </div>
        </div>
      )}

      {/* Mobile Bottom Tab Navigation (Apple HIG 44px+ targets) */}
      <nav
        aria-label="التنقل السفلي"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 kuwi-glass-strong border-t border-white/15 px-1.5 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))]"
      >
        <div className="max-w-lg mx-auto flex items-stretch justify-between gap-1">
          {navItems.map((item) => {
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveSection(item.id)}
                className={`flex-1 min-w-0 min-h-[52px] px-1 rounded-2xl flex flex-col items-center justify-center gap-1 text-[11px] font-bold transition cursor-pointer ${
                  active ? 'text-[#C8FF2E] bg-[#7C3AED]/25' : 'text-[#C8C8D6]'
                }`}
              >
                {item.icon}
                <span className="truncate max-w-full">{item.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {selectedCard && isSelectedCardFree && (
        <OrderCardModal
          open={orderModalOpen}
          onClose={() => setOrderModalOpen(false)}
          sourceCardId={selectedCard.id}
          sourceSlug={selectedCard.business_card?.slug}
          sourceSurface="dashboard"
          defaultName={selectedCard.business_card?.full_name || defaultDisplayName}
          defaultPhone={selectedCard.business_card?.whatsapp || selectedCard.business_card?.phone || ''}
          isOwner={true}
        />
      )}
    </div>
  );
}
