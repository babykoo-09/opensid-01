import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Official } from '../data/initialSeed';
import type { PendudukFullRecord } from '../components/PendudukPanel';
import {
  POPULATION_UPDATED_EVENT,
  REPO_STORAGE_KEYS,
  emitDataUpdated,
  readPendudukRecords,
  savePendudukRecords,
} from './populationRepository';
import { readStoredDesaAktif } from './desaAktif';

export const APARAT_STORAGE_KEY = 'opensid_buku_pemerintah_desa_v1';
export const APARAT_UPDATED_EVENT = 'opensid:aparat-updated';

export interface AparatDesaRecord {
  id: string;
  /** Kode desa aktif agar data perangkat terisolasi per desa */
  kode_desa?: string;
  /** ID penduduk pada modul Kependudukan (sumber utama data orang) */
  pendudukId?: string;
  /** NIK warga (16 digit) yang terhubung ke Kependudukan */
  nik?: string;
  nama: string;
  nipd: string;
  nip: string;
  jenisKelamin: 'Laki-laki' | 'Perempuan';
  tempatLahir: string;
  tanggalLahir: string;
  agama: string;
  pangkatGolongan: string;
  jabatan: string;
  pendidikanTerakhir: string;
  nomorSkPengangkatan: string;
  tanggalSkPengangkatan: string;
  nomorSkPemberhentian: string;
  tanggalSkPemberhentian: string;
  keterangan: string;
  status: 'Aktif' | 'Tidak Aktif';
}

export const JABATAN_PEMDES_SUGGESTIONS: string[] = [
  'Kepala Desa',
  'Sekretaris Desa',
  'Kaur Tata Usaha dan Umum',
  'Kaur Keuangan',
  'Kaur Perencanaan',
  'Kasi Pemerintahan',
  'Kasi Kesejahteraan',
  'Kasi Pelayanan',
  'Kepala Dusun',
  'Staf Pemerintah Desa',
];

function emitAparatUpdated(): void {
  if (typeof window === 'undefined') return;
  try {
    window.dispatchEvent(new CustomEvent(APARAT_UPDATED_EVENT));
  } catch {
    // ignore
  }
}

export function normalizeNik(nik?: string | null): string {
  return (nik ?? '').replace(/\D/g, '').trim();
}

export function isKepalaDesaJabatan(jabatan?: string | null): boolean {
  const j = (jabatan ?? '').toLowerCase().replace(/\s+/g, ' ').trim();
  if (!j) return false;
  if (
    j.includes('sekretaris') ||
    j.includes('wakil') ||
    j.includes('dusun') ||
    j.includes('seksi') ||
    j.includes('urusan') ||
    j.includes('staf') ||
    j.includes('staff') ||
    j.includes('kasi') ||
    j.includes('kaur') ||
    j.includes('keluarga') ||
    j.includes('rumah')
  ) {
    return false;
  }
  return /\b(kepala\s+desa|kades|lurah|kepala\s+kelurahan|wali\s+nagari|perbekel|keuchik)\b/i.test(
    j
  );
}

/**
 * Membaca seluruh data aparat dari localStorage tanpa filter desa (untuk operasi tulis aman).
 */
export function readAllAparatRecordsRaw(): AparatDesaRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(APARAT_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as AparatDesaRecord[]) : [];
  } catch {
    return [];
  }
}

/**
 * Membaca data aparat milik desa aktif (mempertahankan data lama tanpa kode_desa agar aman).
 */
export function readAparatList(kodeDesa?: string): AparatDesaRecord[] {
  const all = readAllAparatRecordsRaw();
  const activeKode = (kodeDesa ?? readStoredDesaAktif()?.kode_desa ?? '').trim();
  if (!activeKode) return all;
  return all.filter((item) => !item.kode_desa || item.kode_desa === activeKode);
}

/**
 * Mencari penduduk yang terhubung ke sebuah baris aparat berdasarkan pendudukId atau NIK.
 */
export function findLinkedPenduduk(
  aparat: Pick<AparatDesaRecord, 'pendudukId' | 'nik'>,
  pendudukList: PendudukFullRecord[]
): PendudukFullRecord | undefined {
  if (aparat.pendudukId) {
    const byId = pendudukList.find((p) => p.id === aparat.pendudukId);
    if (byId) return byId;
  }
  const cleanNik = normalizeNik(aparat.nik);
  if (cleanNik) {
    const byNik = pendudukList.find((p) => normalizeNik(p.nik) === cleanNik);
    if (byNik) return byNik;
  }
  return undefined;
}

