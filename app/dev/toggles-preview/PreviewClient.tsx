'use client';

import React from 'react';
import { useSearchParams } from 'next/navigation';
import UnifiedClientDashboard from '@/components/dashboard/UnifiedClientDashboard';
import SmartBusinessCardClient from '@/components/cards/SmartBusinessCardClient';
import { Toggle } from '@/components/ui/Toggle';
import {
  BusinessCard,
  CardWithDetails,
  PRIVACY_PRESET_FIELDS,
} from '@/types/smart-cards';

const MOCK_BUSINESS_CARD: BusinessCard = {
  id: 'bc-preview-1',
  card_id: 'card-preview-1',
  slug: 'ahmed-preview',
  full_name: 'أحمد منصور',
  job_title: 'مدير تطوير الأعمال',
  company: 'KUWI Tech',
  bio: 'نساعد الشركات والأفراد على مشاركة بياناتهم بلمسة واحدة.',
  avatar_url: null,
  theme_color: '#7C3AED',
  phone: '+201001234567',
  whatsapp: '+201001234567',
  email: 'ahmed@kuwi.eg',
  website: 'https://kuwi.eg',
  instapay_url: 'https://ipn.eg/S/ahmedmansour/instapay/123456',
  vodafone_cash: '01001234567',
  google_review_url: null,
  privacy_preset: 'work',
  privacy_mode_active: true,
  profile_label: 'العمل',
  is_primary: true,
  social_links: {
    phone2: '+201112345678',
    linkedin: 'https://linkedin.com/in/ahmedmansour',
    instagram: 'ahmed.mansour',
    facebook: 'ahmed.mansour.eg',
    tiktok: 'ahmedmansour',
    telegram: 'ahmedmansour',
    surface_theme: 'obsidian',
    design_layout: 'classic',
    privacy_preset: 'work',
    privacy_mode_active: true,
    visible_fields: { ...PRIVACY_PRESET_FIELDS.work },
  },
  is_active: true,
  created_at: '2026-12-01T10:00:00.000Z',
};

const MOCK_CARD: CardWithDetails = {
  id: 'card-preview-1',
  code: 'KUWI01',
  owner_id: 'user-preview-1',
  product: 'business',
  status: 'active',
  target_url: null,
  batch_name: null,
  is_free_profile: false,
  created_at: '2026-12-01T10:00:00.000Z',
  business_card: MOCK_BUSINESS_CARD,
  scan_count: 142,
  leads: [],
  rawAnalytics: {
    scans: [],
    events: [],
    leads: [],
  },
};

export default function PreviewClient() {
  const searchParams = useSearchParams();
  const view = searchParams.get('view') || 'dashboard';
  const dir = searchParams.get('dir') === 'ltr' ? 'ltr' : 'rtl';

  return (
    <div dir={dir}>
      {view === 'toggle-rtl' ? (
        <div className="min-h-screen bg-[#0B0B0F] p-6 flex flex-col gap-6">
          <div dir="rtl" className="flex items-center gap-4">
            <Toggle id="test-rtl-on" checked={true} onChange={() => {}} ariaLabel="RTL ON" />
            <Toggle id="test-rtl-off" checked={false} onChange={() => {}} ariaLabel="RTL OFF" />
          </div>
          <div dir="ltr" className="flex items-center gap-4">
            <Toggle id="test-ltr-on" checked={true} onChange={() => {}} ariaLabel="LTR ON" />
            <Toggle id="test-ltr-off" checked={false} onChange={() => {}} ariaLabel="LTR OFF" />
          </div>
        </div>
      ) : view === 'card' ? (
        <SmartBusinessCardClient
          card={MOCK_BUSINESS_CARD}
          cardId={MOCK_CARD.id}
          isOwner={true}
          isFreeProfile={false}
          isLost={false}
        />
      ) : (
        <UnifiedClientDashboard
          cards={[MOCK_CARD]}
          companies={[]}
          fleetCards={[]}
          loyaltyPrograms={[]}
          userEmail="ahmed@kuwi.eg"
          defaultDisplayName="أحمد منصور"
          isSuperAdmin={false}
          canAccessLoyalty={false}
        />
      )}
    </div>
  );
}
