import { BusinessCard } from '@/types/smart-cards';

export interface AppleWalletPassStructure {
  formatVersion: 1;
  passTypeIdentifier: string;
  serialNumber: string;
  teamIdentifier: string;
  organizationName: string;
  description: string;
  foregroundColor: string;
  backgroundColor: string;
  labelColor: string;
  logoText: string;
  barcodes: Array<{
    message: string;
    format: 'PKBarcodeFormatQR';
    messageEncoding: 'iso-8859-1';
    altText: string;
  }>;
  generic: {
    primaryFields: Array<{ key: string; label: string; value: string }>;
    secondaryFields: Array<{ key: string; label: string; value: string }>;
    auxiliaryFields: Array<{ key: string; label: string; value: string }>;
    backFields: Array<{ key: string; label: string; value: string }>;
  };
  kuwiMeta: {
    signingRequired: true;
    note: string;
  };
}

export interface GoogleWalletPassStructure {
  genericClass: {
    id: string;
    classTemplateInfo?: {
      cardTemplateOverride?: {
        cardRowTemplateInfos: Array<Record<string, unknown>>;
      };
    };
  };
  genericObject: {
    id: string;
    classId: string;
    cardTitle: {
      defaultValue: { language: string; value: string };
    };
    subheader?: {
      defaultValue: { language: string; value: string };
    };
    header: {
      defaultValue: { language: string; value: string };
    };
    hexBackgroundColor: string;
    barcode: {
      type: 'QR_CODE';
      value: string;
      alternateText: string;
    };
    textModulesData: Array<{
      id: string;
      header: string;
      body: string;
    }>;
  };
  kuwiMeta: {
    signingRequired: true;
    note: string;
  };
}

export function buildWalletProfileUrl(slug: string, origin: string): string {
  const cleanOrigin = (origin || 'https://kuwi.eg').replace(/\/+$/, '');
  return `${cleanOrigin}/c/${encodeURIComponent(slug)}?src=qr`;
}

/**
 * Generates a structural Apple Wallet pass.json payload (never faking a PKCS#7 signature).
 * See docs/wallet-passes.md for production PassKit certificate signing steps.
 */
export function buildAppleWalletPassJson(
  card: Pick<BusinessCard, 'slug' | 'full_name' | 'job_title' | 'company' | 'phone' | 'email' | 'website'>,
  origin: string
): AppleWalletPassStructure {
  const profileUrl = buildWalletProfileUrl(card.slug, origin);
  const roleSubtitle = [card.job_title, card.company].filter(Boolean).join(' • ') || 'Digital Business Card';

  return {
    formatVersion: 1,
    passTypeIdentifier: process.env.APPLE_PASS_TYPE_ID || 'pass.eg.kuwi.smartcard',
    serialNumber: `kuwi-${card.slug}`,
    teamIdentifier: process.env.APPLE_TEAM_ID || 'TEAM_ID_REQUIRED',
    organizationName: 'KUWI Smart Cards',
    description: `${card.full_name} — KUWI Smart Card`,
    foregroundColor: 'rgb(255, 255, 255)',
    backgroundColor: 'rgb(11, 11, 15)',
    labelColor: 'rgb(200, 255, 46)',
    logoText: 'KUWI',
    barcodes: [
      {
        message: profileUrl,
        format: 'PKBarcodeFormatQR',
        messageEncoding: 'iso-8859-1',
        altText: card.full_name,
      },
    ],
    generic: {
      primaryFields: [
        {
          key: 'full_name',
          label: 'الاسم',
          value: card.full_name || 'KUWI Member',
        },
      ],
      secondaryFields: [
        {
          key: 'role',
          label: 'المسمى / الشركة',
          value: roleSubtitle,
        },
      ],
      auxiliaryFields: [
        ...(card.phone ? [{ key: 'phone', label: 'الموبايل', value: card.phone }] : []),
        ...(card.email ? [{ key: 'email', label: 'الإيميل', value: card.email }] : []),
      ],
      backFields: [
        {
          key: 'profile_url',
          label: 'رابط البطاقة الرقمية',
          value: profileUrl,
        },
        ...(card.website
          ? [{ key: 'website', label: 'الموقع الإلكتروني', value: card.website }]
          : []),
      ],
    },
    kuwiMeta: {
      signingRequired: true,
      note: 'Structural pass.json only. Production .pkpass bundles require Apple Pass Type ID certificate, WWDR certificate, and PKCS#7 signature (see docs/wallet-passes.md).',
    },
  };
}

/**
 * Generates a structural Google Wallet GenericClass + GenericObject payload.
 * Requires Google Wallet Issuer ID + RS256 Service Account JWT signing in production.
 */
export function buildGoogleWalletPassObject(
  card: Pick<BusinessCard, 'slug' | 'full_name' | 'job_title' | 'company' | 'phone' | 'email' | 'website'>,
  origin: string
): GoogleWalletPassStructure {
  const issuerId = process.env.GOOGLE_WALLET_ISSUER_ID || 'ISSUER_ID_REQUIRED';
  const classId = `${issuerId}.kuwi_smart_card_v1`;
  const safeSlugId = card.slug.replace(/[^a-zA-Z0-9._-]/g, '_');
  const objectId = `${issuerId}.${safeSlugId}`;
  const profileUrl = buildWalletProfileUrl(card.slug, origin);
  const roleSubtitle = [card.job_title, card.company].filter(Boolean).join(' • ') || 'KUWI Smart Card';

  return {
    genericClass: {
      id: classId,
    },
    genericObject: {
      id: objectId,
      classId,
      cardTitle: {
        defaultValue: {
          language: 'ar-EG',
          value: 'KUWI Smart Card',
        },
      },
      subheader: {
        defaultValue: {
          language: 'ar-EG',
          value: roleSubtitle,
        },
      },
      header: {
        defaultValue: {
          language: 'ar-EG',
          value: card.full_name || 'KUWI Member',
        },
      },
      hexBackgroundColor: '#0B0B0F',
      barcode: {
        type: 'QR_CODE',
        value: profileUrl,
        alternateText: card.full_name,
      },
      textModulesData: [
        ...(card.phone ? [{ id: 'phone', header: 'الموبايل', body: card.phone }] : []),
        ...(card.email ? [{ id: 'email', header: 'الإيميل', body: card.email }] : []),
        { id: 'profile', header: 'رابط البطاقة', body: profileUrl },
      ],
    },
    kuwiMeta: {
      signingRequired: true,
      note: 'Structural Google Wallet GenericClass + GenericObject JSON. Generating a live Add-to-Google-Wallet JWT link requires a Google Wallet Issuer ID and Service Account RS256 private key (see docs/wallet-passes.md).',
    },
  };
}