/**
 * Menyinkronkan atribut status & jabatan Pemerintah Desa pada seluruh record Kependudukan
 * sehingga data Penduduk selalu mencerminkan jabatan aktif/tidak aktif warga di Pemerintah Desa.
 */
export function syncPendudukPemerintahStatus(
  aparatListInput?: AparatDesaRecord[]
): boolean {
  if (typeof window === 'undefined') return false;
  const pendudukList = readPendudukRecords();
  if (pendudukList.length === 0) return false;

  const aparatList = aparatListInput ?? readAparatList();
  let changed = false;

  const nextPenduduk = pendudukList.map((p) => {
    const pNik = normalizeNik(p.nik);
    const matches = aparatList.filter(
      (a) =>
        (a.pendudukId && a.pendudukId === p.id) ||
        (Boolean(normalizeNik(a.nik)) && normalizeNik(a.nik) === pNik)
    );

    if (matches.length === 0) {
      if (
        p.isPemerintahDesa ||
        p.jabatanPemerintahDesa ||
        p.statusPemerintahDesa ||
        p.nipdPemerintahDesa
      ) {
        changed = true;
        const {
          isPemerintahDesa: _is,
          jabatanPemerintahDesa: _jab,
          statusPemerintahDesa: _st,
          nipdPemerintahDesa: _nipd,
          ...rest
        } = p;
        return rest;
      }
      return p;
    }

    const activeMatches = matches.filter((m) => m.status === 'Aktif');
    const chosen =
      activeMatches.find((m) => isKepalaDesaJabatan(m.jabatan)) ??
      activeMatches[0] ??
      matches.find((m) => isKepalaDesaJabatan(m.jabatan)) ??
      matches[0];

    const isAktif = chosen.status === 'Aktif';
    const nextJabatan = chosen.jabatan.trim();
    const nextStatus: 'Aktif' | 'Tidak Aktif' = isAktif ? 'Aktif' : 'Tidak Aktif';
    const nextNipd = (chosen.nipd || '').trim();

    if (
      p.isPemerintahDesa !== isAktif ||
      (p.jabatanPemerintahDesa || '') !== nextJabatan ||
      p.statusPemerintahDesa !== nextStatus ||
      (p.nipdPemerintahDesa || '') !== nextNipd
    ) {
      changed = true;
      return {
        ...p,
        isPemerintahDesa: isAktif,
        jabatanPemerintahDesa: nextJabatan,
        statusPemerintahDesa: nextStatus,
        nipdPemerintahDesa: nextNipd || undefined,
      };
    }

    return p;
  });

  if (changed) {
    savePendudukRecords(nextPenduduk);
  }
  return changed;
}

/**
 * Menyimpan daftar aparat milik desa aktif sekaligus menyinkronkan status pada Kependudukan
 * dan memancarkan event pembaruan global.
 */
export function saveAparatList(nextForActiveDesa: AparatDesaRecord[], kodeDesa?: string): void {
  if (typeof window === 'undefined') return;
  const activeKode = (kodeDesa ?? readStoredDesaAktif()?.kode_desa ?? '').trim();
  const stamped = nextForActiveDesa.map((item) => ({
    ...item,
    kode_desa: item.kode_desa || activeKode || undefined,
  }));

  const otherDesaRecords = activeKode
    ? readAllAparatRecordsRaw().filter(
        (item) => item.kode_desa && item.kode_desa !== activeKode
      )
    : [];

  const merged = [...stamped, ...otherDesaRecords];
  try {
    window.localStorage.setItem(APARAT_STORAGE_KEY, JSON.stringify(merged));
  } catch {
    // ignore storage quota errors
  }
  syncPendudukPemerintahStatus(stamped);
  emitAparatUpdated();
}

/**
 * Memperbarui data aparat yang terhubung ketika biodata warga diubah di modul Kependudukan.
 */
