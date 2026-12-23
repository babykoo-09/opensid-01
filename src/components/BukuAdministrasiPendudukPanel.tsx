import { type FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Download,
  Pencil,
  Plus,
  Printer,
  RefreshCw,
  Search,
  Send,
  Shuffle,
  Trash2,
  X,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { usePortal } from '../context/PortalContext';
import { downloadExcelTemplate, printReportTemplate } from '../utils/exportTemplate';
import {
  buildCombinedLaporanPendudukExcelOptions,
  buildCombinedLaporanPendudukPrintOptions,
} from '../utils/laporanPendudukExport';
import { readPendudukRecords } from '../utils/populationRepository';

export type BukuAdmPendudukId =
  | 'induk-penduduk'
  | 'mutasi-penduduk'
  | 'rekapitulasi-penduduk'
  | 'penduduk-sementara'
  | 'ktp-kk'
  | 'sinkronisasi-laporan';

interface BukuPendudukMenuDef {
  id: BukuAdmPendudukId;
  label: string;
  shortTitle: string;
  dividerBefore?: boolean;
}

const BUKU_PENDUDUK_MENU: BukuPendudukMenuDef[] = [
  { id: 'induk-penduduk', label: 'Buku Induk Penduduk', shortTitle: 'Induk Penduduk' },
  { id: 'mutasi-penduduk', label: 'Buku Mutasi Penduduk Desa', shortTitle: 'Mutasi Penduduk' },
  { id: 'rekapitulasi-penduduk', label: 'Buku Rekapitulasi Jumlah Penduduk', shortTitle: 'Rekapitulasi Penduduk' },
  { id: 'penduduk-sementara', label: 'Buku Penduduk Sementara', shortTitle: 'Penduduk Sementara' },
  { id: 'ktp-kk', label: 'Buku KTP dan KK', shortTitle: 'KTP & KK' },
  {
    id: 'sinkronisasi-laporan',
    label: 'Sinkronisasi Laporan Penduduk',
    shortTitle: 'Sinkronisasi Laporan',
    dividerBefore: true,
  },
];

export interface PendudukIndukRecord {
  id: string;
  nama: string;
  jk: 'Laki-laki' | 'Perempuan';
  statusKawin: string;
  tempatLahir: string;
  tanggalLahir: string;
  golDarah?: string;
  agama: string;
  pendidikan: string;
  pekerjaan: string;
  dapatMembaca: string;
  kewarganegaraan: string;
  alamat: string;
  tempatDikeluarkan?: string;
  tanggalDikeluarkan?: string;
  kedudukanKeluarga: string;
  namaAyah?: string;
  namaIbu?: string;
  tanggalMulaiDesa?: string;
  nik: string;
  noKk: string;
  ket: string;
}

interface MutasiPendudukRecord {
  id: string;
  nama: string;
  tempatLahir: string;
  tanggalLahir: string;
  jk: 'Laki-laki' | 'Perempuan';
  kewarganegaraan: string;
  jenisMutasi: 'Datang' | 'Pindah' | 'Lahir' | 'Meninggal';
  datangDari: string;
  tanggalDatang: string;
  pindahKe: string;
  tanggalPindah: string;
  meninggal: string;
  tanggalMeninggal: string;
  asalTujuan: string;
  tanggalMutasi: string;
  dusun?: string;
  ket: string;
}

interface RekapBaselineRecord {
  id: string;
  dusun: string;
  wnaL: number;
  wnaP: number;
  wniL: number;
  wniP: number;
  jmlKk: number;
  jmlAnggota: number;
  ket: string;
}

interface PendudukSementaraRecord {
  id: string;
  nama: string;
  jk: 'Laki-laki' | 'Perempuan';
  noIdentitas: string;
  tempatLahir: string;
  tanggalLahir: string;
  pekerjaan: string;
  kewarganegaraan: string;
  datangDari: string;
  maksudTujuan: string;
  namaAlamatDidatangi: string;
  tglDatang: string;
  tglPergi: string;
  ket: string;
}

interface SyncLogRecord {
  id: string;
  judul: string;
  bulan: string;
  tahun: string;
  tanggalUpload: string;
  tanggalKirim: string;
  totalInduk?: number;
  totalKk?: number;
  totalMutasi?: number;
  totalSementara?: number;
  catatan?: string;
}

const INDUK_STORAGE_KEY = 'opensid_pemdes_induk_v1';
const MUTASI_STORAGE_KEY = 'opensid_adm_penduduk_mutasi_v1';
const REKAP_BASELINE_STORAGE_KEY = 'opensid_adm_penduduk_rekap_baseline_v1';
const WILAYAH_STORAGE_KEY = 'opensid_wilayah_administratif_v1';
const SEMENTARA_STORAGE_KEY = 'opensid_adm_penduduk_sementara_v1';
const SYNC_LOG_STORAGE_KEY = 'opensid_adm_penduduk_synclog_v1';

const MONTHS_ID = [
  'Semua Bulan',
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

const STATUS_KAWIN_OPTIONS = [
  'BELUM KAWIN',
  'KAWIN TERCATAT',
  'KAWIN BELUM TERCATAT',
  'CERAI HIDUP',
  'CERAI MATI',
];

const AGAMA_OPTIONS = ['ISLAM', 'KRISTEN', 'KATOLIK', 'HINDU', 'BUDDHA', 'KONGHUCU', 'LAINNYA'];

const PENDIDIKAN_OPTIONS = [
  'TIDAK/BELUM SEKOLAH',
  'SD/SEDERAJAT',
  'SLTP/SEDERAJAT',
  'SLTA/SEDERAJAT',
  'DIPLOMA I/II',
  'AKADEMI/DIPLOMA III',
  'DIPLOMA IV/STRATA I',
  'STRATA II',
  'STRATA III',
];

const MEMBACA_OPTIONS = ['Latin', 'Daerah', 'Arab', 'Arab & Latin', 'Tidak Dapat Membaca'];
const SHDK_OPTIONS = ['Kepala Keluarga', 'Istri', 'Anak', 'Orang Tua', 'Mertua', 'Famili Lain'];
const GOL_DARAH_OPTIONS = ['TIDAK TAHU', 'A', 'A+', 'A-', 'B', 'B+', 'B-', 'AB', 'AB+', 'AB-', 'O', 'O+', 'O-'];
const BULAN_NAMA_OPTIONS = MONTHS_ID.filter((m) => m !== 'Semua Bulan');

const DEFAULT_INDUK: PendudukIndukRecord[] = [];

const DEFAULT_MUTASI: MutasiPendudukRecord[] = [];

const DEFAULT_REKAP_BASELINES: RekapBaselineRecord[] = [];

function fmtZeroDash(val: number): string {
  return val === 0 ? '-' : String(val);
}

const DEFAULT_SEMENTARA: PendudukSementaraRecord[] = [];

function formatShortDateID(iso: string): string {
  if (!iso) return '-';
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return iso;
  return `${m[3]}-${m[2]}-${m[1]}`;
}

function loadInduk(): PendudukIndukRecord[] {
  if (typeof window === 'undefined') return DEFAULT_INDUK;
  try {
    const raw = window.localStorage.getItem(INDUK_STORAGE_KEY);
    if (!raw) return DEFAULT_INDUK;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return DEFAULT_INDUK;
    return parsed.map((r: Record<string, string>, idx: number) => {
      const jkRaw = String(r.jk || '').toUpperCase();
      const jk: 'Laki-laki' | 'Perempuan' =
        jkRaw === 'P' || jkRaw.includes('PEREMPUAN') ? 'Perempuan' : 'Laki-laki';
      const statusRaw = String(r.statusKawin || '').toUpperCase();
      const statusKawin =
        statusRaw === 'KAWIN'
          ? 'KAWIN TERCATAT'
          : statusRaw || 'BELUM KAWIN';
      return {
        id: r.id || `pnd-mig-${idx}`,
        nama: r.nama || '',
        jk,
        statusKawin,
        tempatLahir: r.tempatLahir || '',
        tanggalLahir: r.tanggalLahir || '',
        golDarah: (r.golDarah || 'TIDAK TAHU').toUpperCase(),
        agama: (r.agama || 'ISLAM').toUpperCase(),
        pendidikan: (r.pendidikan || 'SLTA/SEDERAJAT').toUpperCase(),
        pekerjaan: (r.pekerjaan || '-').toUpperCase(),
        dapatMembaca: r.dapatMembaca || 'Latin',
        kewarganegaraan: r.kewarganegaraan || 'WNI',
        alamat: r.alamat || '',
        tempatDikeluarkan: r.tempatDikeluarkan || '',
        tanggalDikeluarkan: r.tanggalDikeluarkan || '',
        kedudukanKeluarga:
          r.kedudukanKeluarga ||
          (jk === 'Perempuan' && statusKawin.includes('KAWIN') ? 'Istri' : 'Kepala Keluarga'),
        namaAyah: r.namaAyah || '',
        namaIbu: r.namaIbu || '',
        tanggalMulaiDesa: r.tanggalMulaiDesa || '',
        nik: r.nik || '',
        noKk: r.noKk || '',
        ket: r.ket || '-',
      };
    });
  } catch {
    return DEFAULT_INDUK;
  }
}

function loadJson<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

function loadMutasi(): MutasiPendudukRecord[] {
  if (typeof window === 'undefined') return DEFAULT_MUTASI;
  try {
    const raw = window.localStorage.getItem(MUTASI_STORAGE_KEY);
    if (!raw) return DEFAULT_MUTASI;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return DEFAULT_MUTASI;
    return parsed.map((r: Partial<MutasiPendudukRecord>, idx: number) => {
      const jenis: MutasiPendudukRecord['jenisMutasi'] =
        r.jenisMutasi === 'Pindah' ||
        r.jenisMutasi === 'Lahir' ||
        r.jenisMutasi === 'Meninggal'
          ? r.jenisMutasi
          : 'Datang';
      const legacyPlace = String(r.asalTujuan || '');
      const legacyDate = String(r.tanggalMutasi || '');
      const comingDefault = jenis === 'Datang' || jenis === 'Lahir';
      const pindahDefault = jenis === 'Pindah';
      const matiDefault = jenis === 'Meninggal';
      return {
        id: r.id || `mut-mig-${idx}`,
        nama: r.nama || '',
        tempatLahir: r.tempatLahir || '',
        tanggalLahir: r.tanggalLahir || '',
        jk: r.jk === 'Perempuan' ? 'Perempuan' : 'Laki-laki',
        kewarganegaraan: (r.kewarganegaraan || 'WNI').toUpperCase(),
        jenisMutasi: jenis,
        datangDari: r.datangDari ?? (comingDefault ? legacyPlace : ''),
        tanggalDatang: r.tanggalDatang ?? (comingDefault ? legacyDate : ''),
        pindahKe: r.pindahKe ?? (pindahDefault ? legacyPlace : ''),
        tanggalPindah: r.tanggalPindah ?? (pindahDefault ? legacyDate : ''),
        meninggal: r.meninggal ?? (matiDefault ? legacyPlace : ''),
        tanggalMeninggal: r.tanggalMeninggal ?? (matiDefault ? legacyDate : ''),
        asalTujuan: legacyPlace,
        tanggalMutasi: legacyDate,
        dusun: r.dusun || '',
        ket: r.ket || '-',
      };
    });
  } catch {
    return DEFAULT_MUTASI;
  }
}

function loadDusunNamesFromWilayah(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(WILAYAH_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return [];
    return parsed
      .map((d: { nama?: string }) => String(d?.nama || '').trim())
      .filter(Boolean);
  } catch {
    return [];
  }
}

function loadRekapBaselines(): RekapBaselineRecord[] {
  if (typeof window === 'undefined') return DEFAULT_REKAP_BASELINES;
  try {
    const raw = window.localStorage.getItem(REKAP_BASELINE_STORAGE_KEY);
    if (!raw) {
      const fromWilayah = loadDusunNamesFromWilayah();
      const seeded = [...DEFAULT_REKAP_BASELINES];
      fromWilayah.forEach((name, idx) => {
        if (!seeded.some((s) => s.dusun.toLowerCase() === name.toLowerCase())) {
          seeded.push({
            id: `rek-wil-${idx + 1}`,
            dusun: name,
            wnaL: 0,
            wnaP: 0,
            wniL: 0,
            wniP: 0,
            jmlKk: 0,
            jmlAnggota: 0,
            ket: '-',
          });
        }
      });
      return seeded;
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return DEFAULT_REKAP_BASELINES;
    return parsed.map((r: Partial<RekapBaselineRecord>, idx: number) => ({
      id: r.id || `rek-mig-${idx + 1}-${String(r.dusun || 'dusun').toLowerCase().replace(/\s+/g, '-')}`,
      dusun: String(r.dusun || 'Dusun Krajan'),
      wnaL: Number(r.wnaL) || 0,
      wnaP: Number(r.wnaP) || 0,
      wniL: Number(r.wniL) || 0,
      wniP: Number(r.wniP) || 0,
      jmlKk: Number(r.jmlKk) || 0,
      jmlAnggota: Number(r.jmlAnggota) || 0,
      ket: r.ket || '-',
    }));
  } catch {
    return DEFAULT_REKAP_BASELINES;
  }
}

function loadSyncLogs(): SyncLogRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(SYNC_LOG_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map((r: Record<string, unknown>, idx: number) => {
      const legacyPeriode = String(r.periode || '').trim();
      const legacyTime = String(r.timestamp || '').trim();
      const now = new Date();
      return {
        id: String(r.id || `sync-mig-${idx + 1}`),
        judul: String(
          r.judul || (legacyPeriode ? `Laporan Penduduk ${legacyPeriode}` : 'Laporan Penduduk Bulanan')
        ),
        bulan: String(r.bulan || BULAN_NAMA_OPTIONS[now.getMonth()] || 'Januari'),
        tahun: String(r.tahun || now.getFullYear()),
        tanggalUpload: String(r.tanggalUpload || legacyTime || now.toISOString().slice(0, 10)),
        tanggalKirim: String(r.tanggalKirim || ''),
        totalInduk: typeof r.totalInduk === 'number' ? r.totalInduk : undefined,
        totalKk: typeof r.totalKk === 'number' ? r.totalKk : undefined,
        totalMutasi: typeof r.totalMutasi === 'number' ? r.totalMutasi : undefined,
        totalSementara: typeof r.totalSementara === 'number' ? r.totalSementara : undefined,
        catatan: r.catatan ? String(r.catatan) : undefined,
      };
    });
  } catch {
    return [];
  }
}

const EMPTY_INDUK_FORM: Omit<PendudukIndukRecord, 'id'> = {
  nama: '',
  jk: 'Laki-laki',
  statusKawin: 'BELUM KAWIN',
  tempatLahir: '',
  tanggalLahir: '',
  golDarah: 'TIDAK TAHU',
  agama: 'ISLAM',
  pendidikan: 'SLTA/SEDERAJAT',
  pekerjaan: '',
  dapatMembaca: 'Latin',
  kewarganegaraan: 'WNI',
  alamat: '',
  tempatDikeluarkan: '',
  tanggalDikeluarkan: '',
  kedudukanKeluarga: 'Kepala Keluarga',
  namaAyah: '',
  namaIbu: '',
  tanggalMulaiDesa: '',
  nik: '',
  noKk: '',
  ket: '-',
};

const EMPTY_MUTASI_FORM: Omit<MutasiPendudukRecord, 'id'> = {
  nama: '',
  tempatLahir: '',
  tanggalLahir: '',
  jk: 'Laki-laki',
  kewarganegaraan: 'WNI',
  jenisMutasi: 'Datang',
  datangDari: '',
  tanggalDatang: new Date().toISOString().slice(0, 10),
  pindahKe: '',
  tanggalPindah: '',
  meninggal: '',
  tanggalMeninggal: '',
  asalTujuan: '',
  tanggalMutasi: new Date().toISOString().slice(0, 10),
  dusun: 'Dusun Krajan',
  ket: '-',
};

const EMPTY_REKAP_FORM: Omit<RekapBaselineRecord, 'id'> = {
  dusun: '',
  wnaL: 0,
  wnaP: 0,
  wniL: 0,
  wniP: 0,
  jmlKk: 0,
  jmlAnggota: 0,
  ket: '-',
};

const EMPTY_SEMENTARA_FORM: Omit<PendudukSementaraRecord, 'id'> = {
  nama: '',
  jk: 'Laki-laki',
  noIdentitas: '',
  tempatLahir: '',
  tanggalLahir: '',
  pekerjaan: '',
  kewarganegaraan: 'WNI',
  datangDari: '',
  maksudTujuan: '',
  namaAlamatDidatangi: '',
  tglDatang: new Date().toISOString().slice(0, 10),
  tglPergi: '',
  ket: '-',
};

const EMPTY_SYNC_FORM: Omit<SyncLogRecord, 'id'> = {
  judul: '',
  bulan: BULAN_NAMA_OPTIONS[new Date().getMonth()] || 'Januari',
  tahun: String(new Date().getFullYear()),
  tanggalUpload: new Date().toISOString().slice(0, 10),
  tanggalKirim: '',
  catatan: '',
};

const OPENDK_SYNC_STATE_KEY = 'opensid_opendk_sync_state_v1';

function recordOpenDkSync(moduleId: string, label: string, count?: number) {
  if (typeof window === 'undefined') return;
  try {
    const raw = window.localStorage.getItem(OPENDK_SYNC_STATE_KEY);
    const current = raw ? JSON.parse(raw) : {};
    const now = new Date().toLocaleString('id-ID');
    current[moduleId] = { lastSync: now, label, count };
    window.localStorage.setItem(OPENDK_SYNC_STATE_KEY, JSON.stringify(current));
    window.localStorage.setItem('opensid_opendk_last_sync', now);
  } catch {
    // ignore storage errors
  }
}

export function BukuAdministrasiPendudukPanel({
  initialBook,
}: {
  initialBook?: BukuAdmPendudukId;
} = {}) {
  const { state } = usePortal();
  const [activeBook, setActiveBook] = useState<BukuAdmPendudukId>(
    initialBook ?? 'induk-penduduk'
  );
  const navScrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (initialBook) {
      setActiveBook(initialBook);
      setSearch('');
      setPage(1);
      setSelectedIds([]);
    }
  }, [initialBook]);

  const [indukList, setIndukList] = useState<PendudukIndukRecord[]>(loadInduk);
  const [mutasiList, setMutasiList] = useState<MutasiPendudukRecord[]>(loadMutasi);
  const [rekapBaselines, setRekapBaselines] =
    useState<RekapBaselineRecord[]>(loadRekapBaselines);
  const [sementaraList, setSementaraList] = useState<PendudukSementaraRecord[]>(() =>
    loadJson(SEMENTARA_STORAGE_KEY, DEFAULT_SEMENTARA)
  );
  const [syncLogs, setSyncLogs] = useState<SyncLogRecord[]>(loadSyncLogs);

  const [tahunFilter, setTahunFilter] = useState('Semua Tahun');
  const [bulanFilter, setBulanFilter] = useState('Semua Bulan');
  const [search, setSearch] = useState('');
  const [pageSize, setPageSize] = useState(10);
  const [page, setPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [nameSortDir, setNameSortDir] = useState<'asc' | 'desc'>('asc');
  const [mutasiSortDir, setMutasiSortDir] = useState<'asc' | 'desc' | null>(null);
  const [syncSortKey, setSyncSortKey] = useState<
    'judul' | 'bulan' | 'tahun' | 'tanggalUpload' | 'tanggalKirim' | null
  >(null);
  const [syncSortDir, setSyncSortDir] = useState<'asc' | 'desc'>('asc');
  const [notice, setNotice] = useState('');

  // Modals
  const [indukModalOpen, setIndukModalOpen] = useState(false);
  const [editingIndukId, setEditingIndukId] = useState<string | null>(null);
  const [indukForm, setIndukForm] = useState<Omit<PendudukIndukRecord, 'id'>>(EMPTY_INDUK_FORM);

  const [mutasiModalOpen, setMutasiModalOpen] = useState(false);
  const [editingMutasiId, setEditingMutasiId] = useState<string | null>(null);
  const [mutasiForm, setMutasiForm] =
    useState<Omit<MutasiPendudukRecord, 'id'>>(EMPTY_MUTASI_FORM);

  const [rekapModalOpen, setRekapModalOpen] = useState(false);
  const [editingRekapId, setEditingRekapId] = useState<string | null>(null);
  const [rekapForm, setRekapForm] = useState<Omit<RekapBaselineRecord, 'id'>>(EMPTY_REKAP_FORM);

  const [sementaraModalOpen, setSementaraModalOpen] = useState(false);
  const [editingSementaraId, setEditingSementaraId] = useState<string | null>(null);
  const [sementaraForm, setSementaraForm] =
    useState<Omit<PendudukSementaraRecord, 'id'>>(EMPTY_SEMENTARA_FORM);

  const [syncModalOpen, setSyncModalOpen] = useState(false);
  const [editingSyncId, setEditingSyncId] = useState<string | null>(null);
  const [syncForm, setSyncForm] = useState<Omit<SyncLogRecord, 'id'>>(EMPTY_SYNC_FORM);

  useEffect(() => {
    try {
      window.localStorage.setItem(INDUK_STORAGE_KEY, JSON.stringify(indukList));
      window.dispatchEvent(new CustomEvent('opensid:data-updated'));
    } catch {
      // ignore storage errors
    }
  }, [indukList]);

  useEffect(() => {
    try {
      window.localStorage.setItem(MUTASI_STORAGE_KEY, JSON.stringify(mutasiList));
      window.dispatchEvent(new CustomEvent('opensid:data-updated'));
    } catch {
      // ignore storage errors
    }
  }, [mutasiList]);

  useEffect(() => {
    try {
      window.localStorage.setItem(REKAP_BASELINE_STORAGE_KEY, JSON.stringify(rekapBaselines));
    } catch {
      // ignore storage errors
    }
  }, [rekapBaselines]);

  useEffect(() => {
    try {
      window.localStorage.setItem(SEMENTARA_STORAGE_KEY, JSON.stringify(sementaraList));
    } catch {
      // ignore storage errors
    }
  }, [sementaraList]);

  useEffect(() => {
    try {
      window.localStorage.setItem(SYNC_LOG_STORAGE_KEY, JSON.stringify(syncLogs));
    } catch {
      // ignore storage errors
    }
  }, [syncLogs]);

  const showNotice = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(''), 3200);
  };

  const handleSyncIndukFromPenduduk = () => {
    const source = readPendudukRecords();
    if (source.length === 0) {
      showNotice('Data Penduduk masih kosong. Silakan sinkronkan atau tambahkan data di modul Kependudukan terlebih dahulu.');
      return;
    }
    const existingNiks = new Set(indukList.map((r) => r.nik.trim()));
    const added: PendudukIndukRecord[] = [];
    for (const p of source) {
      const nik = (p.nik || '').trim();
      if (!nik || existingNiks.has(nik)) continue;
      added.push({
        id: `pnd-sync-${p.id}`,
        nama: p.nama,
        jk: p.jk === 'P' ? 'Perempuan' : 'Laki-laki',
        statusKawin: p.statusKawin || 'BELUM KAWIN',
        tempatLahir: '-',
        tanggalLahir: p.tanggalLahir || '',
        golDarah: 'TIDAK TAHU',
        agama: 'ISLAM',
        pendidikan: p.pendidikanKk || 'SLTA/SEDERAJAT',
        pekerjaan: p.pekerjaan || '-',
        dapatMembaca: 'Latin',
        kewarganegaraan: 'WNI',
        alamat: [p.alamat, p.dusun, p.rt ? `RT ${p.rt}` : '', p.rw ? `RW ${p.rw}` : '']
          .filter(Boolean)
          .join(' '),
        tempatDikeluarkan: '-',
        tanggalDikeluarkan: p.tglTerdaftar || '',
        kedudukanKeluarga: 'Kepala Keluarga',
        namaAyah: p.namaAyah || '',
        namaIbu: p.namaIbu || '',
        tanggalMulaiDesa: p.tglTerdaftar || '',
        nik,
        noKk: p.noKk || '',
        ket: 'Sinkron dari Data Penduduk',
      });
      existingNiks.add(nik);
    }
    if (added.length === 0) {
      showNotice('Buku Induk Penduduk sudah sinkron dengan Data Penduduk.');
      return;
    }
    setIndukList((prev) => [...added, ...prev]);
    showNotice(`${added.length} data warga berhasil disinkronkan dari Data Penduduk.`);
  };

  const slideBooks = (dir: 'left' | 'right') => {
    navScrollRef.current?.scrollBy({
      left: dir === 'left' ? -260 : 260,
      behavior: 'smooth',
    });
  };

  const activeBookMeta =
    BUKU_PENDUDUK_MENU.find((m) => m.id === activeBook) ?? BUKU_PENDUDUK_MENU[0];

  const switchBook = (id: BukuAdmPendudukId) => {
    setActiveBook(id);
    setSearch('');
    setPage(1);
    setSelectedIds([]);
  };

  const matchesPeriode = (isoDate: string) => {
    if (tahunFilter === 'Semua Tahun' && bulanFilter === 'Semua Bulan') return true;
    if (!isoDate) return false;
    const m = isoDate.match(/^(\d{4})-(\d{2})-/);
    if (!m) return false;
    if (tahunFilter !== 'Semua Tahun' && m[1] !== tahunFilter) return false;
    if (bulanFilter !== 'Semua Bulan') {
      const monthIdx = MONTHS_ID.indexOf(bulanFilter);
      if (monthIdx > 0 && Number(m[2]) !== monthIdx) return false;
    }
    return true;
  };

  const q = search.trim().toLowerCase();

  const filteredInduk = useMemo(() => {
    const base = indukList.filter((r) => {
      if (!q) return true;
      return (
        r.nama.toLowerCase().includes(q) ||
        r.nik.toLowerCase().includes(q) ||
        r.noKk.toLowerCase().includes(q) ||
        r.alamat.toLowerCase().includes(q) ||
        r.pekerjaan.toLowerCase().includes(q) ||
        r.tempatLahir.toLowerCase().includes(q)
      );
    });
    return [...base].sort((a, b) => {
      const cmp = a.nama.toLowerCase().localeCompare(b.nama.toLowerCase(), 'id');
      return nameSortDir === 'asc' ? cmp : -cmp;
    });
  }, [indukList, q, nameSortDir]);

  const filteredMutasi = useMemo(() => {
    const base = mutasiList.filter((r) => {
      const refDate =
        r.tanggalDatang || r.tanggalPindah || r.tanggalMeninggal || r.tanggalMutasi;
      if (!matchesPeriode(refDate)) return false;
      if (!q) return true;
      return (
        r.nama.toLowerCase().includes(q) ||
        r.tempatLahir.toLowerCase().includes(q) ||
        r.datangDari.toLowerCase().includes(q) ||
        r.pindahKe.toLowerCase().includes(q) ||
        r.meninggal.toLowerCase().includes(q) ||
        r.asalTujuan.toLowerCase().includes(q) ||
        r.jenisMutasi.toLowerCase().includes(q) ||
        r.ket.toLowerCase().includes(q)
      );
    });
    if (!mutasiSortDir) return base;
    return [...base].sort((a, b) => {
      const cmp = a.nama.toLowerCase().localeCompare(b.nama.toLowerCase(), 'id');
      return mutasiSortDir === 'asc' ? cmp : -cmp;
    });
  }, [mutasiList, tahunFilter, bulanFilter, q, mutasiSortDir]);

  const filteredSementara = useMemo(
    () =>
      sementaraList.filter((r) => {
        if (!matchesPeriode(r.tglDatang)) return false;
        if (!q) return true;
        return (
          r.nama.toLowerCase().includes(q) ||
          r.noIdentitas.toLowerCase().includes(q) ||
          r.datangDari.toLowerCase().includes(q) ||
          r.maksudTujuan.toLowerCase().includes(q)
        );
      }),
    [sementaraList, tahunFilter, bulanFilter, q]
  );

  const dusunOptions = useMemo(() => {
    const set = new Set<string>();
    rekapBaselines.forEach((b) => b.dusun && set.add(b.dusun));
    if (set.size === 0) {
      loadDusunNamesFromWilayah().forEach((n) => set.add(n));
    }
    return Array.from(set);
  }, [rekapBaselines]);

  // 33-column official Buku Rekapitulasi Jumlah Penduduk rows per Dusun/Lingkungan
  const rekapRows = useMemo(() => {
    const mutasiInPeriod = mutasiList.filter((r) => {
      const refDate =
        r.tanggalDatang || r.tanggalPindah || r.tanggalMeninggal || r.tanggalMutasi;
      return matchesPeriode(refDate);
    });

    return rekapBaselines.map((baseline) => {
      const dusunName = baseline.dusun;
      const dMutasi = mutasiInPeriod.filter((m) => {
        const target = (m.dusun || rekapBaselines[0]?.dusun || '').toLowerCase();
        return target === dusunName.toLowerCase();
      });

      const count = (
        predicate: (m: MutasiPendudukRecord) => boolean,
        wn: 'WNA' | 'WNI',
        jk: 'Laki-laki' | 'Perempuan'
      ) =>
        dMutasi.filter(
          (m) =>
            predicate(m) &&
            (wn === 'WNA'
              ? m.kewarganegaraan.toUpperCase() !== 'WNI'
              : m.kewarganegaraan.toUpperCase() === 'WNI') &&
            m.jk === jk
        ).length;

      const lahirWnaL = count((m) => m.jenisMutasi === 'Lahir', 'WNA', 'Laki-laki');
      const lahirWnaP = count((m) => m.jenisMutasi === 'Lahir', 'WNA', 'Perempuan');
      const lahirWniL = count((m) => m.jenisMutasi === 'Lahir', 'WNI', 'Laki-laki');
      const lahirWniP = count((m) => m.jenisMutasi === 'Lahir', 'WNI', 'Perempuan');

      const datangWnaL = count(
        (m) => m.jenisMutasi === 'Datang' || (!!m.datangDari && m.jenisMutasi !== 'Lahir'),
        'WNA',
        'Laki-laki'
      );
      const datangWnaP = count(
        (m) => m.jenisMutasi === 'Datang' || (!!m.datangDari && m.jenisMutasi !== 'Lahir'),
        'WNA',
        'Perempuan'
      );
      const datangWniL = count(
        (m) => m.jenisMutasi === 'Datang' || (!!m.datangDari && m.jenisMutasi !== 'Lahir'),
        'WNI',
        'Laki-laki'
      );
      const datangWniP = count(
        (m) => m.jenisMutasi === 'Datang' || (!!m.datangDari && m.jenisMutasi !== 'Lahir'),
        'WNI',
        'Perempuan'
      );

      const matiWnaL = count(
        (m) => m.jenisMutasi === 'Meninggal' || !!m.meninggal,
        'WNA',
        'Laki-laki'
      );
      const matiWnaP = count(
        (m) => m.jenisMutasi === 'Meninggal' || !!m.meninggal,
        'WNA',
        'Perempuan'
      );
      const matiWniL = count(
        (m) => m.jenisMutasi === 'Meninggal' || !!m.meninggal,
        'WNI',
        'Laki-laki'
      );
      const matiWniP = count(
        (m) => m.jenisMutasi === 'Meninggal' || !!m.meninggal,
        'WNI',
        'Perempuan'
      );

      const pindahWnaL = count(
        (m) => m.jenisMutasi === 'Pindah' || !!m.pindahKe,
        'WNA',
        'Laki-laki'
      );
      const pindahWnaP = count(
        (m) => m.jenisMutasi === 'Pindah' || !!m.pindahKe,
        'WNA',
        'Perempuan'
      );
      const pindahWniL = count(
        (m) => m.jenisMutasi === 'Pindah' || !!m.pindahKe,
        'WNI',
        'Laki-laki'
      );
      const pindahWniP = count(
        (m) => m.jenisMutasi === 'Pindah' || !!m.pindahKe,
        'WNI',
        'Perempuan'
      );

      const awalWnaL = baseline.wnaL;
      const awalWnaP = baseline.wnaP;
      const awalWniL = baseline.wniL;
      const awalWniP = baseline.wniP;
      const awalKk = baseline.jmlKk;
      const awalAnggota = baseline.jmlAnggota;
      const awalJiwa = awalKk + awalAnggota;

      const akhirWnaL = Math.max(0, awalWnaL + lahirWnaL + datangWnaL - matiWnaL - pindahWnaL);
      const akhirWnaP = Math.max(0, awalWnaP + lahirWnaP + datangWnaP - matiWnaP - pindahWnaP);
      const akhirWniL = Math.max(0, awalWniL + lahirWniL + datangWniL - matiWniL - pindahWniL);
      const akhirWniP = Math.max(0, awalWniP + lahirWniP + datangWniP - matiWniP - pindahWniP);

      const totalTambah =
        lahirWnaL +
        lahirWnaP +
        lahirWniL +
        lahirWniP +
        datangWnaL +
        datangWnaP +
        datangWniL +
        datangWniP;
      const totalKurang =
        matiWnaL +
        matiWnaP +
        matiWniL +
        matiWniP +
        pindahWnaL +
        pindahWnaP +
        pindahWniL +
        pindahWniP;

      const akhirKk = awalKk;
      const akhirAnggota = Math.max(0, awalAnggota + totalTambah - totalKurang);
      const akhirJiwa = akhirKk + akhirAnggota;

      return {
        id: baseline.id,
        dusun: dusunName,
        awalWnaL,
        awalWnaP,
        awalWniL,
        awalWniP,
        awalKk,
        awalAnggota,
        awalJiwa,
        lahirWnaL,
        lahirWnaP,
        lahirWniL,
        lahirWniP,
        datangWnaL,
        datangWnaP,
        datangWniL,
        datangWniP,
        matiWnaL,
        matiWnaP,
        matiWniL,
        matiWniP,
        pindahWnaL,
        pindahWnaP,
        pindahWniL,
        pindahWniP,
        akhirWnaL,
        akhirWnaP,
        akhirWniL,
        akhirWniP,
        akhirKk,
        akhirAnggota,
        akhirJiwa,
        ket: baseline.ket || '-',
      };
    });
  }, [rekapBaselines, mutasiList, tahunFilter, bulanFilter]);

  const filteredRekap = useMemo(() => {
    if (!q) return rekapRows;
    return rekapRows.filter(
      (r) => r.dusun.toLowerCase().includes(q) || (r.ket || '').toLowerCase().includes(q)
    );
  }, [rekapRows, q]);

  const rekapTotal = useMemo(() => {
    const sum = (key: keyof (typeof filteredRekap)[number]) =>
      filteredRekap.reduce((acc, row) => acc + (Number(row[key]) || 0), 0);
    return {
      awalWnaL: sum('awalWnaL'),
      awalWnaP: sum('awalWnaP'),
      awalWniL: sum('awalWniL'),
      awalWniP: sum('awalWniP'),
      awalKk: sum('awalKk'),
      awalAnggota: sum('awalAnggota'),
      awalJiwa: sum('awalJiwa'),
      lahirWnaL: sum('lahirWnaL'),
      lahirWnaP: sum('lahirWnaP'),
      lahirWniL: sum('lahirWniL'),
      lahirWniP: sum('lahirWniP'),
      datangWnaL: sum('datangWnaL'),
      datangWnaP: sum('datangWnaP'),
      datangWniL: sum('datangWniL'),
      datangWniP: sum('datangWniP'),
      matiWnaL: sum('matiWnaL'),
      matiWnaP: sum('matiWnaP'),
      matiWniL: sum('matiWniL'),
      matiWniP: sum('matiWniP'),
      pindahWnaL: sum('pindahWnaL'),
      pindahWnaP: sum('pindahWnaP'),
      pindahWniL: sum('pindahWniL'),
      pindahWniP: sum('pindahWniP'),
      akhirWnaL: sum('akhirWnaL'),
      akhirWnaP: sum('akhirWnaP'),
      akhirWniL: sum('akhirWniL'),
      akhirWniP: sum('akhirWniP'),
      akhirKk: sum('akhirKk'),
      akhirAnggota: sum('akhirAnggota'),
      akhirJiwa: sum('akhirJiwa'),
    };
  }, [filteredRekap]);

  const rekapSummary = useMemo(
    () => ({
      dusun: state.identity.namaDesa || 'Desa',
      totalKk: rekapTotal.akhirKk,
      totalJiwa: rekapTotal.akhirJiwa,
    }),
    [state.identity.namaDesa, rekapTotal]
  );

  const filteredSync = useMemo(() => {
    const base = syncLogs.filter((r) => {
      if (tahunFilter !== 'Semua Tahun' && r.tahun !== tahunFilter) return false;
      if (bulanFilter !== 'Semua Bulan' && r.bulan.toLowerCase() !== bulanFilter.toLowerCase()) {
        return false;
      }
      if (!q) return true;
      return (
        r.judul.toLowerCase().includes(q) ||
        r.bulan.toLowerCase().includes(q) ||
        r.tahun.toLowerCase().includes(q) ||
        r.tanggalUpload.toLowerCase().includes(q) ||
        r.tanggalKirim.toLowerCase().includes(q)
      );
    });
    if (!syncSortKey) return base;
    return [...base].sort((a, b) => {
      let cmp = 0;
      if (syncSortKey === 'bulan') {
        cmp = BULAN_NAMA_OPTIONS.indexOf(a.bulan) - BULAN_NAMA_OPTIONS.indexOf(b.bulan);
      } else if (syncSortKey === 'tahun') {
        cmp = (Number(a.tahun) || 0) - (Number(b.tahun) || 0);
      } else {
        cmp = String(a[syncSortKey] || '').localeCompare(String(b[syncSortKey] || ''), 'id');
      }
      return syncSortDir === 'asc' ? cmp : -cmp;
    });
  }, [syncLogs, tahunFilter, bulanFilter, q, syncSortKey, syncSortDir]);

  const toggleSyncSort = (
    key: 'judul' | 'bulan' | 'tahun' | 'tanggalUpload' | 'tanggalKirim'
  ) => {
    if (syncSortKey === key) {
      setSyncSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSyncSortKey(key);
      setSyncSortDir('asc');
    }
  };

  const renderSyncSortIcon = (
    key: 'judul' | 'bulan' | 'tahun' | 'tanggalUpload' | 'tanggalKirim'
  ) => {
    if (syncSortKey === key) {
      return syncSortDir === 'asc' ? (
        <ArrowUp className="h-3 w-3 text-[#0077B6]" aria-hidden="true" />
      ) : (
        <ArrowDown className="h-3 w-3 text-[#0077B6]" aria-hidden="true" />
      );
    }
    return <ArrowUpDown className="h-3 w-3 text-[#475569]" aria-hidden="true" />;
  };

  const currentItems =
    activeBook === 'induk-penduduk' || activeBook === 'ktp-kk'
      ? filteredInduk
      : activeBook === 'mutasi-penduduk'
        ? filteredMutasi
        : activeBook === 'rekapitulasi-penduduk'
          ? filteredRekap
          : activeBook === 'penduduk-sementara'
            ? filteredSementara
            : filteredSync;

  const totalItems = currentItems.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(page, totalPages);
  const startIdx = (safePage - 1) * pageSize;

  const pagedInduk = filteredInduk.slice(startIdx, startIdx + pageSize);
  const pagedMutasi = filteredMutasi.slice(startIdx, startIdx + pageSize);
  const pagedRekap = filteredRekap.slice(startIdx, startIdx + pageSize);
  const pagedSementara = filteredSementara.slice(startIdx, startIdx + pageSize);
  const pagedSync = filteredSync.slice(startIdx, startIdx + pageSize);

  const visibleIds =
    activeBook === 'induk-penduduk' || activeBook === 'ktp-kk'
      ? pagedInduk.map((r) => r.id)
      : activeBook === 'mutasi-penduduk'
        ? pagedMutasi.map((r) => r.id)
        : activeBook === 'rekapitulasi-penduduk'
          ? pagedRekap.map((r) => r.id)
          : activeBook === 'penduduk-sementara'
            ? pagedSementara.map((r) => r.id)
            : pagedSync.map((r) => r.id);

  const allVisibleSelected =
    visibleIds.length > 0 && visibleIds.every((id) => selectedIds.includes(id));

  const toggleSelectAll = () => {
    setSelectedIds(allVisibleSelected ? [] : visibleIds);
  };

  const toggleSelectOne = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleBulkDelete = () => {
    if (selectedIds.length === 0) return;
    if (activeBook === 'induk-penduduk' || activeBook === 'ktp-kk') {
      setIndukList((prev) => prev.filter((r) => !selectedIds.includes(r.id)));
    } else if (activeBook === 'mutasi-penduduk') {
      setMutasiList((prev) => prev.filter((r) => !selectedIds.includes(r.id)));
    } else if (activeBook === 'rekapitulasi-penduduk') {
      setRekapBaselines((prev) => prev.filter((r) => !selectedIds.includes(r.id)));
    } else if (activeBook === 'penduduk-sementara') {
      setSementaraList((prev) => prev.filter((r) => !selectedIds.includes(r.id)));
    } else if (activeBook === 'sinkronisasi-laporan') {
      setSyncLogs((prev) => prev.filter((r) => !selectedIds.includes(r.id)));
    }
    showNotice(`${selectedIds.length} data berhasil dihapus.`);
    setSelectedIds([]);
  };

  const openAdd = () => {
    if (activeBook === 'induk-penduduk' || activeBook === 'ktp-kk') {
      setEditingIndukId(null);
      setIndukForm(EMPTY_INDUK_FORM);
      setIndukModalOpen(true);
    } else if (activeBook === 'mutasi-penduduk') {
      setEditingMutasiId(null);
      setMutasiForm(EMPTY_MUTASI_FORM);
      setMutasiModalOpen(true);
    } else if (activeBook === 'rekapitulasi-penduduk') {
      setEditingRekapId(null);
      setRekapForm(EMPTY_REKAP_FORM);
      setRekapModalOpen(true);
    } else if (activeBook === 'penduduk-sementara') {
      setEditingSementaraId(null);
      setSementaraForm(EMPTY_SEMENTARA_FORM);
      setSementaraModalOpen(true);
    } else if (activeBook === 'sinkronisasi-laporan') {
      setEditingSyncId(null);
      setSyncForm({
        ...EMPTY_SYNC_FORM,
        bulan:
          bulanFilter !== 'Semua Bulan'
            ? bulanFilter
            : BULAN_NAMA_OPTIONS[new Date().getMonth()] || 'Januari',
        tahun: tahunFilter !== 'Semua Tahun' ? tahunFilter : String(new Date().getFullYear()),
        tanggalUpload: new Date().toISOString().slice(0, 10),
      });
      setSyncModalOpen(true);
    }
  };

  const handleSaveInduk = (e: FormEvent) => {
    e.preventDefault();
    if (!indukForm.nama.trim() || !indukForm.nik.trim()) return;
    if (editingIndukId) {
      setIndukList((prev) =>
        prev.map((r) => (r.id === editingIndukId ? { id: r.id, ...indukForm } : r))
      );
      showNotice(
        activeBook === 'ktp-kk'
          ? 'Data Buku KTP dan KK berhasil diperbarui.'
          : 'Data Buku Induk Penduduk berhasil diperbarui.'
      );
    } else {
      setIndukList((prev) => [{ id: `pnd-${Date.now()}`, ...indukForm }, ...prev]);
      showNotice('Data penduduk baru berhasil ditambahkan.');
    }
    setIndukModalOpen(false);
  };

  const handleSaveMutasi = (e: FormEvent) => {
    e.preventDefault();
    if (!mutasiForm.nama.trim()) return;
    const primaryPlace =
      mutasiForm.datangDari ||
      mutasiForm.pindahKe ||
      mutasiForm.meninggal ||
      mutasiForm.asalTujuan ||
      '-';
    const primaryDate =
      mutasiForm.tanggalDatang ||
      mutasiForm.tanggalPindah ||
      mutasiForm.tanggalMeninggal ||
      mutasiForm.tanggalMutasi;
    const payload: Omit<MutasiPendudukRecord, 'id'> = {
      ...mutasiForm,
      asalTujuan: primaryPlace,
      tanggalMutasi: primaryDate,
    };
    if (editingMutasiId) {
      setMutasiList((prev) =>
        prev.map((r) => (r.id === editingMutasiId ? { id: r.id, ...payload } : r))
      );
      showNotice('Data Buku Mutasi Penduduk berhasil diperbarui.');
    } else {
      setMutasiList((prev) => [{ id: `mut-${Date.now()}`, ...payload }, ...prev]);
      showNotice('Data mutasi penduduk berhasil ditambahkan.');
    }
    setMutasiModalOpen(false);
  };

  const openEditRekap = (id: string) => {
    const existing = rekapBaselines.find((b) => b.id === id);
    if (!existing) return;
    setEditingRekapId(existing.id);
    const { id: _id, ...rest } = existing;
    setRekapForm(rest);
    setRekapModalOpen(true);
  };

  const handleSaveRekapBaseline = (e: FormEvent) => {
    e.preventDefault();
    const dusunName = rekapForm.dusun.trim();
    if (!dusunName) return;
    const payload: Omit<RekapBaselineRecord, 'id'> = {
      dusun: dusunName,
      wnaL: Math.max(0, Number(rekapForm.wnaL) || 0),
      wnaP: Math.max(0, Number(rekapForm.wnaP) || 0),
      wniL: Math.max(0, Number(rekapForm.wniL) || 0),
      wniP: Math.max(0, Number(rekapForm.wniP) || 0),
      jmlKk: Math.max(0, Number(rekapForm.jmlKk) || 0),
      jmlAnggota: Math.max(0, Number(rekapForm.jmlAnggota) || 0),
      ket: rekapForm.ket.trim() || '-',
    };
    if (editingRekapId) {
      setRekapBaselines((prev) =>
        prev.map((b) => (b.id === editingRekapId ? { id: b.id, ...payload } : b))
      );
      showNotice(`Data rekapitulasi ${dusunName} berhasil diperbarui.`);
    } else {
      setRekapBaselines((prev) => [...prev, { id: `rek-${Date.now()}`, ...payload }]);
      showNotice(`Dusun ${dusunName} berhasil ditambahkan ke Buku Rekapitulasi.`);
    }
    setRekapModalOpen(false);
  };

  const handleSaveSementara = (e: FormEvent) => {
    e.preventDefault();
    if (!sementaraForm.nama.trim()) return;
    if (editingSementaraId) {
      setSementaraList((prev) =>
        prev.map((r) => (r.id === editingSementaraId ? { id: r.id, ...sementaraForm } : r))
      );
      showNotice('Data Buku Penduduk Sementara berhasil diperbarui.');
    } else {
      setSementaraList((prev) => [{ id: `sem-${Date.now()}`, ...sementaraForm }, ...prev]);
      showNotice('Data penduduk sementara berhasil ditambahkan.');
    }
    setSementaraModalOpen(false);
  };

  const handleSaveSync = (e: FormEvent) => {
    e.preventDefault();
    if (!syncForm.judul.trim()) return;
    const payload: Omit<SyncLogRecord, 'id'> = {
      ...syncForm,
      judul: syncForm.judul.trim(),
      totalInduk: indukList.length,
      totalKk: rekapSummary.totalKk,
      totalMutasi: mutasiList.length,
      totalSementara: sementaraList.length,
    };
    if (editingSyncId) {
      setSyncLogs((prev) =>
        prev.map((r) => (r.id === editingSyncId ? { id: r.id, ...payload } : r))
      );
      showNotice('Laporan penduduk berhasil diperbarui.');
    } else {
      setSyncLogs((prev) => [{ id: `sync-${Date.now()}`, ...payload }, ...prev]);
      showNotice('Laporan penduduk berhasil ditambahkan.');
    }
    setSyncModalOpen(false);
  };

  const handleSendSync = (id: string) => {
    const today = new Date().toISOString().slice(0, 10);
    setSyncLogs((prev) => {
      const next = prev.map((r) => (r.id === id ? { ...r, tanggalKirim: today } : r));
      recordOpenDkSync('laporan-penduduk', 'Laporan Penduduk', next.filter((x) => x.tanggalKirim).length);
      return next;
    });
    showNotice('Laporan penduduk berhasil dikirim ke OpenDK.');
  };

  const handleSendSelectedToOpenDk = () => {
    if (selectedIds.length === 0) return;
    const today = new Date().toISOString().slice(0, 10);
    setSyncLogs((prev) => {
      const next = prev.map((r) =>
        selectedIds.includes(r.id) ? { ...r, tanggalKirim: today } : r
      );
      recordOpenDkSync('laporan-penduduk', 'Laporan Penduduk', next.filter((x) => x.tanggalKirim).length);
      return next;
    });
    const sentCount = selectedIds.length;
    setSelectedIds([]);
    showNotice(`${sentCount} laporan penduduk berhasil dikirim ke OpenDK.`);
  };

  const handleRunSync = () => {
    const now = new Date();
    const today = now.toISOString().slice(0, 10);
    const activeBulan =
      bulanFilter !== 'Semua Bulan' ? bulanFilter : BULAN_NAMA_OPTIONS[now.getMonth()] || 'Januari';
    const activeTahun = tahunFilter !== 'Semua Tahun' ? tahunFilter : String(now.getFullYear());
    const log: SyncLogRecord = {
      id: `sync-${Date.now()}`,
      judul: `Laporan Penduduk ${activeBulan} ${activeTahun}`,
      bulan: activeBulan,
      tahun: activeTahun,
      tanggalUpload: today,
      tanggalKirim: today,
      totalInduk: indukList.length,
      totalKk: rekapSummary.totalKk,
      totalMutasi: mutasiList.length,
      totalSementara: sementaraList.length,
      catatan: 'Rekapitulasi & Buku KTP/KK telah diperbarui dari Buku Induk Penduduk.',
    };
    setSyncLogs((prev) => {
      const next = [log, ...prev];
      recordOpenDkSync('laporan-penduduk', 'Laporan Penduduk', next.filter((x) => x.tanggalKirim).length);
      return next;
    });
    showNotice('Sinkronisasi laporan penduduk berhasil dikirim ke OpenDK.');
  };

  const handlePrint = () => {
    if (activeBook === 'induk-penduduk') {
      printReportTemplate({
        title: 'Buku Induk Penduduk',
        subtitle: `Buku Administrasi Penduduk — ${bulanFilter} / ${tahunFilter}`,
        identity: state.identity,
        officials: state.officials,
        orientation: 'landscape',
        compact: true,
        columns: [
          { label: 'No', align: 'center', mono: true },
          { label: 'Nama Lengkap', align: 'left' },
          { label: 'JK', align: 'center' },
          { label: 'Status Perkawinan', align: 'center' },
          { label: 'Tempat Lahir', align: 'left' },
          { label: 'Tgl', align: 'center', mono: true },
          { label: 'Agama', align: 'center' },
          { label: 'Pendidikan Terakhir', align: 'left' },
          { label: 'Pekerjaan', align: 'left' },
          { label: 'Dapat Membaca Huruf', align: 'center' },
          { label: 'Kewarganegaraan', align: 'center' },
          { label: 'Alamat Lengkap', align: 'left' },
          { label: 'Kedudukan dlm Keluarga', align: 'left' },
          { label: 'NIK', align: 'center', mono: true },
          { label: 'Nomor KK', align: 'center', mono: true },
          { label: 'Ket', align: 'left' },
        ],
        headerRows: [
          [
            { label: 'No', rowSpan: 2 },
            { label: 'Nama Lengkap', rowSpan: 2 },
            { label: 'Jenis Kelamin', rowSpan: 2 },
            { label: 'Status Perkawinan', rowSpan: 2 },
            { label: 'Tempat & Tanggal Lahir', colSpan: 2 },
            { label: 'Agama', rowSpan: 2 },
            { label: 'Pendidikan Terakhir', rowSpan: 2 },
            { label: 'Pekerjaan', rowSpan: 2 },
            { label: 'Dapat Membaca Huruf', rowSpan: 2 },
            { label: 'Kewarganegaraan', rowSpan: 2 },
            { label: 'Alamat Lengkap', rowSpan: 2 },
            { label: 'Kedudukan dlm Keluarga', rowSpan: 2 },
            { label: 'NIK', rowSpan: 2 },
            { label: 'Nomor KK', rowSpan: 2 },
            { label: 'Ket', rowSpan: 2 },
          ],
          [{ label: 'Tempat Lahir' }, { label: 'Tgl' }],
          Array.from({ length: 16 }, (_, idx) => ({ label: `(${idx + 1})` })),
        ],
        rows: filteredInduk.map((r, i) => [
          i + 1,
          r.nama,
          r.jk.toUpperCase(),
          r.statusKawin,
          r.tempatLahir || '-',
          formatShortDateID(r.tanggalLahir),
          r.agama,
          r.pendidikan,
          r.pekerjaan,
          r.dapatMembaca,
          r.kewarganegaraan,
          r.alamat,
          r.kedudukanKeluarga,
          r.nik,
          r.noKk,
          r.ket || '-',
        ]),
        footerRow: [
          '',
          `JUMLAH / TOTAL (${filteredInduk.length} jiwa)`,
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
        ],
      });
    } else if (activeBook === 'mutasi-penduduk') {
      printReportTemplate({
        title: 'Buku Mutasi Penduduk Desa',
        subtitle: `Buku Administrasi Penduduk — ${bulanFilter} / ${tahunFilter}`,
        identity: state.identity,
        officials: state.officials,
        orientation: 'landscape',
        compact: true,
        columns: [
          { label: 'Nomor Urut', align: 'center', mono: true },
          { label: 'Nama Lengkap / Panggilan', align: 'left' },
          { label: 'Tempat Lahir', align: 'left' },
          { label: 'Tanggal', align: 'center', mono: true },
          { label: 'Jenis Kelamin', align: 'center' },
          { label: 'Kewarganegaraan', align: 'center' },
          { label: 'Datang Dari', align: 'left' },
          { label: 'Tanggal', align: 'center', mono: true },
          { label: 'Pindah Ke', align: 'left' },
          { label: 'Tanggal', align: 'center', mono: true },
          { label: 'Meninggal', align: 'left' },
          { label: 'Tanggal', align: 'center', mono: true },
          { label: 'Ket', align: 'left' },
        ],
        headerRows: [
          [
            { label: 'NOMOR URUT', rowSpan: 2 },
            { label: 'NAMA LENGKAP / PANGGILAN', rowSpan: 2 },
            { label: 'TEMPAT & TANGGAL LAHIR', colSpan: 2 },
            { label: 'JENIS KELAMIN', rowSpan: 2 },
            { label: 'KEWARGANEGARAAN', rowSpan: 2 },
            { label: 'PENAMBAHAN', colSpan: 2 },
            { label: 'PENGURANGAN', colSpan: 4 },
            { label: 'KET', rowSpan: 2 },
          ],
          [
            { label: 'TEMPAT LAHIR' },
            { label: 'TANGGAL' },
            { label: 'DATANG DARI' },
            { label: 'TANGGAL' },
            { label: 'PINDAH KE' },
            { label: 'TANGGAL' },
            { label: 'MENINGGAL' },
            { label: 'TANGGAL' },
          ],
        ],
        rows: filteredMutasi.map((r, i) => [
          i + 1,
          r.nama,
          r.tempatLahir || '-',
          formatShortDateID(r.tanggalLahir),
          r.jk.toUpperCase(),
          r.kewarganegaraan.toUpperCase(),
          r.datangDari || '-',
          formatShortDateID(r.tanggalDatang),
          r.pindahKe || '-',
          formatShortDateID(r.tanggalPindah),
          r.meninggal || '-',
          formatShortDateID(r.tanggalMeninggal),
          r.ket || '-',
        ]),
        footerRow: [
          '',
          `TOTAL: ${filteredMutasi.length} mutasi`,
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
        ],
      });
    } else if (activeBook === 'rekapitulasi-penduduk') {
      const rekapPrintRow = (r: (typeof rekapRows)[number], no: number | string) => [
        no,
        r.dusun,
        fmtZeroDash(r.awalWnaL),
        fmtZeroDash(r.awalWnaP),
        fmtZeroDash(r.awalWniL),
        fmtZeroDash(r.awalWniP),
        fmtZeroDash(r.awalKk),
        fmtZeroDash(r.awalAnggota),
        fmtZeroDash(r.awalJiwa),
        fmtZeroDash(r.lahirWnaL),
        fmtZeroDash(r.lahirWnaP),
        fmtZeroDash(r.lahirWniL),
        fmtZeroDash(r.lahirWniP),
        fmtZeroDash(r.datangWnaL),
        fmtZeroDash(r.datangWnaP),
        fmtZeroDash(r.datangWniL),
        fmtZeroDash(r.datangWniP),
        fmtZeroDash(r.matiWnaL),
        fmtZeroDash(r.matiWnaP),
        fmtZeroDash(r.matiWniL),
        fmtZeroDash(r.matiWniP),
        fmtZeroDash(r.pindahWnaL),
        fmtZeroDash(r.pindahWnaP),
        fmtZeroDash(r.pindahWniL),
        fmtZeroDash(r.pindahWniP),
        fmtZeroDash(r.akhirWnaL),
        fmtZeroDash(r.akhirWnaP),
        fmtZeroDash(r.akhirWniL),
        fmtZeroDash(r.akhirWniP),
        fmtZeroDash(r.akhirKk),
        fmtZeroDash(r.akhirAnggota),
        fmtZeroDash(r.akhirJiwa),
        r.ket || '-',
      ];
      printReportTemplate({
        title: 'Buku Rekapitulasi Jumlah Penduduk',
        subtitle: `Buku Administrasi Penduduk — ${bulanFilter} / ${tahunFilter}`,
        identity: state.identity,
        officials: state.officials,
        orientation: 'landscape',
        compact: true,
        columns: [
          { label: '1', align: 'center', mono: true },
          { label: '2', align: 'left' },
          ...Array.from({ length: 30 }, (_, idx) => ({
            label: String(idx + 3),
            align: 'center' as const,
            mono: true,
          })),
          { label: '33', align: 'center' },
        ],
        headerRows: [
          [
            { label: 'NOMOR URUT', rowSpan: 4 },
            { label: 'NAMA DUSUN / LINGKUNGAN', rowSpan: 4 },
            { label: 'JUMLAH PENDUDUK AWAL BULAN', colSpan: 7 },
            { label: 'TAMBAHAN BULAN INI', colSpan: 8 },
            { label: 'PENGURANGAN BULAN INI', colSpan: 8 },
            { label: 'JML PENDUDUK AKHIR BULAN', colSpan: 7, rowSpan: 2 },
            { label: 'KET', rowSpan: 4 },
          ],
          [
            { label: 'WNA', colSpan: 2 },
            { label: 'WNI', colSpan: 2 },
            { label: 'JML KK', rowSpan: 3 },
            { label: 'JML ANGGOTA KELUARGA', rowSpan: 3 },
            { label: 'JML JIWA (7+8)', rowSpan: 3 },
            { label: 'LAHIR', colSpan: 4 },
            { label: 'DATANG', colSpan: 4 },
            { label: 'MENINGGAL', colSpan: 4 },
            { label: 'PINDAH', colSpan: 4 },
          ],
          [
            { label: 'L', rowSpan: 2 },
            { label: 'P', rowSpan: 2 },
            { label: 'L', rowSpan: 2 },
            { label: 'P', rowSpan: 2 },
            { label: 'WNA', colSpan: 2 },
            { label: 'WNI', colSpan: 2 },
            { label: 'WNA', colSpan: 2 },
            { label: 'WNI', colSpan: 2 },
            { label: 'WNA', colSpan: 2 },
            { label: 'WNI', colSpan: 2 },
            { label: 'WNA', colSpan: 2 },
            { label: 'WNI', colSpan: 2 },
            { label: 'WNA', colSpan: 2 },
            { label: 'WNI', colSpan: 2 },
            { label: 'JML KK', rowSpan: 2 },
            { label: 'JML ANGGOTA KELUARGA', rowSpan: 2 },
            { label: 'JML JIWA (30+31)', rowSpan: 2 },
          ],
          [
            { label: 'L' }, { label: 'P' }, { label: 'L' }, { label: 'P' },
            { label: 'L' }, { label: 'P' }, { label: 'L' }, { label: 'P' },
            { label: 'L' }, { label: 'P' }, { label: 'L' }, { label: 'P' },
            { label: 'L' }, { label: 'P' }, { label: 'L' }, { label: 'P' },
            { label: 'L' }, { label: 'P' }, { label: 'L' }, { label: 'P' },
          ],
          Array.from({ length: 33 }, (_, idx) => ({ label: String(idx + 1) })),
        ],
        rows: filteredRekap.map((r, i) => rekapPrintRow(r, i + 1)),
        footerRow: [
          '',
          'JUMLAH',
          fmtZeroDash(rekapTotal.awalWnaL),
          fmtZeroDash(rekapTotal.awalWnaP),
          fmtZeroDash(rekapTotal.awalWniL),
          fmtZeroDash(rekapTotal.awalWniP),
          fmtZeroDash(rekapTotal.awalKk),
          fmtZeroDash(rekapTotal.awalAnggota),
          fmtZeroDash(rekapTotal.awalJiwa),
          fmtZeroDash(rekapTotal.lahirWnaL),
          fmtZeroDash(rekapTotal.lahirWnaP),
          fmtZeroDash(rekapTotal.lahirWniL),
          fmtZeroDash(rekapTotal.lahirWniP),
          fmtZeroDash(rekapTotal.datangWnaL),
          fmtZeroDash(rekapTotal.datangWnaP),
          fmtZeroDash(rekapTotal.datangWniL),
          fmtZeroDash(rekapTotal.datangWniP),
          fmtZeroDash(rekapTotal.matiWnaL),
          fmtZeroDash(rekapTotal.matiWnaP),
          fmtZeroDash(rekapTotal.matiWniL),
          fmtZeroDash(rekapTotal.matiWniP),
          fmtZeroDash(rekapTotal.pindahWnaL),
          fmtZeroDash(rekapTotal.pindahWnaP),
          fmtZeroDash(rekapTotal.pindahWniL),
          fmtZeroDash(rekapTotal.pindahWniP),
          fmtZeroDash(rekapTotal.akhirWnaL),
          fmtZeroDash(rekapTotal.akhirWnaP),
          fmtZeroDash(rekapTotal.akhirWniL),
          fmtZeroDash(rekapTotal.akhirWniP),
          fmtZeroDash(rekapTotal.akhirKk),
          fmtZeroDash(rekapTotal.akhirAnggota),
          fmtZeroDash(rekapTotal.akhirJiwa),
          '-',
        ],
      });
    } else if (activeBook === 'penduduk-sementara') {
      printReportTemplate({
        title: 'Buku Penduduk Sementara',
        subtitle: `Buku Administrasi Penduduk — ${bulanFilter} / ${tahunFilter}`,
        identity: state.identity,
        officials: state.officials,
        orientation: 'landscape',
        compact: true,
        columns: [
          { label: 'No', align: 'center', mono: true },
          { label: 'Nama Lengkap', align: 'left' },
          { label: 'JK', align: 'center' },
          { label: 'No. Identitas', align: 'center', mono: true },
          { label: 'Tempat / Tgl Lahir', align: 'left' },
          { label: 'Pekerjaan', align: 'left' },
          { label: 'Asal', align: 'left' },
          { label: 'Maksud & Tujuan', align: 'left' },
          { label: 'Datang Tgl', align: 'center', mono: true },
          { label: 'Pergi Tgl', align: 'center', mono: true },
          { label: 'Ket', align: 'left' },
        ],
        rows: filteredSementara.map((r, i) => [
          i + 1,
          r.nama,
          r.jk,
          r.noIdentitas || '-',
          `${r.tempatLahir || '-'}, ${formatShortDateID(r.tanggalLahir)}`,
          r.pekerjaan || '-',
          r.datangDari || '-',
          r.maksudTujuan || '-',
          formatShortDateID(r.tglDatang),
          formatShortDateID(r.tglPergi),
          r.ket || '-',
        ]),
      });
    } else if (activeBook === 'ktp-kk') {
      printReportTemplate({
        title: 'Buku KTP dan KK',
        subtitle: `Buku Administrasi Penduduk — ${bulanFilter} / ${tahunFilter}`,
        identity: state.identity,
        officials: state.officials,
        orientation: 'landscape',
        compact: true,
        columns: [
          { label: 'No', align: 'center', mono: true },
          { label: 'No. KK', align: 'center', mono: true },
          { label: 'Nama Lengkap', align: 'left' },
          { label: 'NIK', align: 'center', mono: true },
          { label: 'JK', align: 'center' },
          { label: 'Tempat Lahir', align: 'left' },
          { label: 'Tgl Lahir', align: 'center', mono: true },
          { label: 'Gol. Darah', align: 'center' },
          { label: 'Agama', align: 'center' },
          { label: 'Pendidikan', align: 'left' },
          { label: 'Pekerjaan', align: 'left' },
          { label: 'Alamat', align: 'left' },
          { label: 'Status Perkawinan', align: 'center' },
          { label: 'Tempat Dikeluarkan', align: 'left' },
          { label: 'Tgl Dikeluarkan', align: 'center', mono: true },
          { label: 'Status Hub. Keluarga', align: 'left' },
          { label: 'Kewarganegaraan', align: 'center' },
          { label: 'Ayah', align: 'left' },
          { label: 'Ibu', align: 'left' },
          { label: 'Tgl Mulai di Desa', align: 'center', mono: true },
          { label: 'Ket', align: 'left' },
        ],
        headerRows: [
          [
            { label: 'No', rowSpan: 2 },
            { label: 'No. KK', rowSpan: 2 },
            { label: 'Nama Lengkap', rowSpan: 2 },
            { label: 'NIK', rowSpan: 2 },
            { label: 'JK', rowSpan: 2 },
            { label: 'Tempat / Tanggal Lahir', colSpan: 2 },
            { label: 'Gol. Darah', rowSpan: 2 },
            { label: 'Agama', rowSpan: 2 },
            { label: 'Pendidikan', rowSpan: 2 },
            { label: 'Pekerjaan', rowSpan: 2 },
            { label: 'Alamat', rowSpan: 2 },
            { label: 'Status Perkawinan', rowSpan: 2 },
            { label: 'Tempat & Tanggal Dikeluarkan', colSpan: 2 },
            { label: 'Status Hub. Keluarga', rowSpan: 2 },
            { label: 'Kewarganegaraan', rowSpan: 2 },
            { label: 'Orang Tua', colSpan: 2 },
            { label: 'Tanggal Mulai di Desa', rowSpan: 2 },
            { label: 'Ket', rowSpan: 2 },
          ],
          [
            { label: 'Tempat' },
            { label: 'Tanggal' },
            { label: 'Tempat' },
            { label: 'Tanggal' },
            { label: 'Ayah' },
            { label: 'Ibu' },
          ],
        ],
        rows: filteredInduk.map((r, i) => [
          i + 1,
          r.noKk || '-',
          r.nama,
          r.nik || '-',
          r.jk === 'Laki-laki' ? 'L' : 'P',
          r.tempatLahir || '-',
          formatShortDateID(r.tanggalLahir),
          r.golDarah || '-',
          r.agama,
          r.pendidikan,
          r.pekerjaan,
          r.alamat || '-',
          r.statusKawin,
          r.tempatDikeluarkan || '-',
          formatShortDateID(r.tanggalDikeluarkan || ''),
          r.kedudukanKeluarga,
          r.kewarganegaraan,
          r.namaAyah || '-',
          r.namaIbu || '-',
          formatShortDateID(r.tanggalMulaiDesa || ''),
          r.ket || '-',
        ]),
      });
    } else if (activeBook === 'sinkronisasi-laporan') {
      printReportTemplate(
        buildCombinedLaporanPendudukPrintOptions({
          title: 'Laporan Penduduk (Gabungan Administrasi Penduduk)',
          periodeLabel: `${bulanFilter} / ${tahunFilter}`,
          identity: state.identity,
          officials: state.officials,
          induk: indukList,
          mutasi: mutasiList,
          rekap: rekapRows,
          sementara: sementaraList,
          syncLogs: filteredSync,
        })
      );
    }
  };

  const handleDownloadExcel = () => {
    if (activeBook === 'induk-penduduk') {
      downloadExcelTemplate({
        filename: 'buku-induk-penduduk',
        sheetName: 'Buku Induk Penduduk',
        title: 'Buku Administrasi Penduduk - Buku Induk Penduduk',
        subtitle: `Periode: ${bulanFilter} / ${tahunFilter}`,
        identity: state.identity,
        headers: [
          'NO',
          'NAMA LENGKAP',
          'JENIS KELAMIN',
          'STATUS PERKAWINAN',
          'TEMPAT LAHIR',
          'TGL',
          'AGAMA',
          'PENDIDIKAN TERAKHIR',
          'PEKERJAAN',
          'DAPAT MEMBACA HURUF',
          'KEWARGANEGARAAN',
          'ALAMAT LENGKAP',
          'KEDUDUKAN DALAM KELUARGA',
          'NIK',
          'NOMOR KK',
          'KET',
        ],
        headerRows: [
          [
            'NO',
            'NAMA LENGKAP',
            'JENIS KELAMIN',
            'STATUS PERKAWINAN',
            'TEMPAT & TANGGAL LAHIR',
            '',
            'AGAMA',
            'PENDIDIKAN TERAKHIR',
            'PEKERJAAN',
            'DAPAT MEMBACA HURUF',
            'KEWARGANEGARAAN',
            'ALAMAT LENGKAP',
            'KEDUDUKAN DALAM KELUARGA',
            'NIK',
            'NOMOR KK',
            'KET',
          ],
          [
            '', '', '', '',
            'TEMPAT LAHIR', 'TGL',
            '', '', '', '', '', '', '', '', '', '',
          ],
          Array.from({ length: 16 }, (_, idx) => idx + 1),
        ],
        headerMerges: [
          { r1: 0, c1: 0, r2: 1, c2: 0 },
          { r1: 0, c1: 1, r2: 1, c2: 1 },
          { r1: 0, c1: 2, r2: 1, c2: 2 },
          { r1: 0, c1: 3, r2: 1, c2: 3 },
          { r1: 0, c1: 4, r2: 0, c2: 5 },
          { r1: 0, c1: 6, r2: 1, c2: 6 },
          { r1: 0, c1: 7, r2: 1, c2: 7 },
          { r1: 0, c1: 8, r2: 1, c2: 8 },
          { r1: 0, c1: 9, r2: 1, c2: 9 },
          { r1: 0, c1: 10, r2: 1, c2: 10 },
          { r1: 0, c1: 11, r2: 1, c2: 11 },
          { r1: 0, c1: 12, r2: 1, c2: 12 },
          { r1: 0, c1: 13, r2: 1, c2: 13 },
          { r1: 0, c1: 14, r2: 1, c2: 14 },
          { r1: 0, c1: 15, r2: 1, c2: 15 },
        ],
        rows: filteredInduk.map((r, i) => [
          i + 1,
          r.nama,
          r.jk.toUpperCase(),
          r.statusKawin,
          r.tempatLahir || '-',
          formatShortDateID(r.tanggalLahir),
          r.agama,
          r.pendidikan,
          r.pekerjaan,
          r.dapatMembaca,
          r.kewarganegaraan,
          r.alamat,
          r.kedudukanKeluarga,
          r.nik,
          r.noKk,
          r.ket || '-',
        ]),
        summaryRow: ['', `TOTAL: ${filteredInduk.length} jiwa`, '', '', '', '', '', '', '', '', '', '', '', '', '', ''],
      });
    } else if (activeBook === 'mutasi-penduduk') {
      downloadExcelTemplate({
        filename: 'buku-mutasi-penduduk',
        sheetName: 'Mutasi Penduduk',
        title: 'Buku Administrasi Penduduk - Buku Mutasi Penduduk Desa',
        subtitle: `Periode: ${bulanFilter} / ${tahunFilter}`,
        identity: state.identity,
        headers: [
          'NOMOR URUT',
          'NAMA LENGKAP / PANGGILAN',
          'TEMPAT LAHIR',
          'TANGGAL',
          'JENIS KELAMIN',
          'KEWARGANEGARAAN',
          'DATANG DARI',
          'TANGGAL',
          'PINDAH KE',
          'TANGGAL',
          'MENINGGAL',
          'TANGGAL',
          'KET',
        ],
        headerRows: [
          [
            'NOMOR URUT',
            'NAMA LENGKAP / PANGGILAN',
            'TEMPAT & TANGGAL LAHIR',
            '',
            'JENIS KELAMIN',
            'KEWARGANEGARAAN',
            'PENAMBAHAN',
            '',
            'PENGURANGAN',
            '',
            '',
            '',
            'KET',
          ],
          [
            '',
            '',
            'TEMPAT LAHIR',
            'TANGGAL',
            '',
            '',
            'DATANG DARI',
            'TANGGAL',
            'PINDAH KE',
            'TANGGAL',
            'MENINGGAL',
            'TANGGAL',
            '',
          ],
        ],
        headerMerges: [
          { r1: 0, c1: 0, r2: 1, c2: 0 },
          { r1: 0, c1: 1, r2: 1, c2: 1 },
          { r1: 0, c1: 2, r2: 0, c2: 3 },
          { r1: 0, c1: 4, r2: 1, c2: 4 },
          { r1: 0, c1: 5, r2: 1, c2: 5 },
          { r1: 0, c1: 6, r2: 0, c2: 7 },
          { r1: 0, c1: 8, r2: 0, c2: 11 },
          { r1: 0, c1: 12, r2: 1, c2: 12 },
        ],
        rows: filteredMutasi.map((r, i) => [
          i + 1,
          r.nama,
          r.tempatLahir || '-',
          formatShortDateID(r.tanggalLahir),
          r.jk.toUpperCase(),
          r.kewarganegaraan.toUpperCase(),
          r.datangDari || '-',
          formatShortDateID(r.tanggalDatang),
          r.pindahKe || '-',
          formatShortDateID(r.tanggalPindah),
          r.meninggal || '-',
          formatShortDateID(r.tanggalMeninggal),
          r.ket || '-',
        ]),
        summaryRow: [
          '',
          `TOTAL: ${filteredMutasi.length} mutasi`,
          '', '', '', '', '', '', '', '', '', '', '',
        ],
      });
    } else if (activeBook === 'rekapitulasi-penduduk') {
      downloadExcelTemplate({
        filename: 'buku-rekapitulasi-penduduk',
        sheetName: 'Rekapitulasi',
        title: 'Buku Administrasi Penduduk - Buku Rekapitulasi Jumlah Penduduk',
        subtitle: `Periode: ${bulanFilter} / ${tahunFilter}`,
        identity: state.identity,
        headers: Array.from({ length: 33 }, (_, idx) => String(idx + 1)),
        headerRows: [
          [
            'NOMOR URUT',
            'NAMA DUSUN / LINGKUNGAN',
            'JUMLAH PENDUDUK AWAL BULAN', '', '', '', '', '', '',
            'TAMBAHAN BULAN INI', '', '', '', '', '', '', '',
            'PENGURANGAN BULAN INI', '', '', '', '', '', '', '',
            'JML PENDUDUK AKHIR BULAN', '', '', '', '', '', '',
            'KET',
          ],
          [
            '', '',
            'WNA', '', 'WNI', '', 'JML KK', 'JML ANGGOTA KELUARGA', 'JML JIWA (7+8)',
            'LAHIR', '', '', '', 'DATANG', '', '', '',
            'MENINGGAL', '', '', '', 'PINDAH', '', '', '',
            '', '', '', '', '', '', '',
            '',
          ],
          [
            '', '',
            'L', 'P', 'L', 'P', '', '', '',
            'WNA', '', 'WNI', '', 'WNA', '', 'WNI', '',
            'WNA', '', 'WNI', '', 'WNA', '', 'WNI', '',
            'WNA', '', 'WNI', '', 'JML KK', 'JML ANGGOTA KELUARGA', 'JML JIWA (30+31)',
            '',
          ],
          [
            '', '',
            '', '', '', '', '', '', '',
            'L', 'P', 'L', 'P', 'L', 'P', 'L', 'P',
            'L', 'P', 'L', 'P', 'L', 'P', 'L', 'P',
            'L', 'P', 'L', 'P', '', '', '',
            '',
          ],
          Array.from({ length: 33 }, (_, idx) => idx + 1),
        ],
        headerMerges: [
          { r1: 0, c1: 0, r2: 3, c2: 0 },
          { r1: 0, c1: 1, r2: 3, c2: 1 },
          { r1: 0, c1: 2, r2: 0, c2: 8 },
          { r1: 0, c1: 9, r2: 0, c2: 16 },
          { r1: 0, c1: 17, r2: 0, c2: 24 },
          { r1: 0, c1: 25, r2: 1, c2: 31 },
          { r1: 0, c1: 32, r2: 3, c2: 32 },
          // Row 2 Awal
          { r1: 1, c1: 2, r2: 1, c2: 3 },
          { r1: 1, c1: 4, r2: 1, c2: 5 },
          { r1: 1, c1: 6, r2: 3, c2: 6 },
          { r1: 1, c1: 7, r2: 3, c2: 7 },
          { r1: 1, c1: 8, r2: 3, c2: 8 },
          // Row 2 Tambahan & Pengurangan
          { r1: 1, c1: 9, r2: 1, c2: 12 },
          { r1: 1, c1: 13, r2: 1, c2: 16 },
          { r1: 1, c1: 17, r2: 1, c2: 20 },
          { r1: 1, c1: 21, r2: 1, c2: 24 },
          // Row 3 Awal L/P
          { r1: 2, c1: 2, r2: 3, c2: 2 },
          { r1: 2, c1: 3, r2: 3, c2: 3 },
          { r1: 2, c1: 4, r2: 3, c2: 4 },
          { r1: 2, c1: 5, r2: 3, c2: 5 },
          // Row 3 WNA/WNI pairs
          { r1: 2, c1: 9, r2: 2, c2: 10 },
          { r1: 2, c1: 11, r2: 2, c2: 12 },
          { r1: 2, c1: 13, r2: 2, c2: 14 },
          { r1: 2, c1: 15, r2: 2, c2: 16 },
          { r1: 2, c1: 17, r2: 2, c2: 18 },
          { r1: 2, c1: 19, r2: 2, c2: 20 },
          { r1: 2, c1: 21, r2: 2, c2: 22 },
          { r1: 2, c1: 23, r2: 2, c2: 24 },
          { r1: 2, c1: 25, r2: 2, c2: 26 },
          { r1: 2, c1: 27, r2: 2, c2: 28 },
          // Row 3 Akhir KK, Anggota, Jiwa
          { r1: 2, c1: 29, r2: 3, c2: 29 },
          { r1: 2, c1: 30, r2: 3, c2: 30 },
          { r1: 2, c1: 31, r2: 3, c2: 31 },
        ],
        rows: filteredRekap.map((r, i) => [
          i + 1,
          r.dusun,
          r.awalWnaL, r.awalWnaP, r.awalWniL, r.awalWniP, r.awalKk, r.awalAnggota, r.awalJiwa,
          r.lahirWnaL, r.lahirWnaP, r.lahirWniL, r.lahirWniP,
          r.datangWnaL, r.datangWnaP, r.datangWniL, r.datangWniP,
          r.matiWnaL, r.matiWnaP, r.matiWniL, r.matiWniP,
          r.pindahWnaL, r.pindahWnaP, r.pindahWniL, r.pindahWniP,
          r.akhirWnaL, r.akhirWnaP, r.akhirWniL, r.akhirWniP, r.akhirKk, r.akhirAnggota, r.akhirJiwa,
          r.ket || '-',
        ]),
        summaryRow: [
          '',
          'JUMLAH',
          rekapTotal.awalWnaL, rekapTotal.awalWnaP, rekapTotal.awalWniL, rekapTotal.awalWniP,
          rekapTotal.awalKk, rekapTotal.awalAnggota, rekapTotal.awalJiwa,
          rekapTotal.lahirWnaL, rekapTotal.lahirWnaP, rekapTotal.lahirWniL, rekapTotal.lahirWniP,
          rekapTotal.datangWnaL, rekapTotal.datangWnaP, rekapTotal.datangWniL, rekapTotal.datangWniP,
          rekapTotal.matiWnaL, rekapTotal.matiWnaP, rekapTotal.matiWniL, rekapTotal.matiWniP,
          rekapTotal.pindahWnaL, rekapTotal.pindahWnaP, rekapTotal.pindahWniL, rekapTotal.pindahWniP,
          rekapTotal.akhirWnaL, rekapTotal.akhirWnaP, rekapTotal.akhirWniL, rekapTotal.akhirWniP,
          rekapTotal.akhirKk, rekapTotal.akhirAnggota, rekapTotal.akhirJiwa,
          '-',
        ],
      });
    } else if (activeBook === 'penduduk-sementara') {
      downloadExcelTemplate({
        filename: 'buku-penduduk-sementara',
        sheetName: 'Penduduk Sementara',
        title: 'Buku Administrasi Penduduk - Buku Penduduk Sementara',
        identity: state.identity,
        headers: [
          'NO',
          'NAMA LENGKAP',
          'JK',
          'NO. IDENTITAS',
          'TEMPAT LAHIR',
          'TGL LAHIR',
          'PEKERJAAN',
          'KEWARGANEGARAAN',
          'DATANG DARI',
          'MAKSUD & TUJUAN',
          'NAMA & ALAMAT YANG DIDATANGI',
          'DATANG TGL',
          'PERGI TGL',
          'KET',
        ],
        rows: filteredSementara.map((r, i) => [
          i + 1,
          r.nama,
          r.jk,
          r.noIdentitas || '-',
          r.tempatLahir || '-',
          formatShortDateID(r.tanggalLahir),
          r.pekerjaan || '-',
          r.kewarganegaraan,
          r.datangDari || '-',
          r.maksudTujuan || '-',
          r.namaAlamatDidatangi || '-',
          formatShortDateID(r.tglDatang),
          formatShortDateID(r.tglPergi),
          r.ket || '-',
        ]),
      });
    } else if (activeBook === 'ktp-kk') {
      downloadExcelTemplate({
        filename: 'buku-ktp-dan-kk',
        sheetName: 'Buku KTP dan KK',
        title: 'Buku Administrasi Penduduk - Buku KTP dan KK',
        subtitle: `Periode: ${bulanFilter} / ${tahunFilter}`,
        identity: state.identity,
        headers: [
          'NO',
          'NO. KK',
          'NAMA LENGKAP',
          'NIK',
          'JENIS KELAMIN (JK)',
          'TEMPAT LAHIR',
          'TANGGAL LAHIR',
          'GOL. DARAH',
          'AGAMA',
          'PENDIDIKAN',
          'PEKERJAAN',
          'ALAMAT',
          'STATUS PERKAWINAN',
          'TEMPAT DIKELUARKAN',
          'TANGGAL DIKELUARKAN',
          'STATUS HUB. KELUARGA',
          'KEWARGANEGARAAN',
          'NAMA AYAH',
          'NAMA IBU',
          'TANGGAL MULAI DI DESA',
          'KET',
        ],
        headerRows: [
          [
            'NO',
            'NO. KK',
            'NAMA LENGKAP',
            'NIK',
            'JENIS KELAMIN (JK)',
            'TEMPAT / TANGGAL LAHIR',
            '',
            'GOL. DARAH',
            'AGAMA',
            'PENDIDIKAN',
            'PEKERJAAN',
            'ALAMAT',
            'STATUS PERKAWINAN',
            'TEMPAT DAN TANGGAL DIKELUARKAN',
            '',
            'STATUS HUB. KELUARGA',
            'KEWARGANEGARAAN',
            'ORANG TUA',
            '',
            'TANGGAL MULAI DI DESA',
            'KET',
          ],
          [
            '', '', '', '', '',
            'TEMPAT', 'TANGGAL',
            '', '', '', '', '', '',
            'TEMPAT', 'TANGGAL',
            '', '',
            'AYAH', 'IBU',
            '', '',
          ],
        ],
        headerMerges: [
          { r1: 0, c1: 0, r2: 1, c2: 0 },
          { r1: 0, c1: 1, r2: 1, c2: 1 },
          { r1: 0, c1: 2, r2: 1, c2: 2 },
          { r1: 0, c1: 3, r2: 1, c2: 3 },
          { r1: 0, c1: 4, r2: 1, c2: 4 },
          { r1: 0, c1: 5, r2: 0, c2: 6 },
          { r1: 0, c1: 7, r2: 1, c2: 7 },
          { r1: 0, c1: 8, r2: 1, c2: 8 },
          { r1: 0, c1: 9, r2: 1, c2: 9 },
          { r1: 0, c1: 10, r2: 1, c2: 10 },
          { r1: 0, c1: 11, r2: 1, c2: 11 },
          { r1: 0, c1: 12, r2: 1, c2: 12 },
          { r1: 0, c1: 13, r2: 0, c2: 14 },
          { r1: 0, c1: 15, r2: 1, c2: 15 },
          { r1: 0, c1: 16, r2: 1, c2: 16 },
          { r1: 0, c1: 17, r2: 0, c2: 18 },
          { r1: 0, c1: 19, r2: 1, c2: 19 },
          { r1: 0, c1: 20, r2: 1, c2: 20 },
        ],
        rows: filteredInduk.map((r, i) => [
          i + 1,
          r.noKk || '-',
          r.nama,
          r.nik || '-',
          r.jk,
          r.tempatLahir || '-',
          formatShortDateID(r.tanggalLahir),
          r.golDarah || '-',
          r.agama,
          r.pendidikan,
          r.pekerjaan,
          r.alamat || '-',
          r.statusKawin,
          r.tempatDikeluarkan || '-',
          formatShortDateID(r.tanggalDikeluarkan || ''),
          r.kedudukanKeluarga,
          r.kewarganegaraan,
          r.namaAyah || '-',
          r.namaIbu || '-',
          formatShortDateID(r.tanggalMulaiDesa || ''),
          r.ket || '-',
        ]),
      });
    } else if (activeBook === 'sinkronisasi-laporan') {
      downloadExcelTemplate(
        buildCombinedLaporanPendudukExcelOptions({
          filename: 'laporan-penduduk-gabungan',
          title: 'Laporan Penduduk (Gabungan & Ringkasan Administrasi Penduduk)',
          periodeLabel: `${bulanFilter} / ${tahunFilter}`,
          identity: state.identity,
          induk: indukList,
          mutasi: mutasiList,
          rekap: rekapRows,
          sementara: sementaraList,
          syncLogs: filteredSync,
        })
      );
    }
    showNotice('Berkas Excel (.xlsx) berhasil diunduh.');
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] pb-2.5">
        <h3 className="font-display text-sm sm:text-base font-bold text-[#0F172A]">
          Buku Administrasi Penduduk &mdash;{' '}
          <span className="text-[#0077B6]">{activeBookMeta.label}</span>
        </h3>
        <span className="font-mono text-[11px] text-[#64748B]">
          {activeBook === 'rekapitulasi-penduduk'
            ? `${rekapSummary.totalJiwa} jiwa / ${rekapSummary.totalKk} KK`
            : activeBook === 'sinkronisasi-laporan'
              ? `${syncLogs.length} riwayat sinkronisasi`
              : `${totalItems} entri tercatat`}
        </span>
      </div>

      {notice && (
        <div className="flex items-center justify-between rounded-lg bg-[#059669] px-3.5 py-2 text-xs font-medium text-white">
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice('')}
            className="text-white/80 hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Horizontal Top Navbar (Light sticky sub-navbar matching Pemerintah Desa) */}
      <nav
        className="sticky top-[98px] z-[35] flex items-center overflow-hidden rounded-t-lg border border-[#CBD5E1] bg-[#E8F1F8] shadow-[0_2px_6px_rgba(15,23,42,0.06)]"
        aria-label="Daftar Buku Administrasi Penduduk"
      >
        <button
          type="button"
          onClick={() => slideBooks('left')}
          aria-label="Geser daftar buku ke kiri"
          className="inline-flex h-[42px] w-8 shrink-0 items-center justify-center border-r border-[#CBD5E1] text-[#334155] hover:bg-white/70 hover:text-[#0077B6] transition-colors"
        >
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
        </button>

        <div
          ref={navScrollRef}
          className="flex flex-1 items-center overflow-x-auto no-scrollbar scroll-smooth"
          role="tablist"
          aria-label="Pilih Buku Administrasi Penduduk"
        >
          {BUKU_PENDUDUK_MENU.map((item) => {
            const active = activeBook === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => switchBook(item.id)}
                className={`inline-flex h-[42px] shrink-0 items-center whitespace-nowrap px-4 text-[12.5px] border-r border-[#CBD5E1]/80 transition-colors ${
                  item.dividerBefore ? 'border-l-[3px] border-l-[#0077B6]/40' : ''
                } ${
                  active
                    ? 'bg-white text-[#0077B6] font-bold border-b-2 border-b-[#0077B6] -mb-px shadow-[0_1px_0_#fff]'
                    : 'font-medium text-[#334155] hover:bg-white/65 hover:text-[#0F172A]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => slideBooks('right')}
          aria-label="Geser daftar buku ke kanan"
          className="inline-flex h-[42px] w-8 shrink-0 items-center justify-center border-l border-[#CBD5E1] text-[#334155] hover:bg-white/70 hover:text-[#0077B6] transition-colors"
        >
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </nav>

      {/* Main Content Card */}
      <div
        className={`min-w-0 overflow-hidden rounded-lg border border-[#E2E8F0] border-t-[3px] bg-[#FFFFFF] shadow-[0_1px_3px_rgba(0,0,0,0.04)] ${
          activeBook === 'sinkronisasi-laporan' ? 'border-t-[#00c0ef]' : 'border-t-[#0077B6]'
        }`}
      >
        <>
            {activeBook === 'sinkronisasi-laporan' ? (
              <>
                {/* Sinkronisasi Laporan Penduduk Toolbar (matching screenshot) */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] px-4 py-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={openAdd}
                      className="inline-flex min-h-[32px] items-center gap-1.5 rounded-[3px] bg-[#00a65a] px-3 text-xs font-semibold text-white hover:bg-[#008d4c] transition-colors"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Tambah</span>
                    </button>
                    <button
                      type="button"
                      disabled={selectedIds.length === 0}
                      onClick={handleBulkDelete}
                      className="inline-flex min-h-[32px] items-center gap-1.5 rounded-[3px] bg-[#dd4b39] px-3 text-xs font-semibold text-white hover:bg-[#c23321] disabled:opacity-65 disabled:cursor-not-allowed transition-colors"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Hapus</span>
                    </button>
                    <button
                      type="button"
                      disabled={selectedIds.length === 0}
                      onClick={handleSendSelectedToOpenDk}
                      className="inline-flex min-h-[32px] items-center gap-1.5 rounded-[3px] bg-[#3c8dbc] px-3 text-xs font-semibold text-white hover:bg-[#357ca5] disabled:opacity-65 disabled:cursor-not-allowed transition-colors"
                    >
                      <Shuffle className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Kirim Ke OpenDK</span>
                    </button>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      to="/siteman/modul/opendk/sinkronisasi"
                      className="inline-flex min-h-[30px] items-center gap-1.5 rounded-[3px] border border-[#3c8dbc] bg-white px-2.5 text-[11.5px] font-semibold text-[#3c8dbc] hover:bg-[#F0F7FF] transition-colors"
                    >
                      <Shuffle className="h-3 w-3" aria-hidden="true" />
                      <span>Modul OpenDK</span>
                    </Link>
                    <button
                      type="button"
                      onClick={handleRunSync}
                      className="inline-flex min-h-[30px] items-center gap-1.5 rounded-[3px] border border-[#CBD5E1] bg-white px-2.5 text-[11.5px] font-semibold text-[#334155] hover:bg-[#F8FAFC] transition-colors"
                    >
                      <RefreshCw className="h-3 w-3" aria-hidden="true" />
                      <span>Buat Laporan</span>
                    </button>
                  </div>
                </div>

                {/* Year filter row */}
                <div className="border-b border-[#E2E8F0] px-4 py-2.5">
                  <select
                    value={tahunFilter}
                    onChange={(e) => {
                      setTahunFilter(e.target.value);
                      setPage(1);
                    }}
                    aria-label="Pilih Tahun"
                    className="min-h-[32px] w-48 rounded-[2px] border border-[#CBD5E1] bg-white px-2.5 text-xs text-[#334155] focus:border-[#00c0ef] focus:outline-none"
                  >
                    <option value="Semua Tahun">Pilih Tahun</option>
                    <option value="2026">2026</option>
                    <option value="2025">2025</option>
                    <option value="2024">2024</option>
                  </select>
                </div>

                {/* Tampilkan & Cari row */}
                <div className="flex flex-wrap items-center justify-between gap-2.5 px-4 py-2.5 text-xs">
                  <label className="inline-flex items-center gap-1.5 text-[#334155]">
                    <span>Tampilkan</span>
                    <select
                      value={pageSize}
                      onChange={(e) => {
                        setPageSize(Number(e.target.value));
                        setPage(1);
                      }}
                      className="min-h-[30px] rounded-[2px] border border-[#CBD5E1] bg-white px-2 text-xs text-[#0F172A]"
                    >
                      {[10, 25, 50].map((n) => (
                        <option key={n} value={n}>
                          {n}
                        </option>
                      ))}
                    </select>
                    <span>entri</span>
                  </label>
                  <label className="inline-flex items-center gap-2 text-[#334155]">
                    <span>Cari:</span>
                    <input
                      type="text"
                      value={search}
                      onChange={(e) => {
                        setSearch(e.target.value);
                        setPage(1);
                      }}
                      placeholder="kata kunci pencarian"
                      aria-label="Cari laporan penduduk"
                      className="min-h-[30px] w-48 rounded-[2px] border border-[#CBD5E1] bg-white px-2.5 text-xs text-[#0F172A] focus:border-[#00c0ef] focus:outline-none"
                    />
                  </label>
                </div>
              </>
            ) : (
              <>
                {/* Action Toolbar */}
                <div className="flex flex-wrap items-center gap-2 border-b border-[#E2E8F0] px-4 py-3">
                  <button
                    type="button"
                    onClick={openAdd}
                    className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-[#059669] px-3 text-xs font-semibold text-white hover:bg-[#047857] transition-colors"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Tambah</span>
                  </button>
                  <button
                    type="button"
                    disabled={selectedIds.length === 0}
                    onClick={handleBulkDelete}
                    className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-[#DC2626] px-3 text-xs font-semibold text-white hover:bg-[#B91C1C] disabled:opacity-45 disabled:cursor-not-allowed transition-colors"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>
                      Hapus Data Terpilih{selectedIds.length > 0 ? ` (${selectedIds.length})` : ''}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={handlePrint}
                    className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-[#0077B6] px-3 text-xs font-semibold text-white hover:bg-[#006399] transition-colors"
                  >
                    <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Cetak</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadExcel}
                    className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#0077B6] bg-[#FFFFFF] px-3 text-xs font-semibold text-[#0077B6] hover:bg-[#F0F7FF] transition-colors"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Unduh Excel</span>
                  </button>
                  {(activeBook === 'induk-penduduk' || activeBook === 'ktp-kk') && (
                    <button
                      type="button"
                      onClick={handleSyncIndukFromPenduduk}
                      className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-[#0891B2] px-3 text-xs font-semibold text-white hover:bg-[#0E7490] transition-colors"
                    >
                      <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Sinkron dari Data Penduduk</span>
                    </button>
                  )}
                </div>

                {/* Filter Strip */}
                <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-[#E2E8F0] bg-[#FAFCFF] px-4 py-2.5 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={tahunFilter}
                      onChange={(e) => {
                        setTahunFilter(e.target.value);
                        setPage(1);
                      }}
                      aria-label="Filter tahun"
                      className="min-h-[32px] rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-xs text-[#0F172A] focus:border-[#0077B6] focus:outline-none"
                    >
                      <option value="Semua Tahun">Semua Tahun</option>
                      <option value="2026">2026</option>
                      <option value="2025">2025</option>
                      <option value="2024">2024</option>
                    </select>
                    <select
                      value={bulanFilter}
                      onChange={(e) => {
                        setBulanFilter(e.target.value);
                        setPage(1);
                      }}
                      aria-label="Filter bulan"
                      className="min-h-[32px] rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-xs text-[#0F172A] focus:border-[#0077B6] focus:outline-none"
                    >
                      {MONTHS_ID.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                    <label className="inline-flex items-center gap-1.5 text-[#475569]">
                      <span>Tampilkan</span>
                      <select
                        value={pageSize}
                        onChange={(e) => {
                          setPageSize(Number(e.target.value));
                          setPage(1);
                        }}
                        className="min-h-[32px] rounded-lg border border-[#CBD5E1] bg-white px-2 text-xs text-[#0F172A]"
                      >
                        {[10, 25, 50].map((n) => (
                          <option key={n} value={n}>
                            {n}
                          </option>
                        ))}
                      </select>
                      <span>entri</span>
                    </label>
                  </div>

                  <div className="relative w-full sm:w-56">
                    <Search
                      className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#64748B]"
                      aria-hidden="true"
                    />
                    <input
                      type="text"
                      value={search}
                      onChange={(e) => {
                        setSearch(e.target.value);
                        setPage(1);
                      }}
                      placeholder="kata kunci pencarian"
                      aria-label="Cari data penduduk"
                      className="min-h-[32px] w-full rounded-lg border border-[#CBD5E1] bg-white pl-8 pr-3 text-xs text-[#0F172A] focus:border-[#0077B6] focus:outline-none"
                    />
                  </div>
                </div>
              </>
            )}

            {/* Table Area */}
            <div className="overflow-x-auto">
              {activeBook === 'induk-penduduk' && (
                <table className="w-full min-w-[2050px] border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#F0F7FF] text-[10.5px] font-bold uppercase tracking-[0.02em] text-[#334155]">
                      <th rowSpan={2} className="w-9 border border-[#CBD5E1] px-2 py-2 text-center">
                        <input
                          type="checkbox"
                          checked={allVisibleSelected}
                          onChange={toggleSelectAll}
                          aria-label="Pilih semua penduduk"
                          className="h-3.5 w-3.5 accent-[#0077B6]"
                        />
                      </th>
                      <th rowSpan={2} className="w-[74px] border border-[#CBD5E1] px-2 py-2 text-center">
                        AKSI
                      </th>
                      <th rowSpan={2} className="w-11 border border-[#CBD5E1] px-2 py-2 text-center">
                        NO
                      </th>
                      <th rowSpan={2} className="min-w-[185px] border border-[#CBD5E1] px-3 py-2 text-left">
                        <button
                          type="button"
                          onClick={() => setNameSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))}
                          className="inline-flex items-center gap-1 uppercase tracking-[0.02em] hover:text-[#0077B6]"
                        >
                          <span>Nama Lengkap</span>
                          {nameSortDir === 'asc' ? (
                            <ArrowUp className="h-3 w-3 text-[#0077B6]" aria-hidden="true" />
                          ) : nameSortDir === 'desc' ? (
                            <ArrowDown className="h-3 w-3 text-[#0077B6]" aria-hidden="true" />
                          ) : (
                            <ArrowUpDown className="h-3 w-3 text-[#94A3B8]" aria-hidden="true" />
                          )}
                        </button>
                      </th>
                      <th rowSpan={2} className="w-[100px] border border-[#CBD5E1] px-2 py-2 text-center">
                        Jenis Kelamin
                      </th>
                      <th rowSpan={2} className="min-w-[130px] border border-[#CBD5E1] px-2.5 py-2 text-center">
                        Status Perkawinan
                      </th>
                      <th colSpan={2} className="border border-[#CBD5E1] bg-[#E0F2FE] px-2 py-1.5 text-center text-[#0369A1]">
                        Tempat &amp; Tanggal Lahir
                      </th>
                      <th rowSpan={2} className="w-[90px] border border-[#CBD5E1] px-2 py-2 text-center">
                        Agama
                      </th>
                      <th rowSpan={2} className="min-w-[140px] border border-[#CBD5E1] px-2.5 py-2 text-left">
                        Pendidikan Terakhir
                      </th>
                      <th rowSpan={2} className="min-w-[135px] border border-[#CBD5E1] px-2.5 py-2 text-left">
                        Pekerjaan
                      </th>
                      <th rowSpan={2} className="w-[115px] border border-[#CBD5E1] px-2 py-2 text-center">
                        Dapat Membaca Huruf
                      </th>
                      <th rowSpan={2} className="w-[105px] border border-[#CBD5E1] px-2 py-2 text-center">
                        Kewarga- negaraan
                      </th>
                      <th rowSpan={2} className="min-w-[190px] border border-[#CBD5E1] px-3 py-2 text-left">
                        Alamat Lengkap
                      </th>
                      <th rowSpan={2} className="min-w-[135px] border border-[#CBD5E1] px-2.5 py-2 text-left">
                        Kedudukan dlm Keluarga
                      </th>
                      <th rowSpan={2} className="min-w-[148px] border border-[#CBD5E1] px-2.5 py-2 text-center">
                        NIK
                      </th>
                      <th rowSpan={2} className="min-w-[148px] border border-[#CBD5E1] px-2.5 py-2 text-center">
                        Nomor KK
                      </th>
                      <th rowSpan={2} className="min-w-[120px] border border-[#CBD5E1] px-2.5 py-2 text-left">
                        Ket
                      </th>
                    </tr>
                    <tr className="bg-[#F0F9FF] text-[10px] font-bold uppercase tracking-[0.02em] text-[#0369A1]">
                      <th className="min-w-[115px] border border-[#CBD5E1] px-2 py-1.5 text-center">
                        Tempat Lahir
                      </th>
                      <th className="w-[100px] border border-[#CBD5E1] px-2 py-1.5 text-center">
                        Tgl
                      </th>
                    </tr>
                    <tr className="bg-[#E2E8F0]/55 text-[10px] font-mono font-semibold text-[#475569]">
                      <th className="border border-[#CBD5E1] px-1 py-1 text-center" />
                      <th className="border border-[#CBD5E1] px-1 py-1 text-center" />
                      {Array.from({ length: 16 }, (_, idx) => (
                        <th key={`bip-idx-${idx + 1}`} className="border border-[#CBD5E1] px-1 py-1 text-center">
                          ({idx + 1})
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {pagedInduk.length === 0 ? (
                      <tr>
                        <td colSpan={18} className="border border-[#E2E8F0] px-4 py-8 text-center text-[#64748B]">
                          Tidak ada data yang tersedia pada tabel ini
                        </td>
                      </tr>
                    ) : (
                      pagedInduk.map((r, i) => {
                        const checked = selectedIds.includes(r.id);
                        return (
                          <tr
                            key={r.id}
                            className={`transition-colors ${
                              checked ? 'bg-[#F0F7FF]' : 'bg-white hover:bg-[#FAFCFF]'
                            }`}
                          >
                            <td className="border border-[#E2E8F0] px-2 py-2.5 text-center">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleSelectOne(r.id)}
                                aria-label={`Pilih ${r.nama}`}
                                className="h-3.5 w-3.5 accent-[#0077B6]"
                              />
                            </td>
                            <td className="border border-[#E2E8F0] px-2 py-2.5 text-center">
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingIndukId(r.id);
                                    const { id: _id, ...rest } = r;
                                    setIndukForm(rest);
                                    setIndukModalOpen(true);
                                  }}
                                  title="Ubah"
                                  className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-[#D97706] text-white hover:bg-[#B45309]"
                                >
                                  <Pencil className="h-3 w-3" aria-hidden="true" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setIndukList((prev) => prev.filter((x) => x.id !== r.id));
                                    showNotice(`Data ${r.nama} berhasil dihapus.`);
                                  }}
                                  title="Hapus"
                                  className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-[#DC2626] text-white hover:bg-[#B91C1C]"
                                >
                                  <Trash2 className="h-3 w-3" aria-hidden="true" />
                                </button>
                              </div>
                            </td>
                            <td className="border border-[#E2E8F0] px-2 py-2.5 text-center font-mono tabular-nums text-[#475569]">
                              {startIdx + i + 1}
                            </td>
                            <td className="border border-[#E2E8F0] px-3 py-2.5 font-semibold text-[#0F172A]">
                              {r.nama}
                            </td>
                            <td className="border border-[#E2E8F0] px-2 py-2.5 text-center text-[#334155]">
                              {r.jk.toUpperCase()}
                            </td>
                            <td className="border border-[#E2E8F0] px-2.5 py-2.5 text-center text-[#334155]">
                              {r.statusKawin}
                            </td>
                            <td className="border border-[#E2E8F0] px-2.5 py-2.5 text-[#334155]">
                              {r.tempatLahir || '-'}
                            </td>
                            <td className="border border-[#E2E8F0] px-2 py-2.5 text-center font-mono text-[11px] tabular-nums text-[#334155]">
                              {formatShortDateID(r.tanggalLahir)}
                            </td>
                            <td className="border border-[#E2E8F0] px-2 py-2.5 text-center text-[#334155]">
                              {r.agama}
                            </td>
                            <td className="border border-[#E2E8F0] px-2.5 py-2.5 text-[#334155]">
                              {r.pendidikan}
                            </td>
                            <td className="border border-[#E2E8F0] px-2.5 py-2.5 text-[#334155]">
                              {r.pekerjaan}
                            </td>
                            <td className="border border-[#E2E8F0] px-2 py-2.5 text-center text-[#334155]">
                              {r.dapatMembaca}
                            </td>
                            <td className="border border-[#E2E8F0] px-2 py-2.5 text-center font-semibold text-[#0F172A]">
                              {r.kewarganegaraan}
                            </td>
                            <td className="border border-[#E2E8F0] px-3 py-2.5 text-[#334155]">
                              {r.alamat}
                            </td>
                            <td className="border border-[#E2E8F0] px-2.5 py-2.5 text-[#334155]">
                              {r.kedudukanKeluarga}
                            </td>
                            <td className="border border-[#E2E8F0] px-2.5 py-2.5 text-center font-mono text-[11px] tabular-nums text-[#0F172A]">
                              {r.nik}
                            </td>
                            <td className="border border-[#E2E8F0] px-2.5 py-2.5 text-center font-mono text-[11px] tabular-nums text-[#334155]">
                              {r.noKk}
                            </td>
                            <td className="border border-[#E2E8F0] px-2.5 py-2.5 text-[#475569]">
                              {r.ket || '-'}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                  <tfoot>
                    <tr className="bg-[#F0F7FF] text-[11px] font-bold text-[#0F172A]">
                      <td
                        colSpan={18}
                        className="border border-[#CBD5E1] px-3 py-2 text-left uppercase tracking-[0.03em] text-[#334155]"
                      >
                        Jumlah / Total:{' '}
                        <span className="font-mono text-[#0077B6]">{filteredInduk.length}</span>{' '}
                        jiwa ({rekapSummary.totalKk} KK)
                      </td>
                    </tr>
                  </tfoot>
                </table>
              )}

              {activeBook === 'mutasi-penduduk' && (
                <table className="w-full min-w-[1460px] border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#D5D9E2] text-[10.5px] font-bold uppercase tracking-[0.02em] text-[#0F172A]">
                      <th rowSpan={2} className="w-9 border border-white px-2 py-2.5 text-center">
                        <input
                          type="checkbox"
                          checked={allVisibleSelected}
                          onChange={toggleSelectAll}
                          aria-label="Pilih semua mutasi"
                          className="h-3.5 w-3.5 accent-[#0077B6]"
                        />
                      </th>
                      <th rowSpan={2} className="w-[74px] border border-white px-2 py-2.5 text-center">
                        AKSI
                      </th>
                      <th rowSpan={2} className="w-[84px] border border-white px-2 py-2.5 text-center">
                        NOMOR URUT
                      </th>
                      <th rowSpan={2} className="min-w-[205px] border border-white px-3 py-2.5 text-center">
                        <button
                          type="button"
                          onClick={() =>
                            setMutasiSortDir((prev) =>
                              prev === null ? 'asc' : prev === 'asc' ? 'desc' : null
                            )
                          }
                          className="inline-flex w-full items-center justify-center gap-1.5 uppercase tracking-[0.02em] hover:text-[#0077B6]"
                        >
                          <span>Nama Lengkap / Panggilan</span>
                          {mutasiSortDir === 'asc' ? (
                            <ArrowUp className="h-3.5 w-3.5 text-[#0077B6]" aria-hidden="true" />
                          ) : mutasiSortDir === 'desc' ? (
                            <ArrowDown className="h-3.5 w-3.5 text-[#0077B6]" aria-hidden="true" />
                          ) : (
                            <ArrowUpDown className="h-3.5 w-3.5 text-[#475569]" aria-hidden="true" />
                          )}
                        </button>
                      </th>
                      <th colSpan={2} className="border border-white px-2 py-2 text-center">
                        TEMPAT &amp; TANGGAL LAHIR
                      </th>
                      <th rowSpan={2} className="w-[115px] border border-white px-2 py-2.5 text-center">
                        JENIS KELAMIN
                      </th>
                      <th rowSpan={2} className="w-[135px] border border-white px-2 py-2.5 text-center">
                        KEWARGANEGARAAN
                      </th>
                      <th colSpan={2} className="border border-white px-2 py-2 text-center">
                        PENAMBAHAN
                      </th>
                      <th colSpan={4} className="border border-white px-2 py-2 text-center">
                        PENGURANGAN
                      </th>
                      <th rowSpan={2} className="min-w-[120px] border border-white px-2.5 py-2.5 text-center">
                        KET
                      </th>
                    </tr>
                    <tr className="bg-[#D5D9E2] text-[10.5px] font-bold uppercase tracking-[0.02em] text-[#0F172A]">
                      <th className="min-w-[125px] border border-white px-2 py-2 text-center">
                        TEMPAT LAHIR
                      </th>
                      <th className="w-[100px] border border-white px-2 py-2 text-center">
                        TANGGAL
                      </th>
                      <th className="min-w-[135px] border border-white px-2 py-2 text-center">
                        DATANG DARI
                      </th>
                      <th className="w-[100px] border border-white px-2 py-2 text-center">
                        TANGGAL
                      </th>
                      <th className="min-w-[125px] border border-white px-2 py-2 text-center">
                        PINDAH KE
                      </th>
                      <th className="w-[100px] border border-white px-2 py-2 text-center">
                        TANGGAL
                      </th>
                      <th className="min-w-[120px] border border-white px-2 py-2 text-center">
                        MENINGGAL
                      </th>
                      <th className="w-[100px] border border-white px-2 py-2 text-center">
                        TANGGAL
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {pagedMutasi.length === 0 ? (
                      <tr>
                        <td colSpan={15} className="border border-[#E2E8F0] px-4 py-8 text-center text-[#64748B]">
                          Tidak ada data yang tersedia pada tabel ini
                        </td>
                      </tr>
                    ) : (
                      pagedMutasi.map((r, i) => (
                        <tr key={r.id} className="bg-white hover:bg-[#FAFCFF]">
                          <td className="border border-[#E2E8F0] px-2 py-2.5 text-center">
                            <input
                              type="checkbox"
                              checked={selectedIds.includes(r.id)}
                              onChange={() => toggleSelectOne(r.id)}
                              aria-label={`Pilih ${r.nama}`}
                              className="h-3.5 w-3.5 accent-[#0077B6]"
                            />
                          </td>
                          <td className="border border-[#E2E8F0] px-2 py-2.5 text-center">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingMutasiId(r.id);
                                  const { id: _id, ...rest } = r;
                                  setMutasiForm(rest);
                                  setMutasiModalOpen(true);
                                }}
                                title="Ubah"
                                className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-[#D97706] text-white hover:bg-[#B45309]"
                              >
                                <Pencil className="h-3 w-3" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setMutasiList((prev) => prev.filter((x) => x.id !== r.id));
                                  showNotice('Data mutasi dihapus.');
                                }}
                                title="Hapus"
                                className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-[#DC2626] text-white hover:bg-[#B91C1C]"
                              >
                                <Trash2 className="h-3 w-3" aria-hidden="true" />
                              </button>
                            </div>
                          </td>
                          <td className="border border-[#E2E8F0] px-2 py-2.5 text-center font-mono tabular-nums text-[#334155]">
                            {startIdx + i + 1}
                          </td>
                          <td className="border border-[#E2E8F0] px-3 py-2.5 font-semibold text-[#0F172A]">
                            {r.nama}
                          </td>
                          <td className="border border-[#E2E8F0] px-2.5 py-2.5 text-[#334155]">
                            {r.tempatLahir || '-'}
                          </td>
                          <td className="border border-[#E2E8F0] px-2 py-2.5 text-center font-mono text-[11px] tabular-nums text-[#334155]">
                            {formatShortDateID(r.tanggalLahir)}
                          </td>
                          <td className="border border-[#E2E8F0] px-2 py-2.5 text-center text-[#334155]">
                            {r.jk.toUpperCase()}
                          </td>
                          <td className="border border-[#E2E8F0] px-2 py-2.5 text-center font-semibold text-[#0F172A]">
                            {r.kewarganegaraan.toUpperCase()}
                          </td>
                          <td className="border border-[#E2E8F0] px-2.5 py-2.5 text-[#334155]">
                            {r.datangDari || '-'}
                          </td>
                          <td className="border border-[#E2E8F0] px-2 py-2.5 text-center font-mono text-[11px] tabular-nums text-[#334155]">
                            {formatShortDateID(r.tanggalDatang)}
                          </td>
                          <td className="border border-[#E2E8F0] px-2.5 py-2.5 text-[#334155]">
                            {r.pindahKe || '-'}
                          </td>
                          <td className="border border-[#E2E8F0] px-2 py-2.5 text-center font-mono text-[11px] tabular-nums text-[#334155]">
                            {formatShortDateID(r.tanggalPindah)}
                          </td>
                          <td className="border border-[#E2E8F0] px-2.5 py-2.5 text-[#334155]">
                            {r.meninggal || '-'}
                          </td>
                          <td className="border border-[#E2E8F0] px-2 py-2.5 text-center font-mono text-[11px] tabular-nums text-[#334155]">
                            {formatShortDateID(r.tanggalMeninggal)}
                          </td>
                          <td className="border border-[#E2E8F0] px-2.5 py-2.5 text-[#475569]">
                            {r.ket || '-'}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                  <tfoot>
                    <tr className="bg-[#D5D9E2]/65 text-[11px] font-bold text-[#0F172A]">
                      <td colSpan={15} className="border border-[#CBD5E1] px-3 py-2 text-left uppercase tracking-[0.03em] text-[#334155]">
                        Jumlah / Total:{' '}
                        <span className="font-mono tabular-nums text-[#0077B6]">{filteredMutasi.length}</span>{' '}
                        catatan mutasi
                      </td>
                    </tr>
                  </tfoot>
                </table>
              )}

              {activeBook === 'rekapitulasi-penduduk' && (
                <table className="w-full min-w-[1780px] border-collapse text-[11px]">
                  <thead>
                    <tr className="bg-[#D5D9E2] text-[10px] font-bold uppercase tracking-[0.01em] text-[#0F172A]">
                      <th rowSpan={4} className="w-9 border border-white px-1.5 py-2 text-center align-middle">
                        <input
                          type="checkbox"
                          checked={allVisibleSelected}
                          onChange={toggleSelectAll}
                          aria-label="Pilih semua data rekapitulasi"
                          className="h-3.5 w-3.5 accent-[#0077B6]"
                        />
                      </th>
                      <th rowSpan={4} className="w-[74px] border border-white px-1.5 py-2 text-center align-middle">
                        AKSI
                      </th>
                      <th rowSpan={4} className="w-[46px] border border-white px-1.5 py-2 text-center align-middle">
                        NO
                      </th>
                      <th rowSpan={4} className="min-w-[165px] border border-white px-2.5 py-2 text-center align-middle">
                        NAMA DUSUN / LINGKUNGAN
                      </th>
                      <th colSpan={7} className="border border-white px-2 py-1.5 text-center">
                        JUMLAH PENDUDUK AWAL BULAN
                      </th>
                      <th colSpan={8} className="border border-white px-2 py-1.5 text-center">
                        TAMBAHAN BULAN INI
                      </th>
                      <th colSpan={8} className="border border-white px-2 py-1.5 text-center">
                        PENGURANGAN BULAN INI
                      </th>
                      <th colSpan={7} rowSpan={2} className="border border-white px-2 py-1.5 text-center align-middle">
                        JML PENDUDUK AKHIR BULAN
                      </th>
                      <th rowSpan={4} className="min-w-[78px] border border-white px-2 py-2 text-center align-middle">
                        KET
                      </th>
                    </tr>
                    <tr className="bg-[#D5D9E2] text-[10px] font-bold uppercase tracking-[0.01em] text-[#0F172A]">
                      <th colSpan={2} className="border border-white px-1.5 py-1.5 text-center">
                        WNA
                      </th>
                      <th colSpan={2} className="border border-white px-1.5 py-1.5 text-center">
                        WNI
                      </th>
                      <th rowSpan={3} className="min-w-[48px] border border-white px-1.5 py-1.5 text-center align-middle">
                        JML KK
                      </th>
                      <th rowSpan={3} className="min-w-[125px] border border-white px-1.5 py-1.5 text-center align-middle">
                        JML ANGGOTA KELUARGA
                      </th>
                      <th rowSpan={3} className="min-w-[82px] border border-white px-1.5 py-1.5 text-center align-middle">
                        JML JIWA (7+8)
                      </th>
                      <th colSpan={4} className="border border-white px-1.5 py-1.5 text-center">
                        LAHIR
                      </th>
                      <th colSpan={4} className="border border-white px-1.5 py-1.5 text-center">
                        DATANG
                      </th>
                      <th colSpan={4} className="border border-white px-1.5 py-1.5 text-center">
                        MENINGGAL
                      </th>
                      <th colSpan={4} className="border border-white px-1.5 py-1.5 text-center">
                        PINDAH
                      </th>
                    </tr>
                    <tr className="bg-[#D5D9E2] text-[10px] font-bold uppercase tracking-[0.01em] text-[#0F172A]">
                      <th rowSpan={2} className="w-[34px] border border-white px-1 py-1.5 text-center align-middle">L</th>
                      <th rowSpan={2} className="w-[34px] border border-white px-1 py-1.5 text-center align-middle">P</th>
                      <th rowSpan={2} className="w-[34px] border border-white px-1 py-1.5 text-center align-middle">L</th>
                      <th rowSpan={2} className="w-[34px] border border-white px-1 py-1.5 text-center align-middle">P</th>
                      <th colSpan={2} className="border border-white px-1 py-1.5 text-center">WNA</th>
                      <th colSpan={2} className="border border-white px-1 py-1.5 text-center">WNI</th>
                      <th colSpan={2} className="border border-white px-1 py-1.5 text-center">WNA</th>
                      <th colSpan={2} className="border border-white px-1 py-1.5 text-center">WNI</th>
                      <th colSpan={2} className="border border-white px-1 py-1.5 text-center">WNA</th>
                      <th colSpan={2} className="border border-white px-1 py-1.5 text-center">WNI</th>
                      <th colSpan={2} className="border border-white px-1 py-1.5 text-center">WNA</th>
                      <th colSpan={2} className="border border-white px-1 py-1.5 text-center">WNI</th>
                      <th colSpan={2} className="border border-white px-1 py-1.5 text-center">WNA</th>
                      <th colSpan={2} className="border border-white px-1 py-1.5 text-center">WNI</th>
                      <th rowSpan={2} className="min-w-[48px] border border-white px-1.5 py-1.5 text-center align-middle">
                        JML KK
                      </th>
                      <th rowSpan={2} className="min-w-[125px] border border-white px-1.5 py-1.5 text-center align-middle">
                        JML ANGGOTA KELUARGA
                      </th>
                      <th rowSpan={2} className="min-w-[88px] border border-white px-1.5 py-1.5 text-center align-middle">
                        JML JIWA (30+31)
                      </th>
                    </tr>
                    <tr className="bg-[#D5D9E2] text-[10px] font-bold uppercase text-[#0F172A]">
                      <th className="w-[30px] border border-white px-1 py-1.5 text-center">L</th>
                      <th className="w-[30px] border border-white px-1 py-1.5 text-center">P</th>
                      <th className="w-[30px] border border-white px-1 py-1.5 text-center">L</th>
                      <th className="w-[30px] border border-white px-1 py-1.5 text-center">P</th>
                      <th className="w-[30px] border border-white px-1 py-1.5 text-center">L</th>
                      <th className="w-[30px] border border-white px-1 py-1.5 text-center">P</th>
                      <th className="w-[30px] border border-white px-1 py-1.5 text-center">L</th>
                      <th className="w-[30px] border border-white px-1 py-1.5 text-center">P</th>
                      <th className="w-[30px] border border-white px-1 py-1.5 text-center">L</th>
                      <th className="w-[30px] border border-white px-1 py-1.5 text-center">P</th>
                      <th className="w-[30px] border border-white px-1 py-1.5 text-center">L</th>
                      <th className="w-[30px] border border-white px-1 py-1.5 text-center">P</th>
                      <th className="w-[30px] border border-white px-1 py-1.5 text-center">L</th>
                      <th className="w-[30px] border border-white px-1 py-1.5 text-center">P</th>
                      <th className="w-[30px] border border-white px-1 py-1.5 text-center">L</th>
                      <th className="w-[30px] border border-white px-1 py-1.5 text-center">P</th>
                      <th className="w-[30px] border border-white px-1 py-1.5 text-center">L</th>
                      <th className="w-[30px] border border-white px-1 py-1.5 text-center">P</th>
                      <th className="w-[30px] border border-white px-1 py-1.5 text-center">L</th>
                      <th className="w-[30px] border border-white px-1 py-1.5 text-center">P</th>
                    </tr>
                    <tr className="bg-[#CBD2DC] text-[10px] font-bold font-mono text-[#0F172A]">
                      <th className="border border-white px-1 py-1.5 text-center" />
                      <th className="border border-white px-1 py-1.5 text-center" />
                      {Array.from({ length: 33 }, (_, idx) => (
                        <th key={`rek-col-${idx + 1}`} className="border border-white px-1 py-1.5 text-center">
                          {idx + 1}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {pagedRekap.length === 0 ? (
                      <tr>
                        <td colSpan={35} className="border border-[#E2E8F0] px-4 py-8 text-center text-[#64748B]">
                          Tidak ada data yang tersedia pada tabel ini
                        </td>
                      </tr>
                    ) : (
                      pagedRekap.map((row, idx) => {
                        const checked = selectedIds.includes(row.id);
                        return (
                          <tr
                            key={row.id}
                            className={`transition-colors ${
                              checked ? 'bg-[#F0F7FF]' : 'bg-white hover:bg-[#FAFCFF]'
                            }`}
                          >
                            <td className="border border-[#E2E8F0] px-1.5 py-2.5 text-center">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleSelectOne(row.id)}
                                aria-label={`Pilih ${row.dusun}`}
                                className="h-3.5 w-3.5 accent-[#0077B6]"
                              />
                            </td>
                            <td className="border border-[#E2E8F0] px-1.5 py-2.5 text-center">
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => openEditRekap(row.id)}
                                  title={`Ubah ${row.dusun}`}
                                  className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-[#D97706] text-white hover:bg-[#B45309]"
                                >
                                  <Pencil className="h-3 w-3" aria-hidden="true" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setRekapBaselines((prev) => prev.filter((x) => x.id !== row.id));
                                    setSelectedIds((prev) => prev.filter((x) => x !== row.id));
                                    showNotice(`Data ${row.dusun} berhasil dihapus.`);
                                  }}
                                  title={`Hapus ${row.dusun}`}
                                  className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-[#DC2626] text-white hover:bg-[#B91C1C]"
                                >
                                  <Trash2 className="h-3 w-3" aria-hidden="true" />
                                </button>
                              </div>
                            </td>
                            <td className="border border-[#E2E8F0] px-1.5 py-2.5 text-center font-mono tabular-nums text-[#334155]">
                              {startIdx + idx + 1}
                            </td>
                            <td className="border border-[#E2E8F0] px-2.5 py-2.5 font-medium text-[#0F172A]">
                              {row.dusun}
                            </td>
                            <td className="border border-[#E2E8F0] px-1.5 py-2.5 text-center font-mono tabular-nums">{fmtZeroDash(row.awalWnaL)}</td>
                            <td className="border border-[#E2E8F0] px-1.5 py-2.5 text-center font-mono tabular-nums">{fmtZeroDash(row.awalWnaP)}</td>
                            <td className="border border-[#E2E8F0] px-1.5 py-2.5 text-center font-mono tabular-nums">{fmtZeroDash(row.awalWniL)}</td>
                            <td className="border border-[#E2E8F0] px-1.5 py-2.5 text-center font-mono tabular-nums">{fmtZeroDash(row.awalWniP)}</td>
                            <td className="border border-[#E2E8F0] px-1.5 py-2.5 text-center font-mono tabular-nums">{fmtZeroDash(row.awalKk)}</td>
                            <td className="border border-[#E2E8F0] px-1.5 py-2.5 text-center font-mono tabular-nums">{fmtZeroDash(row.awalAnggota)}</td>
                            <td className="border border-[#E2E8F0] px-1.5 py-2.5 text-center font-mono tabular-nums font-semibold">{fmtZeroDash(row.awalJiwa)}</td>
                            <td className="border border-[#E2E8F0] px-1.5 py-2.5 text-center font-mono tabular-nums">{fmtZeroDash(row.lahirWnaL)}</td>
                            <td className="border border-[#E2E8F0] px-1.5 py-2.5 text-center font-mono tabular-nums">{fmtZeroDash(row.lahirWnaP)}</td>
                            <td className="border border-[#E2E8F0] px-1.5 py-2.5 text-center font-mono tabular-nums">{fmtZeroDash(row.lahirWniL)}</td>
                            <td className="border border-[#E2E8F0] px-1.5 py-2.5 text-center font-mono tabular-nums">{fmtZeroDash(row.lahirWniP)}</td>
                            <td className="border border-[#E2E8F0] px-1.5 py-2.5 text-center font-mono tabular-nums">{fmtZeroDash(row.datangWnaL)}</td>
                            <td className="border border-[#E2E8F0] px-1.5 py-2.5 text-center font-mono tabular-nums">{fmtZeroDash(row.datangWnaP)}</td>
                            <td className="border border-[#E2E8F0] px-1.5 py-2.5 text-center font-mono tabular-nums">{fmtZeroDash(row.datangWniL)}</td>
                            <td className="border border-[#E2E8F0] px-1.5 py-2.5 text-center font-mono tabular-nums">{fmtZeroDash(row.datangWniP)}</td>
                            <td className="border border-[#E2E8F0] px-1.5 py-2.5 text-center font-mono tabular-nums">{fmtZeroDash(row.matiWnaL)}</td>
                            <td className="border border-[#E2E8F0] px-1.5 py-2.5 text-center font-mono tabular-nums">{fmtZeroDash(row.matiWnaP)}</td>
                            <td className="border border-[#E2E8F0] px-1.5 py-2.5 text-center font-mono tabular-nums">{fmtZeroDash(row.matiWniL)}</td>
                            <td className="border border-[#E2E8F0] px-1.5 py-2.5 text-center font-mono tabular-nums">{fmtZeroDash(row.matiWniP)}</td>
                            <td className="border border-[#E2E8F0] px-1.5 py-2.5 text-center font-mono tabular-nums">{fmtZeroDash(row.pindahWnaL)}</td>
                            <td className="border border-[#E2E8F0] px-1.5 py-2.5 text-center font-mono tabular-nums">{fmtZeroDash(row.pindahWnaP)}</td>
                            <td className="border border-[#E2E8F0] px-1.5 py-2.5 text-center font-mono tabular-nums">{fmtZeroDash(row.pindahWniL)}</td>
                            <td className="border border-[#E2E8F0] px-1.5 py-2.5 text-center font-mono tabular-nums">{fmtZeroDash(row.pindahWniP)}</td>
                            <td className="border border-[#E2E8F0] px-1.5 py-2.5 text-center font-mono tabular-nums">{fmtZeroDash(row.akhirWnaL)}</td>
                            <td className="border border-[#E2E8F0] px-1.5 py-2.5 text-center font-mono tabular-nums">{fmtZeroDash(row.akhirWnaP)}</td>
                            <td className="border border-[#E2E8F0] px-1.5 py-2.5 text-center font-mono tabular-nums">{fmtZeroDash(row.akhirWniL)}</td>
                            <td className="border border-[#E2E8F0] px-1.5 py-2.5 text-center font-mono tabular-nums">{fmtZeroDash(row.akhirWniP)}</td>
                            <td className="border border-[#E2E8F0] px-1.5 py-2.5 text-center font-mono tabular-nums">{fmtZeroDash(row.akhirKk)}</td>
                            <td className="border border-[#E2E8F0] px-1.5 py-2.5 text-center font-mono tabular-nums">{fmtZeroDash(row.akhirAnggota)}</td>
                            <td className="border border-[#E2E8F0] px-1.5 py-2.5 text-center font-mono tabular-nums font-semibold">{fmtZeroDash(row.akhirJiwa)}</td>
                            <td className="border border-[#E2E8F0] px-1.5 py-2.5 text-center text-[#475569]">{row.ket || '-'}</td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                  <tfoot>
                    <tr className="bg-[#CBD2DC] text-[11px] font-bold text-[#0F172A]">
                      <td colSpan={4} className="border border-white px-2.5 py-2.5 text-right uppercase tracking-[0.02em]">
                        TOTAL
                      </td>
                      <td className="border border-white px-1.5 py-2.5 text-center font-mono tabular-nums">{fmtZeroDash(rekapTotal.awalWnaL)}</td>
                      <td className="border border-white px-1.5 py-2.5 text-center font-mono tabular-nums">{fmtZeroDash(rekapTotal.awalWnaP)}</td>
                      <td className="border border-white px-1.5 py-2.5 text-center font-mono tabular-nums">{fmtZeroDash(rekapTotal.awalWniL)}</td>
                      <td className="border border-white px-1.5 py-2.5 text-center font-mono tabular-nums">{fmtZeroDash(rekapTotal.awalWniP)}</td>
                      <td className="border border-white px-1.5 py-2.5 text-center font-mono tabular-nums">{fmtZeroDash(rekapTotal.awalKk)}</td>
                      <td className="border border-white px-1.5 py-2.5 text-center font-mono tabular-nums">{fmtZeroDash(rekapTotal.awalAnggota)}</td>
                      <td className="border border-white px-1.5 py-2.5 text-center font-mono tabular-nums">{fmtZeroDash(rekapTotal.awalJiwa)}</td>
                      <td className="border border-white px-1.5 py-2.5 text-center font-mono tabular-nums">{fmtZeroDash(rekapTotal.lahirWnaL)}</td>
                      <td className="border border-white px-1.5 py-2.5 text-center font-mono tabular-nums">{fmtZeroDash(rekapTotal.lahirWnaP)}</td>
                      <td className="border border-white px-1.5 py-2.5 text-center font-mono tabular-nums">{fmtZeroDash(rekapTotal.lahirWniL)}</td>
                      <td className="border border-white px-1.5 py-2.5 text-center font-mono tabular-nums">{fmtZeroDash(rekapTotal.lahirWniP)}</td>
                      <td className="border border-white px-1.5 py-2.5 text-center font-mono tabular-nums">{fmtZeroDash(rekapTotal.datangWnaL)}</td>
                      <td className="border border-white px-1.5 py-2.5 text-center font-mono tabular-nums">{fmtZeroDash(rekapTotal.datangWnaP)}</td>
                      <td className="border border-white px-1.5 py-2.5 text-center font-mono tabular-nums">{fmtZeroDash(rekapTotal.datangWniL)}</td>
                      <td className="border border-white px-1.5 py-2.5 text-center font-mono tabular-nums">{fmtZeroDash(rekapTotal.datangWniP)}</td>
                      <td className="border border-white px-1.5 py-2.5 text-center font-mono tabular-nums">{fmtZeroDash(rekapTotal.matiWnaL)}</td>
                      <td className="border border-white px-1.5 py-2.5 text-center font-mono tabular-nums">{fmtZeroDash(rekapTotal.matiWnaP)}</td>
                      <td className="border border-white px-1.5 py-2.5 text-center font-mono tabular-nums">{fmtZeroDash(rekapTotal.matiWniL)}</td>
                      <td className="border border-white px-1.5 py-2.5 text-center font-mono tabular-nums">{fmtZeroDash(rekapTotal.matiWniP)}</td>
                      <td className="border border-white px-1.5 py-2.5 text-center font-mono tabular-nums">{fmtZeroDash(rekapTotal.pindahWnaL)}</td>
                      <td className="border border-white px-1.5 py-2.5 text-center font-mono tabular-nums">{fmtZeroDash(rekapTotal.pindahWnaP)}</td>
                      <td className="border border-white px-1.5 py-2.5 text-center font-mono tabular-nums">{fmtZeroDash(rekapTotal.pindahWniL)}</td>
                      <td className="border border-white px-1.5 py-2.5 text-center font-mono tabular-nums">{fmtZeroDash(rekapTotal.pindahWniP)}</td>
                      <td className="border border-white px-1.5 py-2.5 text-center font-mono tabular-nums">{fmtZeroDash(rekapTotal.akhirWnaL)}</td>
                      <td className="border border-white px-1.5 py-2.5 text-center font-mono tabular-nums">{fmtZeroDash(rekapTotal.akhirWnaP)}</td>
                      <td className="border border-white px-1.5 py-2.5 text-center font-mono tabular-nums">{fmtZeroDash(rekapTotal.akhirWniL)}</td>
                      <td className="border border-white px-1.5 py-2.5 text-center font-mono tabular-nums">{fmtZeroDash(rekapTotal.akhirWniP)}</td>
                      <td className="border border-white px-1.5 py-2.5 text-center font-mono tabular-nums">{fmtZeroDash(rekapTotal.akhirKk)}</td>
                      <td className="border border-white px-1.5 py-2.5 text-center font-mono tabular-nums">{fmtZeroDash(rekapTotal.akhirAnggota)}</td>
                      <td className="border border-white px-1.5 py-2.5 text-center font-mono tabular-nums">{fmtZeroDash(rekapTotal.akhirJiwa)}</td>
                      <td className="border border-white px-1.5 py-2.5 text-center">-</td>
                    </tr>
                  </tfoot>
                </table>
              )}

              {activeBook === 'penduduk-sementara' && (
                <table className="w-full min-w-[1480px] border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#F0F7FF] text-[10.5px] font-bold uppercase tracking-[0.02em] text-[#334155]">
                      <th className="w-9 border border-[#CBD5E1] px-2 py-2.5 text-center">
                        <input
                          type="checkbox"
                          checked={allVisibleSelected}
                          onChange={toggleSelectAll}
                          className="h-3.5 w-3.5 accent-[#0077B6]"
                        />
                      </th>
                      <th className="w-[74px] border border-[#CBD5E1] px-2 py-2.5 text-center">AKSI</th>
                      <th className="w-11 border border-[#CBD5E1] px-2 py-2.5 text-center">NO</th>
                      <th className="min-w-[165px] border border-[#CBD5E1] px-3 py-2.5 text-left">Nama Lengkap</th>
                      <th className="w-[95px] border border-[#CBD5E1] px-2 py-2.5 text-center">JK</th>
                      <th className="min-w-[140px] border border-[#CBD5E1] px-2.5 py-2.5 text-center">No. Identitas</th>
                      <th className="min-w-[145px] border border-[#CBD5E1] px-2.5 py-2.5 text-left">Tempat &amp; Tgl Lahir</th>
                      <th className="min-w-[125px] border border-[#CBD5E1] px-2.5 py-2.5 text-left">Pekerjaan</th>
                      <th className="min-w-[130px] border border-[#CBD5E1] px-2.5 py-2.5 text-left">Datang Dari</th>
                      <th className="min-w-[165px] border border-[#CBD5E1] px-2.5 py-2.5 text-left">Maksud &amp; Tujuan</th>
                      <th className="min-w-[180px] border border-[#CBD5E1] px-2.5 py-2.5 text-left">Nama &amp; Alamat Didatangi</th>
                      <th className="w-[100px] border border-[#CBD5E1] px-2 py-2.5 text-center">Datang Tgl</th>
                      <th className="w-[100px] border border-[#CBD5E1] px-2 py-2.5 text-center">Pergi Tgl</th>
                      <th className="min-w-[120px] border border-[#CBD5E1] px-2.5 py-2.5 text-left">Ket</th>
                    </tr>
                    <tr className="bg-[#E2E8F0]/55 text-[10px] font-mono font-semibold text-[#475569]">
                      <th className="border border-[#CBD5E1] px-1 py-1 text-center" />
                      <th className="border border-[#CBD5E1] px-1 py-1 text-center" />
                      {Array.from({ length: 12 }, (_, idx) => (
                        <th key={`sem-idx-${idx + 1}`} className="border border-[#CBD5E1] px-1 py-1 text-center">
                          ({idx + 1})
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {pagedSementara.length === 0 ? (
                      <tr>
                        <td colSpan={14} className="border border-[#E2E8F0] px-4 py-8 text-center text-[#64748B]">
                          Tidak ada data yang tersedia pada tabel ini
                        </td>
                      </tr>
                    ) : (
                      pagedSementara.map((r, i) => (
                        <tr key={r.id} className="bg-white hover:bg-[#FAFCFF]">
                          <td className="border border-[#E2E8F0] px-2 py-2.5 text-center">
                            <input
                              type="checkbox"
                              checked={selectedIds.includes(r.id)}
                              onChange={() => toggleSelectOne(r.id)}
                              className="h-3.5 w-3.5 accent-[#0077B6]"
                            />
                          </td>
                          <td className="border border-[#E2E8F0] px-2 py-2.5 text-center">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingSementaraId(r.id);
                                  const { id: _id, ...rest } = r;
                                  setSementaraForm(rest);
                                  setSementaraModalOpen(true);
                                }}
                                title="Ubah"
                                className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-[#D97706] text-white hover:bg-[#B45309]"
                              >
                                <Pencil className="h-3 w-3" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setSementaraList((prev) => prev.filter((x) => x.id !== r.id));
                                  showNotice('Data penduduk sementara dihapus.');
                                }}
                                title="Hapus"
                                className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-[#DC2626] text-white hover:bg-[#B91C1C]"
                              >
                                <Trash2 className="h-3 w-3" aria-hidden="true" />
                              </button>
                            </div>
                          </td>
                          <td className="border border-[#E2E8F0] px-2 py-2.5 text-center font-mono">
                            {startIdx + i + 1}
                          </td>
                          <td className="border border-[#E2E8F0] px-3 py-2.5 font-semibold text-[#0F172A]">
                            {r.nama}
                          </td>
                          <td className="border border-[#E2E8F0] px-2 py-2.5 text-center">{r.jk}</td>
                          <td className="border border-[#E2E8F0] px-2.5 py-2.5 text-center font-mono text-[11px]">
                            {r.noIdentitas || '-'}
                          </td>
                          <td className="border border-[#E2E8F0] px-2.5 py-2.5">
                            {r.tempatLahir || '-'}, {formatShortDateID(r.tanggalLahir)}
                          </td>
                          <td className="border border-[#E2E8F0] px-2.5 py-2.5">{r.pekerjaan || '-'}</td>
                          <td className="border border-[#E2E8F0] px-2.5 py-2.5">{r.datangDari || '-'}</td>
                          <td className="border border-[#E2E8F0] px-2.5 py-2.5">{r.maksudTujuan || '-'}</td>
                          <td className="border border-[#E2E8F0] px-2.5 py-2.5">{r.namaAlamatDidatangi || '-'}</td>
                          <td className="border border-[#E2E8F0] px-2 py-2.5 text-center font-mono text-[11px]">
                            {formatShortDateID(r.tglDatang)}
                          </td>
                          <td className="border border-[#E2E8F0] px-2 py-2.5 text-center font-mono text-[11px]">
                            {formatShortDateID(r.tglPergi)}
                          </td>
                          <td className="border border-[#E2E8F0] px-2.5 py-2.5 text-[#475569]">
                            {r.ket || '-'}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                  <tfoot>
                    <tr className="bg-[#F0F7FF] text-[11px] font-bold text-[#0F172A]">
                      <td colSpan={14} className="border border-[#CBD5E1] px-3 py-2 text-left uppercase tracking-[0.03em] text-[#334155]">
                        Jumlah / Total:{' '}
                        <span className="font-mono text-[#0077B6]">{filteredSementara.length}</span>{' '}
                        penduduk sementara
                      </td>
                    </tr>
                  </tfoot>
                </table>
              )}

              {activeBook === 'ktp-kk' && (
                <table className="w-full min-w-[2600px] border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#F0F7FF] text-[10.5px] font-bold uppercase tracking-[0.02em] text-[#334155]">
                      <th rowSpan={2} className="w-9 border border-[#CBD5E1] px-2 py-2 text-center">
                        <input
                          type="checkbox"
                          checked={allVisibleSelected}
                          onChange={toggleSelectAll}
                          aria-label="Pilih semua data KTP dan KK"
                          className="h-3.5 w-3.5 accent-[#0077B6]"
                        />
                      </th>
                      <th rowSpan={2} className="w-[74px] border border-[#CBD5E1] px-2 py-2 text-center">
                        AKSI
                      </th>
                      <th rowSpan={2} className="w-11 border border-[#CBD5E1] px-2 py-2 text-center">
                        NO
                      </th>
                      <th rowSpan={2} className="min-w-[148px] border border-[#CBD5E1] px-2.5 py-2 text-center">
                        No. KK
                      </th>
                      <th rowSpan={2} className="min-w-[175px] border border-[#CBD5E1] px-3 py-2 text-left">
                        Nama Lengkap
                      </th>
                      <th rowSpan={2} className="min-w-[148px] border border-[#CBD5E1] px-2.5 py-2 text-center">
                        NIK
                      </th>
                      <th rowSpan={2} className="w-[95px] border border-[#CBD5E1] px-2 py-2 text-center">
                        Jenis Kelamin (JK)
                      </th>
                      <th colSpan={2} className="border border-[#CBD5E1] bg-[#E0F2FE] px-2 py-1.5 text-center text-[#0369A1]">
                        Tempat / Tanggal Lahir
                      </th>
                      <th rowSpan={2} className="w-[82px] border border-[#CBD5E1] px-2 py-2 text-center">
                        Gol. Darah
                      </th>
                      <th rowSpan={2} className="w-[88px] border border-[#CBD5E1] px-2 py-2 text-center">
                        Agama
                      </th>
                      <th rowSpan={2} className="min-w-[135px] border border-[#CBD5E1] px-2.5 py-2 text-left">
                        Pendidikan
                      </th>
                      <th rowSpan={2} className="min-w-[130px] border border-[#CBD5E1] px-2.5 py-2 text-left">
                        Pekerjaan
                      </th>
                      <th rowSpan={2} className="min-w-[190px] border border-[#CBD5E1] px-3 py-2 text-left">
                        Alamat
                      </th>
                      <th rowSpan={2} className="min-w-[130px] border border-[#CBD5E1] px-2.5 py-2 text-center">
                        Status Perkawinan
                      </th>
                      <th colSpan={2} className="border border-[#CBD5E1] bg-[#E0F2FE] px-2 py-1.5 text-center text-[#0369A1]">
                        Tempat dan Tanggal Dikeluarkan
                      </th>
                      <th rowSpan={2} className="min-w-[125px] border border-[#CBD5E1] px-2.5 py-2 text-left">
                        Status Hub. Keluarga
                      </th>
                      <th rowSpan={2} className="w-[105px] border border-[#CBD5E1] px-2 py-2 text-center">
                        Kewarga- negaraan
                      </th>
                      <th colSpan={2} className="border border-[#CBD5E1] bg-[#E0F2FE] px-2 py-1.5 text-center text-[#0369A1]">
                        Orang Tua
                      </th>
                      <th rowSpan={2} className="w-[110px] border border-[#CBD5E1] px-2 py-2 text-center">
                        Tanggal Mulai di Desa
                      </th>
                      <th rowSpan={2} className="min-w-[115px] border border-[#CBD5E1] px-2.5 py-2 text-left">
                        Ket
                      </th>
                    </tr>
                    <tr className="bg-[#F0F9FF] text-[10px] font-bold uppercase tracking-[0.02em] text-[#0369A1]">
                      <th className="min-w-[110px] border border-[#CBD5E1] px-2 py-1.5 text-center">
                        Tempat
                      </th>
                      <th className="w-[98px] border border-[#CBD5E1] px-2 py-1.5 text-center">
                        Tanggal
                      </th>
                      <th className="min-w-[110px] border border-[#CBD5E1] px-2 py-1.5 text-center">
                        Tempat
                      </th>
                      <th className="w-[98px] border border-[#CBD5E1] px-2 py-1.5 text-center">
                        Tanggal
                      </th>
                      <th className="min-w-[120px] border border-[#CBD5E1] px-2 py-1.5 text-center">
                        Ayah
                      </th>
                      <th className="min-w-[120px] border border-[#CBD5E1] px-2 py-1.5 text-center">
                        Ibu
                      </th>
                    </tr>
                    <tr className="bg-[#E2E8F0]/55 text-[10px] font-mono font-semibold text-[#475569]">
                      <th className="border border-[#CBD5E1] px-1 py-1 text-center" />
                      <th className="border border-[#CBD5E1] px-1 py-1 text-center" />
                      {Array.from({ length: 21 }, (_, idx) => (
                        <th key={`ktp-idx-${idx + 1}`} className="border border-[#CBD5E1] px-1 py-1 text-center">
                          ({idx + 1})
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {pagedInduk.length === 0 ? (
                      <tr>
                        <td colSpan={23} className="border border-[#E2E8F0] px-4 py-8 text-center text-[#64748B]">
                          Tidak ada data yang tersedia pada tabel ini
                        </td>
                      </tr>
                    ) : (
                      pagedInduk.map((r, i) => {
                        const checked = selectedIds.includes(r.id);
                        return (
                          <tr
                            key={`ktp-${r.id}`}
                            className={`transition-colors ${
                              checked ? 'bg-[#F0F7FF]' : 'bg-white hover:bg-[#FAFCFF]'
                            }`}
                          >
                            <td className="border border-[#E2E8F0] px-2 py-2.5 text-center">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleSelectOne(r.id)}
                                aria-label={`Pilih ${r.nama}`}
                                className="h-3.5 w-3.5 accent-[#0077B6]"
                              />
                            </td>
                            <td className="border border-[#E2E8F0] px-2 py-2.5 text-center">
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingIndukId(r.id);
                                    const { id: _id, ...rest } = r;
                                    setIndukForm(rest);
                                    setIndukModalOpen(true);
                                  }}
                                  title="Ubah"
                                  className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-[#D97706] text-white hover:bg-[#B45309]"
                                >
                                  <Pencil className="h-3 w-3" aria-hidden="true" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setIndukList((prev) => prev.filter((x) => x.id !== r.id));
                                    setSelectedIds((prev) => prev.filter((x) => x !== r.id));
                                    showNotice(`Data ${r.nama} berhasil dihapus.`);
                                  }}
                                  title="Hapus"
                                  className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-[#DC2626] text-white hover:bg-[#B91C1C]"
                                >
                                  <Trash2 className="h-3 w-3" aria-hidden="true" />
                                </button>
                              </div>
                            </td>
                            <td className="border border-[#E2E8F0] px-2 py-2.5 text-center font-mono tabular-nums text-[#475569]">
                              {startIdx + i + 1}
                            </td>
                            <td className="border border-[#E2E8F0] px-2.5 py-2.5 text-center font-mono text-[11px] tabular-nums text-[#334155]">
                              {r.noKk || '-'}
                            </td>
                            <td className="border border-[#E2E8F0] px-3 py-2.5 font-semibold text-[#0F172A]">
                              {r.nama}
                            </td>
                            <td className="border border-[#E2E8F0] px-2.5 py-2.5 text-center font-mono text-[11px] tabular-nums text-[#0F172A]">
                              {r.nik || '-'}
                            </td>
                            <td className="border border-[#E2E8F0] px-2 py-2.5 text-center text-[#334155]">
                              {r.jk}
                            </td>
                            <td className="border border-[#E2E8F0] px-2.5 py-2.5 text-[#334155]">
                              {r.tempatLahir || '-'}
                            </td>
                            <td className="border border-[#E2E8F0] px-2 py-2.5 text-center font-mono text-[11px] tabular-nums text-[#334155]">
                              {formatShortDateID(r.tanggalLahir)}
                            </td>
                            <td className="border border-[#E2E8F0] px-2 py-2.5 text-center font-semibold text-[#334155]">
                              {r.golDarah || '-'}
                            </td>
                            <td className="border border-[#E2E8F0] px-2 py-2.5 text-center text-[#334155]">
                              {r.agama}
                            </td>
                            <td className="border border-[#E2E8F0] px-2.5 py-2.5 text-[#334155]">
                              {r.pendidikan}
                            </td>
                            <td className="border border-[#E2E8F0] px-2.5 py-2.5 text-[#334155]">
                              {r.pekerjaan}
                            </td>
                            <td className="border border-[#E2E8F0] px-3 py-2.5 text-[#334155]">
                              {r.alamat || '-'}
                            </td>
                            <td className="border border-[#E2E8F0] px-2.5 py-2.5 text-center text-[#334155]">
                              {r.statusKawin}
                            </td>
                            <td className="border border-[#E2E8F0] px-2.5 py-2.5 text-[#334155]">
                              {r.tempatDikeluarkan || '-'}
                            </td>
                            <td className="border border-[#E2E8F0] px-2 py-2.5 text-center font-mono text-[11px] tabular-nums text-[#334155]">
                              {formatShortDateID(r.tanggalDikeluarkan || '')}
                            </td>
                            <td className="border border-[#E2E8F0] px-2.5 py-2.5 text-[#334155]">
                              {r.kedudukanKeluarga}
                            </td>
                            <td className="border border-[#E2E8F0] px-2 py-2.5 text-center font-semibold text-[#0F172A]">
                              {r.kewarganegaraan}
                            </td>
                            <td className="border border-[#E2E8F0] px-2.5 py-2.5 text-[#334155]">
                              {r.namaAyah || '-'}
                            </td>
                            <td className="border border-[#E2E8F0] px-2.5 py-2.5 text-[#334155]">
                              {r.namaIbu || '-'}
                            </td>
                            <td className="border border-[#E2E8F0] px-2 py-2.5 text-center font-mono text-[11px] tabular-nums text-[#334155]">
                              {formatShortDateID(r.tanggalMulaiDesa || '')}
                            </td>
                            <td className="border border-[#E2E8F0] px-2.5 py-2.5 text-[#475569]">
                              {r.ket || '-'}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                  <tfoot>
                    <tr className="bg-[#F0F7FF] text-[11px] font-bold text-[#0F172A]">
                      <td colSpan={23} className="border border-[#CBD5E1] px-3 py-2 text-left uppercase tracking-[0.03em] text-[#334155]">
                        Disinkronkan otomatis dari Buku Induk Penduduk —{' '}
                        <span className="font-mono text-[#0077B6]">{filteredInduk.length}</span>{' '}
                        data KTP/KK
                      </td>
                    </tr>
                  </tfoot>
                </table>
              )}

              {activeBook === 'sinkronisasi-laporan' && (
                <table className="w-full min-w-[920px] border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#D5D9E2] text-[10.5px] font-bold uppercase tracking-[0.02em] text-[#0F172A]">
                      <th className="w-10 border border-white px-2 py-3 text-center">
                        <input
                          type="checkbox"
                          checked={allVisibleSelected}
                          onChange={toggleSelectAll}
                          aria-label="Pilih semua laporan penduduk"
                          className="h-3.5 w-3.5 accent-[#0077B6]"
                        />
                      </th>
                      <th className="w-12 border border-white px-2 py-3 text-center">NO</th>
                      <th className="w-[156px] border border-white px-3 py-3 text-center">AKSI</th>
                      <th className="min-w-[260px] border border-white px-3 py-3 text-center">
                        <button
                          type="button"
                          onClick={() => toggleSyncSort('judul')}
                          className="inline-flex w-full items-center justify-center gap-1.5 uppercase tracking-[0.02em] hover:text-[#0077B6]"
                        >
                          <span className="flex-1 text-center">JUDUL</span>
                          {renderSyncSortIcon('judul')}
                        </button>
                      </th>
                      <th className="w-[115px] border border-white px-3 py-3 text-center">
                        <button
                          type="button"
                          onClick={() => toggleSyncSort('bulan')}
                          className="inline-flex w-full items-center justify-between gap-1 uppercase tracking-[0.02em] hover:text-[#0077B6]"
                        >
                          <span>BULAN</span>
                          {renderSyncSortIcon('bulan')}
                        </button>
                      </th>
                      <th className="w-[100px] border border-white px-3 py-3 text-center">
                        <button
                          type="button"
                          onClick={() => toggleSyncSort('tahun')}
                          className="inline-flex w-full items-center justify-between gap-1 uppercase tracking-[0.02em] hover:text-[#0077B6]"
                        >
                          <span>TAHUN</span>
                          {renderSyncSortIcon('tahun')}
                        </button>
                      </th>
                      <th className="w-[160px] border border-white px-3 py-3 text-center">
                        <button
                          type="button"
                          onClick={() => toggleSyncSort('tanggalUpload')}
                          className="inline-flex w-full items-center justify-between gap-1 uppercase tracking-[0.02em] hover:text-[#0077B6]"
                        >
                          <span>TANGGAL UPLOAD</span>
                          {renderSyncSortIcon('tanggalUpload')}
                        </button>
                      </th>
                      <th className="w-[155px] border border-white px-3 py-3 text-center">
                        <button
                          type="button"
                          onClick={() => toggleSyncSort('tanggalKirim')}
                          className="inline-flex w-full items-center justify-between gap-1 uppercase tracking-[0.02em] hover:text-[#0077B6]"
                        >
                          <span>TANGGAL KIRIM</span>
                          {renderSyncSortIcon('tanggalKirim')}
                        </button>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {pagedSync.length === 0 ? (
                      <tr>
                        <td
                          colSpan={8}
                          className="border border-[#E2E8F0] px-4 py-8 text-center text-[#475569]"
                        >
                          Tidak ada data yang tersedia pada tabel ini
                        </td>
                      </tr>
                    ) : (
                      pagedSync.map((log, i) => {
                        const checked = selectedIds.includes(log.id);
                        return (
                          <tr
                            key={log.id}
                            className={`transition-colors ${
                              checked ? 'bg-[#F0F7FF]' : 'bg-white hover:bg-[#FAFCFF]'
                            }`}
                          >
                            <td className="border border-[#E2E8F0] px-2 py-2.5 text-center">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleSelectOne(log.id)}
                                aria-label={`Pilih ${log.judul}`}
                                className="h-3.5 w-3.5 accent-[#0077B6]"
                              />
                            </td>
                            <td className="border border-[#E2E8F0] px-2 py-2.5 text-center font-mono tabular-nums text-[#334155]">
                              {startIdx + i + 1}
                            </td>
                            <td className="border border-[#E2E8F0] px-2 py-2.5 text-center">
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingSyncId(log.id);
                                    const { id: _id, ...rest } = log;
                                    setSyncForm(rest);
                                    setSyncModalOpen(true);
                                  }}
                                  title="Ubah"
                                  className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-[#D97706] text-white hover:bg-[#B45309]"
                                >
                                  <Pencil className="h-3 w-3" aria-hidden="true" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleSendSync(log.id)}
                                  title="Kirim Laporan"
                                  className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-[#0077B6] text-white hover:bg-[#006399]"
                                >
                                  <Send className="h-3 w-3" aria-hidden="true" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    downloadExcelTemplate(
                                      buildCombinedLaporanPendudukExcelOptions({
                                        filename: `laporan-${log.judul}`,
                                        title: log.judul,
                                        periodeLabel: `${log.bulan} ${log.tahun}`,
                                        identity: state.identity,
                                        induk: indukList,
                                        mutasi: mutasiList,
                                        rekap: rekapRows,
                                        sementara: sementaraList,
                                        syncLogs: [log],
                                      })
                                    );
                                    showNotice('Berkas Excel gabungan laporan penduduk berhasil diunduh.');
                                  }}
                                  title="Unduh Excel"
                                  className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-[#059669] text-white hover:bg-[#047857]"
                                >
                                  <Download className="h-3 w-3" aria-hidden="true" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSyncLogs((prev) => prev.filter((x) => x.id !== log.id));
                                    setSelectedIds((prev) => prev.filter((x) => x !== log.id));
                                    showNotice(`Laporan ${log.judul} berhasil dihapus.`);
                                  }}
                                  title="Hapus"
                                  className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-[#DC2626] text-white hover:bg-[#B91C1C]"
                                >
                                  <Trash2 className="h-3 w-3" aria-hidden="true" />
                                </button>
                              </div>
                            </td>
                            <td className="border border-[#E2E8F0] px-3 py-2.5 font-medium text-[#0F172A]">
                              {log.judul}
                            </td>
                            <td className="border border-[#E2E8F0] px-2.5 py-2.5 text-center text-[#334155]">
                              {log.bulan}
                            </td>
                            <td className="border border-[#E2E8F0] px-2.5 py-2.5 text-center font-mono tabular-nums text-[#334155]">
                              {log.tahun}
                            </td>
                            <td className="border border-[#E2E8F0] px-2.5 py-2.5 text-center font-mono text-[11px] tabular-nums text-[#334155]">
                              {formatShortDateID(log.tanggalUpload)}
                            </td>
                            <td className="border border-[#E2E8F0] px-2.5 py-2.5 text-center font-mono text-[11px] tabular-nums text-[#334155]">
                              {log.tanggalKirim ? formatShortDateID(log.tanggalKirim) : '-'}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E8F0] bg-[#FAFCFF] px-4 py-2.5 text-xs text-[#475569]">
              <span>
                Menampilkan {totalItems === 0 ? 0 : startIdx + 1} sampai{' '}
                {Math.min(startIdx + pageSize, totalItems)} dari {totalItems} entri
              </span>
              <div className="inline-flex items-center overflow-hidden rounded-lg border border-[#CBD5E1] bg-white">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="px-3 py-1.5 text-xs font-medium text-[#475569] hover:bg-[#F0F7FF] disabled:opacity-40"
                >
                  Sebelumnya
                </button>
                <span className="border-x border-[#CBD5E1] bg-[#0077B6] px-3 py-1.5 text-xs font-bold text-white">
                  {safePage}
                </span>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="px-3 py-1.5 text-xs font-medium text-[#475569] hover:bg-[#F0F7FF] disabled:opacity-40"
                >
                  Selanjutnya
                </button>
              </div>
            </div>
        </>
      </div>

      {/* Modal: Add / Edit Buku Induk Penduduk */}
      {indukModalOpen && (
        <div
          className="fixed inset-0 z-[300] flex items-center justify-center bg-[#0F172A]/55 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          onClick={() => setIndukModalOpen(false)}
        >
          <div
            className="w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-xl border border-[#E2E8F0] bg-white shadow-[0_12px_32px_rgba(0,0,0,0.12)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[#E2E8F0] bg-[#F0F7FF] px-5 py-3.5">
              <h4 className="font-display text-sm font-bold text-[#0F172A]">
                {editingIndukId ? 'Ubah' : 'Tambah'} Data Buku Induk Penduduk
              </h4>
              <button
                type="button"
                onClick={() => setIndukModalOpen(false)}
                className="rounded-lg p-1 text-[#475569] hover:bg-[#E0EFFF]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSaveInduk} className="p-5 space-y-3.5 text-xs">
              <div className="rounded-lg border border-[#E2E8F0] bg-[#FAFCFF] p-3.5">
                <div className="mb-2.5 text-[11px] font-bold uppercase tracking-wider text-[#0077B6]">
                  Identitas &amp; Dokumen Kependudukan
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label className="mb-1 block font-semibold text-[#0F172A]">
                      2. Nama Lengkap <span className="text-[#DC2626]">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={indukForm.nama}
                      onChange={(e) => setIndukForm({ ...indukForm, nama: e.target.value })}
                      className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs focus:border-[#0077B6] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-[#0F172A]">
                      14. NIK <span className="text-[#DC2626]">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={indukForm.nik}
                      onChange={(e) => setIndukForm({ ...indukForm, nik: e.target.value })}
                      className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 font-mono text-xs focus:border-[#0077B6] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-[#0F172A]">15. Nomor KK</label>
                    <input
                      type="text"
                      value={indukForm.noKk}
                      onChange={(e) => setIndukForm({ ...indukForm, noKk: e.target.value })}
                      className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 font-mono text-xs focus:border-[#0077B6] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-[#0F172A]">
                      3. Jenis Kelamin
                    </label>
                    <select
                      value={indukForm.jk}
                      onChange={(e) =>
                        setIndukForm({
                          ...indukForm,
                          jk: e.target.value as 'Laki-laki' | 'Perempuan',
                        })
                      }
                      className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs focus:border-[#0077B6] focus:outline-none"
                    >
                      <option value="Laki-laki">Laki-laki</option>
                      <option value="Perempuan">Perempuan</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-[#0F172A]">
                      4. Status Perkawinan
                    </label>
                    <select
                      value={indukForm.statusKawin}
                      onChange={(e) => setIndukForm({ ...indukForm, statusKawin: e.target.value })}
                      className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs focus:border-[#0077B6] focus:outline-none"
                    >
                      {STATUS_KAWIN_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-[#0F172A]">
                      5. Tempat Lahir
                    </label>
                    <input
                      type="text"
                      value={indukForm.tempatLahir}
                      onChange={(e) => setIndukForm({ ...indukForm, tempatLahir: e.target.value })}
                      className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs focus:border-[#0077B6] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-[#0F172A]">
                      6. Tanggal Lahir
                    </label>
                    <input
                      type="date"
                      value={indukForm.tanggalLahir}
                      onChange={(e) => setIndukForm({ ...indukForm, tanggalLahir: e.target.value })}
                      className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 font-mono text-xs focus:border-[#0077B6] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-[#0F172A]">7. Agama</label>
                    <select
                      value={indukForm.agama}
                      onChange={(e) => setIndukForm({ ...indukForm, agama: e.target.value })}
                      className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs focus:border-[#0077B6] focus:outline-none"
                    >
                      {AGAMA_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-[#0F172A]">
                      8. Pendidikan Terakhir
                    </label>
                    <select
                      value={indukForm.pendidikan}
                      onChange={(e) => setIndukForm({ ...indukForm, pendidikan: e.target.value })}
                      className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs focus:border-[#0077B6] focus:outline-none"
                    >
                      {PENDIDIKAN_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-[#0F172A]">9. Pekerjaan</label>
                    <input
                      type="text"
                      value={indukForm.pekerjaan}
                      onChange={(e) =>
                        setIndukForm({ ...indukForm, pekerjaan: e.target.value.toUpperCase() })
                      }
                      placeholder="Contoh: WIRASWASTA / PETANI"
                      className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs focus:border-[#0077B6] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-[#0F172A]">
                      10. Dapat Membaca Huruf
                    </label>
                    <select
                      value={indukForm.dapatMembaca}
                      onChange={(e) => setIndukForm({ ...indukForm, dapatMembaca: e.target.value })}
                      className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs focus:border-[#0077B6] focus:outline-none"
                    >
                      {MEMBACA_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-[#0F172A]">
                      11. Kewarganegaraan
                    </label>
                    <select
                      value={indukForm.kewarganegaraan}
                      onChange={(e) =>
                        setIndukForm({ ...indukForm, kewarganegaraan: e.target.value })
                      }
                      className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs focus:border-[#0077B6] focus:outline-none"
                    >
                      <option value="WNI">WNI</option>
                      <option value="WNA">WNA</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-[#0F172A]">
                      13. Kedudukan dalam Keluarga
                    </label>
                    <select
                      value={indukForm.kedudukanKeluarga}
                      onChange={(e) =>
                        setIndukForm({ ...indukForm, kedudukanKeluarga: e.target.value })
                      }
                      className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs focus:border-[#0077B6] focus:outline-none"
                    >
                      {SHDK_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1 block font-semibold text-[#0F172A]">
                      12. Alamat Lengkap
                    </label>
                    <input
                      type="text"
                      value={indukForm.alamat}
                      onChange={(e) => setIndukForm({ ...indukForm, alamat: e.target.value })}
                      placeholder="Contoh: Dusun Krajan RT 002 / RW 001"
                      className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs focus:border-[#0077B6] focus:outline-none"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1 block font-semibold text-[#0F172A]">16. Ket</label>
                    <textarea
                      rows={2}
                      value={indukForm.ket}
                      onChange={(e) => setIndukForm({ ...indukForm, ket: e.target.value })}
                      className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs focus:border-[#0077B6] focus:outline-none"
                    />
                  </div>
                </div>
              </div>
              <div className="rounded-lg border border-[#E2E8F0] bg-[#FAFCFF] p-3.5">
                <div className="mb-2.5 text-[11px] font-bold uppercase tracking-wider text-[#0077B6]">
                  Data Tambahan Buku KTP &amp; KK
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block font-semibold text-[#0F172A]">Golongan Darah</label>
                    <select
                      value={indukForm.golDarah || 'TIDAK TAHU'}
                      onChange={(e) => setIndukForm({ ...indukForm, golDarah: e.target.value })}
                      className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs focus:border-[#0077B6] focus:outline-none"
                    >
                      {GOL_DARAH_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-[#0F172A]">
                      Tanggal Mulai di Desa
                    </label>
                    <input
                      type="date"
                      value={indukForm.tanggalMulaiDesa || ''}
                      onChange={(e) =>
                        setIndukForm({ ...indukForm, tanggalMulaiDesa: e.target.value })
                      }
                      className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 font-mono text-xs focus:border-[#0077B6] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-[#0F172A]">
                      Tempat Dikeluarkan (KTP/KK)
                    </label>
                    <input
                      type="text"
                      value={indukForm.tempatDikeluarkan || ''}
                      onChange={(e) =>
                        setIndukForm({ ...indukForm, tempatDikeluarkan: e.target.value })
                      }
                      placeholder="Contoh: Subang"
                      className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs focus:border-[#0077B6] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-[#0F172A]">
                      Tanggal Dikeluarkan (KTP/KK)
                    </label>
                    <input
                      type="date"
                      value={indukForm.tanggalDikeluarkan || ''}
                      onChange={(e) =>
                        setIndukForm({ ...indukForm, tanggalDikeluarkan: e.target.value })
                      }
                      className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 font-mono text-xs focus:border-[#0077B6] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-[#0F172A]">Nama Ayah</label>
                    <input
                      type="text"
                      value={indukForm.namaAyah || ''}
                      onChange={(e) => setIndukForm({ ...indukForm, namaAyah: e.target.value })}
                      className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs focus:border-[#0077B6] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-[#0F172A]">Nama Ibu</label>
                    <input
                      type="text"
                      value={indukForm.namaIbu || ''}
                      onChange={(e) => setIndukForm({ ...indukForm, namaIbu: e.target.value })}
                      className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs focus:border-[#0077B6] focus:outline-none"
                    />
                  </div>
                </div>
              </div>
              <div className="flex justify-end gap-2 border-t border-[#E2E8F0] pt-4">
                <button
                  type="button"
                  onClick={() => setIndukModalOpen(false)}
                  className="min-h-[38px] rounded-lg border border-[#CBD5E1] px-4 font-semibold text-[#475569] hover:bg-[#F8FAFC]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="min-h-[38px] rounded-lg bg-[#0077B6] px-5 font-semibold text-white hover:bg-[#006399]"
                >
                  Simpan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Add / Edit Buku Mutasi Penduduk */}
      {mutasiModalOpen && (
        <div
          className="fixed inset-0 z-[300] flex items-center justify-center bg-[#0F172A]/55 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          onClick={() => setMutasiModalOpen(false)}
        >
          <div
            className="w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-xl border border-[#E2E8F0] bg-white shadow-[0_12px_32px_rgba(0,0,0,0.12)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[#E2E8F0] bg-[#F0F7FF] px-5 py-3.5">
              <h4 className="font-display text-sm font-bold text-[#0F172A]">
                {editingMutasiId ? 'Ubah' : 'Tambah'} Data Buku Mutasi Penduduk
              </h4>
              <button
                type="button"
                onClick={() => setMutasiModalOpen(false)}
                className="rounded-lg p-1 text-[#475569] hover:bg-[#E0EFFF]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSaveMutasi} className="p-5 space-y-3.5 text-xs">
              <div className="rounded-lg border border-[#E2E8F0] bg-[#FAFCFF] p-3.5">
                <div className="mb-2.5 text-[11px] font-bold uppercase tracking-wider text-[#0077B6]">
                  Identitas Penduduk
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label className="mb-1 block font-semibold text-[#0F172A]">
                      Nama Lengkap / Panggilan <span className="text-[#DC2626]">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={mutasiForm.nama}
                      onChange={(e) => setMutasiForm({ ...mutasiForm, nama: e.target.value })}
                      className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs focus:border-[#0077B6] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-[#0F172A]">Tempat Lahir</label>
                    <input
                      type="text"
                      value={mutasiForm.tempatLahir}
                      onChange={(e) => setMutasiForm({ ...mutasiForm, tempatLahir: e.target.value })}
                      className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs focus:border-[#0077B6] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-[#0F172A]">Tanggal Lahir</label>
                    <input
                      type="date"
                      value={mutasiForm.tanggalLahir}
                      onChange={(e) => setMutasiForm({ ...mutasiForm, tanggalLahir: e.target.value })}
                      className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 font-mono text-xs focus:border-[#0077B6] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-[#0F172A]">Jenis Kelamin</label>
                    <select
                      value={mutasiForm.jk}
                      onChange={(e) =>
                        setMutasiForm({
                          ...mutasiForm,
                          jk: e.target.value as 'Laki-laki' | 'Perempuan',
                        })
                      }
                      className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs focus:border-[#0077B6] focus:outline-none"
                    >
                      <option value="Laki-laki">Laki-laki</option>
                      <option value="Perempuan">Perempuan</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-[#0F172A]">Kewarganegaraan</label>
                    <select
                      value={mutasiForm.kewarganegaraan}
                      onChange={(e) =>
                        setMutasiForm({ ...mutasiForm, kewarganegaraan: e.target.value })
                      }
                      className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs focus:border-[#0077B6] focus:outline-none"
                    >
                      <option value="WNI">WNI</option>
                      <option value="WNA">WNA</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-[#0F172A]">Jenis Mutasi</label>
                    <select
                      value={mutasiForm.jenisMutasi}
                      onChange={(e) =>
                        setMutasiForm({
                          ...mutasiForm,
                          jenisMutasi: e.target.value as MutasiPendudukRecord['jenisMutasi'],
                        })
                      }
                      className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs focus:border-[#0077B6] focus:outline-none"
                    >
                      <option value="Datang">Datang</option>
                      <option value="Lahir">Lahir</option>
                      <option value="Pindah">Pindah</option>
                      <option value="Meninggal">Meninggal</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-[#0F172A]">Dusun / Lingkungan</label>
                    <select
                      value={mutasiForm.dusun || dusunOptions[0] || 'Dusun Krajan'}
                      onChange={(e) => setMutasiForm({ ...mutasiForm, dusun: e.target.value })}
                      className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs focus:border-[#0077B6] focus:outline-none"
                    >
                      {dusunOptions.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              <div className="rounded-lg border border-[#E2E8F0] bg-[#FAFCFF] p-3.5">
                <div className="mb-2.5 text-[11px] font-bold uppercase tracking-wider text-[#059669]">
                  Penambahan
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block font-semibold text-[#0F172A]">Datang Dari</label>
                    <input
                      type="text"
                      value={mutasiForm.datangDari}
                      onChange={(e) => setMutasiForm({ ...mutasiForm, datangDari: e.target.value })}
                      placeholder="Contoh: Kec. Cibogo, Kab. Subang"
                      className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs focus:border-[#0077B6] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-[#0F172A]">Tanggal Datang</label>
                    <input
                      type="date"
                      value={mutasiForm.tanggalDatang}
                      onChange={(e) =>
                        setMutasiForm({ ...mutasiForm, tanggalDatang: e.target.value })
                      }
                      className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 font-mono text-xs focus:border-[#0077B6] focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              <div className="rounded-lg border border-[#E2E8F0] bg-[#FAFCFF] p-3.5">
                <div className="mb-2.5 text-[11px] font-bold uppercase tracking-wider text-[#B45309]">
                  Pengurangan
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block font-semibold text-[#0F172A]">Pindah Ke</label>
                    <input
                      type="text"
                      value={mutasiForm.pindahKe}
                      onChange={(e) => setMutasiForm({ ...mutasiForm, pindahKe: e.target.value })}
                      placeholder="Alamat tujuan pindah"
                      className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs focus:border-[#0077B6] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-[#0F172A]">Tanggal Pindah</label>
                    <input
                      type="date"
                      value={mutasiForm.tanggalPindah}
                      onChange={(e) =>
                        setMutasiForm({ ...mutasiForm, tanggalPindah: e.target.value })
                      }
                      className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 font-mono text-xs focus:border-[#0077B6] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-[#0F172A]">Meninggal</label>
                    <input
                      type="text"
                      value={mutasiForm.meninggal}
                      onChange={(e) => setMutasiForm({ ...mutasiForm, meninggal: e.target.value })}
                      placeholder="Tempat / keterangan meninggal"
                      className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs focus:border-[#0077B6] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-[#0F172A]">Tanggal Meninggal</label>
                    <input
                      type="date"
                      value={mutasiForm.tanggalMeninggal}
                      onChange={(e) =>
                        setMutasiForm({ ...mutasiForm, tanggalMeninggal: e.target.value })
                      }
                      className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 font-mono text-xs focus:border-[#0077B6] focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="mb-1 block font-semibold text-[#0F172A]">Keterangan (KET)</label>
                <textarea
                  rows={2}
                  value={mutasiForm.ket}
                  onChange={(e) => setMutasiForm({ ...mutasiForm, ket: e.target.value })}
                  className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs focus:border-[#0077B6] focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 border-t border-[#E2E8F0] pt-4">
                <button
                  type="button"
                  onClick={() => setMutasiModalOpen(false)}
                  className="min-h-[38px] rounded-lg border border-[#CBD5E1] px-4 font-semibold text-[#475569] hover:bg-[#F8FAFC]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="min-h-[38px] rounded-lg bg-[#0077B6] px-5 font-semibold text-white hover:bg-[#006399]"
                >
                  Simpan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Atur Data Awal Bulan Rekapitulasi per Dusun */}
      {rekapModalOpen && (
        <div
          className="fixed inset-0 z-[300] flex items-center justify-center bg-[#0F172A]/55 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          onClick={() => setRekapModalOpen(false)}
        >
          <div
            className="w-full max-w-xl overflow-hidden rounded-xl border border-[#E2E8F0] bg-white shadow-[0_12px_32px_rgba(0,0,0,0.12)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#E2E8F0] bg-[#F0F7FF] px-5 py-3.5">
              <h4 className="font-display text-sm font-bold text-[#0F172A]">
                {editingRekapId ? 'Ubah' : 'Tambah'} Data Buku Rekapitulasi Jumlah Penduduk
              </h4>
              <button
                type="button"
                onClick={() => setRekapModalOpen(false)}
                className="rounded-lg p-1 text-[#475569] hover:bg-[#E0EFFF]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSaveRekapBaseline} className="p-5 space-y-3 text-xs">
              <div>
                <label className="mb-1 block font-semibold text-[#0F172A]">
                  Nama Dusun / Lingkungan (2) <span className="text-[#DC2626]">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={rekapForm.dusun}
                  onChange={(e) => setRekapForm({ ...rekapForm, dusun: e.target.value })}
                  placeholder="Contoh: Dusun Krajan"
                  className="w-full rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-2 text-xs focus:border-[#0077B6] focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div>
                  <label className="mb-1 block font-semibold text-[#0F172A]">WNA L (3)</label>
                  <input
                    type="number"
                    min={0}
                    value={rekapForm.wnaL}
                    onChange={(e) => setRekapForm({ ...rekapForm, wnaL: Number(e.target.value) })}
                    className="w-full rounded-lg border border-[#CBD5E1] px-2.5 py-2 font-mono text-xs focus:border-[#0077B6] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-[#0F172A]">WNA P (4)</label>
                  <input
                    type="number"
                    min={0}
                    value={rekapForm.wnaP}
                    onChange={(e) => setRekapForm({ ...rekapForm, wnaP: Number(e.target.value) })}
                    className="w-full rounded-lg border border-[#CBD5E1] px-2.5 py-2 font-mono text-xs focus:border-[#0077B6] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-[#0F172A]">WNI L (5)</label>
                  <input
                    type="number"
                    min={0}
                    value={rekapForm.wniL}
                    onChange={(e) => setRekapForm({ ...rekapForm, wniL: Number(e.target.value) })}
                    className="w-full rounded-lg border border-[#CBD5E1] px-2.5 py-2 font-mono text-xs focus:border-[#0077B6] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-[#0F172A]">WNI P (6)</label>
                  <input
                    type="number"
                    min={0}
                    value={rekapForm.wniP}
                    onChange={(e) => setRekapForm({ ...rekapForm, wniP: Number(e.target.value) })}
                    className="w-full rounded-lg border border-[#CBD5E1] px-2.5 py-2 font-mono text-xs focus:border-[#0077B6] focus:outline-none"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block font-semibold text-[#0F172A]">Jml KK (7)</label>
                  <input
                    type="number"
                    min={0}
                    value={rekapForm.jmlKk}
                    onChange={(e) => setRekapForm({ ...rekapForm, jmlKk: Number(e.target.value) })}
                    className="w-full rounded-lg border border-[#CBD5E1] px-2.5 py-2 font-mono text-xs focus:border-[#0077B6] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-[#0F172A]">Jml Anggota Keluarga (8)</label>
                  <input
                    type="number"
                    min={0}
                    value={rekapForm.jmlAnggota}
                    onChange={(e) =>
                      setRekapForm({ ...rekapForm, jmlAnggota: Number(e.target.value) })
                    }
                    className="w-full rounded-lg border border-[#CBD5E1] px-2.5 py-2 font-mono text-xs focus:border-[#0077B6] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-[#0F172A]">Jml Jiwa (7+8)</label>
                  <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-2 font-mono text-xs font-bold text-[#0077B6]">
                    {(Number(rekapForm.jmlKk) || 0) + (Number(rekapForm.jmlAnggota) || 0)}
                  </div>
                </div>
              </div>
              <div>
                <label className="mb-1 block font-semibold text-[#0F172A]">Keterangan (33)</label>
                <input
                  type="text"
                  value={rekapForm.ket}
                  onChange={(e) => setRekapForm({ ...rekapForm, ket: e.target.value })}
                  className="w-full rounded-lg border border-[#CBD5E1] px-2.5 py-2 text-xs focus:border-[#0077B6] focus:outline-none"
                />
              </div>
              <div className="flex justify-end gap-2 border-t border-[#E2E8F0] pt-4">
                <button
                  type="button"
                  onClick={() => setRekapModalOpen(false)}
                  className="min-h-[38px] rounded-lg border border-[#CBD5E1] px-4 font-semibold text-[#475569] hover:bg-[#F8FAFC]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="min-h-[38px] rounded-lg bg-[#0077B6] px-5 font-semibold text-white hover:bg-[#006399]"
                >
                  Simpan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Add / Edit Buku Penduduk Sementara */}
      {sementaraModalOpen && (
        <div
          className="fixed inset-0 z-[300] flex items-center justify-center bg-[#0F172A]/55 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          onClick={() => setSementaraModalOpen(false)}
        >
          <div
            className="w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-xl border border-[#E2E8F0] bg-white shadow-[0_12px_32px_rgba(0,0,0,0.12)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[#E2E8F0] bg-[#F0F7FF] px-5 py-3.5">
              <h4 className="font-display text-sm font-bold text-[#0F172A]">
                {editingSementaraId ? 'Ubah' : 'Tambah'} Data Buku Penduduk Sementara
              </h4>
              <button
                type="button"
                onClick={() => setSementaraModalOpen(false)}
                className="rounded-lg p-1 text-[#475569] hover:bg-[#E0EFFF]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSaveSementara} className="p-5 space-y-3 text-xs">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 rounded-lg border border-[#E2E8F0] bg-[#FAFCFF] p-3.5">
                <div className="sm:col-span-2">
                  <label className="mb-1 block font-semibold text-[#0F172A]">
                    Nama Lengkap <span className="text-[#DC2626]">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={sementaraForm.nama}
                    onChange={(e) => setSementaraForm({ ...sementaraForm, nama: e.target.value })}
                    className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs focus:border-[#0077B6] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-[#0F172A]">Jenis Kelamin</label>
                  <select
                    value={sementaraForm.jk}
                    onChange={(e) =>
                      setSementaraForm({
                        ...sementaraForm,
                        jk: e.target.value as 'Laki-laki' | 'Perempuan',
                      })
                    }
                    className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs focus:border-[#0077B6] focus:outline-none"
                  >
                    <option value="Laki-laki">Laki-laki</option>
                    <option value="Perempuan">Perempuan</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-[#0F172A]">No. Identitas / KTP</label>
                  <input
                    type="text"
                    value={sementaraForm.noIdentitas}
                    onChange={(e) =>
                      setSementaraForm({ ...sementaraForm, noIdentitas: e.target.value })
                    }
                    className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 font-mono text-xs focus:border-[#0077B6] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-[#0F172A]">Tempat Lahir</label>
                  <input
                    type="text"
                    value={sementaraForm.tempatLahir}
                    onChange={(e) =>
                      setSementaraForm({ ...sementaraForm, tempatLahir: e.target.value })
                    }
                    className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs focus:border-[#0077B6] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-[#0F172A]">Tanggal Lahir</label>
                  <input
                    type="date"
                    value={sementaraForm.tanggalLahir}
                    onChange={(e) =>
                      setSementaraForm({ ...sementaraForm, tanggalLahir: e.target.value })
                    }
                    className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 font-mono text-xs focus:border-[#0077B6] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-[#0F172A]">Pekerjaan</label>
                  <input
                    type="text"
                    value={sementaraForm.pekerjaan}
                    onChange={(e) =>
                      setSementaraForm({ ...sementaraForm, pekerjaan: e.target.value })
                    }
                    className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs focus:border-[#0077B6] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-[#0F172A]">Datang Dari</label>
                  <input
                    type="text"
                    value={sementaraForm.datangDari}
                    onChange={(e) =>
                      setSementaraForm({ ...sementaraForm, datangDari: e.target.value })
                    }
                    className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs focus:border-[#0077B6] focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block font-semibold text-[#0F172A]">Maksud &amp; Tujuan</label>
                  <input
                    type="text"
                    value={sementaraForm.maksudTujuan}
                    onChange={(e) =>
                      setSementaraForm({ ...sementaraForm, maksudTujuan: e.target.value })
                    }
                    className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs focus:border-[#0077B6] focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block font-semibold text-[#0F172A]">
                    Nama &amp; Alamat yang Didatangi
                  </label>
                  <input
                    type="text"
                    value={sementaraForm.namaAlamatDidatangi}
                    onChange={(e) =>
                      setSementaraForm({ ...sementaraForm, namaAlamatDidatangi: e.target.value })
                    }
                    className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs focus:border-[#0077B6] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-[#0F172A]">Datang Tanggal</label>
                  <input
                    type="date"
                    value={sementaraForm.tglDatang}
                    onChange={(e) =>
                      setSementaraForm({ ...sementaraForm, tglDatang: e.target.value })
                    }
                    className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 font-mono text-xs focus:border-[#0077B6] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-[#0F172A]">Pergi Tanggal</label>
                  <input
                    type="date"
                    value={sementaraForm.tglPergi}
                    onChange={(e) =>
                      setSementaraForm({ ...sementaraForm, tglPergi: e.target.value })
                    }
                    className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 font-mono text-xs focus:border-[#0077B6] focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block font-semibold text-[#0F172A]">Ket</label>
                  <textarea
                    rows={2}
                    value={sementaraForm.ket}
                    onChange={(e) => setSementaraForm({ ...sementaraForm, ket: e.target.value })}
                    className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs focus:border-[#0077B6] focus:outline-none"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 border-t border-[#E2E8F0] pt-4">
                <button
                  type="button"
                  onClick={() => setSementaraModalOpen(false)}
                  className="min-h-[38px] rounded-lg border border-[#CBD5E1] px-4 font-semibold text-[#475569] hover:bg-[#F8FAFC]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="min-h-[38px] rounded-lg bg-[#0077B6] px-5 font-semibold text-white hover:bg-[#006399]"
                >
                  Simpan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Add / Edit Sinkronisasi Laporan Penduduk */}
      {syncModalOpen && (
        <div
          className="fixed inset-0 z-[300] flex items-center justify-center bg-[#0F172A]/55 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          onClick={() => setSyncModalOpen(false)}
        >
          <div
            className="w-full max-w-lg overflow-hidden rounded-xl border border-[#E2E8F0] bg-white shadow-[0_12px_32px_rgba(0,0,0,0.12)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#E2E8F0] bg-[#F0F7FF] px-5 py-3.5">
              <h4 className="font-display text-sm font-bold text-[#0F172A]">
                {editingSyncId ? 'Ubah' : 'Tambah'} Laporan Penduduk
              </h4>
              <button
                type="button"
                onClick={() => setSyncModalOpen(false)}
                className="rounded-lg p-1 text-[#475569] hover:bg-[#E0EFFF]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSaveSync} className="p-5 space-y-3 text-xs">
              <div>
                <label className="mb-1 block font-semibold text-[#0F172A]">
                  Judul Laporan <span className="text-[#DC2626]">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={syncForm.judul}
                  onChange={(e) => setSyncForm({ ...syncForm, judul: e.target.value })}
                  placeholder="Contoh: Laporan Penduduk Bulan Februari 2026"
                  className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs focus:border-[#0077B6] focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-semibold text-[#0F172A]">Bulan</label>
                  <select
                    value={syncForm.bulan}
                    onChange={(e) => setSyncForm({ ...syncForm, bulan: e.target.value })}
                    className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs focus:border-[#0077B6] focus:outline-none"
                  >
                    {BULAN_NAMA_OPTIONS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-[#0F172A]">Tahun</label>
                  <input
                    type="text"
                    value={syncForm.tahun}
                    onChange={(e) => setSyncForm({ ...syncForm, tahun: e.target.value })}
                    placeholder="2026"
                    className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 font-mono text-xs focus:border-[#0077B6] focus:outline-none"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-semibold text-[#0F172A]">Tanggal Upload</label>
                  <input
                    type="date"
                    value={syncForm.tanggalUpload}
                    onChange={(e) => setSyncForm({ ...syncForm, tanggalUpload: e.target.value })}
                    className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 font-mono text-xs focus:border-[#0077B6] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-[#0F172A]">
                    Tanggal Kirim (Opsional)
                  </label>
                  <input
                    type="date"
                    value={syncForm.tanggalKirim}
                    onChange={(e) => setSyncForm({ ...syncForm, tanggalKirim: e.target.value })}
                    className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 font-mono text-xs focus:border-[#0077B6] focus:outline-none"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 border-t border-[#E2E8F0] pt-4">
                <button
                  type="button"
                  onClick={() => setSyncModalOpen(false)}
                  className="min-h-[38px] rounded-lg border border-[#CBD5E1] px-4 font-semibold text-[#475569] hover:bg-[#F8FAFC]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="min-h-[38px] rounded-lg bg-[#0077B6] px-5 font-semibold text-white hover:bg-[#006399]"
                >
                  Simpan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
