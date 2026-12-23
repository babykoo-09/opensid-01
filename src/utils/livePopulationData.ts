import { useCallback, useEffect, useMemo, useState } from 'react';
import { KELUARGA_STORAGE_KEY, type KeluargaRecord } from '../components/KeluargaPanel';
import { RUMAH_TANGGA_STORAGE_KEY, type RumahTanggaRecord } from '../components/RumahTanggaPanel';
import { runClearUnsyncedDummyMigration } from './populationRepository';
import { formatVillageDisplayName, loadAppSettings } from './appSettings';

export const DATA_UPDATED_EVENT = 'opensid:data-updated';

export const STORAGE_KEYS = {
  pendudukFull: 'opensid_penduduk_full_v1',
  keluarga: KELUARGA_STORAGE_KEY,
  rumahTangga: RUMAH_TANGGA_STORAGE_KEY,
  induk: 'opensid_pemdes_induk_v1',
  mutasi: 'opensid_adm_penduduk_mutasi_v1',
  sementara: 'opensid_adm_penduduk_sementara_v1',
  wilayah: 'opensid_wilayah_administratif_v1',
} as const;

export function emitPopulationDataUpdated(): void {
  if (typeof window === 'undefined') return;
  try {
    window.dispatchEvent(new CustomEvent(DATA_UPDATED_EVENT));
  } catch {
    // ignore
  }
}

export interface UnifiedResident {
  id: string;
  nik: string;
  noKk: string;
  nama: string;
  jk: 'L' | 'P';
  tanggalLahir: string;
  alamat: string;
  dusun: string;
  rw: string;
  rt: string;
  pendidikan: string;
  pekerjaan: string;
  statusKawin: string;
  agama: string;
  golDarah: string;
  kewarganegaraan: string;
  hubunganKk: string;
  tglPeristiwa: string;
  tglTerdaftar: string;
  source: 'penduduk' | 'induk' | 'keluarga';
}

export interface UnifiedMutasi {
  id: string;
  nama: string;
  jk: 'L' | 'P';
  kewarganegaraan: string;
  jenisMutasi: 'Datang' | 'Pindah' | 'Lahir' | 'Meninggal';
  tanggal: string;
  dusun: string;
  ket: string;
}

export interface LivePopulationSnapshot {
  residents: UnifiedResident[];
  keluarga: KeluargaRecord[];
  rumahTangga: RumahTanggaRecord[];
  mutasi: UnifiedMutasi[];
  dusunOptions: string[];
  yearOptions: string[];
}

function readJson<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function normalizeJk(val: unknown): 'L' | 'P' {
  const s = String(val ?? '').trim().toUpperCase();
  if (s === 'P' || s.startsWith('PEREMPUAN') || s === 'WANITA') return 'P';
  return 'L';
}

export function extractYear(isoDate: string | undefined | null): string {
  if (!isoDate) return '';
  const match = String(isoDate).trim().match(/\b(19|20)\d{2}\b/);
  return match ? match[0] : '';
}

export function extractMonth(isoDate: string | undefined | null): string {
  if (!isoDate) return '';
  const m = String(isoDate).trim().match(/^\d{4}-(\d{2})/);
  return m ? String(Number(m[1])) : '';
}

export function computeAgeOnYear(isoDate: string | undefined, refYear?: string): number {
  if (!isoDate) return -1;
  const dob = new Date(isoDate);
  if (Number.isNaN(dob.getTime())) return -1;
  const targetYear = refYear && refYear !== 'all' ? Number(refYear) : new Date().getFullYear();
  if (!Number.isFinite(targetYear)) return -1;
  const now = new Date();
  let age = targetYear - dob.getFullYear();
  if (targetYear === now.getFullYear()) {
    const m = now.getMonth() - dob.getMonth();
    if (m < 0 || (m === 0 && now.getDate() < dob.getDate())) {
      age -= 1;
    }
  }
  return Math.max(0, age);
}

export function inferDusunFromAddress(alamat: string, knownDusuns: string[]): string {
  const lower = (alamat ?? '').toLowerCase();
  for (const d of knownDusuns) {
    if (d && lower.includes(d.toLowerCase())) return d;
  }
  const match = (alamat ?? '').match(/(?:Dusun|Kampung|Kp\.?)\s+[A-Za-z0-9\s]+?(?=\s+(?:RT|RW|No\.|Blok|,|\/)|$)/i);
  if (match) return match[0].trim();
  return '';
}

