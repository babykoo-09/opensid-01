import { useCallback, useEffect, useMemo, useState } from 'react';
import type { PendudukFullRecord } from '../components/PendudukPanel';
import type { KeluargaRecord } from '../components/KeluargaPanel';
import {
  POPULATION_UPDATED_EVENT,
  REPO_STORAGE_KEYS,
  WILAYAH_UPDATED_EVENT,
  computePendudukMetrics,
  computePendudukMetricsForWilayah,
  emitDataUpdated,
  matchWilayahCode,
  normalizeWilayahName,
  padWilayahCode,
  readKeluargaRecordsRaw,
  readPendudukRecords,
  runRemoveKampungHermanMigration,
} from './populationRepository';
import { readStoredDesaAktif } from './desaAktif';

export interface WilayahRT {
  id: string;
  nama: string;
  ketua: string;
  nik: string;
  kk: number;
  lakiLaki: number;
  perempuan: number;
}

export interface WilayahRW {
  id: string;
  nama: string;
  ketua: string;
  nik: string;
  rts: WilayahRT[];
}

export interface WilayahDusun {
  id: string;
  kode_desa?: string;
  nama: string;
  kepalaDusun: string;
  nik: string;
  rws: WilayahRW[];
}

export interface WilayahStats {
  rwCount: number;
  rtCount: number;
  kk: number;
  l: number;
  p: number;
  total: number;
}

export interface WilayahSummary {
  totalDusun: number;
  totalRw: number;
  totalRt: number;
  totalKk: number;
  totalL: number;
  totalP: number;
  totalPenduduk: number;
  dusunBreakdown: { nama: string; jumlah: number }[];
}

export const WILAYAH_STORAGE_KEY = REPO_STORAGE_KEYS.wilayah;
export { WILAYAH_UPDATED_EVENT };

/**
 * Data Wilayah Administratif awal dikosongkan agar seluruh Dusun/RW/RT
 * dan angka KK/L/P/L+P disinkronkan murni dari modul Data Penduduk.
 */
export const DEFAULT_WILAYAH_DATA: WilayahDusun[] = [];

export const normalizeWilayahLabel = normalizeWilayahName;
export const matchesWilayahCode = matchWilayahCode;

export function emitWilayahUpdated(): void {
  emitDataUpdated(true);
}

export function isKeluargaAktifRecord(k: KeluargaRecord): boolean {
  return k.status !== 'KK Hilang/Pindah/Mati';
}

export function countUniqueActiveKk(
  pendudukList: PendudukFullRecord[],
  keluargaList: KeluargaRecord[] = [],
  dusunNama?: string | null,
  rwNama?: string | null,
  rtNama?: string | null
): number {
  const targetDusun = dusunNama ? normalizeWilayahName(dusunNama) : '';
  const uniqueKk = new Set<string>();
  const matchesLoc = (dusun?: string, rw?: string, rt?: string) => {
    if (targetDusun && normalizeWilayahName(dusun) !== targetDusun) return false;
    if (rwNama && !matchWilayahCode(rw, rwNama)) return false;
    if (rtNama && !matchWilayahCode(rt, rtNama)) return false;
    return true;
  };

  for (const r of pendudukList) {
    if (!matchesLoc(r.dusun, r.rw, r.rt)) continue;
    const cleanKk = (r.noKk ?? '').trim();
    if (cleanKk && cleanKk !== '-') {
      uniqueKk.add(cleanKk);
    }
  }
  for (const k of keluargaList) {
    if (!isKeluargaAktifRecord(k)) continue;
    if (!matchesLoc(k.dusun, k.rw, k.rt)) continue;
    const cleanKk = (k.noKk ?? '').trim();
    if (cleanKk && cleanKk !== '-') {
      uniqueKk.add(cleanKk);
    }
  }
  return uniqueKk.size;
}

