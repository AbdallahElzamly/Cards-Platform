import { CardDesignLayout, QrCustomConfig } from '@/types/smart-cards';

export interface QrContrastCheckResult {
  valid: boolean;
  contrastRatio: number;
  isInverted: boolean;
  level: 'excellent' | 'good' | 'unsafe';
  messageAr: string;
}

export interface QrPresetOption {
  id: string;
  label: string;
  fgColor: string;
  bgColor: string;
}

export interface CardDesignLayoutOption {
  id: CardDesignLayout;
  label: string;
  description: string;
}

export const DEFAULT_QR_CONFIG: QrCustomConfig = {
  fgColor: '#0B0B0F',
  bgColor: '#FFFFFF',
  margin: 3,
  frameLabel: '',
};

export const CURATED_QR_PRESETS: QrPresetOption[] = [
  { id: 'obsidian', label: 'أوبسيديان كلاسيك', fgColor: '#0B0B0F', bgColor: '#FFFFFF' },
  { id: 'violet', label: 'بنفسجي KUWI', fgColor: '#4C1D95', bgColor: '#FFFFFF' },
  { id: 'slate', label: 'رمادي تنفيذي', fgColor: '#1E293B', bgColor: '#F8FAFC' },
  { id: 'forest', label: 'أخضر داكن', fgColor: '#064E3B', bgColor: '#FFFFFF' },
  { id: 'midnight', label: 'ليلي هادئ', fgColor: '#171726', bgColor: '#F3F4F6' },
];

export const CARD_DESIGN_LAYOUTS: CardDesignLayoutOption[] = [
  { id: 'classic', label: 'الكلاسيكي', description: 'صورة دائرية بالمنتصف وأزرار تواصل مرتبة' },
  { id: 'executive', label: 'التنفيذي', description: 'ترويسة أفقية مدمجة لشركات الأعمال' },
  { id: 'split_glass', label: 'زجاجي مقسّم', description: 'شريط علوي ملون يبرز الاسم والوظيفة' },
  { id: 'compact_bio', label: 'مختصر سريع', description: 'تركيز مباشر على الحفظ والاتصال الفوري' },
  { id: 'creator_grid', label: 'صانع محتوى', description: 'عرض الروابط في شبكة مزدوجة واضحة' },
];

const HEX_COLOR_REGEX = /^#[0-9A-Fa-f]{6}$/;

export function isValidHexColor(hex: string | null | undefined): boolean {
  return Boolean(hex && HEX_COLOR_REGEX.test(hex.trim()));
}

export function parseHexColor(hex: string): { r: number; g: number; b: number } | null {
  const trimmed = (hex || '').trim();
  if (!HEX_COLOR_REGEX.test(trimmed)) return null;
  const r = Number.parseInt(trimmed.slice(1, 3), 16);
  const g = Number.parseInt(trimmed.slice(3, 5), 16);
  const b = Number.parseInt(trimmed.slice(5, 7), 16);
  return { r, g, b };
}

function toLinearChannel(c8: number): number {
  const srgb = c8 / 255;
  return srgb <= 0.03928 ? srgb / 12.92 : Math.pow((srgb + 0.055) / 1.055, 2.4);
}

export function getRelativeLuminance(hex: string): number | null {
  const rgb = parseHexColor(hex);
  if (!rgb) return null;
  const r = toLinearChannel(rgb.r);
  const g = toLinearChannel(rgb.g);
  const b = toLinearChannel(rgb.b);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function getContrastRatio(fgHex: string, bgHex: string): number {
  const l1 = getRelativeLuminance(fgHex);
  const l2 = getRelativeLuminance(bgHex);
  if (l1 === null || l2 === null) return 0;
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return Math.round(((lighter + 0.05) / (darker + 0.05)) * 100) / 100;
}

/**
 * Enforces WCAG >= 4.5:1 AND dark foreground on light background polarity
 * so QR remains reliably scannable across iOS & Android cameras.
 */
export function validateQrColors(fgHex: string, bgHex: string): QrContrastCheckResult {
  if (!isValidHexColor(fgHex) || !isValidHexColor(bgHex)) {
    return {
      valid: false,
      contrastRatio: 0,
      isInverted: false,
      level: 'unsafe',
      messageAr: 'صيغة اللون غير صحيحة. استخدم كود #RRGGBB مثل #0B0B0F.',
    };
  }

  const fgLum = getRelativeLuminance(fgHex)!;
  const bgLum = getRelativeLuminance(bgHex)!;
  const contrastRatio = getContrastRatio(fgHex, bgHex);
  const isInverted = fgLum >= bgLum;

  if (isInverted) {
    return {
      valid: false,
      contrastRatio,
      isInverted: true,
      level: 'unsafe',
      messageAr: 'لازم لون مربعات الـ QR يكون أغمق من لون الخلفية عشان الكاميرا تقراه بسهولة.',
    };
  }

  if (contrastRatio < 4.5) {
    return {
      valid: false,
      contrastRatio,
      isInverted: false,
      level: 'unsafe',
      messageAr: `التباين (${contrastRatio}:1) ضعيف جداً وممكن ما يتقريش بالكاميرا. الحد الأدنى 4.5:1.`,
    };
  }

  if (contrastRatio >= 7) {
    return {
      valid: true,
      contrastRatio,
      isInverted: false,
      level: 'excellent',
      messageAr: `تباين ممتاز (${contrastRatio}:1) — مضمون للمسح السريع على الطباعة والشاشات.`,
    };
  }

  return {
    valid: true,
    contrastRatio,
    isInverted: false,
    level: 'good',
    messageAr: `تباين مقبول (${contrastRatio}:1) — قابل للمسح على كاميرات الموبايل.`,
  };
}

export function sanitizeQrCustomConfig(raw: Partial<QrCustomConfig> | null | undefined): QrCustomConfig {
  const fg = (raw?.fgColor || DEFAULT_QR_CONFIG.fgColor).trim().toUpperCase();
  const bg = (raw?.bgColor || DEFAULT_QR_CONFIG.bgColor).trim().toUpperCase();
  const check = validateQrColors(fg, bg);
  const margin =
    typeof raw?.margin === 'number' && Number.isFinite(raw.margin)
      ? Math.min(5, Math.max(2, Math.round(raw.margin)))
      : 3;
  const frameLabel =
    typeof raw?.frameLabel === 'string' ? raw.frameLabel.trim().slice(0, 40) : '';

  if (!check.valid) {
    return {
      fgColor: DEFAULT_QR_CONFIG.fgColor,
      bgColor: DEFAULT_QR_CONFIG.bgColor,
      margin,
      frameLabel,
    };
  }

  return {
    fgColor: fg,
    bgColor: bg,
    margin,
    frameLabel,
  };
}

export function isValidCardDesignLayout(val: unknown): val is CardDesignLayout {
  return (
    val === 'classic' ||
    val === 'executive' ||
    val === 'split_glass' ||
    val === 'compact_bio' ||
    val === 'creator_grid'
  );
}
