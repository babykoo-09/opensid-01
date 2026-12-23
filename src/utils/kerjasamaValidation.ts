export type KerjasamaStatus =
  | 'Belum Terdaftar'
  | 'Menunggu Verifikasi'
  | 'Terdaftar';

export interface KerjasamaRecord {
  status: Exclude<KerjasamaStatus, 'Belum Terdaftar'>;
  nomorRegistrasi: string;
  namaDesa: string;
  kodeDesa: string;
  kecamatan: string;
  kabupaten: string;
  provinsi: string;
  alamatKantor: string;
  namaKepalaDesa: string;
  email: string;
  domain: string;
  telepon: string;
  dokumenNama: string;
  dokumenMime: string;
  dokumenUkuranBytes: number;
  dokumenUkuran: string;
  dokumenTersedia: boolean;
  dokumenUrl: string;
  tanggalDaftar: string;
  tanggalDiperbarui: string;
  tanggalVerifikasi: string | null;
  terakhirKirimVerifikasi: string | null;
  emailTerverifikasi: boolean;
  setujuSk: boolean;
}

export interface KerjasamaFormState {
  namaKepalaDesa: string;
  email: string;
  domain: string;
  telepon: string;
  dokumenNama: string;
  dokumenMime: string;
  dokumenUkuranBytes: number;
  dokumenUkuran: string;
  dokumenBase64: string;
  dokumenPreviewUrl: string;
  setujuSk: boolean;
}

export interface KerjasamaFieldErrors {
  namaKepalaDesa?: string;
  email?: string;
  domain?: string;
  telepon?: string;
  dokumen?: string;
  setujuSk?: string;
}

export const MAX_KERJASAMA_FILE_BYTES = 2 * 1024 * 1024; // 2 MB

export const ALLOWED_KERJASAMA_MIME_TYPES = [
  'application/pdf',
  'image/jpeg',
  'image/png',
] as const;

export const ALLOWED_KERJASAMA_EXTENSIONS = [
  '.pdf',
  '.jpg',
  '.jpeg',
  '.png',
] as const;

export function formatFileSizeID(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.max(1, Math.round(kb))} KB`;
  return `${(kb / 1024).toFixed(2).replace('.', ',')} MB`;
}

export function normalizeDomain(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/\/.*$/, '')
    .replace(/:\d+$/, '');
}

export function isValidEmailFormat(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim());
}

export function isValidDomainFormat(raw: string): boolean {
  const normalized = normalizeDomain(raw);
  if (!normalized || normalized.length > 180 || /\s/.test(normalized)) {
    return false;
  }
  return /^(?!-)[a-z0-9-]{1,63}(?<!-)(\.(?!-)[a-z0-9-]{1,63}(?<!-))+$/i.test(
    normalized
  );
}

export function isValidPhoneFormat(raw: string): boolean {
  const trimmed = raw.trim();
  if (!/^[+]?[\d\s\-()]+$/.test(trimmed)) return false;
  const digits = trimmed.replace(/\D/g, '');
  return digits.length >= 8 && digits.length <= 15;
}

export function validateKerjasamaFile(file: File): string | null {
  const lowerName = file.name.toLowerCase();
  const hasAllowedExt = ALLOWED_KERJASAMA_EXTENSIONS.some((ext) =>
    lowerName.endsWith(ext)
  );
  const hasAllowedMime = (
    ALLOWED_KERJASAMA_MIME_TYPES as readonly string[]
  ).includes(file.type.toLowerCase());

  if (!hasAllowedExt || (file.type && !hasAllowedMime)) {
    return 'Format berkas tidak valid. Gunakan hanya file PDF, JPG, atau PNG.';
  }

  if (file.size === 0) {
    return 'Berkas yang dipilih kosong atau rusak.';
  }

  if (file.size > MAX_KERJASAMA_FILE_BYTES) {
    return `Ukuran berkas (${formatFileSizeID(file.size)}) melebihi batas maksimal 2 MB.`;
  }

  return null;
}

export function validateKerjasamaForm(
  form: KerjasamaFormState,
  options: { requireDocument: boolean }
): KerjasamaFieldErrors {
  const errors: KerjasamaFieldErrors = {};

  const kades = form.namaKepalaDesa.trim();
  if (!kades || kades === '-' || kades.length < 3) {
    errors.namaKepalaDesa =
      'Nama lengkap Kepala Desa wajib diisi (minimal 3 karakter).';
  } else if (kades.length > 120) {
    errors.namaKepalaDesa = 'Nama Kepala Desa maksimal 120 karakter.';
  }

  const email = form.email.trim();
  if (!email) {
    errors.email = 'Alamat Email Desa wajib diisi.';
  } else if (!isValidEmailFormat(email)) {
    errors.email =
      'Format Email Desa tidak valid (contoh: pemdes@namadesa.desa.id).';
  }

  const domain = form.domain.trim();
  if (!domain) {
    errors.domain = 'Domain Website Desa wajib diisi.';
  } else if (!isValidDomainFormat(domain)) {
    errors.domain =
      'Format Domain Website Desa tidak valid (contoh: namadesa.desa.id).';
  }

  const telepon = form.telepon.trim();
  if (!telepon) {
    errors.telepon = 'Nomor Telepon / WA wajib diisi.';
  } else if (!isValidPhoneFormat(telepon)) {
    errors.telepon =
      'Format Nomor Telepon / WA tidak valid (8–15 digit, contoh: 081234567890).';
  }

  if (options.requireDocument && !form.dokumenBase64) {
    errors.dokumen =
      'Dokumen Kesepakatan Kerjasama wajib diunggah (format PDF, JPG, atau PNG, maks. 2 MB).';
  }

  if (!form.setujuSk) {
    errors.setujuSk =
      'Harap centang persetujuan Syarat dan Ketentuan sebelum mengajukan pendaftaran.';
  }

  return errors;
}
