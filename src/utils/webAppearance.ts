import { type CSSProperties, useEffect, useState } from 'react';

export const WEB_APPEARANCE_KEY = 'opensid_web_appearance_v1';
export const WEB_APPEARANCE_EVENT = 'opensid_web_appearance_updated';

export interface WebSlideItem {
  id: string;
  title: string;
  subtitle: string;
  imageUrl: string;
  buttonLabel: string;
  buttonUrl: string;
  active: boolean;
}

export interface WebTickerItem {
  id: string;
  text: string;
  active: boolean;
}

export type SliderHeight = 'compact' | 'standard' | 'tall';
export type TickerSpeed = 'slow' | 'normal' | 'fast';
export type TickerPreset = 'primary' | 'soft' | 'dark' | 'emerald' | 'amber';
export type CardRadius = 'sharp' | 'rounded' | 'soft';
export type WebFontFamily = 'Figtree' | 'Plus Jakarta Sans' | 'Inter' | 'Open Sans';

export interface WebSliderConfig {
  enabled: boolean;
  autoplay: boolean;
  intervalSec: number;
  height: SliderHeight;
  slides: WebSlideItem[];
}

export interface WebTickerConfig {
  enabled: boolean;
  badgeLabel: string;
  speed: TickerSpeed;
  preset: TickerPreset;
  items: WebTickerItem[];
}

export interface WebThemeConfig {
  presetId: string;
  primaryColor: string;
  accentColor: string;
  backgroundColor: string;
  surfaceColor: string;
  cardRadius: CardRadius;
  fontFamily: WebFontFamily;
}

export interface WebAppearanceConfig {
  slider: WebSliderConfig;
  ticker: WebTickerConfig;
  theme: WebThemeConfig;
  updatedAt?: string;
}

export interface ThemePresetDef {
  id: string;
  name: string;
  description: string;
  primaryColor: string;
  accentColor: string;
  backgroundColor: string;
  surfaceColor: string;
}

export const THEME_PRESETS: ThemePresetDef[] = [
  {
    id: 'medicare',
    name: 'Biru Klinis',
    description: 'Bersih, tenang, modern (default)',
    primaryColor: '#0077B6',
    accentColor: '#48CAE4',
    backgroundColor: '#FAFCFF',
    surfaceColor: '#FFFFFF',
  },
  {
    id: 'emerald',
    name: 'Hijau Lestari',
    description: 'Asri dan ramah pemerintahan desa',
    primaryColor: '#065F46',
    accentColor: '#34D399',
    backgroundColor: '#F5FAF7',
    surfaceColor: '#FFFFFF',
  },
  {
    id: 'crimson',
    name: 'Merah Nusantara',
    description: 'Tegas, berwibawa, elegan',
    primaryColor: '#991B1B',
    accentColor: '#F87171',
    backgroundColor: '#FDF9F9',
    surfaceColor: '#FFFFFF',
  },
  {
    id: 'navy',
    name: 'Biru Samudra',
    description: 'Resmi dan profesional',
    primaryColor: '#1E3A8A',
    accentColor: '#60A5FA',
    backgroundColor: '#F6F8FC',
    surfaceColor: '#FFFFFF',
  },
  {
    id: 'indigo',
    name: 'Ungu Harmoni',
    description: 'Kontemporer dan dinamis',
    primaryColor: '#4338CA',
    accentColor: '#818CF8',
    backgroundColor: '#F8F7FF',
    surfaceColor: '#FFFFFF',
  },
];

export const TICKER_PRESETS: {
  id: TickerPreset;
  label: string;
  barBg: string;
  barText: string;
  badgeBg: string;
  badgeText: string;
  border: string;
}[] = [
  {
    id: 'primary',
    label: 'Warna Tema',
    barBg: 'var(--web-primary, #0077B6)',
    barText: '#FFFFFF',
    badgeBg: 'rgba(255,255,255,0.2)',
    badgeText: '#FFFFFF',
    border: 'transparent',
  },
  {
    id: 'soft',
    label: 'Terang Lembut',
    barBg: '#F0F7FF',
    barText: '#0F172A',
    badgeBg: 'var(--web-primary, #0077B6)',
    badgeText: '#FFFFFF',
    border: '#CBD5E1',
  },
  {
    id: 'dark',
    label: 'Gelap',
    barBg: '#0F172A',
    barText: '#F8FAFC',
    badgeBg: '#38BDF8',
    badgeText: '#0F172A',
    border: '#1E293B',
  },
  {
    id: 'emerald',
    label: 'Hijau',
    barBg: '#065F46',
    barText: '#FFFFFF',
    badgeBg: '#34D399',
    badgeText: '#064E3B',
    border: '#047857',
  },
  {
    id: 'amber',
    label: 'Peringatan',
    barBg: '#FFFBEB',
    barText: '#92400E',
    badgeBg: '#D97706',
    badgeText: '#FFFFFF',
    border: '#FDE68A',
  },
];

export const RADIUS_OPTIONS: { id: CardRadius; label: string; px: string }[] = [
  { id: 'sharp', label: 'Tajam', px: '4px' },
  { id: 'rounded', label: 'Rapi', px: '10px' },
  { id: 'soft', label: 'Membulat', px: '18px' },
];

export const FONT_OPTIONS: WebFontFamily[] = [
  'Figtree',
  'Plus Jakarta Sans',
  'Inter',
  'Open Sans',
];

