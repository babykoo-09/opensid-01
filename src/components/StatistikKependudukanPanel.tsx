import { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpDown,
  BarChart3,
  Download,
  Minus,
  PieChart,
  Plus,
  Printer,
  RefreshCw,
  X,
} from 'lucide-react';
import { usePortal } from '../context/PortalContext';
import { ModuleSummaryCards } from './ModuleSummaryCards';
import { downloadExcelTemplate, printReportTemplate } from '../utils/exportTemplate';
import {
  computeAgeOnYear,
  extractYear,
  formatCleanVillageLabel,
  useLivePopulationData,
  type UnifiedResident,
} from '../utils/livePopulationData';
import {
  normalizeWilayahName,
  POPULATION_UPDATED_EVENT,
  usePendudukSummary,
  WILAYAH_UPDATED_EVENT,
} from '../utils/populationRepository';
import { useWilayahRepository } from '../utils/wilayahRepository';

const STORAGE_RENTAN_WARGA = 'opensid_laporan_rentan_warga_v1';
const STORAGE_KESEHATAN_PEMANTAUAN = 'opensid_kesehatan_pemantauan_v1';
const STORAGE_KESEHATAN_VAKSIN = 'opensid_kesehatan_vaksin_v1';

interface EnrichedResident extends UnifiedResident {
  disabilitas?: string | null;
  penyakitMenahun?: string | null;
  statusKehamilan?: string | null;
  statusCovid?: string | null;
}

interface StatCategoryDef {
  id: string;
  label: string;
  titleSuffix: string;
  buckets?: string[];
  classify: (r: EnrichedResident, refYear: string) => string | null;
}

const CHART_COLORS = [
  '#3c8dbc',
  '#00a65a',
  '#f39c12',
  '#dd4b39',
  '#605ca8',
  '#00c0ef',
  '#d81b60',
  '#39cccc',
  '#001f3f',
  '#ff851b',
  '#3d9970',
  '#8e44ad',
];

function normUpper(s: string | undefined): string {
  return (s ?? '').trim().toUpperCase();
}

function classifyPendidikan(raw: string): string | null {
  const s = normUpper(raw);
  if (!s) return null;
  if (s.includes('TIDAK/BELUM SEKOLAH') || s.includes('TIDAK SEKOLAH')) return 'TIDAK/BELUM SEKOLAH';
  if (s.includes('BELUM TAMAT SD')) return 'BELUM TAMAT SD/SEDERAJAT';
  if (s.includes('TAMAT SD') || s === 'SD/SEDERAJAT') return 'TAMAT SD/SEDERAJAT';
  if (s.includes('SLTP') || s.includes('SMP')) return 'SLTP/SEDERAJAT';
  if (s.includes('SLTA') || s.includes('SMA') || s.includes('SMK')) return 'SLTA/SEDERAJAT';
  if (s.includes('DIPLOMA I/II')) return 'DIPLOMA I/II';
  if (s.includes('DIPLOMA III') || s.includes('AKADEMI') || s.includes('S. MUDA')) return 'AKADEMI/DIPLOMA III/S. MUDA';
  if (s.includes('DIPLOMA IV') || s.includes('STRATA I') || s.includes('S1') || s.includes('S-1')) return 'DIPLOMA IV/STRATA I';
  if (s.includes('STRATA II') || s.includes('S2')) return 'STRATA II';
  if (s.includes('STRATA III') || s.includes('S3')) return 'STRATA III';
  return s;
}

function classifyStatusKawin(raw: string): string | null {
  const s = normUpper(raw);
  if (!s) return null;
  if (s.includes('BELUM KAWIN')) return 'BELUM KAWIN';
  if (s.includes('CERAI HIDUP')) return 'CERAI HIDUP';
  if (s.includes('CERAI MATI')) return 'CERAI MATI';
  if (s.includes('KAWIN')) return 'KAWIN';
  return s;
}

function classifyAgama(raw: string): string | null {
  const s = normUpper(raw);
  if (!s) return null;
  if (s.includes('ISLAM')) return 'ISLAM';
  if (s.includes('KRISTEN') || s.includes('PROTESTAN')) return 'KRISTEN';
  if (s.includes('KATOLIK') || s.includes('KATHOLIK')) return 'KATHOLIK';
  if (s.includes('HINDU')) return 'HINDU';
  if (s.includes('BUDHA') || s.includes('BUDDHA')) return 'BUDDHA';
  if (s.includes('KONGHU') || s.includes('KHONGHU')) return 'KHONGHUCU';
  return s;
}

function classifyHubungan(raw: string): string | null {
  const s = normUpper(raw);
  if (!s) return null;
  if (s.includes('KEPALA KELUARGA')) return 'KEPALA KELUARGA';
  if (s.includes('SUAMI')) return 'SUAMI';
  if (s.includes('ISTRI')) return 'ISTRI';
  if (s.includes('ANAK')) return 'ANAK';
  if (s.includes('ORANG TUA')) return 'ORANG TUA';
  if (s.includes('MERTUA')) return 'MERTUA';
  return 'FAMILI LAIN';
}

function classifyWargaNegara(raw: string): string | null {
  const s = normUpper(raw);
  if (!s) return null;
  if (s.includes('DUA')) return 'DUA KEWARGANEGARAAN';
  if (s.includes('WNA')) return 'WNA';
  return 'WNI';
}

function classifyGolDarah(raw: string): string | null {
  const s = normUpper(raw).replace(/[+-]/g, '');
  if (!s) return null;
  if (s === 'A' || s === 'B' || s === 'AB' || s === 'O') return s;
  if (s.includes('TIDAK TAHU')) return 'TIDAK TAHU';
  return s;
}