export function readWilayahList(): WilayahDusun[] {
  if (typeof window === 'undefined') return DEFAULT_WILAYAH_DATA;
  runRemoveKampungHermanMigration();
  try {
    const raw = window.localStorage.getItem(WILAYAH_STORAGE_KEY);
    if (!raw) return DEFAULT_WILAYAH_DATA;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return DEFAULT_WILAYAH_DATA;
    const activeKode = readStoredDesaAktif()?.kode_desa ?? '';
    return (parsed as WilayahDusun[]).filter(
      (d) => !activeKode || !d.kode_desa || d.kode_desa === activeKode
    );
  } catch {
    return DEFAULT_WILAYAH_DATA;
  }
}

export function saveWilayahList(list: WilayahDusun[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(WILAYAH_STORAGE_KEY, JSON.stringify(list));
  } catch {
    // Ignore storage quota errors
  }
  emitWilayahUpdated();
}

export function getRtStats(
  rt: WilayahRT,
  dusunNama?: string,
  rwNama?: string,
  pendudukList?: PendudukFullRecord[],
  keluargaList?: KeluargaRecord[]
): Omit<WilayahStats, 'rwCount' | 'rtCount'> {
  if (dusunNama && rwNama && pendudukList) {
    const m = computePendudukMetricsForWilayah(pendudukList, dusunNama, rwNama, rt.nama);
    const kkCount = countUniqueActiveKk(
      pendudukList,
      keluargaList ?? [],
      dusunNama,
      rwNama,
      rt.nama
    );
    return { kk: kkCount, l: m.lakiLaki, p: m.perempuan, total: m.total };
  }
  const l = Math.max(0, Number(rt.lakiLaki) || 0);
  const p = Math.max(0, Number(rt.perempuan) || 0);
  return {
    kk: Math.max(0, Number(rt.kk) || 0),
    l,
    p,
    total: l + p,
  };
}

export function getRwStats(
  rw: WilayahRW,
  dusunNama?: string,
  pendudukList?: PendudukFullRecord[],
  keluargaList?: KeluargaRecord[]
): Omit<WilayahStats, 'rwCount'> {
  if (dusunNama && pendudukList) {
    const m = computePendudukMetricsForWilayah(pendudukList, dusunNama, rw.nama);
    const kkCount = countUniqueActiveKk(
      pendudukList,
      keluargaList ?? [],
      dusunNama,
      rw.nama
    );
    return {
      rtCount: (rw.rts ?? []).length,
      kk: kkCount,
      l: m.lakiLaki,
      p: m.perempuan,
      total: m.total,
    };
  }
  let kk = 0;
  let l = 0;
  let p = 0;
  for (const rt of rw.rts ?? []) {
    kk += Math.max(0, Number(rt.kk) || 0);
    l += Math.max(0, Number(rt.lakiLaki) || 0);
    p += Math.max(0, Number(rt.perempuan) || 0);
  }
  return {
    rtCount: (rw.rts ?? []).length,
    kk,
    l,
    p,
    total: l + p,
  };
}

export function getDusunStats(
  d: WilayahDusun,
  pendudukList?: PendudukFullRecord[],
  keluargaList?: KeluargaRecord[]
): WilayahStats {
  const rws = d.rws ?? [];
  let rtCount = 0;
  for (const rw of rws) {
    rtCount += (rw.rts ?? []).length;
  }

  if (pendudukList) {
    const m = computePendudukMetricsForWilayah(pendudukList, d.nama);
    const kkCount = countUniqueActiveKk(pendudukList, keluargaList ?? [], d.nama);
    return {
      rwCount: rws.length,
      rtCount,
      kk: kkCount,
      l: m.lakiLaki,
      p: m.perempuan,
      total: m.total,
    };
  }

  let kk = 0;
  let l = 0;
  let p = 0;
  for (const rw of rws) {
    const s = getRwStats(rw);
    kk += s.kk;
    l += s.l;
    p += s.p;
  }

  return {
    rwCount: rws.length,
    rtCount,
    kk,
    l,
    p,
    total: l + p,
  };
}

