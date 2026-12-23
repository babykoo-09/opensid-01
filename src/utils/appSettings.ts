import { useEffect, useState } from 'react';

export const APP_SETTINGS_KEY = 'opensid_cfg_pengaturan/aplikasi';
export const MANDIRI_SETTINGS_KEY = 'opensid_cfg_layanan-mandiri/pengaturan-mandiri';
export const DISABLED_MODULES_KEY = 'opensid_disabled_modules_v1';
export const SETTINGS_UPDATED_EVENT = 'opensid_settings_updated';

export interface AppSettings {
  title: string;
  timezone: string;
  sebutanDesa: string;
  maintenance: 'Aktif' | 'Nonaktif';
}

export interface MandiriSettings {
  tampilWeb: 'Ya' | 'Tidak';
  daftarMandiri: 'Ya' | 'Tidak';
  pesanLogin: string;
}

export interface CombinedSettings {
  app: AppSettings;
  mandiri: MandiriSettings;
  disabledModules: string[];
  /** Convenience: true when Layanan Mandiri is enabled in Modul AND allowed on public site */
  isMandiriPublicVisible: boolean;
  /** Convenience: true when public site is in maintenance mode */
  isMaintenanceActive: boolean;
  /** Convenience: true when citizen self-registration/PIN assistance is allowed */
  isMandiriRegistrationAllowed: boolean;
}

export const DEFAULT_APP_SETTINGS: AppSettings = {
  title: 'OpenSID 2607.0.1',
  timezone: 'Asia/Jakarta (WIB)',
  sebutanDesa: 'Desa',
  maintenance: 'Nonaktif',
};

export const DEFAULT_MANDIRI_SETTINGS: MandiriSettings = {
  tampilWeb: 'Ya',
  daftarMandiri: 'Ya',
  pesanLogin: 'Silakan hubungi operator desa untuk mendapatkan kode PIN anda.',
};

export const TIMEZONE_OPTIONS = [
  'Asia/Jakarta (WIB)',
  'Asia/Makassar (WITA)',
  'Asia/Jayapura (WIT)',
] as const;

export const SEBUTAN_DESA_OPTIONS = [
  'Desa',
  'Kelurahan',
  'Nagari',
  'Kampung',
  'Gampong',
  'Pekon',
] as const;

function safeReadJson<T>(key: string): Partial<T> | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as Partial<T>;
  } catch {
    return null;
  }
}

export function loadAppSettings(): AppSettings {
  const saved = safeReadJson<Record<string, string>>(APP_SETTINGS_KEY);
  const maintenanceRaw = (saved?.maintenance ?? DEFAULT_APP_SETTINGS.maintenance).trim().toLowerCase();
  return {
    title: saved?.title?.trim() || DEFAULT_APP_SETTINGS.title,
    timezone: saved?.timezone?.trim() || DEFAULT_APP_SETTINGS.timezone,
    sebutanDesa: saved?.sebutanDesa?.trim() || DEFAULT_APP_SETTINGS.sebutanDesa,
    maintenance: maintenanceRaw === 'aktif' ? 'Aktif' : 'Nonaktif',
  };
}

export function loadMandiriSettings(): MandiriSettings {
  const saved = safeReadJson<Record<string, string>>(MANDIRI_SETTINGS_KEY);
  const tampilRaw = (saved?.tampilWeb ?? DEFAULT_MANDIRI_SETTINGS.tampilWeb).trim().toLowerCase();
  const daftarRaw = (saved?.daftarMandiri ?? DEFAULT_MANDIRI_SETTINGS.daftarMandiri).trim().toLowerCase();
  return {
    tampilWeb: tampilRaw === 'tidak' || tampilRaw === 'no' || tampilRaw === 'false' ? 'Tidak' : 'Ya',
    daftarMandiri: daftarRaw === 'tidak' || daftarRaw === 'no' || daftarRaw === 'false' ? 'Tidak' : 'Ya',
    pesanLogin: saved?.pesanLogin?.trim() || DEFAULT_MANDIRI_SETTINGS.pesanLogin,
  };
}

export function loadDisabledModules(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(DISABLED_MODULES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function emitSettingsUpdated(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(SETTINGS_UPDATED_EVENT));
  }
}

export function saveSettingsForKey(storageKey: string, values: Record<string, string>): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(`opensid_cfg_${storageKey}`, JSON.stringify(values));
  } catch {
    // ignore storage errors
  }
  emitSettingsUpdated();
}

export function getTimezoneMeta(timezoneSetting: string): { iana: string; label: string } {
  const lower = timezoneSetting.toLowerCase();
  if (lower.includes('makassar') || lower.includes('wita')) {
    return { iana: 'Asia/Makassar', label: 'WITA' };
  }
  if (lower.includes('jayapura') || lower.includes('wit')) {
    return { iana: 'Asia/Jayapura', label: 'WIT' };
  }
  return { iana: 'Asia/Jakarta', label: 'WIB' };
}

/** Formats village display label using the configured `sebutanDesa` (avoids double prefixing). */
export function formatVillageDisplayName(namaDesa: string, sebutanDesa: string): string {
  const cleanName = (namaDesa || '').trim();
  const cleanSebutan = (sebutanDesa || 'Desa').trim();
  if (!cleanName || cleanName === '-') return cleanSebutan;
  const lowerName = cleanName.toLowerCase();
  const prefixes = ['desa ', 'kelurahan ', 'nagari ', 'kampung ', 'gampong ', 'pekon '];
  for (const p of prefixes) {
    if (lowerName.startsWith(p)) {
      return `${cleanSebutan} ${cleanName.slice(p.length).trim()}`;
    }
  }
  return `${cleanSebutan} ${cleanName}`;
}

export function readCombinedSettings(): CombinedSettings {
  const app = loadAppSettings();
  const mandiri = loadMandiriSettings();
  const disabledModules = loadDisabledModules();
  const moduleMandiriActive = !disabledModules.includes('layanan-mandiri');
  return {
    app,
    mandiri,
    disabledModules,
    isMandiriPublicVisible: moduleMandiriActive && mandiri.tampilWeb === 'Ya',
    isMaintenanceActive: app.maintenance === 'Aktif',
    isMandiriRegistrationAllowed: moduleMandiriActive && mandiri.tampilWeb === 'Ya' && mandiri.daftarMandiri === 'Ya',
  };
}

export function useAppSettings(): CombinedSettings {
  const [settings, setSettings] = useState<CombinedSettings>(readCombinedSettings);

  useEffect(() => {
    const sync = () => setSettings(readCombinedSettings());
    window.addEventListener(SETTINGS_UPDATED_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(SETTINGS_UPDATED_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  return settings;
}
