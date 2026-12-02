'use client';

import React from 'react';
import { CardDesignLayout, CardSurfaceTheme } from '@/types/smart-cards';
import {
  DownloadIcon,
  FacebookIcon,
  GlobeIcon,
  InstagramIcon,
  LinkedInIcon,
  PhoneIcon,
  TelegramIcon,
  TikTokIcon,
  WhatsAppIcon,
  XSocialIcon,
  YouTubeIcon,
} from '@/components/ui/Icons';

export interface LiveCardMiniPreviewProps {
  fullName?: string;
  jobTitle?: string;
  company?: string;
  bio?: string;
  phone?: string;
  whatsapp?: string;
  avatarUrl?: string;
  theme?: CardSurfaceTheme;
  designLayout?: CardDesignLayout;
  linkedin?: string;
  instagram?: string;
  facebook?: string;
  tiktok?: string;
  telegram?: string;
  x?: string;
  youtube?: string;
  website?: string;
  visibleFields?: Record<string, boolean>;
  compact?: boolean;
}

export const CARD_THEME_PRESETS: Record<
  CardSurfaceTheme,
  {
    label: string;
    cardBg: string;
    tileBg: string;
    text: string;
    muted: string;
    ctaBg: string;
    ctaText: string;
    thumbHeader: string;
    thumbAccent: string;
  }
> = {
  obsidian: {
    label: 'أوبسيديان',
    cardBg: 'bg-[#0E0E15] border-[#7C3AED]/40',
    tileBg: 'bg-white/[0.06] border-white/10',
    text: 'text-white',
    muted: 'text-[#C8C8D6]',
    ctaBg: 'bg-[#C8FF2E]',
    ctaText: 'text-[#0B0B0F]',
    thumbHeader: 'from-[#1B1330] to-[#0B0B0F]',
    thumbAccent: '#C8FF2E',
  },
  titanium: {
    label: 'تيتانيوم',
    cardBg: 'bg-[#191B22] border-white/15',
    tileBg: 'bg-white/[0.07] border-white/12',
    text: 'text-white',
    muted: 'text-[#C8C8D6]',
    ctaBg: 'bg-white',
    ctaText: 'text-[#0B0B0F]',
    thumbHeader: 'from-[#2D313E] to-[#14161D]',
    thumbAccent: '#FFFFFF',
  },
  pearl: {
    label: 'لؤلؤي فاتح',
    cardBg: 'bg-[#F8F8FB] border-neutral-300',
    tileBg: 'bg-white border-neutral-200',
    text: 'text-[#0B0B0F]',
    muted: 'text-neutral-600',
    ctaBg: 'bg-[#7C3AED]',
    ctaText: 'text-white',
    thumbHeader: 'from-[#FFFFFF] to-[#E9E9F0]',
    thumbAccent: '#7C3AED',
  },
  emerald: {
    label: 'زمردي',
    cardBg: 'bg-[#0C1814] border-emerald-400/35',
    tileBg: 'bg-emerald-950/50 border-emerald-400/20',
    text: 'text-white',
    muted: 'text-emerald-200',
    ctaBg: 'bg-emerald-400',
    ctaText: 'text-[#0B0B0F]',
    thumbHeader: 'from-[#0E3226] to-[#08130F]',
    thumbAccent: '#34D399',
  },
  amber: {
    label: 'ذهبي ملكي',
    cardBg: 'bg-[#18140C] border-amber-400/35',
    tileBg: 'bg-amber-950/40 border-amber-400/20',
    text: 'text-white',
    muted: 'text-amber-200',
    ctaBg: 'bg-amber-400',
    ctaText: 'text-[#0B0B0F]',
    thumbHeader: 'from-[#35280D] to-[#141008]',
    thumbAccent: '#FBBF24',
  },
};