export function propagatePendudukUpdateToAparat(updated: PendudukFullRecord): boolean {
  const all = readAllAparatRecordsRaw();
  if (all.length === 0) return false;
  const cleanNik = normalizeNik(updated.nik);
  let changed = false;

  const next = all.map((a) => {
    const isMatch =
      (a.pendudukId && a.pendudukId === updated.id) ||
      (Boolean(normalizeNik(a.nik)) && normalizeNik(a.nik) === cleanNik);
    if (!isMatch) return a;

    const nextJk: 'Laki-laki' | 'Perempuan' =
      updated.jk === 'P' ? 'Perempuan' : 'Laki-laki';
    const nextTgl = updated.tanggalLahir || a.tanggalLahir;
    const nextPendidikan = updated.pendidikanKk || a.pendidikanTerakhir;
    if (
      a.pendudukId !== updated.id ||
      a.nik !== cleanNik ||
      a.nama !== updated.nama ||
      a.jenisKelamin !== nextJk ||
      a.tanggalLahir !== nextTgl ||
      a.pendidikanTerakhir !== nextPendidikan
    ) {
      changed = true;
      return {
        ...a,
        pendudukId: updated.id,
        nik: cleanNik,
        nama: updated.nama,
        jenisKelamin: nextJk,
        tanggalLahir: nextTgl,
        pendidikanTerakhir: nextPendidikan,
      };
    }
    return a;
  });

  if (changed) {
    try {
      window.localStorage.setItem(APARAT_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
    emitAparatUpdated();
  }
  return changed;
}

/**
 * Menghapus record aparat yang terhubung ketika warga dihapus dari Kependudukan.
 */
export function removeAparatByPendudukIds(removedIds: string[], removedNiks: string[]): number {
  const all = readAllAparatRecordsRaw();
  if (all.length === 0) return 0;
  const idSet = new Set(removedIds);
  const nikSet = new Set(removedNiks.map((n) => normalizeNik(n)).filter(Boolean));
  const next = all.filter((a) => {
    if (a.pendudukId && idSet.has(a.pendudukId)) return false;
    const aNik = normalizeNik(a.nik);
    if (aNik && nikSet.has(aNik)) return false;
    return true;
  });
  const removedCount = all.length - next.length;
  if (removedCount > 0) {
    try {
      window.localStorage.setItem(APARAT_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
    emitAparatUpdated();
    emitDataUpdated(false);
  }
  return removedCount;
}

/**
 * Menyelaraskan tampilan baris aparat dengan data terbaru di Kependudukan (jika terhubung).
 */
export function enrichAparatFromPenduduk(
  aparatList: AparatDesaRecord[],
  pendudukList?: PendudukFullRecord[]
): Array<AparatDesaRecord & { linkedPenduduk?: PendudukFullRecord }> {
  const residents = pendudukList ?? readPendudukRecords();
  return aparatList.map((a) => {
    const linked = findLinkedPenduduk(a, residents);
    if (!linked) return a;
    return {
      ...a,
      pendudukId: linked.id,
      nik: normalizeNik(linked.nik) || a.nik,
      nama: linked.nama,
      jenisKelamin: linked.jk === 'P' ? 'Perempuan' : 'Laki-laki',
      tanggalLahir: linked.tanggalLahir || a.tanggalLahir,
      pendidikanTerakhir: linked.pendidikanKk || a.pendidikanTerakhir,
      linkedPenduduk: linked,
    };
  });
}

export function findActiveKepalaDesa(
  aparatList: AparatDesaRecord[]
): AparatDesaRecord | undefined {
  return aparatList.find((a) => a.status === 'Aktif' && isKepalaDesaJabatan(a.jabatan));
}

export function toPortalOfficials(aparatList: AparatDesaRecord[]): Official[] {
  return aparatList
    .filter((a) => a.status === 'Aktif')
    .map((a) => ({
      id: a.id,
      nama: a.nama,
      jabatan: a.jabatan,
      niap: (a.nipd || a.nip || a.nik || '-').trim() || '-',
      status: 'Hadir',
    }));
}

/**
 * Memastikan warga terpilih tercatat sebagai Kepala Desa aktif di Buku Pemerintah Desa
 * dan berstatus Pemerintah Desa di Kependudukan (dipakai oleh halaman Identitas Desa).
 */
export function assignKepalaDesaFromPenduduk(params: {
  penduduk: PendudukFullRecord;
  nip?: string;
  kodeDesa?: string;
}): AparatDesaRecord {
  const { penduduk, nip = '', kodeDesa } = params;
  const activeKode = (kodeDesa ?? readStoredDesaAktif()?.kode_desa ?? '').trim();
  const currentList = readAparatList(activeKode);
  const cleanNik = normalizeNik(penduduk.nik);
  const cleanNip = nip.trim() === '-' ? '' : nip.trim();

  const existingIdx = currentList.findIndex(
    (a) =>
      (a.pendudukId && a.pendudukId === penduduk.id) ||
      (Boolean(normalizeNik(a.nik)) && normalizeNik(a.nik) === cleanNik)
  );

  let savedRecord: AparatDesaRecord;
  const nextList = currentList.map((a) => {
    // Nonaktifkan Kepala Desa lama jika orang berbeda
    if (
      a.status === 'Aktif' &&
      isKepalaDesaJabatan(a.jabatan) &&
      a.pendudukId !== penduduk.id &&
      normalizeNik(a.nik) !== cleanNik
    ) {
      return { ...a, status: 'Tidak Aktif' as const };
    }
    return a;
  });

  if (existingIdx >= 0) {
    const prev = nextList[existingIdx];
    savedRecord = {
      ...prev,
      kode_desa: activeKode || prev.kode_desa,
      pendudukId: penduduk.id,
      nik: cleanNik,
      nama: penduduk.nama,
      nip: cleanNip || prev.nip,
      nipd: prev.nipd || cleanNip || cleanNik,
      jenisKelamin: penduduk.jk === 'P' ? 'Perempuan' : 'Laki-laki',
      tanggalLahir: penduduk.tanggalLahir || prev.tanggalLahir,
      pendidikanTerakhir: penduduk.pendidikanKk || prev.pendidikanTerakhir,
      jabatan: 'Kepala Desa',
      status: 'Aktif',
    };
    nextList[existingIdx] = savedRecord;
  } else {
    savedRecord = {
      id: `apd-${Date.now()}`,
      kode_desa: activeKode || undefined,
      pendudukId: penduduk.id,
      nik: cleanNik,
      nama: penduduk.nama,
      nipd: cleanNip || cleanNik,
      nip: cleanNip,
      jenisKelamin: penduduk.jk === 'P' ? 'Perempuan' : 'Laki-laki',
      tempatLahir: '',
      tanggalLahir: penduduk.tanggalLahir || '',
      agama: 'Islam',
      pangkatGolongan: '',
      jabatan: 'Kepala Desa',
      pendidikanTerakhir: penduduk.pendidikanKk || 'SLTA/SEDERAJAT',
      nomorSkPengangkatan: '',
      tanggalSkPengangkatan: new Date().toISOString().slice(0, 10),
      nomorSkPemberhentian: '',
      tanggalSkPemberhentian: '',
      keterangan: 'Disinkronkan dari Identitas Desa',
      status: 'Aktif',
    };
    nextList.unshift(savedRecord);
  }

  saveAparatList(nextList, activeKode);
  return savedRecord;
}

/**
 * Hook reaktif untuk mengakses data Pemerintah Desa yang tersinkron dengan Kependudukan.
 */
export function usePemerintahDesa(kodeDesa?: string) {
  const [tick, setTick] = useState(0);
  const refresh = useCallback(() => setTick((t) => t + 1), []);

  useEffect(() => {
    const onUpdate = () => setTick((t) => t + 1);
    const onStorage = (e: StorageEvent) => {
      if (!e.key || e.key === APARAT_STORAGE_KEY || e.key === REPO_STORAGE_KEYS.penduduk) {
        setTick((t) => t + 1);
      }
    };
    window.addEventListener(APARAT_UPDATED_EVENT, onUpdate);
    window.addEventListener(POPULATION_UPDATED_EVENT, onUpdate);
    window.addEventListener('storage', onStorage);
    window.addEventListener('focus', onUpdate);
    return () => {
      window.removeEventListener(APARAT_UPDATED_EVENT, onUpdate);
      window.removeEventListener(POPULATION_UPDATED_EVENT, onUpdate);
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('focus', onUpdate);
    };
  }, []);

  const pendudukList = useMemo(() => {
    void tick;
    return readPendudukRecords();
  }, [tick]);

  const rawAparatList = useMemo(() => {
    void tick;
    return readAparatList(kodeDesa);
  }, [tick, kodeDesa]);

  const aparatList = useMemo(
    () => enrichAparatFromPenduduk(rawAparatList, pendudukList),
    [rawAparatList, pendudukList]
  );

  const activeOfficials = useMemo(() => toPortalOfficials(aparatList), [aparatList]);
  const activeKepalaDesa = useMemo(() => findActiveKepalaDesa(aparatList), [aparatList]);

  return {
    aparatList,
    rawAparatList,
    pendudukList,
    activeOfficials,
    activeKepalaDesa,
    refresh,
  };
}