export function computeWilayahSummary(
  dusunList: WilayahDusun[],
  pendudukList?: PendudukFullRecord[],
  keluargaList?: KeluargaRecord[]
): WilayahSummary {
  const sourcePenduduk = pendudukList ?? readPendudukRecords();
  const sourceKeluarga = keluargaList ?? readKeluargaRecordsRaw();
  let totalRw = 0;
  let totalRt = 0;
  const dusunBreakdown: { nama: string; jumlah: number }[] = [];

  for (const d of dusunList) {
    const s = getDusunStats(d, sourcePenduduk, sourceKeluarga);
    totalRw += s.rwCount;
    totalRt += s.rtCount;
    dusunBreakdown.push({ nama: d.nama, jumlah: s.total });
  }

  // Always derive global KPI totals directly from canonical penduduk & active keluarga collections
  const globalMetrics = computePendudukMetrics(sourcePenduduk);
  const globalKk = countUniqueActiveKk(sourcePenduduk, sourceKeluarga);

  return {
    totalDusun: dusunList.length,
    totalRw,
    totalRt,
    totalKk: globalKk,
    totalL: globalMetrics.lakiLaki,
    totalP: globalMetrics.perempuan,
    totalPenduduk: globalMetrics.total,
    dusunBreakdown,
  };
}

export interface WilayahPopulationDelta {
  dusun: string;
  rw?: string;
  rt?: string;
  kkDelta?: number;
  lDelta?: number;
  pDelta?: number;
  createIfMissing?: boolean;
}

/**
 * Ensures the referenced Dusun/RW/RT stays present in master Wilayah Administratif
 * when requested, without drifting hardcoded counters (counts are always derived from `penduduk`).
 */