export default function LiveCardMiniPreview({
  fullName,
  jobTitle,
  company,
  bio,
  phone,
  whatsapp,
  avatarUrl,
  theme = 'obsidian',
  designLayout = 'classic',
  linkedin,
  instagram,
  facebook,
  tiktok,
  telegram,
  x,
  youtube,
  website,
  visibleFields,
  compact = false,
}: LiveCardMiniPreviewProps) {
  const palette = CARD_THEME_PRESETS[theme] || CARD_THEME_PRESETS.obsidian;
  const isVisible = (key: string) => !visibleFields || visibleFields[key] !== false;

  const displayName = (fullName || '').trim() || 'اسمك الكامل';
  const subtitle = [jobTitle?.trim(), company?.trim()].filter(Boolean).join(' • ');

  const activeSocials = [
    { key: 'linkedin', value: linkedin, icon: <LinkedInIcon size={15} /> },
    { key: 'instagram', value: instagram, icon: <InstagramIcon size={15} /> },
    { key: 'facebook', value: facebook, icon: <FacebookIcon size={15} /> },
    { key: 'tiktok', value: tiktok, icon: <TikTokIcon size={15} /> },
    { key: 'telegram', value: telegram, icon: <TelegramIcon size={15} /> },
    { key: 'x', value: x, icon: <XSocialIcon size={15} /> },
    { key: 'youtube', value: youtube, icon: <YouTubeIcon size={15} /> },
    { key: 'website', value: website, icon: <GlobeIcon size={15} /> },
  ].filter((item) => Boolean(item.value?.trim()) && isVisible(item.key));

  const isExecutive = designLayout === 'executive';
  const isSplitGlass = designLayout === 'split_glass';
  const isCompactBio = designLayout === 'compact_bio';
  const isCreatorGrid = designLayout === 'creator_grid';

  return (
    <div
      className={`rounded-3xl border overflow-hidden ${compact ? 'p-4 gap-3.5' : 'p-5 sm:p-6 gap-4'} flex flex-col shadow-2xl transition-colors duration-300 ${palette.cardBg}`}
      dir="rtl"
    >
      {isSplitGlass && (
        <div className="h-2.5 -mx-6 -mt-6 mb-1 bg-gradient-to-l from-[#7C3AED] via-[#A78BFA] to-[#C8FF2E]" />
      )}

      <div className="flex items-center justify-between">
        <span className={`text-[11px] font-bold ${palette.muted}`}>KUWI NFC</span>
        <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#C8FF2E]">
          <span className="w-2 h-2 rounded-full bg-[#C8FF2E]" />
          <span>معاينة حية</span>
        </span>
      </div>

      <div className={isExecutive ? 'flex items-center gap-3 text-right' : 'text-center'}>
        <div
          className={`${compact || isExecutive ? 'w-14 h-14 text-lg' : 'w-18 h-18 text-2xl'} rounded-full border ${
            isExecutive ? 'shrink-0' : 'mx-auto mb-2.5'
          } overflow-hidden flex items-center justify-center font-black ${palette.tileBg} ${palette.text}`}
        >
          {avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={avatarUrl} alt={displayName} className="w-full h-full object-cover" />
          ) : (
            <span>{displayName.charAt(0).toUpperCase()}</span>
          )}
        </div>

        <div className="min-w-0 flex-1">
          <div className={`${compact ? 'text-base' : 'text-xl'} font-black ${palette.text} truncate`}>
            {displayName}
          </div>
          <div className={`text-xs mt-0.5 ${palette.muted} truncate`}>
            {subtitle || 'المسمى الوظيفي • الشركة'}
          </div>

          {bio?.trim() && isVisible('bio') && !compact && !isCompactBio && (
            <p className={`text-xs mt-2 leading-relaxed line-clamp-2 ${palette.muted}`}>
              {bio.trim()}
            </p>
          )}
        </div>
      </div>

      <div
        className={`min-h-[42px] py-2 px-4 rounded-xl text-xs font-bold flex items-center justify-center gap-2 ${palette.ctaBg} ${palette.ctaText}`}
      >
        <DownloadIcon size={14} />
        <span>حفظ جهة الاتصال (.vcf)</span>
      </div>

      <div className="grid grid-cols-2 gap-2">
        {isVisible('phone') && (
          <div className={`p-2.5 rounded-xl border text-xs flex items-center justify-between ${palette.tileBg} ${palette.text}`}>
            <span className="truncate font-mono" dir="ltr">
              {phone?.trim() || 'رقم الموبايل'}
            </span>
            <PhoneIcon size={14} className={palette.muted} />
          </div>
        )}
        {isVisible('whatsapp') && (
          <div className={`p-2.5 rounded-xl border text-xs flex items-center justify-between ${palette.tileBg} ${palette.text}`}>
            <span className="truncate">{whatsapp?.trim() ? 'واتساب جاهز' : 'واتساب'}</span>
            <WhatsAppIcon size={14} className="text-emerald-400" />
          </div>
        )}
      </div>

      {activeSocials.length > 0 && (
        <div
          className={
            isCreatorGrid
              ? 'grid grid-cols-4 gap-2 pt-0.5'
              : 'flex flex-wrap items-center justify-center gap-2 pt-0.5'
          }
        >
          {activeSocials.map((s) => (
            <span
              key={s.key}
              className={`${isCreatorGrid ? 'w-full h-9' : 'w-8 h-8'} rounded-lg border flex items-center justify-center ${palette.tileBg} ${palette.text}`}
            >
              {s.icon}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