export const DEFAULT_WEB_APPEARANCE: WebAppearanceConfig = {
  slider: {
    enabled: true,
    autoplay: true,
    intervalSec: 5,
    height: 'standard',
    slides: [
      {
        id: 'slide-1',
        title: 'Selamat Datang di Portal Resmi Desa',
        subtitle:
          'Pusat informasi publik, transparansi anggaran, layanan kependudukan, dan berita terbaru pemerintah desa.',
        imageUrl: '',
        buttonLabel: 'Profil Desa',
        buttonUrl: '/profil-desa',
        active: true,
      },
      {
        id: 'slide-2',
        title: 'Transparansi Data & Statistik Warga',
        subtitle:
          'Pantau perkembangan demografi, wilayah administratif, dan informasi pembangunan desa secara terbuka.',
        imageUrl: '',
        buttonLabel: 'Lihat Statistik',
        buttonUrl: '/data-statistik',
        active: true,
      },
    ],
  },
  ticker: {
    enabled: true,
    badgeLabel: 'Info Desa',
    speed: 'normal',
    preset: 'primary',
    items: [
      {
        id: 'tick-1',
        text: 'Pelayanan administrasi kantor desa buka Senin–Jumat pukul 08.00–15.00.',
        active: true,
      },
      {
        id: 'tick-2',
        text: 'Warga diharapkan membawa e-KTP asli saat mengurus surat keterangan.',
        active: true,
      },
      {
        id: 'tick-3',
        text: 'Informasi berita dan data statistik desa diperbarui secara berkala.',
        active: true,
      },
    ],
  },
  theme: {
    presetId: 'medicare',
    primaryColor: '#0077B6',
    accentColor: '#48CAE4',
    backgroundColor: '#FAFCFF',
    surfaceColor: '#FFFFFF',
    cardRadius: 'rounded',
    fontFamily: 'Figtree',
  },
};

export function cloneAppearance(config: WebAppearanceConfig): WebAppearanceConfig {
  return {
    slider: {
      ...config.slider,
      slides: config.slider.slides.map((s) => ({ ...s })),
    },
    ticker: {
      ...config.ticker,
      items: config.ticker.items.map((t) => ({ ...t })),
    },
    theme: { ...config.theme },
    updatedAt: config.updatedAt,
  };
}

export function loadWebAppearance(): WebAppearanceConfig {
  if (typeof window === 'undefined') return cloneAppearance(DEFAULT_WEB_APPEARANCE);
  try {
    const raw = window.localStorage.getItem(WEB_APPEARANCE_KEY);
    if (!raw) return cloneAppearance(DEFAULT_WEB_APPEARANCE);
    const parsed = JSON.parse(raw) as Partial<WebAppearanceConfig>;
    return {
      slider: {
        ...DEFAULT_WEB_APPEARANCE.slider,
        ...(parsed.slider ?? {}),
        slides: Array.isArray(parsed.slider?.slides)
          ? parsed.slider.slides
          : cloneAppearance(DEFAULT_WEB_APPEARANCE).slider.slides,
      },
      ticker: {
        ...DEFAULT_WEB_APPEARANCE.ticker,
        ...(parsed.ticker ?? {}),
        items: Array.isArray(parsed.ticker?.items)
          ? parsed.ticker.items
          : cloneAppearance(DEFAULT_WEB_APPEARANCE).ticker.items,
      },
      theme: {
        ...DEFAULT_WEB_APPEARANCE.theme,
        ...(parsed.theme ?? {}),
      },
      updatedAt: parsed.updatedAt,
    };
  } catch {
    return cloneAppearance(DEFAULT_WEB_APPEARANCE);
  }
}

export function saveWebAppearance(config: WebAppearanceConfig): WebAppearanceConfig {
  const saved: WebAppearanceConfig = {
    ...cloneAppearance(config),
    updatedAt: new Date().toISOString(),
  };
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(WEB_APPEARANCE_KEY, JSON.stringify(saved));
    } catch {
      // Ignore quota errors
    }
    window.dispatchEvent(new CustomEvent(WEB_APPEARANCE_EVENT));
  }
  return saved;
}

export function resetWebAppearance(): WebAppearanceConfig {
  return saveWebAppearance(DEFAULT_WEB_APPEARANCE);
}

export function useWebAppearance(): WebAppearanceConfig {
  const [config, setConfig] = useState<WebAppearanceConfig>(loadWebAppearance);

  useEffect(() => {
    const sync = () => setConfig(loadWebAppearance());
    window.addEventListener(WEB_APPEARANCE_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(WEB_APPEARANCE_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  return config;
}

export function getRadiusPx(radius: CardRadius): string {
  return RADIUS_OPTIONS.find((r) => r.id === radius)?.px ?? '10px';
}

export function getThemeCssVars(theme: WebThemeConfig): CSSProperties {
  return {
    '--web-primary': theme.primaryColor,
    '--web-accent': theme.accentColor,
    '--web-bg': theme.backgroundColor,
    '--web-surface': theme.surfaceColor,
    '--web-radius': getRadiusPx(theme.cardRadius),
    '--web-font': `"${theme.fontFamily}", ui-sans-serif, system-ui, sans-serif`,
  } as CSSProperties;
}

export function getTickerDurationSec(speed: TickerSpeed): number {
  if (speed === 'slow') return 36;
  if (speed === 'fast') return 14;
  return 24;
}
