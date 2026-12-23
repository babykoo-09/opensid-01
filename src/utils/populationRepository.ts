import { useCallback, useEffect, useMemo, useState } from 'react';
import type { PendudukFullRecord } from '../components/PendudukPanel';
import type { KeluargaRecord } from '../components/KeluargaPanel';
import type { RumahTanggaRecord } from '../components/RumahTanggaPanel';
import { MODULE_TABLE_SCHEMAS } from '../data/adminModuleConfigs';
import { runSeedKependudukanDummyMigration } from '../data/kependudukanDummySeed';

export const POPULATION_UPDATED_EVENT = 'opensid:data-updated';
export const WILAYAH_UPDATED_EVENT = 'opensid:wilayah-updated';

export const REPO_STORAGE_KEYS = {
  penduduk: 'opensid_penduduk_full_v1',
  keluarga: 'opensid_keluarga_v1',
  rumahTangga: 'opensid_rumah_tangga_v1',
  wilayah: 'opensid_wilayah_administratif_v1',
  moduleRecords: 'opensid_admin_module_records_v1',
} as const;

export const LOCAL_PREVIEW_SUFFIX = ' (mode pratinjau — penyimpanan lokal, belum tersinkron ke server)';

export function withLocalPreviewNote(message: string): string {
  const clean = message.trim();
  if (!clean) return clean;
  if (clean.toLowerCase().includes('penyimpanan lokal') || clean.toLowerCase().includes('mode pratinjau')) {
    return clean;
  }
  return clean.endsWith('.')
    ? `${clean.slice(0, -1)}${LOCAL_PREVIEW_SUFFIX}.`
    : `${clean}${LOCAL_PREVIEW_SUFFIX}`;
}

export function emitDataUpdated(includeWilayah = false): void {
  if (typeof window === 'undefined') return;
  try {
    window.dispatchEvent(new CustomEvent(POPULATION_UPDATED_EVENT));
    if (includeWilayah) {
      window.dispatchEvent(new CustomEvent(WILAYAH_UPDATED_EVENT));
    }
  } catch {
    // ignore
  }
}

