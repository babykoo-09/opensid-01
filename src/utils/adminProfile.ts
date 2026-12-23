import { DEFAULT_ADMIN_CREDENTIALS } from '../data/initialSeed';

export const ADMIN_PROFILE_STORAGE_KEY = 'opensid_admin_profile_v1';
export const ADMIN_PROFILE_EVENT = 'opensid:admin-profile-updated';

export interface AdminLoginLog {
  id: string;
  timestamp: string;
  device: string;
  status: 'Berhasil' | 'Gagal' | 'Keluar';
}

export interface AdminProfile {
  username: string;
  email: string;
  emailVerified: boolean;
  fullName: string;
  roleLabel: string;
  avatarUrl: string;
  password: string;
  otpEnabled: boolean;
  otpMethod: 'email' | 'authenticator';
  requireDeleteConfirm: boolean;
  sessionTimeoutMinutes: 15 | 30 | 60 | 120;
  passwordUpdatedAt: string;
  /** Kode desa aktif yang terikat pada akun admin ini (satu admin = satu desa) */
  kode_desa: string;
  loginLogs: AdminLoginLog[];
}

export function getBrowserDeviceLabel(): string {
  if (typeof navigator === 'undefined') return 'Peramban Web';
  const ua = navigator.userAgent;
  let browser = 'Peramban Web';
  if (ua.includes('Edg/')) browser = 'Microsoft Edge';
  else if (ua.includes('Chrome/')) browser = 'Google Chrome';
  else if (ua.includes('Firefox/')) browser = 'Mozilla Firefox';
  else if (ua.includes('Safari/') && !ua.includes('Chrome/')) browser = 'Safari';

  let os = 'Desktop';
  if (ua.includes('Windows')) os = 'Windows';
  else if (ua.includes('Mac OS')) os = 'macOS';
  else if (ua.includes('Android')) os = 'Android';
  else if (ua.includes('iPhone') || ua.includes('iPad')) os = 'iOS';
  else if (ua.includes('Linux')) os = 'Linux';

  return `${browser} · ${os}`;
}

export function createDefaultAdminProfile(): AdminProfile {
  return {
    username: DEFAULT_ADMIN_CREDENTIALS.username,
    email: 'admin@desa.id',
    emailVerified: false,
    fullName: 'Administrator',
    roleLabel: 'Administrator Utama',
    avatarUrl: '',
    password: DEFAULT_ADMIN_CREDENTIALS.password,
    otpEnabled: false,
    otpMethod: 'email',
    requireDeleteConfirm: true,
    sessionTimeoutMinutes: 60,
    passwordUpdatedAt: '',
    kode_desa: '',
    loginLogs: [
      {
        id: 'log-init-1',
        timestamp: new Date().toISOString(),
        device: getBrowserDeviceLabel(),
        status: 'Berhasil',
      },
    ],
  };
}

export function loadAdminProfile(): AdminProfile {
  const fallback = createDefaultAdminProfile();
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(ADMIN_PROFILE_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<AdminProfile>;
    if (!parsed || typeof parsed !== 'object') return fallback;
    return {
      ...fallback,
      ...parsed,
      username: typeof parsed.username === 'string' && parsed.username.trim()
        ? parsed.username.trim()
        : fallback.username,
      password: typeof parsed.password === 'string' && parsed.password.length > 0
        ? parsed.password
        : fallback.password,
      kode_desa: typeof parsed.kode_desa === 'string' ? parsed.kode_desa.trim() : '',
      loginLogs: Array.isArray(parsed.loginLogs) && parsed.loginLogs.length > 0
        ? parsed.loginLogs.slice(0, 15)
        : fallback.loginLogs,
    };
  } catch {
    return fallback;
  }
}

export function saveAdminProfile(next: AdminProfile): AdminProfile {
  const normalized: AdminProfile = {
    ...next,
    loginLogs: next.loginLogs.slice(0, 15),
  };
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(ADMIN_PROFILE_STORAGE_KEY, JSON.stringify(normalized));
      window.dispatchEvent(new CustomEvent(ADMIN_PROFILE_EVENT, { detail: normalized }));
    } catch {
      // Ignore storage quota errors
    }
  }
  return normalized;
}

export function appendAdminLoginLog(status: AdminLoginLog['status']): void {
  const current = loadAdminProfile();
  const entry: AdminLoginLog = {
    id: `log-${Date.now()}`,
    timestamp: new Date().toISOString(),
    device: getBrowserDeviceLabel(),
    status,
  };
  saveAdminProfile({
    ...current,
    loginLogs: [entry, ...current.loginLogs].slice(0, 15),
  });
}

/**
 * Mengikat akun admin dummy yang sedang aktif ke satu `kode_desa`.
 * Tidak mengubah Username, Email, Nama Lengkap, ataupun Foto profil admin.
 */
export function bindAdminToDesa(kodeDesa: string): AdminProfile {
  const cleanCode = kodeDesa === '-' ? '' : kodeDesa.trim();
  const current = loadAdminProfile();
  if (current.kode_desa === cleanCode) {
    return current;
  }
  return saveAdminProfile({
    ...current,
    kode_desa: cleanCode,
  });
}

export function formatDateTimeID(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso || '-';
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}