export function inferRtRwFromAddress(alamat: string): { rt: string; rw: string } {
  const rtMatch = (alamat ?? '').match(/RT\s*[:.]?\s*(\d{1,3})/i);
  const rwMatch = (alamat ?? '').match(/RW\s*[:.]?\s*(\d{1,3})/i);
  return {
    rt: rtMatch ? rtMatch[1].padStart(3, '0') : '001',
    rw: rwMatch ? rwMatch[1].padStart(3, '0') : '001',
  };
}

export function formatCleanVillageLabel(rawName: string | undefined): string {
  const { sebutanDesa } = loadAppSettings();
  const name = (rawName ?? '').trim();
  if (!name || name === '-' || name.toLowerCase() === 'website resmi desa') {
    return sebutanDesa;
  }
  return formatVillageDisplayName(name, sebutanDesa);
}

function readWilayahDusuns(): string[] {
  const rawList = readJson<Array<{ nama?: string }>>(STORAGE_KEYS.wilayah, []);
  if (!Array.isArray(rawList)) return [];
  return rawList.map((d) => String(d?.nama ?? '').trim()).filter(Boolean);
}

export function readLivePopulationSnapshot(): LivePopulationSnapshot {
  runClearUnsyncedDummyMigration();
  const knownDusuns = readWilayahDusuns();

  const rawPenduduk = readJson<Array<Record<string, unknown>>>(
    STORAGE_KEYS.pendudukFull,
    []
  );
  const rawInduk = readJson<Array<Record<string, unknown>>>(STORAGE_KEYS.induk, []);
  const keluargaRaw = readJson<KeluargaRecord[]>(STORAGE_KEYS.keluarga, []);
  const keluarga = Array.isArray(keluargaRaw) ? keluargaRaw : [];
  const rtRaw = readJson<RumahTanggaRecord[]>(STORAGE_KEYS.rumahTangga, []);
  const rumahTangga = Array.isArray(rtRaw) ? rtRaw : [];
  const rawMutasi = readJson<Array<Record<string, unknown>>>(STORAGE_KEYS.mutasi, []);

  // Merge residents deduplicated by NIK (fallback to nama+tanggalLahir)
  const byKey = new Map<string, UnifiedResident>();

  const upsert = (r: UnifiedResident) => {
    const key = r.nik && r.nik.trim().length >= 8
      ? r.nik.trim()
      : `${r.nama.trim().toLowerCase()}|${r.tanggalLahir}`;
    const existing = byKey.get(key);
    if (!existing) {
      byKey.set(key, r);
      return;
    }
    // Fill missing fields from secondary sources without overwriting primary fields
    byKey.set(key, {
      ...existing,
      dusun: existing.dusun || r.dusun,
      alamat: existing.alamat || r.alamat,
      pendidikan: existing.pendidikan || r.pendidikan,
      pekerjaan: existing.pekerjaan || r.pekerjaan,
      statusKawin: existing.statusKawin || r.statusKawin,
      agama: existing.agama || r.agama,
      golDarah: existing.golDarah || r.golDarah,
      kewarganegaraan: existing.kewarganegaraan || r.kewarganegaraan,
      hubunganKk: existing.hubunganKk || r.hubunganKk,
      tanggalLahir: existing.tanggalLahir || r.tanggalLahir,
      tglPeristiwa: existing.tglPeristiwa || r.tglPeristiwa,
      tglTerdaftar: existing.tglTerdaftar || r.tglTerdaftar,
    });
  };

  // 1. Primary: PendudukPanel records
  if (Array.isArray(rawPenduduk)) {
    for (const p of rawPenduduk) {
      const nama = String(p.nama ?? '').trim();
      if (!nama) continue;
      const alamat = String(p.alamat ?? '').trim();
      const dusun = String(p.dusun ?? '').trim() || inferDusunFromAddress(alamat, knownDusuns);
      upsert({
        id: String(p.id ?? `pdk-${Math.random()}`),
        nik: String(p.nik ?? '').trim(),
        noKk: String(p.noKk ?? '').trim(),
        nama,
        jk: normalizeJk(p.jk),
        tanggalLahir: String(p.tanggalLahir ?? '').trim(),
        alamat,
        dusun,
        rw: String(p.rw ?? '001').padStart(3, '0'),
        rt: String(p.rt ?? '001').padStart(3, '0'),
        pendidikan: String(p.pendidikanKk ?? p.pendidikan ?? '').trim().toUpperCase(),
        pekerjaan: String(p.pekerjaan ?? '').trim().toUpperCase(),
        statusKawin: String(p.statusKawin ?? '').trim().toUpperCase(),
        agama: String(p.agama ?? '').trim().toUpperCase(),
        golDarah: String(p.golDarah ?? '').trim().toUpperCase(),
        kewarganegaraan: String(p.kewarganegaraan ?? 'WNI').trim().toUpperCase() || 'WNI',
        hubunganKk: String(p.hubunganKk ?? '').trim().toUpperCase(),
        tglPeristiwa: String(p.tglPeristiwa ?? '').trim(),
        tglTerdaftar: String(p.tglTerdaftar ?? '').trim(),
        source: 'penduduk',
      });
    }
  }

  // 2. Secondary: Buku Induk Penduduk
  if (Array.isArray(rawInduk)) {
    for (const ind of rawInduk) {
      const nama = String(ind.nama ?? '').trim();
      if (!nama) continue;
      const alamat = String(ind.alamat ?? '').trim();
      const dusun = inferDusunFromAddress(alamat, knownDusuns);
      const { rt, rw } = inferRtRwFromAddress(alamat);
      upsert({
        id: String(ind.id ?? `ind-${Math.random()}`),
        nik: String(ind.nik ?? '').trim(),
        noKk: String(ind.noKk ?? '').trim(),
        nama,
        jk: normalizeJk(ind.jk),
        tanggalLahir: String(ind.tanggalLahir ?? '').trim(),
        alamat,
        dusun,
        rw,
        rt,
        pendidikan: String(ind.pendidikan ?? '').trim().toUpperCase(),
        pekerjaan: String(ind.pekerjaan ?? '').trim().toUpperCase(),
        statusKawin: String(ind.statusKawin ?? '').trim().toUpperCase(),
        agama: String(ind.agama ?? '').trim().toUpperCase(),
        golDarah: String(ind.golDarah ?? '').trim().toUpperCase(),
        kewarganegaraan: String(ind.kewarganegaraan ?? 'WNI').trim().toUpperCase() || 'WNI',
        hubunganKk: String(ind.kedudukanKeluarga ?? '').trim().toUpperCase(),
        tglPeristiwa: String(ind.tanggalMulaiDesa ?? ind.tanggalDikeluarkan ?? '').trim(),
        tglTerdaftar: String(ind.tanggalMulaiDesa ?? ind.tanggalDikeluarkan ?? '').trim(),
        source: 'induk',
      });
    }
  }

  // 3. Tertiary: Keluarga members (always present with defaults)
  for (const kk of keluarga) {
    if (kk.status === 'KK Hilang/Pindah/Mati') continue;
    const dusun = String(kk.dusun ?? '').trim() || inferDusunFromAddress(kk.alamat ?? '', knownDusuns);
    for (const ang of kk.anggota ?? []) {
      const nama = String(ang.nama ?? '').trim();
      if (!nama) continue;
      upsert({
        id: `${kk.id}-${ang.id}`,
        nik: String(ang.nik ?? '').trim(),
        noKk: String(kk.noKk ?? '').trim(),
        nama,
        jk: normalizeJk(ang.jk),
        tanggalLahir: String(ang.tanggalLahir ?? '').trim(),
        alamat: String(kk.alamat ?? '').trim(),
        dusun,
        rw: String(kk.rw ?? '001').padStart(3, '0'),
        rt: String(kk.rt ?? '001').padStart(3, '0'),
        pendidikan: String(ang.pendidikan ?? '').trim().toUpperCase(),
        pekerjaan: String(ang.pekerjaan ?? '').trim().toUpperCase(),
        statusKawin: String(ang.statusKawin ?? '').trim().toUpperCase(),
        agama: String(ang.agama ?? '').trim().toUpperCase(),
        golDarah: '',
        kewarganegaraan: 'WNI',
        hubunganKk: String(ang.hubungan ?? '').trim().toUpperCase(),
        tglPeristiwa: String(kk.tglTerdaftar ?? '').trim(),
        tglTerdaftar: String(kk.tglTerdaftar ?? '').trim(),
        source: 'keluarga',
      });
    }
  }

  const residents = Array.from(byKey.values());

  // Normalize mutasi list
  const mutasi: UnifiedMutasi[] = Array.isArray(rawMutasi)
    ? rawMutasi
        .map((m) => {
          const jenis = String(m.jenisMutasi ?? 'Datang') as UnifiedMutasi['jenisMutasi'];
          const tanggal = String(
            m.tanggalMutasi || m.tanggalDatang || m.tanggalPindah || m.tanggalMeninggal || ''
          ).trim();
          const dusun =
            String(m.dusun ?? '').trim() ||
            inferDusunFromAddress(String(m.asalTujuan ?? m.datangDari ?? m.pindahKe ?? ''), knownDusuns);
          return {
            id: String(m.id ?? `mut-${Math.random()}`),
            nama: String(m.nama ?? '').trim(),
            jk: normalizeJk(m.jk),
            kewarganegaraan: String(m.kewarganegaraan ?? 'WNI').trim().toUpperCase() || 'WNI',
            jenisMutasi: ['Datang', 'Pindah', 'Lahir', 'Meninggal'].includes(jenis) ? jenis : 'Datang',
            tanggal,
            dusun,
            ket: String(m.ket ?? '').trim(),
          };
        })
        .filter((m) => m.nama)
    : [];

  // Aggregate unique Dusun list
  const dusunSet = new Set<string>(knownDusuns);
  residents.forEach((r) => { if (r.dusun) dusunSet.add(r.dusun); });
  keluarga.forEach((k) => { if (k.dusun) dusunSet.add(k.dusun.trim()); });
  rumahTangga.forEach((rt) => { if (rt.dusun) dusunSet.add(rt.dusun.trim()); });
  mutasi.forEach((m) => { if (m.dusun) dusunSet.add(m.dusun); });
  const dusunOptions = Array.from(dusunSet).filter(Boolean).sort((a, b) => a.localeCompare(b, 'id'));

  // Aggregate unique Year list dynamically relative to current year
  const currentYear = new Date().getFullYear();
  const yearSet = new Set<string>([
    String(currentYear - 2),
    String(currentYear - 1),
    String(currentYear),
  ]);
  residents.forEach((r) => {
    const y1 = extractYear(r.tglTerdaftar);
    const y2 = extractYear(r.tglPeristiwa);
    if (y1 && Number(y1) >= 2000) yearSet.add(y1);
    if (y2 && Number(y2) >= 2000) yearSet.add(y2);
  });
  mutasi.forEach((m) => {
    const y = extractYear(m.tanggal);
    if (y && Number(y) >= 2000) yearSet.add(y);
  });
  const yearOptions = Array.from(yearSet).sort((a, b) => Number(b) - Number(a));

  return {
    residents,
    keluarga,
    rumahTangga,
    mutasi,
    dusunOptions,
    yearOptions,
  };
}

export function useLivePopulationData(): LivePopulationSnapshot & { refresh: () => void } {
  const [tick, setTick] = useState(0);

  const refresh = useCallback(() => setTick((t) => t + 1), []);

  useEffect(() => {
    const onUpdate = () => setTick((t) => t + 1);
    window.addEventListener(DATA_UPDATED_EVENT, onUpdate);
    window.addEventListener('storage', onUpdate);
    window.addEventListener('focus', onUpdate);
    return () => {
      window.removeEventListener(DATA_UPDATED_EVENT, onUpdate);
      window.removeEventListener('storage', onUpdate);
      window.removeEventListener('focus', onUpdate);
    };
  }, []);

  const snapshot = useMemo(() => {
    void tick;
    return readLivePopulationSnapshot();
  }, [tick]);

  return { ...snapshot, refresh };
}