export function normalizeWilayahName(value: string | undefined | null): string {
  return (value ?? '')
    .toLowerCase()
    .replace(/^dusun\s+/, '')
    .replace(/^rw\s+/, '')
    .replace(/^rt\s+/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function matchWilayahCode(
  a: string | undefined | null,
  b: string | undefined | null
): boolean {
  const na = normalizeWilayahName(a).replace(/^0+/, '');
  const nb = normalizeWilayahName(b).replace(/^0+/, '');
  if (!na || !nb) return false;
  return na === nb;
}

export function padWilayahCode(value: string | undefined | null): string {
  const trimmed = (value ?? '').trim();
  if (!trimmed) return '001';
  if (/^\d+$/.test(trimmed)) return trimmed.padStart(3, '0');
  return trimmed;
}

/**
 * Data penduduk awal dikosongkan agar admin dapat melakukan sinkronisasi
 * sesuai desa aktif (dari server data asli / simulasi sinkron manual).
 */
export const DEFAULT_PENDUDUK_RECORDS: PendudukFullRecord[] = [];

const CLEAR_UNSYNCED_DUMMY_FLAG = 'opensid_migration_clear_unsynced_dummy_v1';

const UNSYNCED_DUMMY_STORAGE_KEYS = [
  REPO_STORAGE_KEYS.penduduk,
  REPO_STORAGE_KEYS.keluarga,
  REPO_STORAGE_KEYS.rumahTangga,
  REPO_STORAGE_KEYS.wilayah,
  'opensid_pemdes_induk_v1',
  'opensid_pemdes_peraturan_v1',
  'opensid_pemdes_pembangunan_v1',
  'opensid_pemdes_arsip_v1',
  'opensid_buku_pemerintah_desa_v1',
  'opensid_buku_adm_umum_books_v1',
  'opensid_adm_penduduk_mutasi_v1',
  'opensid_adm_penduduk_rekap_baseline_v1',
  'opensid_adm_penduduk_sementara_v1',
  'opensid_adm_penduduk_synclog_v1',
  'opensid_adm_pembangunan_kegiatan_v1',
  'opensid_adm_pembangunan_inventaris_v1',
  'opensid_adm_pembangunan_kader_v1',
] as const;

/**
 * Migrasi idempoten sekali jalan: hapus seluruh data dummy lama yang belum
 * disinkronkan di localStorage tanpa menyentuh identitas desa (desaAktif)
 * maupun akun admin.
 */
export function runClearUnsyncedDummyMigration(): void {
  if (typeof window === 'undefined') return;
  try {
    if (window.localStorage.getItem(CLEAR_UNSYNCED_DUMMY_FLAG) !== '1') {
      for (const key of UNSYNCED_DUMMY_STORAGE_KEYS) {
        window.localStorage.removeItem(key);
      }
      window.localStorage.setItem(CLEAR_UNSYNCED_DUMMY_FLAG, '1');
    }
  } catch {
    // Abaikan error akses localStorage
  }

  runSeedKependudukanDummyMigration({
    wilayah: REPO_STORAGE_KEYS.wilayah,
    penduduk: REPO_STORAGE_KEYS.penduduk,
    keluarga: REPO_STORAGE_KEYS.keluarga,
    rumahTangga: REPO_STORAGE_KEYS.rumahTangga,
  });
}

export function runRemoveKampungHermanMigration(): void {
  runClearUnsyncedDummyMigration();
}

if (typeof window !== 'undefined') {
  runClearUnsyncedDummyMigration();
}

function readJsonArray<T>(key: string, fallback: T[]): T[] {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : fallback;
  } catch {
    return fallback;
  }
}

export function readPendudukRecords(): PendudukFullRecord[] {
  runClearUnsyncedDummyMigration();
  return readJsonArray<PendudukFullRecord>(REPO_STORAGE_KEYS.penduduk, DEFAULT_PENDUDUK_RECORDS);
}

export function savePendudukRecords(list: PendudukFullRecord[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(REPO_STORAGE_KEYS.penduduk, JSON.stringify(list));
  } catch {
    // ignore storage quota errors
  }
  emitDataUpdated(true);
}

export function readKeluargaRecordsRaw(): KeluargaRecord[] {
  runClearUnsyncedDummyMigration();
  return readJsonArray<KeluargaRecord>(REPO_STORAGE_KEYS.keluarga, []);
}

export function saveKeluargaRecordsRaw(list: KeluargaRecord[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(REPO_STORAGE_KEYS.keluarga, JSON.stringify(list));
  } catch {
    // ignore
  }
  emitDataUpdated(true);
}

export function readRumahTanggaRecordsRaw(): RumahTanggaRecord[] {
  runClearUnsyncedDummyMigration();
  return readJsonArray<RumahTanggaRecord>(REPO_STORAGE_KEYS.rumahTangga, []);
}

export function saveRumahTanggaRecordsRaw(list: RumahTanggaRecord[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(REPO_STORAGE_KEYS.rumahTangga, JSON.stringify(list));
  } catch {
    // ignore
  }
  emitDataUpdated(true);
}

export function readModuleRecordCountUnified(moduleKey: string): number {
  if (typeof window !== 'undefined') {
    try {
      const raw = window.localStorage.getItem(REPO_STORAGE_KEYS.moduleRecords);
      if (raw) {
        const store = JSON.parse(raw) as Record<string, unknown[]>;
        if (Array.isArray(store?.[moduleKey])) {
          return store[moduleKey].length;
        }
      }
    } catch {
      // ignore parse errors
    }
  }
  return MODULE_TABLE_SCHEMAS[moduleKey]?.seedRecords.length ?? 0;
}

export interface PendudukSummaryMetrics {
  total: number;
  lakiLaki: number;
  perempuan: number;
  kepalaKeluarga: number; // unique non-empty noKk
  rumahTanggaCount: number; // unique non-empty noRumahTangga
}

export function computePendudukMetrics(records: PendudukFullRecord[]): PendudukSummaryMetrics {
  let lakiLaki = 0;
  let perempuan = 0;
  const uniqueKk = new Set<string>();
  const uniqueRtm = new Set<string>();

  for (const r of records) {
    if (r.jk === 'P') {
      perempuan += 1;
    } else {
      lakiLaki += 1;
    }
    const cleanKk = (r.noKk ?? '').trim();
    if (cleanKk && cleanKk !== '-') {
      uniqueKk.add(cleanKk);
    }
    const cleanRtm = (r.noRumahTangga ?? '').trim();
    if (cleanRtm && cleanRtm !== '-') {
      uniqueRtm.add(cleanRtm);
    }
  }

  return {
    total: records.length,
    lakiLaki,
    perempuan,
    kepalaKeluarga: uniqueKk.size,
    rumahTanggaCount: uniqueRtm.size,
  };
}

export function computePendudukMetricsForWilayah(
  records: PendudukFullRecord[],
  dusunNama?: string | null,
  rwNama?: string | null,
  rtNama?: string | null
): PendudukSummaryMetrics {
  const targetDusun = dusunNama ? normalizeWilayahName(dusunNama) : '';
  const filtered = records.filter((r) => {
    if (targetDusun && normalizeWilayahName(r.dusun) !== targetDusun) return false;
    if (rwNama && !matchWilayahCode(r.rw, rwNama)) return false;
    if (rtNama && !matchWilayahCode(r.rt, rtNama)) return false;
    return true;
  });
  return computePendudukMetrics(filtered);
}

export function usePendudukSummary() {
  const [tick, setTick] = useState(0);

  const refresh = useCallback(() => setTick((t) => t + 1), []);

  useEffect(() => {
    const onUpdate = () => setTick((t) => t + 1);
    const onStorage = (e: StorageEvent) => {
      if (
        !e.key ||
        e.key === REPO_STORAGE_KEYS.penduduk ||
        e.key === REPO_STORAGE_KEYS.keluarga ||
        e.key === REPO_STORAGE_KEYS.rumahTangga ||
        e.key === REPO_STORAGE_KEYS.wilayah ||
        e.key === REPO_STORAGE_KEYS.moduleRecords
      ) {
        setTick((t) => t + 1);
      }
    };
    window.addEventListener(POPULATION_UPDATED_EVENT, onUpdate);
    window.addEventListener(WILAYAH_UPDATED_EVENT, onUpdate);
    window.addEventListener('storage', onStorage);
    window.addEventListener('focus', onUpdate);
    return () => {
      window.removeEventListener(POPULATION_UPDATED_EVENT, onUpdate);
      window.removeEventListener(WILAYAH_UPDATED_EVENT, onUpdate);
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('focus', onUpdate);
    };
  }, []);

  const records = useMemo(() => {
    void tick;
    return readPendudukRecords();
  }, [tick]);

  const metrics = useMemo(() => computePendudukMetrics(records), [records]);

  const moduleCounts = useMemo(() => {
    void tick;
    return {
      kelompok: readModuleRecordCountUnified('kependudukan/kelompok'),
      dataSuplemen: readModuleRecordCountUnified('kependudukan/data-suplemen'),
      programBantuan: readModuleRecordCountUnified('bantuan/program-bantuan'),
    };
  }, [tick]);

  return { records, metrics, moduleCounts, refresh };
}

/**
 * Propagate Dusun, RW, or RT rename across Penduduk, Keluarga, and Rumah Tangga
 * so relational references stay valid.
 */
export function propagateWilayahRename(params: {
  level: 'dusun' | 'rw' | 'rt';
  oldDusun: string;
  newDusun?: string;
  oldRw?: string;
  newRw?: string;
  oldRt?: string;
  newRt?: string;
}): number {
  let updatedCount = 0;
  const oldDusunNorm = normalizeWilayahName(params.oldDusun);

  // 1. Penduduk
  const pendudukRaw = typeof window !== 'undefined' ? window.localStorage.getItem(REPO_STORAGE_KEYS.penduduk) : null;
  if (pendudukRaw) {
    try {
      const list = JSON.parse(pendudukRaw) as PendudukFullRecord[];
      if (Array.isArray(list)) {
        let changed = false;
        const next = list.map((r) => {
          if (normalizeWilayahName(r.dusun) !== oldDusunNorm) return r;
          if (params.level === 'dusun' && params.newDusun) {
            changed = true;
            updatedCount += 1;
            return { ...r, dusun: params.newDusun };
          }
          if (params.level === 'rw' && params.oldRw && params.newRw && matchWilayahCode(r.rw, params.oldRw)) {
            changed = true;
            updatedCount += 1;
            return { ...r, rw: padWilayahCode(params.newRw) };
          }
          if (
            params.level === 'rt' &&
            params.oldRw &&
            params.oldRt &&
            params.newRt &&
            matchWilayahCode(r.rw, params.oldRw) &&
            matchWilayahCode(r.rt, params.oldRt)
          ) {
            changed = true;
            updatedCount += 1;
            return { ...r, rt: padWilayahCode(params.newRt) };
          }
          return r;
        });
        if (changed) {
          window.localStorage.setItem(REPO_STORAGE_KEYS.penduduk, JSON.stringify(next));
        }
      }
    } catch {
      // ignore
    }
  }

  // 2. Keluarga
  const keluargaRaw = typeof window !== 'undefined' ? window.localStorage.getItem(REPO_STORAGE_KEYS.keluarga) : null;
  if (keluargaRaw) {
    try {
      const list = JSON.parse(keluargaRaw) as KeluargaRecord[];
      if (Array.isArray(list)) {
        let changed = false;
        const next = list.map((k) => {
          if (normalizeWilayahName(k.dusun) !== oldDusunNorm) return k;
          if (params.level === 'dusun' && params.newDusun) {
            changed = true;
            return { ...k, dusun: params.newDusun };
          }
          if (params.level === 'rw' && params.oldRw && params.newRw && matchWilayahCode(k.rw, params.oldRw)) {
            changed = true;
            return { ...k, rw: padWilayahCode(params.newRw) };
          }
          if (
            params.level === 'rt' &&
            params.oldRw &&
            params.oldRt &&
            params.newRt &&
            matchWilayahCode(k.rw, params.oldRw) &&
            matchWilayahCode(k.rt, params.oldRt)
          ) {
            changed = true;
            return { ...k, rt: padWilayahCode(params.newRt) };
          }
          return k;
        });
        if (changed) {
          window.localStorage.setItem(REPO_STORAGE_KEYS.keluarga, JSON.stringify(next));
        }
      }
    } catch {
      // ignore
    }
  }

  // 3. Rumah Tangga
  const rtmRaw = typeof window !== 'undefined' ? window.localStorage.getItem(REPO_STORAGE_KEYS.rumahTangga) : null;
  if (rtmRaw) {
    try {
      const list = JSON.parse(rtmRaw) as RumahTanggaRecord[];
      if (Array.isArray(list)) {
        let changed = false;
        const next = list.map((rtm) => {
          if (normalizeWilayahName(rtm.dusun) !== oldDusunNorm) return rtm;
          if (params.level === 'dusun' && params.newDusun) {
            changed = true;
            return { ...rtm, dusun: params.newDusun };
          }
          if (params.level === 'rw' && params.oldRw && params.newRw && matchWilayahCode(rtm.rw, params.oldRw)) {
            changed = true;
            return { ...rtm, rw: padWilayahCode(params.newRw) };
          }
          if (
            params.level === 'rt' &&
            params.oldRw &&
            params.oldRt &&
            params.newRt &&
            matchWilayahCode(rtm.rw, params.oldRw) &&
            matchWilayahCode(rtm.rt, params.oldRt)
          ) {
            changed = true;
            return { ...rtm, rt: padWilayahCode(params.newRt) };
          }
          return rtm;
        });
        if (changed) {
          window.localStorage.setItem(REPO_STORAGE_KEYS.rumahTangga, JSON.stringify(next));
        }
      }
    } catch {
      // ignore
    }
  }

  if (updatedCount > 0) {
    emitDataUpdated(true);
  }
  return updatedCount;
}
