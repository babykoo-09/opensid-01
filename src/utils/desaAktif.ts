import type { VillageIdentity } from '../data/initialSeed';
import { formatVillageDisplayName } from './appSettings';

export const DESA_AKTIF_STORAGE_KEY = 'opensid_desa_aktif_v1';
export const DESA_AKTIF_UPDATED_EVENT = 'opensid:desa-aktif-updated';

/**
 * Representasi kanonik satu desa aktif yang menjadi Single Source of Truth
 * bagi portal admin, header/topbar, profil admin, serta modul turunan
 * (Kependudukan, Layanan Surat, Keuangan, dll.).
 */
export interface DesaAktif {
  kode_desa: string;
  nama_desa: string;
  kecamatan: string;
  kabupaten: string;
  provinsi: string;
  kode_bps_desa: string;
  kode_kecamatan: string;
  kode_kabupaten: string;
  kode_provinsi: string;
  kode_pos: string;
  alamat_kantor: string;
  nama_kepala_desa: string;
  email: string;
  telepon: string;
  website: string;
  koordinat: [number, number];
  /** Label lengkap terformat dengan sebutan desa, mis. "Desa Karangsari" */
  displayTitle: string;
  /** Ringkasan wilayah, mis. "Kec. Sukaresmi, Kab. Magelang, Jawa Tengah" */
  wilayahLabel: string;
  /** True jika kode_desa telah terisi nilai valid (bukan "-" atau kosong) */
  hasKodeDesa: boolean;
  /** True jika nama desa sudah diatur (bukan placeholder "Website Resmi Desa") */
  hasNamedDesa: boolean;
  /** Referensi lengkap object VillageIdentity aktif */
  identity: VillageIdentity;
}

export function cleanDesaField(value?: string): string {
  const trimmed = (value ?? '').trim();
  if (!trimmed || trimmed === '-') return '';
  return trimmed;
}

export function normalizeKodeDesa(value?: string): string {
  const cleaned = cleanDesaField(value);
  return cleaned;
}

export function buildWilayahLabel(identity: Pick<VillageIdentity, 'kecamatan' | 'kabupaten' | 'provinsi'>): string {
  const kec = cleanDesaField(identity.kecamatan);
  const kab = cleanDesaField(identity.kabupaten);
  const prov = cleanDesaField(identity.provinsi);
  const parts: string[] = [];
  if (kec) parts.push(/^kec\.?\s/i.test(kec) ? kec : `Kec. ${kec}`);
  if (kab) parts.push(/^(kab\.?|kabupaten|kota)\s/i.test(kab) ? kab : `Kab. ${kab}`);
  if (prov) parts.push(prov);
  return parts.length > 0 ? parts.join(', ') : '-';
}

export function toDesaAktif(identity: VillageIdentity, sebutanDesa = 'Desa'): DesaAktif {
  const rawName = (identity.namaDesa ?? '').trim();
  const isPlaceholder =
    !rawName || rawName === '-' || rawName.toLowerCase() === 'website resmi desa';
  const kodeDesa = normalizeKodeDesa(identity.kodeDesa);
  const namaDesa = isPlaceholder ? '' : rawName;
  const displayTitle = isPlaceholder
    ? sebutanDesa
    : formatVillageDisplayName(rawName, sebutanDesa);

  return {
    kode_desa: kodeDesa,
    nama_desa: namaDesa,
    kecamatan: cleanDesaField(identity.kecamatan),
    kabupaten: cleanDesaField(identity.kabupaten),
    provinsi: cleanDesaField(identity.provinsi),
    kode_bps_desa: cleanDesaField(identity.kodeBpsDesa),
    kode_kecamatan: cleanDesaField(identity.kodeKecamatan),
    kode_kabupaten: cleanDesaField(identity.kodeKabupaten),
    kode_provinsi: cleanDesaField(identity.kodeProvinsi),
    kode_pos: cleanDesaField(identity.kodePos),
    alamat_kantor:
      identity.alamatKantor === 'Alamat kantor desa belum diatur'
        ? ''
        : cleanDesaField(identity.alamatKantor),
    nama_kepala_desa: cleanDesaField(identity.namaKepalaDesa),
    email: cleanDesaField(identity.email),
    telepon: cleanDesaField(identity.telepon),
    website: cleanDesaField(identity.website),
    koordinat: identity.koordinat,
    displayTitle,
    wilayahLabel: buildWilayahLabel(identity),
    hasKodeDesa: Boolean(kodeDesa),
    hasNamedDesa: !isPlaceholder,
    identity,
  };
}

/**
 * Helper penyimpanan per-desa agar modul lain (Kependudukan, Layanan Surat,
 * Keuangan, dsb.) dapat memisahkan data berdasarkan `kode_desa` aktif.
 */
export function buildDesaScopedKey(baseKey: string, kodeDesa?: string): string {
  const cleanCode = normalizeKodeDesa(kodeDesa).replace(/[^a-zA-Z0-9_-]/g, '');
  return cleanCode ? `${baseKey}__${cleanCode}` : baseKey;
}

/**
 * Membaca snapshot ringan `desaAktif` dari localStorage untuk helper non-React.
 */
export function readStoredDesaAktif(): DesaAktif | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(DESA_AKTIF_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as DesaAktif;
    if (!parsed || typeof parsed !== 'object' || typeof parsed.displayTitle !== 'string') {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function persistDesaAktif(desaAktif: DesaAktif): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(DESA_AKTIF_STORAGE_KEY, JSON.stringify(desaAktif));
    window.dispatchEvent(new CustomEvent(DESA_AKTIF_UPDATED_EVENT, { detail: desaAktif }));
  } catch {
    // Ignore storage quota errors
  }
}