const STAT_CATEGORIES: StatCategoryDef[] = [
  {
    id: 'rentang-umur',
    label: 'Rentang Umur',
    titleSuffix: 'Rentang Umur',
    buckets: [
      '0 - 5 TAHUN',
      '6 - 11 TAHUN',
      '12 - 16 TAHUN',
      '17 - 25 TAHUN',
      '26 - 35 TAHUN',
      '36 - 45 TAHUN',
      '46 - 55 TAHUN',
      '56 - 65 TAHUN',
      'DI ATAS 65 TAHUN',
    ],
    classify: (r, refYear) => {
      const age = computeAgeOnYear(r.tanggalLahir, refYear);
      if (age < 0) return null;
      if (age <= 5) return '0 - 5 TAHUN';
      if (age <= 11) return '6 - 11 TAHUN';
      if (age <= 16) return '12 - 16 TAHUN';
      if (age <= 25) return '17 - 25 TAHUN';
      if (age <= 35) return '26 - 35 TAHUN';
      if (age <= 45) return '36 - 45 TAHUN';
      if (age <= 55) return '46 - 55 TAHUN';
      if (age <= 65) return '56 - 65 TAHUN';
      return 'DI ATAS 65 TAHUN';
    },
  },
  {
    id: 'kategori-umur',
    label: 'Kategori Umur',
    titleSuffix: 'Kategori Umur',
    buckets: [
      'BALITA (0 - 5 TH)',
      'ANAK-ANAK (6 - 11 TH)',
      'REMAJA AWAL (12 - 16 TH)',
      'REMAJA AKHIR (17 - 25 TH)',
      'DEWASA (26 - 45 TH)',
      'PRALANSIA (46 - 59 TH)',
      'LANSIA (60+ TH)',
    ],
    classify: (r, refYear) => {
      const age = computeAgeOnYear(r.tanggalLahir, refYear);
      if (age < 0) return null;
      if (age <= 5) return 'BALITA (0 - 5 TH)';
      if (age <= 11) return 'ANAK-ANAK (6 - 11 TH)';
      if (age <= 16) return 'REMAJA AWAL (12 - 16 TH)';
      if (age <= 25) return 'REMAJA AKHIR (17 - 25 TH)';
      if (age <= 45) return 'DEWASA (26 - 45 TH)';
      if (age <= 59) return 'PRALANSIA (46 - 59 TH)';
      return 'LANSIA (60+ TH)';
    },
  },
  {
    id: 'pendidikan-kk',
    label: 'Pendidikan Dalam KK',
    titleSuffix: 'Pendidikan Dalam KK yang Dicatat dalam Kartu Keluarga',
    buckets: [
      'TIDAK/BELUM SEKOLAH',
      'BELUM TAMAT SD/SEDERAJAT',
      'TAMAT SD/SEDERAJAT',
      'SLTP/SEDERAJAT',
      'SLTA/SEDERAJAT',
      'DIPLOMA I/II',
      'AKADEMI/DIPLOMA III/S. MUDA',
      'DIPLOMA IV/STRATA I',
      'STRATA II',
      'STRATA III',
    ],
    classify: (r) => classifyPendidikan(r.pendidikan),
  },
  {
    id: 'pendidikan-tempuh',
    label: 'Pendidikan Sedang Ditempuh',
    titleSuffix: 'Pendidikan Sedang Ditempuh',
    buckets: [
      'BELUM MASUK TK/KELOMPOK BERMAIN',
      'SEDANG SD/SEDERAJAT',
      'SEDANG SLTP/SEDERAJAT',
      'SEDANG SLTA/SEDERAJAT',
      'SEDANG S-1/SEDERAJAT',
      'TIDAK SEDANG SEKOLAH',
    ],
    classify: (r, refYear) => {
      const age = computeAgeOnYear(r.tanggalLahir, refYear);
      if (age < 0) return null;
      if (r.pekerjaan.includes('PELAJAR') || r.pekerjaan.includes('MAHASISWA')) {
        if (age <= 12) return 'SEDANG SD/SEDERAJAT';
        if (age <= 15) return 'SEDANG SLTP/SEDERAJAT';
        if (age <= 18) return 'SEDANG SLTA/SEDERAJAT';
        return 'SEDANG S-1/SEDERAJAT';
      }
      if (age <= 5) return 'BELUM MASUK TK/KELOMPOK BERMAIN';
      return 'TIDAK SEDANG SEKOLAH';
    },
  },
  {
    id: 'pekerjaan',
    label: 'Pekerjaan',
    titleSuffix: 'Pekerjaan',
    classify: (r) => normUpper(r.pekerjaan) || null,
  },
  {
    id: 'status-kawin',
    label: 'Status Perkawinan',
    titleSuffix: 'Status Perkawinan',
    buckets: ['BELUM KAWIN', 'KAWIN', 'CERAI HIDUP', 'CERAI MATI'],
    classify: (r) => classifyStatusKawin(r.statusKawin),
  },
  {
    id: 'agama',
    label: 'Agama',
    titleSuffix: 'Agama',
    buckets: ['ISLAM', 'KRISTEN', 'KATHOLIK', 'HINDU', 'BUDDHA', 'KHONGHUCU'],
    classify: (r) => classifyAgama(r.agama),
  },
  {
    id: 'jenis-kelamin',
    label: 'Jenis Kelamin',
    titleSuffix: 'Jenis Kelamin',
    buckets: ['LAKI-LAKI', 'PEREMPUAN'],
    classify: (r) => (r.jk === 'P' ? 'PEREMPUAN' : 'LAKI-LAKI'),
  },
  {
    id: 'hubungan-kk',
    label: 'Hubungan Dalam KK',
    titleSuffix: 'Hubungan Dalam KK',
    buckets: ['KEPALA KELUARGA', 'SUAMI', 'ISTRI', 'ANAK', 'ORANG TUA', 'MERTUA', 'FAMILI LAIN'],
    classify: (r) => classifyHubungan(r.hubunganKk),
  },
  {
    id: 'warga-negara',
    label: 'Warga Negara',
    titleSuffix: 'Warga Negara',
    buckets: ['WNI', 'WNA', 'DUA KEWARGANEGARAAN'],
    classify: (r) => classifyWargaNegara(r.kewarganegaraan),
  },
  {
    id: 'status-penduduk',
    label: 'Status Penduduk',
    titleSuffix: 'Status Penduduk',
    buckets: ['TETAP', 'TIDAK TETAP'],
    classify: () => 'TETAP',
  },
  {
    id: 'golongan-darah',
    label: 'Golongan Darah',
    titleSuffix: 'Golongan Darah',
    buckets: ['A', 'B', 'AB', 'O', 'TIDAK TAHU'],
    classify: (r) => classifyGolDarah(r.golDarah),
  },
  {
    id: 'disabilitas',
    label: 'Penyandang Disabilitas',
    titleSuffix: 'Penyandang Disabilitas',
    buckets: ['CACAT FISIK', 'CACAT NETRA/BUTA', 'CACAT RUNGU/WICARA', 'CACAT MENTAL/JIWA', 'TIDAK CACAT'],
    classify: (r) => r.disabilitas || null,
  },
  {
    id: 'penyakit-menahun',
    label: 'Penyakit Menahun',
    titleSuffix: 'Sakit Menahun',
    buckets: ['JANTUNG', 'DIABETES', 'ASMA', 'HIPERTENSI', 'TIDAK SAKIT'],
    classify: (r) => r.penyakitMenahun || null,
  },
  {
    id: 'akseptor-kb',
    label: 'Akseptor KB',
    titleSuffix: 'Akseptor KB',
    buckets: ['PIL', 'SUNTIK', 'IUD', 'IMPLANT', 'LAINNYA'],
    classify: () => null,
  },
  {
    id: 'akta-kelahiran',
    label: 'Akta Kelahiran',
    titleSuffix: 'Kepemilikan Akta Kelahiran',
    buckets: ['MEMILIKI AKTA', 'BELUM MEMILIKI AKTA'],
    classify: () => null,
  },
  {
    id: 'kepemilikan-ktp',
    label: 'Kepemilikan KTP',
    titleSuffix: 'Kepemilikan KTP',
    buckets: ['WAJIB KTP - SUDAH REKAM', 'WAJIB KTP - BELUM REKAM', 'BELUM WAJIB KTP'],
    classify: (r, refYear) => {
      const age = computeAgeOnYear(r.tanggalLahir, refYear);
      if (age < 0) return null;
      const pernahKawin = classifyStatusKawin(r.statusKawin) !== 'BELUM KAWIN' && Boolean(r.statusKawin);
      if (age >= 17 || pernahKawin) {
        return r.nik.length === 16 ? 'WAJIB KTP - SUDAH REKAM' : 'WAJIB KTP - BELUM REKAM';
      }
      return 'BELUM WAJIB KTP';
    },
  },
  {
    id: 'asuransi-kesehatan',
    label: 'Asuransi Kesehatan',
    titleSuffix: 'Asuransi Kesehatan',
    buckets: ['BPJS PENERIMA BANTUAN IURAN', 'BPJS NON PENERIMA BANTUAN IURAN', 'TIDAK/BELUM PUNYA'],
    classify: () => null,
  },
  {
    id: 'status-covid',
    label: 'Status Covid',
    titleSuffix: 'Status Covid',
    buckets: ['VAKSIN LENGKAP / BOOSTER', 'VAKSIN DOSIS 1 / 2', 'NEGATIF / TIDAK TERPAPAR'],
    classify: (r) => r.statusCovid || null,
  },
  {
    id: 'suku-etnis',
    label: 'Suku / Etnis',
    titleSuffix: 'Suku / Etnis',
    buckets: ['SUNDA', 'JAWA', 'LAINNYA'],
    classify: () => null,
  },
  {
    id: 'marga',
    label: 'Marga',
    titleSuffix: 'Marga',
    buckets: ['LAINNYA'],
    classify: () => null,
  },
  {
    id: 'adat',
    label: 'Adat',
    titleSuffix: 'Adat',
    buckets: ['ADAT SUNDA', 'LAINNYA'],
    classify: () => null,
  },
  {
    id: 'pekerja-migran',
    label: 'Pekerja Migran',
    titleSuffix: 'Pekerja Migran',
    buckets: ['BUKAN PEKERJA MIGRAN', 'PEKERJA MIGRAN AKTIF'],
    classify: () => null,
  },
  {
    id: 'bpjs-ketenagakerjaan',
    label: 'BPJS Ketenagakerjaan',
    titleSuffix: 'BPJS Ketenagakerjaan',
    buckets: ['TERDAFTAR', 'BELUM TERDAFTAR'],
    classify: () => null,
  },
  {
    id: 'status-kepersertaan-asuransi',
    label: 'Status Kepersertaan Asuransi Kesehatan',
    titleSuffix: 'Status Kepersertaan Asuransi Kesehatan',
    buckets: ['AKTIF', 'TIDAK AKTIF'],
    classify: () => null,
  },
  {
    id: 'status-kehamilan',
    label: 'Status Kehamilan',
    titleSuffix: 'Status Kehamilan',
    buckets: ['HAMIL', 'TIDAK HAMIL'],
    classify: (r) => r.statusKehamilan || null,
  },
  {
    id: 'kepemilikan-kia',
    label: 'Kepemilikan KIA',
    titleSuffix: 'Kepemilikan Kartu Identitas Anak (KIA)',
    buckets: ['MEMILIKI KIA', 'BELUM MEMILIKI KIA', 'TIDAK WAJIB KIA'],
    classify: (r, refYear) => {
      const age = computeAgeOnYear(r.tanggalLahir, refYear);
      if (age < 0) return null;
      return age < 17 ? 'BELUM MEMILIKI KIA' : 'TIDAK WAJIB KIA';
    },
  },
  {
    id: 'kepemilikan-akta-kematian',
    label: 'Kepemilikan Akta Kematian',
    titleSuffix: 'Kepemilikan Akta Kematian',
    buckets: ['MEMILIKI AKTA KEMATIAN', 'BELUM MEMILIKI AKTA KEMATIAN'],
    classify: () => null,
  },
];