export function applyWilayahDelta(delta: WilayahPopulationDelta): void {
  if (!delta.createIfMissing) {
    emitWilayahUpdated();
    return;
  }
  const cleanDusun = delta.dusun.trim();
  if (!cleanDusun) return;

  const cleanRw = (delta.rw ?? '001').trim().padStart(3, '0') || '001';
  const cleanRt = (delta.rt ?? '001').trim().padStart(3, '0') || '001';

  const current = readWilayahList().map((d) => ({
    ...d,
    rws: d.rws.map((r) => ({
      ...r,
      rts: r.rts.map((rt) => ({ ...rt })),
    })),
  }));

  let changed = false;
  let dusun = current.find(
    (d) => normalizeWilayahLabel(d.nama) === normalizeWilayahLabel(cleanDusun)
  );
  if (!dusun) {
    const activeKode = readStoredDesaAktif()?.kode_desa ?? '';
    dusun = {
      id: `dsn-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      ...(activeKode ? { kode_desa: activeKode } : {}),
      nama: cleanDusun,
      kepalaDusun: '',
      nik: '',
      rws: [],
    };
    current.push(dusun);
    changed = true;
  }

  let rw = dusun.rws.find((r) => matchesWilayahCode(r.nama, cleanRw));
  if (!rw) {
    rw = {
      id: `rw-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      nama: cleanRw,
      ketua: '',
      nik: '',
      rts: [],
    };
    dusun.rws.push(rw);
    changed = true;
  }

  let rt = rw.rts.find((item) => matchesWilayahCode(item.nama, cleanRt));
  if (!rt) {
    rt = {
      id: `rt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      nama: cleanRt,
      ketua: '',
      nik: '',
      kk: 0,
      lakiLaki: 0,
      perempuan: 0,
    };
    rw.rts.push(rt);
    changed = true;
  }

  if (changed) {
    saveWilayahList(current);
  } else {
    emitWilayahUpdated();
  }
}

export interface WilayahSyncReport {
  /** Residents whose Dusun does not exist in master Wilayah Administratif */
  unmatchedDusunResidents: number;
  /** Unique KK among residents whose Dusun is missing */
  unmatchedDusunKk: number;
  /** Distinct Dusun names referenced by Penduduk that are missing from Wilayah Administratif */
  missingDusuns: string[];
  /** Residents whose Dusun exists, but their RW or RT is not yet created inside it */
  missingSubWilayahResidents: number;
  /** Residents with blank/empty Dusun field */
  blankDusunResidents: number;
  /** Total missing Dusun/RW/RT nodes that syncWilayahFromPenduduk can create */
  missingDusunNodes: number;
  missingRwNodes: number;
  missingRtNodes: number;
  /** Existing RWs that currently have 0 RTs */
  rwWithoutRtCount: number;
  /** True when Penduduk contains at least one valid Dusun/RW/RT not yet in Wilayah */
  needsSync: boolean;
}

export function getWilayahSyncReport(
  dusunList: WilayahDusun[],
  pendudukList?: PendudukFullRecord[]
): WilayahSyncReport {
  const residents = pendudukList ?? readPendudukRecords();

  let blankDusunResidents = 0;
  let unmatchedDusunResidents = 0;
  let missingSubWilayahResidents = 0;
  const unmatchedKkSet = new Set<string>();
  const missingDusunMap = new Map<string, string>();

  const pendingDusuns = new Set<string>();
  const pendingRws = new Set<string>();
  const pendingRts = new Set<string>();

  for (const r of residents) {
    const rawDusun = (r.dusun ?? '').trim();
    if (!rawDusun) {
      blankDusunResidents += 1;
      continue;
    }

    const dusunNorm = normalizeWilayahLabel(rawDusun);
    const matchedDusun = dusunList.find((d) => normalizeWilayahLabel(d.nama) === dusunNorm);
    const cleanRw = padWilayahCode(r.rw);
    const cleanRt = padWilayahCode(r.rt);
    const rwKey = `${dusunNorm}::${cleanRw.replace(/^0+/, '') || '0'}`;
    const rtKey = `${rwKey}::${cleanRt.replace(/^0+/, '') || '0'}`;

    if (!matchedDusun) {
      unmatchedDusunResidents += 1;
      const cleanKk = (r.noKk ?? '').trim();
      if (cleanKk && cleanKk !== '-') {
        unmatchedKkSet.add(cleanKk);
      }
      if (!missingDusunMap.has(dusunNorm)) {
        missingDusunMap.set(dusunNorm, rawDusun);
      }
      pendingDusuns.add(dusunNorm);
      pendingRws.add(rwKey);
      pendingRts.add(rtKey);
      continue;
    }

    const matchedRw = matchedDusun.rws.find((rw) => matchesWilayahCode(rw.nama, cleanRw));
    if (!matchedRw) {
      missingSubWilayahResidents += 1;
      pendingRws.add(rwKey);
      pendingRts.add(rtKey);
      continue;
    }

    const matchedRt = matchedRw.rts.find((rt) => matchesWilayahCode(rt.nama, cleanRt));
    if (!matchedRt) {
      missingSubWilayahResidents += 1;
      pendingRts.add(rtKey);
    }
  }

  let rwWithoutRtCount = 0;
  for (const d of dusunList) {
    for (const rw of d.rws ?? []) {
      if ((rw.rts ?? []).length === 0) {
        rwWithoutRtCount += 1;
      }
    }
  }

  return {
    unmatchedDusunResidents,
    unmatchedDusunKk: unmatchedKkSet.size,
    missingDusuns: Array.from(missingDusunMap.values()).sort((a, b) => a.localeCompare(b, 'id')),
    missingSubWilayahResidents,
    blankDusunResidents,
    missingDusunNodes: pendingDusuns.size,
    missingRwNodes: pendingRws.size,
    missingRtNodes: pendingRts.size,
    rwWithoutRtCount,
    needsSync: pendingDusuns.size > 0 || pendingRws.size > 0 || pendingRts.size > 0,
  };
}

export interface WilayahSyncResult {
  addedDusuns: number;
  addedRws: number;
  addedRts: number;
  updatedLeaders: number;
}

/**
 * Non-destructively creates any Dusun -> RW -> RT referenced in `penduduk`
 * that does not yet exist in master Wilayah Administratif.
 * Preserves all existing Dusun, RW, RT, and user-entered officials.
 */
export function syncWilayahFromPenduduk(): WilayahSyncResult {
  const residents = readPendudukRecords();
  const current: WilayahDusun[] = readWilayahList().map((d) => ({
    ...d,
    rws: (d.rws ?? []).map((rw) => ({
      ...rw,
      rts: (rw.rts ?? []).map((rt) => ({ ...rt })),
    })),
  }));

  let addedDusuns = 0;
  let addedRws = 0;
  let addedRts = 0;
  let updatedLeaders = 0;

  for (const r of residents) {
    const rawDusun = (r.dusun ?? '').trim();
    if (!rawDusun) continue;

    const dusunNorm = normalizeWilayahLabel(rawDusun);
    const cleanRw = padWilayahCode(r.rw);
    const cleanRt = padWilayahCode(r.rt);

    let dusun = current.find((d) => normalizeWilayahLabel(d.nama) === dusunNorm);
    if (!dusun) {
      const activeKode = readStoredDesaAktif()?.kode_desa ?? '';
      dusun = {
        id: `dsn-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        ...(activeKode ? { kode_desa: activeKode } : {}),
        nama: rawDusun,
        kepalaDusun: '',
        nik: '',
        rws: [],
      };
      current.push(dusun);
      addedDusuns += 1;
    }

    let rw = dusun.rws.find((item) => matchesWilayahCode(item.nama, cleanRw));
    if (!rw) {
      rw = {
        id: `rw-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        nama: cleanRw,
        ketua: '',
        nik: '',
        rts: [],
      };
      dusun.rws.push(rw);
      addedRws += 1;
    }

    let rt = rw.rts.find((item) => matchesWilayahCode(item.nama, cleanRt));
    if (!rt) {
      rt = {
        id: `rt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        nama: cleanRt,
        ketua: '',
        nik: '',
        kk: 0,
        lakiLaki: 0,
        perempuan: 0,
      };
      rw.rts.push(rt);
      addedRts += 1;
    }
  }

  if (addedDusuns > 0 || addedRws > 0 || addedRts > 0 || updatedLeaders > 0) {
    saveWilayahList(current);
  } else {
    emitWilayahUpdated();
  }

  return { addedDusuns, addedRws, addedRts, updatedLeaders };
}

export function useWilayahRepository() {
  const [tick, setTick] = useState(0);

  const refresh = useCallback(() => setTick((t) => t + 1), []);

  useEffect(() => {
    const onUpdate = () => setTick((t) => t + 1);
    const onStorage = (e: StorageEvent) => {
      if (
        !e.key ||
        e.key === WILAYAH_STORAGE_KEY ||
        e.key === REPO_STORAGE_KEYS.penduduk ||
        e.key === REPO_STORAGE_KEYS.keluarga
      ) {
        setTick((t) => t + 1);
      }
    };
    window.addEventListener(WILAYAH_UPDATED_EVENT, onUpdate);
    window.addEventListener(POPULATION_UPDATED_EVENT, onUpdate);
    window.addEventListener('storage', onStorage);
    window.addEventListener('focus', onUpdate);
    return () => {
      window.removeEventListener(WILAYAH_UPDATED_EVENT, onUpdate);
      window.removeEventListener(POPULATION_UPDATED_EVENT, onUpdate);
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('focus', onUpdate);
    };
  }, []);

  const dusunList = useMemo(() => {
    void tick;
    return readWilayahList();
  }, [tick]);

  const pendudukList = useMemo(() => {
    void tick;
    return readPendudukRecords();
  }, [tick]);

  const keluargaList = useMemo(() => {
    void tick;
    return readKeluargaRecordsRaw();
  }, [tick]);

  const summary = useMemo(
    () => computeWilayahSummary(dusunList, pendudukList, keluargaList),
    [dusunList, pendudukList, keluargaList]
  );

  const syncReport = useMemo(
    () => getWilayahSyncReport(dusunList, pendudukList),
    [dusunList, pendudukList]
  );

  const setDusunList = useCallback(
    (updater: WilayahDusun[] | ((prev: WilayahDusun[]) => WilayahDusun[])) => {
      const current = readWilayahList();
      const next = typeof updater === 'function' ? updater(current) : updater;
      saveWilayahList(next);
      setTick((t) => t + 1);
    },
    []
  );

  return { dusunList, pendudukList, keluargaList, summary, syncReport, setDusunList, refresh };
}