function fmtPct(value: number, total: number): string {
  if (total <= 0) return '0,00%';
  return `${((value / total) * 100).toFixed(2).replace('.', ',')}%`;
}

type SortKey = 'label' | 'total' | 'l' | 'p';

interface StatBucketComputed {
  label: string;
  l: number;
  p: number;
  total: number;
  members: EnrichedResident[];
}

function classifyDisabilitasText(text: string): string {
  const s = normUpper(text);
  if (s.includes('NETRA') || s.includes('BUTA')) return 'CACAT NETRA/BUTA';
  if (s.includes('RUNGU') || s.includes('WICARA') || s.includes('TULI')) return 'CACAT RUNGU/WICARA';
  if (s.includes('MENTAL') || s.includes('JIWA') || s.includes('DISABILITAS INTELEKTUAL')) return 'CACAT MENTAL/JIWA';
  return 'CACAT FISIK';
}

function classifyPenyakitText(text: string): string {
  const s = normUpper(text);
  if (s.includes('JANTUNG')) return 'JANTUNG';
  if (s.includes('DIABETES') || s.includes('GULA')) return 'DIABETES';
  if (s.includes('ASMA') || s.includes('SESAK')) return 'ASMA';
  if (s.includes('HIPERTENSI') || s.includes('DARAH TINGGI')) return 'HIPERTENSI';
  return s ? s.split(/[—\-/,]/)[0].trim().slice(0, 28) || 'LAINNYA' : 'TIDAK SAKIT';
}

function readJsonArray<T>(key: string): T[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

interface StatistikKependudukanPanelProps {
  onNotify?: (msg: string) => void;
}

export function StatistikKependudukanPanel({ onNotify }: StatistikKependudukanPanelProps) {
  const { state } = usePortal();
  const { records: pendudukRecords, refresh: refreshPenduduk } = usePendudukSummary();
  const { dusunList, refresh: refreshWilayah } = useWilayahRepository();
  const livePop = useLivePopulationData();
  const [enrichTick, setEnrichTick] = useState(0);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [activeId, setActiveId] = useState('jenis-kelamin');
  const [selectedDusun, setSelectedDusun] = useState('all');
  const [selectedYear, setSelectedYear] = useState('all');
  const [sortKey, setSortKey] = useState<SortKey | null>(null);
  const [sortAsc, setSortAsc] = useState(true);
  const [chartMode, setChartMode] = useState<'none' | 'bar' | 'pie'>('none');
  const [selectedDetail, setSelectedDetail] = useState<{
    label: string;
    scope: string;
    members: EnrichedResident[];
  } | null>(null);

  useEffect(() => {
    const onUpdate = () => setEnrichTick((t) => t + 1);
    const onStorage = (e: StorageEvent) => {
      if (
        !e.key ||
        e.key === STORAGE_RENTAN_WARGA ||
        e.key === STORAGE_KESEHATAN_PEMANTAUAN ||
        e.key === STORAGE_KESEHATAN_VAKSIN
      ) {
        setEnrichTick((t) => t + 1);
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

  // Build authoritative resident list strictly from canonical `penduduk`,
  // enriched by NIK (fallback name) from secondary modules WITHOUT adding phantom rows.
  const residents: EnrichedResident[] = useMemo(() => {
    void enrichTick;
    const secondaryByNik = new Map<string, UnifiedResident>();
    const secondaryByName = new Map<string, UnifiedResident>();
    for (const lr of livePop.residents) {
      const nik = (lr.nik || '').replace(/\D/g, '');
      if (nik) secondaryByNik.set(nik, lr);
      const nameKey = (lr.nama || '').trim().toLowerCase();
      if (nameKey) secondaryByName.set(nameKey, lr);
    }

    const rentanList = readJsonArray<{
      nik?: string;
      nama?: string;
      kategori?: string;
      keterangan?: string;
    }>(STORAGE_RENTAN_WARGA);
    const pemantauanList = readJsonArray<{
      nik?: string;
      nama?: string;
      kategori?: string;
      diagnosis?: string;
    }>(STORAGE_KESEHATAN_PEMANTAUAN);
    const vaksinList = readJsonArray<{
      nik?: string;
      nama?: string;
      kategori?: string;
      dosis?: string;
    }>(STORAGE_KESEHATAN_VAKSIN);

    const disabilitasMap = new Map<string, string>();
    const penyakitMap = new Map<string, string>();
    const hamilMap = new Map<string, string>();
    const covidMap = new Map<string, string>();

    const keyPair = (nik?: string, nama?: string) => ({
      nikKey: (nik || '').replace(/\D/g, ''),
      nameKey: (nama || '').trim().toLowerCase(),
    });
    const putMap = (map: Map<string, string>, nik: string | undefined, nama: string | undefined, val: string) => {
      const { nikKey, nameKey } = keyPair(nik, nama);
      if (nikKey) map.set(`nik:${nikKey}`, val);
      if (nameKey) map.set(`name:${nameKey}`, val);
    };
    const getMap = (map: Map<string, string>, nik: string, nama: string): string | null => {
      const { nikKey, nameKey } = keyPair(nik, nama);
      return (nikKey ? map.get(`nik:${nikKey}`) : undefined) ?? (nameKey ? map.get(`name:${nameKey}`) : undefined) ?? null;
    };

    for (const w of rentanList) {
      const kat = (w.kategori || '').toLowerCase();
      if (kat.includes('disabilitas')) {
        putMap(disabilitasMap, w.nik, w.nama, classifyDisabilitasText(w.keterangan || ''));
      } else if (kat.includes('sakit menahun')) {
        putMap(penyakitMap, w.nik, w.nama, classifyPenyakitText(w.keterangan || ''));
      } else if (kat.includes('ibu hamil')) {
        putMap(hamilMap, w.nik, w.nama, 'HAMIL');
      }
    }

    for (const pm of pemantauanList) {
      const kat = (pm.kategori || '').toLowerCase();
      if (kat.includes('ibu hamil')) {
        putMap(hamilMap, pm.nik, pm.nama, 'HAMIL');
      } else if (kat.includes('penyakit')) {
        putMap(penyakitMap, pm.nik, pm.nama, classifyPenyakitText(pm.diagnosis || pm.kategori || ''));
      }
    }

    for (const vx of vaksinList) {
      const kat = (vx.kategori || '').toUpperCase();
      if (kat.includes('COVID')) {
        const dos = (vx.dosis || '').toUpperCase();
        const label =
          dos.includes('BOOSTER') || dos.includes('LENGKAP')
            ? 'VAKSIN LENGKAP / BOOSTER'
            : 'VAKSIN DOSIS 1 / 2';
        putMap(covidMap, vx.nik, vx.nama, label);
      }
    }

    return pendudukRecords.map((p) => {
      const nikKey = (p.nik || '').replace(/\D/g, '');
      const nameKey = (p.nama || '').trim().toLowerCase();
      const extra =
        (nikKey ? secondaryByNik.get(nikKey) : undefined) ??
        (nameKey ? secondaryByName.get(nameKey) : undefined);

      return {
        id: p.id,
        nik: p.nik || extra?.nik || '',
        noKk: p.noKk || extra?.noKk || '',
        nama: p.nama || extra?.nama || '-',
        jk: p.jk === 'P' ? 'P' : 'L',
        tanggalLahir: p.tanggalLahir || extra?.tanggalLahir || '',
        alamat: p.alamat || extra?.alamat || '',
        dusun: p.dusun || extra?.dusun || '',
        rw: p.rw || extra?.rw || '',
        rt: p.rt || extra?.rt || '',
        pendidikan: p.pendidikanKk || extra?.pendidikan || '',
        pekerjaan: p.pekerjaan || extra?.pekerjaan || '',
        statusKawin: p.statusKawin || extra?.statusKawin || '',
        agama: extra?.agama || '',
        hubunganKk: extra?.hubunganKk || '',
        kewarganegaraan: extra?.kewarganegaraan || '',
        golDarah: extra?.golDarah || '',
        tglPeristiwa: p.tglPeristiwa || extra?.tglPeristiwa || '',
        tglTerdaftar: p.tglTerdaftar || extra?.tglTerdaftar || '',
        source: 'penduduk',
        disabilitas: getMap(disabilitasMap, p.nik, p.nama),
        penyakitMenahun: getMap(penyakitMap, p.nik, p.nama),
        statusKehamilan: getMap(hamilMap, p.nik, p.nama),
        statusCovid: getMap(covidMap, p.nik, p.nama),
      };
    });
  }, [pendudukRecords, livePop.residents, enrichTick]);

  // Unified Dusun list from master Wilayah + any non-empty dusun present on penduduk
  const dusunOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const d of dusunList) {
      const clean = d.nama.trim();
      if (clean) map.set(normalizeWilayahName(clean), clean);
    }
    for (const r of residents) {
      const clean = (r.dusun || '').trim();
      if (clean) {
        const key = normalizeWilayahName(clean);
        if (!map.has(key)) map.set(key, clean);
      }
    }
    return Array.from(map.values()).sort((a, b) => a.localeCompare(b, 'id'));
  }, [dusunList, residents]);

  const yearOptions = useMemo(() => {
    const set = new Set<string>(livePop.yearOptions);
    for (const r of residents) {
      const y = extractYear(r.tglTerdaftar || r.tglPeristiwa);
      if (y) set.add(y);
    }
    set.add(String(new Date().getFullYear()));
    return Array.from(set).sort((a, b) => Number(b) - Number(a));
  }, [livePop.yearOptions, residents]);

  const refresh = () => {
    refreshPenduduk();
    refreshWilayah();
    livePop.refresh();
    setEnrichTick((t) => t + 1);
  };

  const villageLabel = formatCleanVillageLabel(state.identity.namaDesa);
  const displayYear = selectedYear === 'all' ? String(new Date().getFullYear()) : selectedYear;

  const activeCategory = useMemo(
    () => STAT_CATEGORIES.find((c) => c.id === activeId) ?? STAT_CATEGORIES[0],
    [activeId]
  );

  // Filter canonical residents by Tahun and Dusun (normalized)
  const scopedResidents = useMemo(() => {
    const targetDusun = selectedDusun !== 'all' ? normalizeWilayahName(selectedDusun) : '';
    return residents.filter((r) => {
      if (targetDusun && normalizeWilayahName(r.dusun) !== targetDusun) return false;
      if (selectedYear !== 'all') {
        const y = extractYear(r.tglTerdaftar || r.tglPeristiwa);
        if (y && Number(y) > Number(selectedYear)) return false;
      }
      return true;
    });
  }, [residents, selectedDusun, selectedYear]);

  // Aggregate live rows + belum mengisi
  const { scaledRows, belumL, belumP, belumMembers } = useMemo(() => {
    const map = new Map<string, StatBucketComputed>();
    if (activeCategory.buckets) {
      for (const b of activeCategory.buckets) {
        map.set(b, { label: b, l: 0, p: 0, total: 0, members: [] });
      }
    }

    const unassigned: EnrichedResident[] = [];
    let uL = 0;
    let uP = 0;

    for (const r of scopedResidents) {
      const bucket = activeCategory.classify(r, selectedYear);
      if (!bucket) {
        unassigned.push(r);
        if (r.jk === 'P') uP += 1;
        else uL += 1;
        continue;
      }
      let entry = map.get(bucket);
      if (!entry) {
        entry = { label: bucket, l: 0, p: 0, total: 0, members: [] };
        map.set(bucket, entry);
      }
      if (r.jk === 'P') entry.p += 1;
      else entry.l += 1;
      entry.total += 1;
      entry.members.push(r);
    }

    let rows = Array.from(map.values());
    if (sortKey) {
      rows = [...rows].sort((a, b) => {
        if (sortKey === 'label') {
          return sortAsc ? a.label.localeCompare(b.label) : b.label.localeCompare(a.label);
        }
        return sortAsc ? a[sortKey] - b[sortKey] : b[sortKey] - a[sortKey];
      });
    }

    return {
      scaledRows: rows,
      belumL: uL,
      belumP: uP,
      belumMembers: unassigned,
    };
  }, [scopedResidents, activeCategory, selectedYear, sortKey, sortAsc]);

  const jumlahL = useMemo(() => scaledRows.reduce((s, r) => s + r.l, 0), [scaledRows]);
  const jumlahP = useMemo(() => scaledRows.reduce((s, r) => s + r.p, 0), [scaledRows]);
  const jumlahTotal = jumlahL + jumlahP;
  const belumTotal = belumL + belumP;
  const grandL = jumlahL + belumL;
  const grandP = jumlahP + belumP;
  const grandTotal = grandL + grandP;

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortAsc((v) => !v);
    } else {
      setSortKey(key);
      setSortAsc(key === 'label');
    }
  };

  const scopeSubtitle = `Tahun: ${selectedYear === 'all' ? 'Semua Tahun (s.d. ' + displayYear + ')' : 's.d. ' + selectedYear} | Dusun: ${selectedDusun === 'all' ? 'Semua Dusun' : selectedDusun}`;

  const handleDownloadExcel = () => {
    const rows = scaledRows.map((r, i) => [
      i + 1,
      r.label,
      r.total,
      fmtPct(r.total, grandTotal),
      r.l,
      fmtPct(r.l, grandTotal),
      r.p,
      fmtPct(r.p, grandTotal),
    ]);
    rows.push(['', 'JUMLAH', jumlahTotal, fmtPct(jumlahTotal, grandTotal), jumlahL, fmtPct(jumlahL, grandTotal), jumlahP, fmtPct(jumlahP, grandTotal)]);
    rows.push(['', 'BELUM MENGISI', belumTotal, fmtPct(belumTotal, grandTotal), belumL, fmtPct(belumL, grandTotal), belumP, fmtPct(belumP, grandTotal)]);

    downloadExcelTemplate({
      filename: `statistik-${activeCategory.id}-${displayYear}`,
      sheetName: activeCategory.label,
      title: `Statistik Kependudukan — ${activeCategory.label}`,
      subtitle: scopeSubtitle,
      identity: state.identity,
      headers: ['NO', 'JENIS KELOMPOK', 'JUMLAH TOTAL', 'JUMLAH PERSEN', 'LAKI-LAKI TOTAL', 'LAKI-LAKI PERSEN', 'PEREMPUAN TOTAL', 'PEREMPUAN PERSEN'],
      rows,
      summaryRow: ['', 'TOTAL', grandTotal, fmtPct(grandTotal, grandTotal), grandL, fmtPct(grandL, grandTotal), grandP, fmtPct(grandP, grandTotal)],
    });
    onNotify?.(`Berkas Excel (.xlsx) statistik ${activeCategory.label} berhasil diunduh.`);
  };

  const handlePrint = () => {
    const bodyRows = scaledRows.map((r, i) => [
      i + 1,
      r.label,
      r.total,
      fmtPct(r.total, grandTotal),
      r.l,
      fmtPct(r.l, grandTotal),
      r.p,
      fmtPct(r.p, grandTotal),
    ]);
    bodyRows.push(['', 'JUMLAH', jumlahTotal, fmtPct(jumlahTotal, grandTotal), jumlahL, fmtPct(jumlahL, grandTotal), jumlahP, fmtPct(jumlahP, grandTotal)]);
    bodyRows.push(['', 'BELUM MENGISI', belumTotal, fmtPct(belumTotal, grandTotal), belumL, fmtPct(belumL, grandTotal), belumP, fmtPct(belumP, grandTotal)]);

    printReportTemplate({
      title: `Laporan Statistik Kependudukan — ${activeCategory.label}`,
      subtitle: scopeSubtitle,
      identity: state.identity,
      officials: state.officials,
      orientation: 'portrait',
      summaryCards: [
        { label: 'Total Penduduk', value: `${grandTotal} jiwa` },
        { label: 'Laki-laki', value: `${grandL} (${fmtPct(grandL, grandTotal)})` },
        { label: 'Perempuan', value: `${grandP} (${fmtPct(grandP, grandTotal)})` },
      ],
      columns: [
        { label: 'No', align: 'center', width: '6%', mono: true },
        { label: 'Jenis Kelompok', width: '34%' },
        { label: 'Jumlah', align: 'right', width: '10%', mono: true },
        { label: '% Total', align: 'right', width: '10%', mono: true },
        { label: 'L', align: 'right', width: '10%', mono: true },
        { label: '% L', align: 'right', width: '10%', mono: true },
        { label: 'P', align: 'right', width: '10%', mono: true },
        { label: '% P', align: 'right', width: '10%', mono: true },
      ],
      rows: bodyRows,
      footerRow: ['', 'TOTAL KESELURUHAN', grandTotal, fmtPct(grandTotal, grandTotal), grandL, fmtPct(grandL, grandTotal), grandP, fmtPct(grandP, grandTotal)],
    });
  };

  // Pie SVG slices
  const pieSlices = useMemo(() => {
    const items = scaledRows.filter((r) => r.total > 0).map((r) => ({ label: r.label, total: r.total }));
    if (belumTotal > 0) {
      items.push({ label: 'BELUM MENGISI', total: belumTotal });
    }
    const sum = items.reduce((s, x) => s + x.total, 0);
    if (sum === 0) return [];
    let currentAngle = -Math.PI / 2;
    const cx = 110;
    const cy = 110;
    const radius = 92;
    return items.map((item, i) => {
      const sliceAngle = (item.total / sum) * Math.PI * 2;
      const startX = cx + radius * Math.cos(currentAngle);
      const startY = cy + radius * Math.sin(currentAngle);
      const endAngle = currentAngle + sliceAngle;
      const endX = cx + radius * Math.cos(endAngle);
      const endY = cy + radius * Math.sin(endAngle);
      const largeArc = sliceAngle > Math.PI ? 1 : 0;
      const d =
        items.length === 1
          ? `M ${cx} ${cy - radius} A ${radius} ${radius} 0 1 1 ${cx - 0.01} ${cy - radius} Z`
          : `M ${cx} ${cy} L ${startX} ${startY} A ${radius} ${radius} 0 ${largeArc} 1 ${endX} ${endY} Z`;
      currentAngle = endAngle;
      return {
        label: item.label,
        total: item.total,
        pct: fmtPct(item.total, sum),
        color: CHART_COLORS[i % CHART_COLORS.length],
        d,
      };
    });
  }, [scaledRows, belumTotal]);

  const maxBar = Math.max(1, ...scaledRows.map((r) => r.total), belumTotal);
  const openDetail = (label: string, scope: string, members: EnrichedResident[]) => {
    setSelectedDetail({ label, scope, members });
  };

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[260px_minmax(0,1fr)] items-start">
      {/* LEFT SIDEBAR: Statistik Penduduk */}
      <aside className="rounded-sm border border-[#d2d6de] border-t-[3px] border-t-[#3c8dbc] bg-white shadow-xs overflow-hidden">
        <div className="flex items-center justify-between border-b border-[#e5e7eb] px-3.5 py-2.5">
          <h2 className="text-[13.5px] font-medium text-[#333]">Statistik Penduduk</h2>
          <button
            type="button"
            onClick={() => setSidebarOpen((v) => !v)}
            aria-label={sidebarOpen ? 'Tutup daftar kategori' : 'Buka daftar kategori'}
            className="text-[#777] hover:text-[#333]"
          >
            {sidebarOpen ? <Minus className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
          </button>
        </div>
        {sidebarOpen && (
          <ul className="divide-y divide-[#f0f0f0] text-[12px]">
            {STAT_CATEGORIES.map((cat) => {
              const isActive = cat.id === activeId;
              return (
                <li key={cat.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveId(cat.id);
                      setSortKey(null);
                      setChartMode('none');
                    }}
                    className={`w-full px-3.5 py-2.5 text-left transition-colors ${
                      isActive
                        ? 'bg-[#337ab7] font-semibold text-white'
                        : 'text-[#444] hover:bg-[#f4f6f9]'
                    }`}
                  >
                    {cat.label}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </aside>

      {/* RIGHT CONTENT PANEL — sticky so it stays visible while scrolling the statistics sidebar */}
      <div className="space-y-3 lg:sticky lg:top-[72px] lg:max-h-[calc(100dvh-88px)] lg:overflow-y-auto">
        <ModuleSummaryCards
          items={[
            {
              label: 'Total Penduduk',
              value: grandTotal,
              subtitle: `kategori: ${activeCategory.label}`,
              accent: 'green',
            },
            {
              label: 'Laki-laki',
              value: grandL,
              subtitle: `${fmtPct(grandL, grandTotal)} dari total jiwa`,
              accent: 'blue',
              highlight: true,
            },
            {
              label: 'Perempuan',
              value: grandP,
              subtitle: `${fmtPct(grandP, grandTotal)} dari total jiwa`,
              accent: 'purple',
            },
            {
              label: 'Belum Mengisi',
              value: belumTotal,
              subtitle: `${fmtPct(belumTotal, grandTotal)} · ${scaledRows.length} kelompok data`,
              accent: belumTotal > 0 ? 'amber' : 'slate',
            },
          ]}
        />
        <section className="rounded-sm border border-[#d2d6de] border-t-[3px] border-t-[#3c8dbc] bg-white shadow-xs">
        {/* Top Action Buttons */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#f0f0f0] px-4 py-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 rounded-[2px] bg-[#0073b7] px-3 py-1.5 text-[11.5px] font-medium text-white hover:bg-[#005a8f]"
            >
              <Printer className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Cetak Data</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadExcel}
              className="inline-flex items-center gap-1.5 rounded-[2px] bg-[#00a65a] px-3 py-1.5 text-[11.5px] font-medium text-white hover:bg-[#008d4c]"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Unduh Excel (.xlsx)</span>
            </button>
            <button
              type="button"
              onClick={() => setChartMode((m) => (m === 'bar' ? 'none' : 'bar'))}
              className="inline-flex items-center gap-1.5 rounded-[2px] bg-[#f39c12] px-3 py-1.5 text-[11.5px] font-medium text-white hover:bg-[#e08e0b]"
            >
              <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Grafik Data</span>
            </button>
            <button
              type="button"
              onClick={() => setChartMode((m) => (m === 'pie' ? 'none' : 'pie'))}
              className="inline-flex items-center gap-1.5 rounded-[2px] bg-[#00a7d0] px-3 py-1.5 text-[11.5px] font-medium text-white hover:bg-[#0092b6]"
            >
              <PieChart className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Pie Data</span>
            </button>
          </div>
          <button
            type="button"
            onClick={() => {
              refresh();
              onNotify?.('Statistik diperbarui dari data kependudukan terbaru.');
            }}
            className="inline-flex items-center gap-1.5 rounded-[2px] border border-[#d2d6de] bg-white px-2.5 py-1.5 text-[11.5px] font-medium text-[#444] hover:bg-[#f4f6f9]"
            title="Muat ulang dari data terbaru"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Segarkan</span>
          </button>
        </div>

        <div className="p-4 space-y-4">
          {/* Centered Report Title */}
          <h3 className="text-center text-[15px] font-bold text-[#222]">
            Jumlah dan Persentase Penduduk Berdasarkan {activeCategory.titleSuffix} di {villageLabel}, {displayYear}
          </h3>

          {/* Interactive Bar Chart */}
          {chartMode === 'bar' && (
            <div className="rounded-sm border border-[#e5e7eb] bg-[#fcfcfd] p-4 space-y-2.5">
              <div className="flex items-center justify-between border-b border-[#eee] pb-2">
                <span className="text-xs font-bold text-[#333]">Grafik Batang — {activeCategory.label}</span>
                <button type="button" onClick={() => setChartMode('none')} className="text-[#777] hover:text-[#222]">
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="space-y-2">
                {scaledRows.map((r, i) => {
                  const pctWidth = r.total > 0 ? Math.max(2, (r.total / maxBar) * 100) : 0;
                  return (
                    <div key={r.label} className="grid grid-cols-[minmax(120px,190px)_1fr_80px] items-center gap-3 text-[11.5px]">
                      <span className="truncate font-medium text-[#444]">{r.label}</span>
                      <svg viewBox="0 0 100 10" preserveAspectRatio="none" className="h-4 w-full bg-[#e9ecef]">
                        {pctWidth > 0 && (
                          <rect x="0" y="0" width={pctWidth} height="10" fill={CHART_COLORS[i % CHART_COLORS.length]} />
                        )}
                      </svg>
                      <span className="text-right font-mono tabular-nums text-[#333]">
                        {r.total} ({fmtPct(r.total, grandTotal)})
                      </span>
                    </div>
                  );
                })}
                {belumTotal > 0 && (
                  <div className="grid grid-cols-[minmax(120px,190px)_1fr_80px] items-center gap-3 text-[11.5px]">
                    <span className="truncate font-medium text-[#666]">BELUM MENGISI</span>
                    <svg viewBox="0 0 100 10" preserveAspectRatio="none" className="h-4 w-full bg-[#e9ecef]">
                      <rect x="0" y="0" width={Math.max(2, (belumTotal / maxBar) * 100)} height="10" fill="#9ca3af" />
                    </svg>
                    <span className="text-right font-mono tabular-nums text-[#666]">
                      {belumTotal} ({fmtPct(belumTotal, grandTotal)})
                    </span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Interactive Pie Chart */}
          {chartMode === 'pie' && (
            <div className="rounded-sm border border-[#e5e7eb] bg-[#fcfcfd] p-4">
              <div className="flex items-center justify-between border-b border-[#eee] pb-2 mb-3">
                <span className="text-xs font-bold text-[#333]">Diagram Lingkaran (Pie) — {activeCategory.label}</span>
                <button type="button" onClick={() => setChartMode('none')} className="text-[#777] hover:text-[#222]">
                  <X className="h-4 w-4" />
                </button>
              </div>
              {pieSlices.length === 0 ? (
                <p className="py-8 text-center text-xs text-[#777]">Tidak ada data untuk ditampilkan.</p>
              ) : (
                <div className="flex flex-col items-center gap-6 md:flex-row md:justify-center">
                  <svg viewBox="0 0 220 220" className="h-[220px] w-[220px] shrink-0" role="img" aria-label={`Diagram pie ${activeCategory.label}`}>
                    {pieSlices.map((s) => (
                      <path key={s.label} d={s.d} fill={s.color} stroke="#fff" strokeWidth="1.5">
                        <title>{`${s.label}: ${s.total} (${s.pct})`}</title>
                      </path>
                    ))}
                  </svg>
                  <ul className="grid grid-cols-1 gap-1.5 text-[11.5px] max-h-[220px] overflow-y-auto pr-2">
                    {pieSlices.map((s) => (
                      <li key={s.label} className="flex items-center gap-2">
                        <svg viewBox="0 0 12 12" className="h-3 w-3 shrink-0" aria-hidden="true">
                          <rect width="12" height="12" rx="2" fill={s.color} />
                        </svg>
                        <span className="text-[#333] font-medium">{s.label}</span>
                        <span className="font-mono text-[#666] ml-auto pl-2">{s.total} ({s.pct})</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          {/* Filter Dropdowns: Pilih Dusun & Pilih Tahun */}
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={selectedDusun}
              onChange={(e) => setSelectedDusun(e.target.value)}
              aria-label="Pilih Dusun"
              className="min-w-[185px] rounded-[2px] border border-[#d2d6de] bg-white px-2.5 py-1.5 text-[12px] text-[#444] focus:border-[#3c8dbc] focus:outline-none"
            >
              <option value="all">Semua Dusun</option>
              {dusunOptions.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>

            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(e.target.value)}
              aria-label="Pilih Tahun"
              className="min-w-[140px] rounded-[2px] border border-[#d2d6de] bg-white px-2.5 py-1.5 text-[12px] text-[#444] focus:border-[#3c8dbc] focus:outline-none"
            >
              <option value="all">Semua Tahun</option>
              {yearOptions.map((y) => (
                <option key={y} value={y}>
                  s.d. {y}
                </option>
              ))}
            </select>

            {(selectedDusun !== 'all' || selectedYear !== 'all') && (
              <button
                type="button"
                onClick={() => {
                  setSelectedDusun('all');
                  setSelectedYear('all');
                }}
                className="rounded-[2px] border border-[#d2d6de] bg-[#f4f6f9] px-2.5 py-1.5 text-[11.5px] font-medium text-[#555] hover:bg-[#e5e7eb]"
              >
                Reset Filter
              </button>
            )}
          </div>

          {/* Grouped Header Statistics Table */}
          <div className="overflow-x-auto">
            <table className="w-full border-collapse border border-[#e0e4e8] text-[12px]">
              <thead>
                <tr className="bg-[#e8eef3] text-[11px] font-bold uppercase text-[#333]">
                  <th rowSpan={2} className="w-9 border border-[#cbd5e1] px-2 py-2.5 text-center">
                    NO
                  </th>
                  <th
                    rowSpan={2}
                    onClick={() => toggleSort('label')}
                    className="min-w-[160px] cursor-pointer border border-[#cbd5e1] px-2.5 py-2.5 text-center select-none hover:bg-[#dce4ec]"
                  >
                    <span className="inline-flex items-center gap-1">
                      <span>JENIS KELOMPOK</span>
                      <ArrowUpDown className="h-3 w-3 opacity-60" aria-hidden="true" />
                    </span>
                  </th>
                  <th colSpan={2} className="border border-[#cbd5e1] px-1.5 py-2 text-center">
                    JUMLAH
                  </th>
                  <th colSpan={2} className="border border-[#cbd5e1] px-1.5 py-2 text-center">
                    LAKI-LAKI
                  </th>
                  <th colSpan={2} className="border border-[#cbd5e1] px-1.5 py-2 text-center">
                    PEREMPUAN
                  </th>
                </tr>
                <tr className="bg-[#e8eef3] text-[11px] font-bold uppercase text-[#333]">
                  <th
                    onClick={() => toggleSort('total')}
                    className="w-[68px] cursor-pointer border border-[#cbd5e1] px-1.5 py-2 text-center select-none hover:bg-[#dce4ec]"
                  >
                    <span className="inline-flex items-center gap-0.5">TOTAL <ArrowUpDown className="h-2.5 w-2.5 opacity-60" /></span>
                  </th>
                  <th
                    onClick={() => toggleSort('total')}
                    className="w-[74px] cursor-pointer border border-[#cbd5e1] px-1.5 py-2 text-center select-none hover:bg-[#dce4ec]"
                  >
                    <span className="inline-flex items-center gap-0.5">PERSEN <ArrowUpDown className="h-2.5 w-2.5 opacity-60" /></span>
                  </th>
                  <th
                    onClick={() => toggleSort('l')}
                    className="w-[68px] cursor-pointer border border-[#cbd5e1] px-1.5 py-2 text-center select-none hover:bg-[#dce4ec]"
                  >
                    <span className="inline-flex items-center gap-0.5">TOTAL <ArrowUpDown className="h-2.5 w-2.5 opacity-60" /></span>
                  </th>
                  <th
                    onClick={() => toggleSort('l')}
                    className="w-[74px] cursor-pointer border border-[#cbd5e1] px-1.5 py-2 text-center select-none hover:bg-[#dce4ec]"
                  >
                    <span className="inline-flex items-center gap-0.5">PERSEN <ArrowUpDown className="h-2.5 w-2.5 opacity-60" /></span>
                  </th>
                  <th
                    onClick={() => toggleSort('p')}
                    className="w-[68px] cursor-pointer border border-[#cbd5e1] px-1.5 py-2 text-center select-none hover:bg-[#dce4ec]"
                  >
                    <span className="inline-flex items-center gap-0.5">TOTAL <ArrowUpDown className="h-2.5 w-2.5 opacity-60" /></span>
                  </th>
                  <th
                    onClick={() => toggleSort('p')}
                    className="w-[74px] cursor-pointer border border-[#cbd5e1] px-1.5 py-2 text-center select-none hover:bg-[#dce4ec]"
                  >
                    <span className="inline-flex items-center gap-0.5">PERSEN <ArrowUpDown className="h-2.5 w-2.5 opacity-60" /></span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {scaledRows.map((r, i) => (
                  <tr key={r.label} className="bg-white hover:bg-[#f9fafc]">
                    <td className="border border-[#e5e7eb] px-2 py-2 text-center font-mono text-[11px] text-[#555]">
                      {i + 1}
                    </td>
                    <td className="border border-[#e5e7eb] px-2.5 py-2 text-[#444]">
                      {r.label}
                    </td>
                    <td className="border border-[#e5e7eb] px-2 py-2 text-right font-mono tabular-nums">
                      <button
                        type="button"
                        onClick={() => openDetail(r.label, 'Jumlah (L+P)', r.members)}
                        className="text-[#3c8dbc] hover:underline"
                      >
                        {r.total}
                      </button>
                    </td>
                    <td className="border border-[#e5e7eb] px-2 py-2 text-right font-mono tabular-nums text-[#444]">
                      {fmtPct(r.total, grandTotal)}
                    </td>
                    <td className="border border-[#e5e7eb] px-2 py-2 text-right font-mono tabular-nums">
                      <button
                        type="button"
                        onClick={() => openDetail(r.label, 'Laki-laki', r.members.filter((m) => m.jk === 'L'))}
                        className="text-[#3c8dbc] hover:underline"
                      >
                        {r.l}
                      </button>
                    </td>
                    <td className="border border-[#e5e7eb] px-2 py-2 text-right font-mono tabular-nums text-[#444]">
                      {fmtPct(r.l, grandTotal)}
                    </td>
                    <td className="border border-[#e5e7eb] px-2 py-2 text-right font-mono tabular-nums">
                      <button
                        type="button"
                        onClick={() => openDetail(r.label, 'Perempuan', r.members.filter((m) => m.jk === 'P'))}
                        className="text-[#3c8dbc] hover:underline"
                      >
                        {r.p}
                      </button>
                    </td>
                    <td className="border border-[#e5e7eb] px-2 py-2 text-right font-mono tabular-nums text-[#444]">
                      {fmtPct(r.p, grandTotal)}
                    </td>
                  </tr>
                ))}

                {/* SUMMARY ROW: JUMLAH */}
                <tr className="bg-white font-bold text-[#222]">
                  <td className="border border-[#e5e7eb] px-2 py-2" />
                  <td className="border border-[#e5e7eb] px-2.5 py-2">JUMLAH</td>
                  <td className="border border-[#e5e7eb] px-2 py-2 text-right font-mono tabular-nums text-[#3c8dbc]">
                    {jumlahTotal}
                  </td>
                  <td className="border border-[#e5e7eb] px-2 py-2 text-right font-mono tabular-nums">
                    {fmtPct(jumlahTotal, grandTotal)}
                  </td>
                  <td className="border border-[#e5e7eb] px-2 py-2 text-right font-mono tabular-nums text-[#3c8dbc]">
                    {jumlahL}
                  </td>
                  <td className="border border-[#e5e7eb] px-2 py-2 text-right font-mono tabular-nums">
                    {fmtPct(jumlahL, grandTotal)}
                  </td>
                  <td className="border border-[#e5e7eb] px-2 py-2 text-right font-mono tabular-nums text-[#3c8dbc]">
                    {jumlahP}
                  </td>
                  <td className="border border-[#e5e7eb] px-2 py-2 text-right font-mono tabular-nums">
                    {fmtPct(jumlahP, grandTotal)}
                  </td>
                </tr>

                {/* SUMMARY ROW: BELUM MENGISI */}
                <tr className="bg-white font-bold text-[#222]">
                  <td className="border border-[#e5e7eb] px-2 py-2" />
                  <td className="border border-[#e5e7eb] px-2.5 py-2">BELUM MENGISI</td>
                  <td className="border border-[#e5e7eb] px-2 py-2 text-right font-mono tabular-nums">
                    <button
                      type="button"
                      onClick={() => openDetail('BELUM MENGISI', 'Jumlah (L+P)', belumMembers)}
                      className="text-[#3c8dbc] hover:underline"
                    >
                      {belumTotal}
                    </button>
                  </td>
                  <td className="border border-[#e5e7eb] px-2 py-2 text-right font-mono tabular-nums">
                    {fmtPct(belumTotal, grandTotal)}
                  </td>
                  <td className="border border-[#e5e7eb] px-2 py-2 text-right font-mono tabular-nums">
                    <button
                      type="button"
                      onClick={() => openDetail('BELUM MENGISI', 'Laki-laki', belumMembers.filter((m) => m.jk === 'L'))}
                      className="text-[#3c8dbc] hover:underline"
                    >
                      {belumL}
                    </button>
                  </td>
                  <td className="border border-[#e5e7eb] px-2 py-2 text-right font-mono tabular-nums">
                    {fmtPct(belumL, grandTotal)}
                  </td>
                  <td className="border border-[#e5e7eb] px-2 py-2 text-right font-mono tabular-nums">
                    <button
                      type="button"
                      onClick={() => openDetail('BELUM MENGISI', 'Perempuan', belumMembers.filter((m) => m.jk === 'P'))}
                      className="text-[#3c8dbc] hover:underline"
                    >
                      {belumP}
                    </button>
                  </td>
                  <td className="border border-[#e5e7eb] px-2 py-2 text-right font-mono tabular-nums">
                    {fmtPct(belumP, grandTotal)}
                  </td>
                </tr>

                {/* SUMMARY ROW: TOTAL */}
                <tr className="bg-[#f4f7fa] font-bold text-[#222]">
                  <td className="border border-[#e5e7eb] px-2 py-2" />
                  <td className="border border-[#e5e7eb] px-2.5 py-2">TOTAL</td>
                  <td className="border border-[#e5e7eb] px-2 py-2 text-right font-mono tabular-nums text-[#3c8dbc]">
                    {grandTotal}
                  </td>
                  <td className="border border-[#e5e7eb] px-2 py-2 text-right font-mono tabular-nums">
                    {fmtPct(grandTotal, grandTotal)}
                  </td>
                  <td className="border border-[#e5e7eb] px-2 py-2 text-right font-mono tabular-nums text-[#3c8dbc]">
                    {grandL}
                  </td>
                  <td className="border border-[#e5e7eb] px-2 py-2 text-right font-mono tabular-nums">
                    {fmtPct(grandL, grandTotal)}
                  </td>
                  <td className="border border-[#e5e7eb] px-2 py-2 text-right font-mono tabular-nums text-[#3c8dbc]">
                    {grandP}
                  </td>
                  <td className="border border-[#e5e7eb] px-2 py-2 text-right font-mono tabular-nums">
                    {fmtPct(grandP, grandTotal)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>
      </div>

      {/* Detail Click Popup showing actual matching residents */}
      {selectedDetail && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setSelectedDetail(null)}
        >
          <div
            className="w-full max-w-lg rounded-sm border border-[#d2d6de] bg-white shadow-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between bg-[#3c8dbc] px-4 py-2.5 text-white">
              <span className="text-xs font-bold">Ringkasan Kelompok — {selectedDetail.label}</span>
              <button type="button" onClick={() => setSelectedDetail(null)} aria-label="Tutup popup">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-4 space-y-2.5 text-xs text-[#333]">
              <div className="grid grid-cols-2 gap-1 text-[11.5px]">
                <p><strong>Kategori:</strong> {activeCategory.label}</p>
                <p><strong>Cakupan:</strong> {selectedDetail.scope}</p>
                <p><strong>Wilayah:</strong> {selectedDusun === 'all' ? 'Semua Dusun' : selectedDusun}</p>
                <p><strong>Tahun:</strong> {selectedYear === 'all' ? 'Semua Tahun' : `s.d. ${selectedYear}`}</p>
              </div>
              <p className="text-sm border-t border-[#eee] pt-2">
                Total: <strong className="font-mono text-[#3c8dbc]">{selectedDetail.members.length} jiwa</strong> ({fmtPct(selectedDetail.members.length, grandTotal)})
              </p>
              {selectedDetail.members.length > 0 && (
                <div className="max-h-56 overflow-y-auto border border-[#e5e7eb] rounded-sm">
                  <table className="w-full border-collapse text-[11px]">
                    <thead className="bg-[#f4f6f9] sticky top-0">
                      <tr>
                        <th className="border-b border-[#e5e7eb] px-2 py-1.5 text-left">NIK</th>
                        <th className="border-b border-[#e5e7eb] px-2 py-1.5 text-left">Nama</th>
                        <th className="border-b border-[#e5e7eb] px-2 py-1.5 text-center">L/P</th>
                        <th className="border-b border-[#e5e7eb] px-2 py-1.5 text-left">Dusun</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#f0f0f0]">
                      {selectedDetail.members.slice(0, 50).map((m) => (
                        <tr key={m.id}>
                          <td className="px-2 py-1.5 font-mono">{m.nik || '-'}</td>
                          <td className="px-2 py-1.5 font-medium">{m.nama}</td>
                          <td className="px-2 py-1.5 text-center font-mono">{m.jk}</td>
                          <td className="px-2 py-1.5">{m.dusun || '-'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
