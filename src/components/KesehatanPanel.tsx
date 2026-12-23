import { type FormEvent, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Baby,
  CalendarDays,
  ChevronDown,
  ClipboardCheck,
  Download,
  HeartPulse,
  Pencil,
  Plus,
  Printer,
  ShieldCheck,
  Syringe,
  Trash2,
  X,
} from 'lucide-react';
import { usePortal } from '../context/PortalContext';
import { downloadExcelTemplate, printReportTemplate } from '../utils/exportTemplate';
import {
  computeAgeOnYear,
  extractYear,
  useLivePopulationData,
  type UnifiedResident,
} from '../utils/livePopulationData';
import { recordSidebarUpdate } from '../utils/sidebarNotifications';

const STORAGE_POSYANDU = 'opensid_kesehatan_posyandu_v1';
const STORAGE_KUNJUNGAN = 'opensid_kesehatan_kunjungan_v1';
const STORAGE_JADWAL = 'opensid_kesehatan_jadwal_v1';
const STORAGE_VAKSIN = 'opensid_kesehatan_vaksin_v1';
const STORAGE_PEMANTAUAN = 'opensid_kesehatan_pemantauan_v1';

export type KesehatanMode = 'posyandu' | 'vaksin' | 'pemantauan';

export interface PosyanduUnit {
  id: string;
  nama: string;
  dusun: string;
  alamat: string;
  ketuaKader: string;
  noHp: string;
  jumlahKader: number;
  jadwalRutin: string;
  status: 'Aktif' | 'Tidak Aktif';
}

export interface PosyanduKunjungan {
  id: string;
  tanggal: string;
  posyanduId: string;
  kategori: 'Balita' | 'Ibu Hamil' | 'Lansia';
  nik: string;
  nama: string;
  jk: 'L' | 'P';
  umurLabel: string;
  dusun: string;
  beratKg: number;
  tinggiCm: number;
  lingkarLenganCm?: number;
  tensi?: string;
  layanan: string;
  statusGizi: 'Normal' | 'Gizi Kurang' | 'Gizi Buruk' | 'Stunting' | 'Risiko Tinggi';
  catatan: string;
}

export interface PosyanduJadwal {
  id: string;
  posyanduId: string;
  tanggal: string;
  waktu: string;
  kegiatan: string;
  lokasi: string;
  petugas: string;
  sasaran: string;
  status: 'Terjadwal' | 'Selesai' | 'Dibatalkan';
}

export interface VaksinRecord {
  id: string;
  tanggal: string;
  nik: string;
  nama: string;
  jk: 'L' | 'P';
  umur: number;
  dusun: string;
  kategori:
    | 'Imunisasi Dasar Balita'
    | 'COVID-19'
    | 'HPV'
    | 'Tetanus (TT)'
    | 'Influenza'
    | 'Lainnya';
  jenisVaksin: string;
  dosis: 'Dosis 1' | 'Dosis 2' | 'Booster 1' | 'Booster 2' | 'Lengkap';
  lokasi: string;
  noBatch: string;
  petugas: string;
  keterangan: string;
}

export interface PemantauanRecord {
  id: string;
  tanggal: string;
  nik: string;
  nama: string;
  jk: 'L' | 'P';
  umur: number;
  dusun: string;
  kategori:
    | 'Ibu Hamil'
    | 'Balita Stunting'
    | 'Lansia Rentan'
    | 'Penyakit Menular'
    | 'Penyakit Tidak Menular'
    | 'Pemulihan Pasca Rawat';
  diagnosis: string;
  tensi: string;
  suhuC: number;
  beratKg: number;
  tinggiCm: number;
  gulaDarah?: string;
  risiko: 'Rendah' | 'Sedang' | 'Tinggi';
  status: 'Dalam Pemantauan' | 'Rujuk Puskesmas' | 'Rujuk RS' | 'Sembuh / Selesai';
  petugas: string;
  tindakLanjut: string;
}

const SEED_POSYANDU: PosyanduUnit[] = [
  {
    id: 'pos-1',
    nama: 'Posyandu Melati I',
    dusun: 'Krajan',
    alamat: 'RT 002 / RW 001 Dekat Balai Dusun',
    ketuaKader: 'Siti Aminah',
    noHp: '081234567801',
    jumlahKader: 5,
    jadwalRutin: 'Setiap tanggal 5',
    status: 'Aktif',
  },
  {
    id: 'pos-2',
    nama: 'Posyandu Mawar II',
    dusun: 'Sawah Kidul',
    alamat: 'RT 001 / RW 002 Samping Mushola Al-Ikhlas',
    ketuaKader: 'Nurhayati',
    noHp: '081234567802',
    jumlahKader: 5,
    jadwalRutin: 'Setiap tanggal 10',
    status: 'Aktif',
  },
  {
    id: 'pos-3',
    nama: 'Posyandu Anggrek III',
    dusun: 'Sawah Wetan',
    alamat: 'RT 003 / RW 003 Rumah Kader',
    ketuaKader: 'Sri Rahayu',
    noHp: '081234567803',
    jumlahKader: 4,
    jadwalRutin: 'Setiap tanggal 15',
    status: 'Aktif',
  },
];

const SEED_KUNJUNGAN: PosyanduKunjungan[] = [
  {
    id: 'kj-1',
    tanggal: '2026-12-05',
    posyanduId: 'pos-1',
    kategori: 'Balita',
    nik: '3213055204240001',
    nama: 'Raisa Putri Pratama',
    jk: 'P',
    umurLabel: '2 thn 8 bln',
    dusun: 'Krajan',
    beratKg: 12.6,
    tinggiCm: 88,
    lingkarLenganCm: 15.2,
    layanan: 'Penimbangan, Vitamin A, PMT',
    statusGizi: 'Normal',
    catatan: 'Pertumbuhan baik sesuai kurva KMS.',
  },
  {
    id: 'kj-2',
    tanggal: '2026-12-05',
    posyanduId: 'pos-1',
    kategori: 'Balita',
    nik: '3213051109230004',
    nama: 'Bagas Maulana',
    jk: 'L',
    umurLabel: '3 thn 3 bln',
    dusun: 'Krajan',
    beratKg: 11.4,
    tinggiCm: 85,
    lingkarLenganCm: 13.4,
    layanan: 'Penimbangan, Konseling Gizi, PMT',
    statusGizi: 'Stunting',
    catatan: 'Perlu pemantauan tinggi badan & PMT rutin 90 hari.',
  },
  {
    id: 'kj-3',
    tanggal: '2026-12-10',
    posyanduId: 'pos-2',
    kategori: 'Ibu Hamil',
    nik: '3213056508960002',
    nama: 'Dewi Lestari',
    jk: 'P',
    umurLabel: '30 thn',
    dusun: 'Sawah Kidul',
    beratKg: 61.5,
    tinggiCm: 158,
    lingkarLenganCm: 25.0,
    tensi: '110/70',
    layanan: 'Pemeriksaan ANC, TTD, Konseling KIA',
    statusGizi: 'Normal',
    catatan: 'Usia kehamilan 24 minggu, kondisi ibu & janin baik.',
  },
  {
    id: 'kj-4',
    tanggal: '2026-12-10',
    posyanduId: 'pos-2',
    kategori: 'Lansia',
    nik: '3213050402580001',
    nama: 'Karsim',
    jk: 'L',
    umurLabel: '68 thn',
    dusun: 'Sawah Kidul',
    beratKg: 57,
    tinggiCm: 162,
    tensi: '150/95',
    layanan: 'Cek Tensi, Cek Gula Darah, Senam Lansia',
    statusGizi: 'Risiko Tinggi',
    catatan: 'Tekanan darah tinggi, disarankan kontrol ke Puskesmas.',
  },
];

const SEED_JADWAL: PosyanduJadwal[] = [
  {
    id: 'jdw-1',
    posyanduId: 'pos-1',
    tanggal: '2026-12-05',
    waktu: '08:00 - 11:00',
    kegiatan: 'Posyandu Balita, Ibu Hamil & PMT Bulanan',
    lokasi: 'Balai Dusun Krajan',
    petugas: 'Bidan Desa & Kader Melati I',
    sasaran: 'Balita, Ibu Hamil',
    status: 'Selesai',
  },
  {
    id: 'jdw-2',
    posyanduId: 'pos-2',
    tanggal: '2026-12-10',
    waktu: '08:30 - 11:30',
    kegiatan: 'Posyandu Integrasi Layanan Primer (ILP)',
    lokasi: 'Samping Mushola Al-Ikhlas',
    petugas: 'Bidan Desa & Kader Mawar II',
    sasaran: 'Balita, Ibu Hamil, Lansia',
    status: 'Selesai',
  },
  {
    id: 'jdw-3',
    posyanduId: 'pos-3',
    tanggal: '2026-12-28',
    waktu: '08:00 - 11:00',
    kegiatan: 'Posyandu Balita & Pemeriksaan Tensi Lansia',
    lokasi: 'Dusun Sawah Wetan RT 003',
    petugas: 'Perawat Desa & Kader Anggrek III',
    sasaran: 'Balita, Lansia',
    status: 'Terjadwal',
  },
];

const SEED_VAKSIN: VaksinRecord[] = [
  {
    id: 'vk-1',
    tanggal: '2026-11-18',
    nik: '3213055204240001',
    nama: 'Raisa Putri Pratama',
    jk: 'P',
    umur: 2,
    dusun: 'Krajan',
    kategori: 'Imunisasi Dasar Balita',
    jenisVaksin: 'MR / Campak Rubella',
    dosis: 'Lengkap',
    lokasi: 'Posyandu Melati I',
    noBatch: 'MR-2611A',
    petugas: 'Bidan Sari',
    keterangan: 'Tidak ada KIPI.',
  },
  {
    id: 'vk-2',
    tanggal: '2026-11-20',
    nik: '3213051109230004',
    nama: 'Bagas Maulana',
    jk: 'L',
    umur: 3,
    dusun: 'Krajan',
    kategori: 'Imunisasi Dasar Balita',
    jenisVaksin: 'DPT-HB-Hib',
    dosis: 'Dosis 2',
    lokasi: 'Posyandu Melati I',
    noBatch: 'DPT-2610B',
    petugas: 'Bidan Sari',
    keterangan: 'Jadwal lanjutan bulan depan.',
  },
  {
    id: 'vk-3',
    tanggal: '2026-10-12',
    nik: '3213056508960002',
    nama: 'Dewi Lestari',
    jk: 'P',
    umur: 30,
    dusun: 'Sawah Kidul',
    kategori: 'Tetanus (TT)',
    jenisVaksin: 'TT Ibu Hamil',
    dosis: 'Dosis 2',
    lokasi: 'Puskesmas Pembantu',
    noBatch: 'TT-2609C',
    petugas: 'Bidan Rina',
    keterangan: 'Status imunisasi T3 tercapai.',
  },
  {
    id: 'vk-4',
    tanggal: '2026-09-04',
    nik: '3213051504850001',
    nama: 'Budi Santoso',
    jk: 'L',
    umur: 41,
    dusun: 'Krajan',
    kategori: 'COVID-19',
    jenisVaksin: 'Pfizer',
    dosis: 'Booster 1',
    lokasi: 'Balai Desa',
    noBatch: 'PF-2608X',
    petugas: 'Tim Vaksinator Puskesmas',
    keterangan: 'Vaksinasi massal desa.',
  },
];

const SEED_PEMANTAUAN: PemantauanRecord[] = [
  {
    id: 'pm-1',
    tanggal: '2026-12-08',
    nik: '3213051109230004',
    nama: 'Bagas Maulana',
    jk: 'L',
    umur: 3,
    dusun: 'Krajan',
    kategori: 'Balita Stunting',
    diagnosis: 'Tinggi badan di bawah standar usia (-2.3 SD)',
    tensi: '-',
    suhuC: 36.6,
    beratKg: 11.4,
    tinggiCm: 85,
    risiko: 'Sedang',
    status: 'Dalam Pemantauan',
    petugas: 'Bidan Sari',
    tindakLanjut: 'Pemberian PMT lokal harian & kunjungan rumah tiap 2 minggu.',
  },
  {
    id: 'pm-2',
    tanggal: '2026-12-10',
    nik: '3213050402580001',
    nama: 'Karsim',
    jk: 'L',
    umur: 68,
    dusun: 'Sawah Kidul',
    kategori: 'Penyakit Tidak Menular',
    diagnosis: 'Hipertensi Derajat I',
    tensi: '150/95',
    suhuC: 36.7,
    beratKg: 57,
    tinggiCm: 162,
    gulaDarah: '132 mg/dL',
    risiko: 'Tinggi',
    status: 'Rujuk Puskesmas',
    petugas: 'Perawat Andi',
    tindakLanjut: 'Rujuk untuk evaluasi obat antihipertensi rutin.',
  },
  {
    id: 'pm-3',
    tanggal: '2026-12-12',
    nik: '3213056508960002',
    nama: 'Dewi Lestari',
    jk: 'P',
    umur: 30,
    dusun: 'Sawah Kidul',
    kategori: 'Ibu Hamil',
    diagnosis: 'Kehamilan 24 minggu (Trimester II)',
    tensi: '110/70',
    suhuC: 36.5,
    beratKg: 61.5,
    tinggiCm: 158,
    risiko: 'Rendah',
    status: 'Dalam Pemantauan',
    petugas: 'Bidan Rina',
    tindakLanjut: 'Lanjut tablet tambah darah & USG trimester III.',
  },
];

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

function getTodayIso(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`;
}

function formatDisplayDate(iso?: string): string {
  if (!iso) return '-';
  const parts = iso.slice(0, 10).split('-');
  if (parts.length !== 3) return iso;
  return `${parts[2]}-${parts[1]}-${parts[0]}`;
}

function statusPillClass(val: string): string {
  const v = val.toLowerCase();
  if (v.includes('normal') || v.includes('lengkap') || v.includes('sembuh') || v.includes('selesai') || v === 'aktif' || v === 'rendah') {
    return 'bg-emerald-100 text-emerald-800 border-emerald-200';
  }
  if (v.includes('tinggi') || v.includes('buruk') || v.includes('stunting') || v.includes('rujuk rs') || v === 'dibatalkan' || v === 'tidak aktif') {
    return 'bg-rose-100 text-rose-800 border-rose-200';
  }
  if (v.includes('kurang') || v.includes('sedang') || v.includes('rujuk puskesmas') || v.includes('dalam pemantauan') || v.includes('terjadwal')) {
    return 'bg-amber-100 text-amber-800 border-amber-200';
  }
  return 'bg-sky-100 text-sky-800 border-sky-200';
}

function ProgressSvgBar({ percent, color }: { percent: number; color: string }) {
  const safe = Math.max(0, Math.min(100, percent));
  return (
    <svg
      viewBox="0 0 100 8"
      className="h-2 w-full overflow-hidden rounded-full bg-slate-200"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <rect x="0" y="0" width={safe} height="8" rx="4" fill={color} />
    </svg>
  );
}

interface ResidentPickerProps {
  residents: UnifiedResident[];
  onPick: (res: UnifiedResident) => void;
}

function ResidentPicker({ residents, onPick }: ResidentPickerProps) {
  if (residents.length === 0) return null;
  return (
    <div>
      <label className="mb-1 block font-bold text-slate-700">
        Pilih Cepat dari Data Penduduk (opsional)
      </label>
      <select
        defaultValue=""
        onChange={(e) => {
          const picked = residents.find((r) => r.id === e.target.value);
          if (picked) onPick(picked);
        }}
        className="w-full rounded-sm border border-[#d2d6de] bg-sky-50/40 px-2.5 py-1.5 text-xs outline-none focus:border-[#3c8dbc]"
      >
        <option value="">-- Pilih warga untuk isi otomatis NIK, nama, &amp; dusun --</option>
        {residents.slice(0, 200).map((r) => (
          <option key={r.id} value={r.id}>
            {r.nama} — {r.nik || 'Tanpa NIK'} ({r.dusun || 'Desa'})
          </option>
        ))}
      </select>
    </div>
  );
}

interface ExportDropdownProps {
  onPrint: () => void;
  onExcel: () => void;
}

function ExportDropdown({ onPrint, onExcel }: ExportDropdownProps) {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="inline-flex items-center gap-1.5 rounded-sm bg-[#605ca8] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#555299]"
      >
        <Download className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Cetak/Unduh</span>
        <ChevronDown className="h-3 w-3 opacity-80" aria-hidden="true" />
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
          <div className="absolute left-0 top-full z-20 mt-1 w-36 rounded-sm border border-[#d2d6de] bg-white py-1 shadow-md">
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onPrint();
              }}
              className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs text-slate-700 hover:bg-slate-100"
            >
              <Printer className="h-3.5 w-3.5 text-[#3c8dbc]" />
              <span>Cetak</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onExcel();
              }}
              className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs text-slate-700 hover:bg-slate-100"
            >
              <Download className="h-3.5 w-3.5 text-[#00a65a]" />
              <span>Unduh Excel</span>
            </button>
          </div>
        </>
      )}
    </div>
  );
}

interface KesehatanPanelProps {
  mode: KesehatanMode;
  onNotify: (msg: string) => void;
  onNavigateMode?: (target: KesehatanMode) => void;
}

export function KesehatanPanel({
  mode,
  onNotify,
  onNavigateMode,
}: KesehatanPanelProps) {
  const { state } = usePortal();
  const { residents, dusunOptions: liveDusuns } = useLivePopulationData();

  const [posyanduList, setPosyanduList] = useState<PosyanduUnit[]>(() =>
    readJson(STORAGE_POSYANDU, SEED_POSYANDU)
  );
  const [kunjunganList, setKunjunganList] = useState<PosyanduKunjungan[]>(() =>
    readJson(STORAGE_KUNJUNGAN, SEED_KUNJUNGAN)
  );
  const [jadwalList, setJadwalList] = useState<PosyanduJadwal[]>(() =>
    readJson(STORAGE_JADWAL, SEED_JADWAL)
  );
  const [vaksinList, setVaksinList] = useState<VaksinRecord[]>(() =>
    readJson(STORAGE_VAKSIN, SEED_VAKSIN)
  );
  const [pemantauanList, setPemantauanList] = useState<PemantauanRecord[]>(() =>
    readJson(STORAGE_PEMANTAUAN, SEED_PEMANTAUAN)
  );

  // Sync to localStorage
  useEffect(() => {
    try { window.localStorage.setItem(STORAGE_POSYANDU, JSON.stringify(posyanduList)); } catch { /* ignore */ }
  }, [posyanduList]);
  useEffect(() => {
    try { window.localStorage.setItem(STORAGE_KUNJUNGAN, JSON.stringify(kunjunganList)); } catch { /* ignore */ }
  }, [kunjunganList]);
  useEffect(() => {
    try { window.localStorage.setItem(STORAGE_JADWAL, JSON.stringify(jadwalList)); } catch { /* ignore */ }
  }, [jadwalList]);
  useEffect(() => {
    try { window.localStorage.setItem(STORAGE_VAKSIN, JSON.stringify(vaksinList)); } catch { /* ignore */ }
  }, [vaksinList]);
  useEffect(() => {
    try { window.localStorage.setItem(STORAGE_PEMANTAUAN, JSON.stringify(pemantauanList)); } catch { /* ignore */ }
  }, [pemantauanList]);

  const dusunList = useMemo(() => {
    const s = new Set<string>(liveDusuns);
    posyanduList.forEach((p) => p.dusun && s.add(p.dusun));
    kunjunganList.forEach((k) => k.dusun && s.add(k.dusun));
    vaksinList.forEach((v) => v.dusun && s.add(v.dusun));
    pemantauanList.forEach((p) => p.dusun && s.add(p.dusun));
    if (s.size === 0) {
      ['Krajan', 'Sawah Kidul', 'Sawah Wetan'].forEach((d) => s.add(d));
    }
    return Array.from(s).sort((a, b) => a.localeCompare(b, 'id'));
  }, [liveDusuns, posyanduList, kunjunganList, vaksinList, pemantauanList]);

  const yearOptions = useMemo(() => {
    const s = new Set<string>(['2026', '2025', '2024']);
    kunjunganList.forEach((k) => { const y = extractYear(k.tanggal); if (y) s.add(y); });
    jadwalList.forEach((j) => { const y = extractYear(j.tanggal); if (y) s.add(y); });
    vaksinList.forEach((v) => { const y = extractYear(v.tanggal); if (y) s.add(y); });
    pemantauanList.forEach((p) => { const y = extractYear(p.tanggal); if (y) s.add(y); });
    return Array.from(s).sort((a, b) => Number(b) - Number(a));
  }, [kunjunganList, jadwalList, vaksinList, pemantauanList]);

  const posyanduById = useMemo(
    () => Object.fromEntries(posyanduList.map((p) => [p.id, p])),
    [posyanduList]
  );

  // Inner tab state per mode
  const [posyanduTab, setPosyanduTab] = useState<'unit' | 'kunjungan' | 'jadwal'>('unit');
  const [vaksinTab, setVaksinTab] = useState<'data' | 'rekap'>('data');
  const [pemantauanTab, setPemantauanTab] = useState<'data' | 'ringkasan'>('data');

  // Shared filters
  const [search, setSearch] = useState('');
  const [dusunFilter, setDusunFilter] = useState('');
  const [yearFilter, setYearFilter] = useState('');
  const [katFilter, setKatFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [posUnitFilter, setPosUnitFilter] = useState('');
  const [dosisFilter, setDosisFilter] = useState('');
  const [risikoFilter, setRisikoFilter] = useState('');

  useEffect(() => {
    setSearch('');
    setKatFilter('');
    setStatusFilter('');
    setPosUnitFilter('');
    setDosisFilter('');
    setRisikoFilter('');
  }, [mode, posyanduTab, vaksinTab, pemantauanTab]);

  // === Modal States ===
  const [unitModalOpen, setUnitModalOpen] = useState(false);
  const [editingUnit, setEditingUnit] = useState<PosyanduUnit | null>(null);
  const [unitForm, setUnitForm] = useState<Omit<PosyanduUnit, 'id'>>({
    nama: '',
    dusun: dusunList[0] ?? 'Krajan',
    alamat: '',
    ketuaKader: '',
    noHp: '',
    jumlahKader: 5,
    jadwalRutin: 'Setiap tanggal 5',
    status: 'Aktif',
  });

  const [kjModalOpen, setKjModalOpen] = useState(false);
  const [editingKj, setEditingKj] = useState<PosyanduKunjungan | null>(null);
  const [kjForm, setKjForm] = useState<Omit<PosyanduKunjungan, 'id'>>({
    tanggal: getTodayIso(),
    posyanduId: posyanduList[0]?.id ?? '',
    kategori: 'Balita',
    nik: '',
    nama: '',
    jk: 'L',
    umurLabel: '',
    dusun: dusunList[0] ?? 'Krajan',
    beratKg: 0,
    tinggiCm: 0,
    lingkarLenganCm: 0,
    tensi: '',
    layanan: 'Penimbangan, PMT',
    statusGizi: 'Normal',
    catatan: '',
  });

  const [jdwModalOpen, setJdwModalOpen] = useState(false);
  const [editingJdw, setEditingJdw] = useState<PosyanduJadwal | null>(null);
  const [jdwForm, setJdwForm] = useState<Omit<PosyanduJadwal, 'id'>>({
    posyanduId: posyanduList[0]?.id ?? '',
    tanggal: getTodayIso(),
    waktu: '08:00 - 11:00',
    kegiatan: '',
    lokasi: '',
    petugas: '',
    sasaran: 'Balita, Ibu Hamil',
    status: 'Terjadwal',
  });

  const [vaksinModalOpen, setVaksinModalOpen] = useState(false);
  const [editingVaksin, setEditingVaksin] = useState<VaksinRecord | null>(null);
  const [vaksinForm, setVaksinForm] = useState<Omit<VaksinRecord, 'id'>>({
    tanggal: getTodayIso(),
    nik: '',
    nama: '',
    jk: 'L',
    umur: 0,
    dusun: dusunList[0] ?? 'Krajan',
    kategori: 'Imunisasi Dasar Balita',
    jenisVaksin: '',
    dosis: 'Dosis 1',
    lokasi: '',
    noBatch: '',
    petugas: '',
    keterangan: '',
  });

  const [pmModalOpen, setPmModalOpen] = useState(false);
  const [editingPm, setEditingPm] = useState<PemantauanRecord | null>(null);
  const [pmForm, setPmForm] = useState<Omit<PemantauanRecord, 'id'>>({
    tanggal: getTodayIso(),
    nik: '',
    nama: '',
    jk: 'L',
    umur: 0,
    dusun: dusunList[0] ?? 'Krajan',
    kategori: 'Ibu Hamil',
    diagnosis: '',
    tensi: '',
    suhuC: 36.5,
    beratKg: 0,
    tinggiCm: 0,
    gulaDarah: '',
    risiko: 'Rendah',
    status: 'Dalam Pemantauan',
    petugas: '',
    tindakLanjut: '',
  });

  // Top Module Navigation Strip (matching Pemerintah Desa style)
  const renderModuleNav = () => (
    <nav
      aria-label="Sub Menu Kesehatan"
      className="sticky top-[56px] z-[40] flex items-center overflow-x-auto no-scrollbar rounded-t-lg border border-[#CBD5E1] bg-[#E8F1F8] shadow-[0_2px_6px_rgba(15,23,42,0.06)]"
    >
      <div className="flex flex-1 items-center" role="tablist" aria-label="Pilih Modul Kesehatan">
        {[
          { id: 'posyandu' as const, label: 'Posyandu', icon: Baby },
          { id: 'vaksin' as const, label: 'Vaksin', icon: Syringe },
          { id: 'pemantauan' as const, label: 'Pemantauan Kesehatan', icon: HeartPulse },
        ].map((item) => {
          const Icon = item.icon;
          const active = mode === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onNavigateMode?.(item.id)}
              className={`inline-flex h-[42px] shrink-0 items-center gap-2 whitespace-nowrap px-4 text-[12.5px] border-r border-[#CBD5E1]/80 transition-colors ${
                active
                  ? 'bg-white text-[#0077B6] font-bold border-b-2 border-b-[#0077B6] -mb-px shadow-[0_1px_0_#fff]'
                  : 'font-medium text-[#334155] hover:bg-white/65 hover:text-[#0F172A]'
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );

  // =========================================================
  // MODE 1: POSYANDU
  // =========================================================
  if (mode === 'posyandu') {
    const q = search.trim().toLowerCase();

    const filteredUnits = posyanduList.filter((u) => {
      if (dusunFilter && u.dusun !== dusunFilter) return false;
      if (statusFilter && u.status !== statusFilter) return false;
      if (!q) return true;
      return (
        u.nama.toLowerCase().includes(q) ||
        u.dusun.toLowerCase().includes(q) ||
        u.ketuaKader.toLowerCase().includes(q) ||
        u.alamat.toLowerCase().includes(q)
      );
    });

    const filteredKunjungan = kunjunganList.filter((k) => {
      if (posUnitFilter && k.posyanduId !== posUnitFilter) return false;
      if (dusunFilter && k.dusun !== dusunFilter) return false;
      if (yearFilter && extractYear(k.tanggal) !== yearFilter) return false;
      if (katFilter && k.kategori !== katFilter) return false;
      if (statusFilter && k.statusGizi !== statusFilter) return false;
      if (!q) return true;
      return (
        k.nama.toLowerCase().includes(q) ||
        k.nik.toLowerCase().includes(q) ||
        k.layanan.toLowerCase().includes(q) ||
        k.dusun.toLowerCase().includes(q)
      );
    });

    const filteredJadwal = jadwalList.filter((j) => {
      if (posUnitFilter && j.posyanduId !== posUnitFilter) return false;
      if (yearFilter && extractYear(j.tanggal) !== yearFilter) return false;
      if (statusFilter && j.status !== statusFilter) return false;
      if (!q) return true;
      return (
        j.kegiatan.toLowerCase().includes(q) ||
        j.lokasi.toLowerCase().includes(q) ||
        j.petugas.toLowerCase().includes(q)
      );
    });

    const activeUnits = posyanduList.filter((u) => u.status === 'Aktif').length;
    const totalBalita = kunjunganList.filter((k) => k.kategori === 'Balita').length;
    const totalBumil = kunjunganList.filter((k) => k.kategori === 'Ibu Hamil').length;
    const totalRisiko = kunjunganList.filter(
      (k) => k.statusGizi === 'Stunting' || k.statusGizi === 'Gizi Buruk' || k.statusGizi === 'Risiko Tinggi'
    ).length;

    const handleSaveUnit = (e: FormEvent) => {
      e.preventDefault();
      if (!unitForm.nama.trim()) return;
      if (editingUnit) {
        setPosyanduList((prev) =>
          prev.map((u) => (u.id === editingUnit.id ? { ...u, ...unitForm, nama: unitForm.nama.trim() } : u))
        );
        onNotify(`Unit "${unitForm.nama.trim()}" diperbarui.`);
      } else {
        setPosyanduList((prev) => [{ ...unitForm, nama: unitForm.nama.trim(), id: `pos-${Date.now()}` }, ...prev]);
        onNotify(`Unit "${unitForm.nama.trim()}" ditambahkan.`);
      }
      recordSidebarUpdate('kesehatan', 'posyandu');
      setUnitModalOpen(false);
    };

    const handleSaveKj = (e: FormEvent) => {
      e.preventDefault();
      if (!kjForm.nama.trim()) return;
      if (editingKj) {
        setKunjunganList((prev) =>
          prev.map((k) => (k.id === editingKj.id ? { ...k, ...kjForm, nama: kjForm.nama.trim() } : k))
        );
        onNotify(`Data pelayanan "${kjForm.nama.trim()}" diperbarui.`);
      } else {
        setKunjunganList((prev) => [{ ...kjForm, nama: kjForm.nama.trim(), id: `kj-${Date.now()}` }, ...prev]);
        onNotify(`Pelayanan Posyandu untuk "${kjForm.nama.trim()}" disimpan.`);
      }
      recordSidebarUpdate('kesehatan', 'posyandu');
      setKjModalOpen(false);
    };

    const handleSaveJdw = (e: FormEvent) => {
      e.preventDefault();
      if (!jdwForm.kegiatan.trim()) return;
      if (editingJdw) {
        setJadwalList((prev) =>
          prev.map((j) => (j.id === editingJdw.id ? { ...j, ...jdwForm, kegiatan: jdwForm.kegiatan.trim() } : j))
        );
        onNotify(`Jadwal "${jdwForm.kegiatan.trim()}" diperbarui.`);
      } else {
        setJadwalList((prev) => [{ ...jdwForm, kegiatan: jdwForm.kegiatan.trim(), id: `jdw-${Date.now()}` }, ...prev]);
        onNotify(`Jadwal Posyandu "${jdwForm.kegiatan.trim()}" ditambahkan.`);
      }
      recordSidebarUpdate('kesehatan', 'posyandu');
      setJdwModalOpen(false);
    };

    const printPosyandu = () => {
      if (posyanduTab === 'unit') {
        printReportTemplate({
          title: 'Daftar Unit Posyandu Desa',
          identity: state.identity,
          officials: state.officials,
          orientation: 'landscape',
          columns: [
            { label: 'No', align: 'center', width: '5%', mono: true },
            { label: 'Nama Posyandu', width: '20%' },
            { label: 'Dusun', width: '13%' },
            { label: 'Alamat', width: '22%' },
            { label: 'Ketua Kader', width: '15%' },
            { label: 'Jml Kader', align: 'center', width: '8%', mono: true },
            { label: 'Jadwal Rutin', width: '10%' },
            { label: 'Status', align: 'center', width: '7%' },
          ],
          rows: filteredUnits.map((u, i) => [
            i + 1, u.nama, u.dusun, u.alamat, `${u.ketuaKader}${u.noHp ? ` (${u.noHp})` : ''}`, u.jumlahKader, u.jadwalRutin, u.status,
          ]),
        });
      } else if (posyanduTab === 'kunjungan') {
        printReportTemplate({
          title: 'Laporan Kunjungan & Gizi Posyandu',
          subtitle: `Filter Dusun: ${dusunFilter || 'Semua'} | Tahun: ${yearFilter || 'Semua'}`,
          identity: state.identity,
          officials: state.officials,
          orientation: 'landscape',
          columns: [
            { label: 'No', align: 'center', width: '4%', mono: true },
            { label: 'Tanggal', align: 'center', width: '9%', mono: true },
            { label: 'Posyandu', width: '13%' },
            { label: 'Nama Warga', width: '16%' },
            { label: 'Kategori', width: '9%' },
            { label: 'BB/TB', align: 'center', width: '10%', mono: true },
            { label: 'Layanan', width: '17%' },
            { label: 'Status Gizi', align: 'center', width: '10%' },
            { label: 'Catatan', width: '12%' },
          ],
          rows: filteredKunjungan.map((k, i) => [
            i + 1, formatDisplayDate(k.tanggal), posyanduById[k.posyanduId]?.nama ?? '-', `${k.nama} (${k.umurLabel || '-'})`, k.kategori, `${k.beratKg} kg / ${k.tinggiCm} cm`, k.layanan, k.statusGizi, k.catatan || '-',
          ]),
        });
      } else {
        printReportTemplate({
          title: 'Jadwal Kegiatan Posyandu Desa',
          identity: state.identity,
          officials: state.officials,
          orientation: 'landscape',
          columns: [
            { label: 'No', align: 'center', width: '5%', mono: true },
            { label: 'Tanggal', align: 'center', width: '10%', mono: true },
            { label: 'Waktu', align: 'center', width: '11%', mono: true },
            { label: 'Unit Posyandu', width: '15%' },
            { label: 'Kegiatan', width: '23%' },
            { label: 'Lokasi', width: '14%' },
            { label: 'Petugas', width: '13%' },
            { label: 'Status', align: 'center', width: '9%' },
          ],
          rows: filteredJadwal.map((j, i) => [
            i + 1, formatDisplayDate(j.tanggal), j.waktu, posyanduById[j.posyanduId]?.nama ?? '-', j.kegiatan, j.lokasi, j.petugas, j.status,
          ]),
        });
      }
    };

    const excelPosyandu = () => {
      if (posyanduTab === 'unit') {
        downloadExcelTemplate({
          filename: 'data-unit-posyandu',
          sheetName: 'Unit Posyandu',
          title: 'Daftar Unit Posyandu Desa',
          identity: state.identity,
          headers: ['No', 'Nama Posyandu', 'Dusun', 'Alamat', 'Ketua Kader', 'No HP', 'Jumlah Kader', 'Jadwal Rutin', 'Status'],
          rows: filteredUnits.map((u, i) => [
            i + 1, u.nama, u.dusun, u.alamat, u.ketuaKader, u.noHp, u.jumlahKader, u.jadwalRutin, u.status,
          ]),
        });
      } else if (posyanduTab === 'kunjungan') {
        downloadExcelTemplate({
          filename: 'kunjungan-gizi-posyandu',
          sheetName: 'Kunjungan Posyandu',
          title: 'Laporan Kunjungan & Gizi Posyandu',
          identity: state.identity,
          headers: ['No', 'Tanggal', 'Posyandu', 'NIK', 'Nama', 'JK', 'Umur', 'Dusun', 'Kategori', 'Berat (kg)', 'Tinggi (cm)', 'LiLA (cm)', 'Tensi', 'Layanan', 'Status Gizi', 'Catatan'],
          rows: filteredKunjungan.map((k, i) => [
            i + 1, k.tanggal, posyanduById[k.posyanduId]?.nama ?? '-', k.nik, k.nama, k.jk, k.umurLabel, k.dusun, k.kategori, k.beratKg, k.tinggiCm, k.lingkarLenganCm ?? '', k.tensi ?? '', k.layanan, k.statusGizi, k.catatan,
          ]),
        });
      } else {
        downloadExcelTemplate({
          filename: 'jadwal-posyandu',
          sheetName: 'Jadwal Posyandu',
          title: 'Jadwal Kegiatan Posyandu Desa',
          identity: state.identity,
          headers: ['No', 'Tanggal', 'Waktu', 'Posyandu', 'Kegiatan', 'Lokasi', 'Petugas', 'Sasaran', 'Status'],
          rows: filteredJadwal.map((j, i) => [
            i + 1, j.tanggal, j.waktu, posyanduById[j.posyanduId]?.nama ?? '-', j.kegiatan, j.lokasi, j.petugas, j.sasaran, j.status,
          ]),
        });
      }
      onNotify('Berkas Excel (.xlsx) data Posyandu berhasil diunduh.');
    };

    return (
      <div className="space-y-3">
        {renderModuleNav()}

        {/* KPI Cards */}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="rounded-sm border border-[#d2d6de] border-t-[3px] border-t-[#00a65a] bg-white p-3.5">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Unit Posyandu Aktif</p>
            <p className="mt-1 font-mono text-2xl font-bold text-[#00a65a]">{activeUnits}</p>
            <p className="text-[11px] text-slate-500">dari {posyanduList.length} unit terdaftar</p>
          </div>
          <div className="rounded-sm border border-[#d2d6de] border-t-[3px] border-t-[#3c8dbc] bg-white p-3.5">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Kunjungan Balita</p>
            <p className="mt-1 font-mono text-2xl font-bold text-[#3c8dbc]">{totalBalita}</p>
            <p className="text-[11px] text-slate-500">tercatat pada layanan</p>
          </div>
          <div className="rounded-sm border border-[#d2d6de] border-t-[3px] border-t-[#605ca8] bg-white p-3.5">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Pemeriksaan Ibu Hamil</p>
            <p className="mt-1 font-mono text-2xl font-bold text-[#605ca8]">{totalBumil}</p>
            <p className="text-[11px] text-slate-500">layanan ANC / KIA</p>
          </div>
          <div className="rounded-sm border border-[#d2d6de] border-t-[3px] border-t-[#dd4b39] bg-white p-3.5">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Stunting / Risiko Tinggi</p>
            <p className="mt-1 font-mono text-2xl font-bold text-[#dd4b39]">{totalRisiko}</p>
            <p className="text-[11px] text-slate-500">perlu tindak lanjut</p>
          </div>
        </div>

        <section className="rounded-sm border border-[#d2d6de] border-t-[3px] border-t-[#00c0ef] bg-white shadow-[0_1px_1px_rgba(0,0,0,0.06)]">
          {/* Sub-tabs */}
          <div className="flex flex-wrap items-center border-b border-[#CBD5E1] bg-[#E8F1F8]/70 text-[12.5px]" role="tablist" aria-label="Sub Menu Posyandu">
            {[
              { id: 'unit' as const, label: 'Data Unit Posyandu', icon: ClipboardCheck },
              { id: 'kunjungan' as const, label: 'Kunjungan & Gizi', icon: Baby },
              { id: 'jadwal' as const, label: 'Jadwal Kegiatan', icon: CalendarDays },
            ].map((t) => {
              const Icon = t.icon;
              const isActive = posyanduTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setPosyanduTab(t.id)}
                  className={`inline-flex h-[40px] shrink-0 items-center gap-2 whitespace-nowrap px-4 border-r border-[#CBD5E1]/70 transition-colors ${
                    isActive
                      ? 'bg-white text-[#0077B6] font-bold border-b-2 border-b-[#0077B6] -mb-px shadow-[0_1px_0_#fff]'
                      : 'font-medium text-[#334155] hover:bg-white/65 hover:text-[#0F172A]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>

          {/* Action Toolbar */}
          <div className="flex flex-wrap items-center gap-1.5 border-b border-[#f0f0f0] px-4 py-3">
            <button
              type="button"
              onClick={() => {
                if (posyanduTab === 'unit') {
                  setEditingUnit(null);
                  setUnitForm({
                    nama: '',
                    dusun: dusunList[0] ?? 'Krajan',
                    alamat: '',
                    ketuaKader: '',
                    noHp: '',
                    jumlahKader: 5,
                    jadwalRutin: 'Setiap tanggal 5',
                    status: 'Aktif',
                  });
                  setUnitModalOpen(true);
                } else if (posyanduTab === 'kunjungan') {
                  setEditingKj(null);
                  setKjForm({
                    tanggal: getTodayIso(),
                    posyanduId: posyanduList[0]?.id ?? '',
                    kategori: 'Balita',
                    nik: '',
                    nama: '',
                    jk: 'L',
                    umurLabel: '',
                    dusun: dusunList[0] ?? 'Krajan',
                    beratKg: 0,
                    tinggiCm: 0,
                    lingkarLenganCm: 0,
                    tensi: '',
                    layanan: 'Penimbangan, PMT',
                    statusGizi: 'Normal',
                    catatan: '',
                  });
                  setKjModalOpen(true);
                } else {
                  setEditingJdw(null);
                  setJdwForm({
                    posyanduId: posyanduList[0]?.id ?? '',
                    tanggal: getTodayIso(),
                    waktu: '08:00 - 11:00',
                    kegiatan: '',
                    lokasi: '',
                    petugas: '',
                    sasaran: 'Balita, Ibu Hamil',
                    status: 'Terjadwal',
                  });
                  setJdwModalOpen(true);
                }
              }}
              className="inline-flex items-center gap-1.5 rounded-sm bg-[#00a65a] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#008d4c]"
            >
              <Plus className="h-3.5 w-3.5 stroke-[2.5]" />
              <span>
                {posyanduTab === 'unit'
                  ? 'Tambah Unit'
                  : posyanduTab === 'kunjungan'
                    ? 'Catat Kunjungan'
                    : 'Tambah Jadwal'}
              </span>
            </button>
            <ExportDropdown onPrint={printPosyandu} onExcel={excelPosyandu} />
          </div>

          {/* Filter Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#f0f0f0] px-4 py-2.5 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              {posyanduTab !== 'unit' && (
                <select
                  value={posUnitFilter}
                  onChange={(e) => setPosUnitFilter(e.target.value)}
                  className="rounded-sm border border-[#d2d6de] bg-white px-2.5 py-1.5 outline-none focus:border-[#3c8dbc]"
                >
                  <option value="">Semua Unit Posyandu</option>
                  {posyanduList.map((u) => (
                    <option key={u.id} value={u.id}>{u.nama}</option>
                  ))}
                </select>
              )}
              {posyanduTab !== 'jadwal' && (
                <select
                  value={dusunFilter}
                  onChange={(e) => setDusunFilter(e.target.value)}
                  className="rounded-sm border border-[#d2d6de] bg-white px-2.5 py-1.5 outline-none focus:border-[#3c8dbc]"
                >
                  <option value="">Semua Dusun</option>
                  {dusunList.map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              )}
              {posyanduTab !== 'unit' && (
                <select
                  value={yearFilter}
                  onChange={(e) => setYearFilter(e.target.value)}
                  className="rounded-sm border border-[#d2d6de] bg-white px-2.5 py-1.5 outline-none focus:border-[#3c8dbc]"
                >
                  <option value="">Semua Tahun</option>
                  {yearOptions.map((y) => (
                    <option key={y} value={y}>{y}</option>
                  ))}
                </select>
              )}
              {posyanduTab === 'kunjungan' && (
                <select
                  value={katFilter}
                  onChange={(e) => setKatFilter(e.target.value)}
                  className="rounded-sm border border-[#d2d6de] bg-white px-2.5 py-1.5 outline-none focus:border-[#3c8dbc]"
                >
                  <option value="">Semua Sasaran</option>
                  <option value="Balita">Balita</option>
                  <option value="Ibu Hamil">Ibu Hamil</option>
                  <option value="Lansia">Lansia</option>
                </select>
              )}
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="rounded-sm border border-[#d2d6de] bg-white px-2.5 py-1.5 outline-none focus:border-[#3c8dbc]"
              >
                <option value="">Semua Status</option>
                {posyanduTab === 'unit' && (
                  <>
                    <option value="Aktif">Aktif</option>
                    <option value="Tidak Aktif">Tidak Aktif</option>
                  </>
                )}
                {posyanduTab === 'kunjungan' && (
                  <>
                    <option value="Normal">Normal</option>
                    <option value="Gizi Kurang">Gizi Kurang</option>
                    <option value="Gizi Buruk">Gizi Buruk</option>
                    <option value="Stunting">Stunting</option>
                    <option value="Risiko Tinggi">Risiko Tinggi</option>
                  </>
                )}
                {posyanduTab === 'jadwal' && (
                  <>
                    <option value="Terjadwal">Terjadwal</option>
                    <option value="Selesai">Selesai</option>
                    <option value="Dibatalkan">Dibatalkan</option>
                  </>
                )}
              </select>
            </div>
            <div className="flex items-center gap-2">
              <label htmlFor="pos-search" className="text-slate-600">Cari:</label>
              <input
                id="pos-search"
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="kata kunci pencarian"
                className="w-48 rounded-sm border border-[#d2d6de] bg-white px-2.5 py-1 text-xs outline-none focus:border-[#3c8dbc]"
              />
            </div>
          </div>

          {/* Tables */}
          <div className="overflow-x-auto p-4">
            {posyanduTab === 'unit' && (
              <table className="w-full border-collapse border border-[#dcdcdc] text-xs">
                <thead className="bg-[#cfd4da] text-[#333333]">
                  <tr>
                    <th className="w-10 border border-[#c5cbd2] px-2 py-2 text-center font-bold">NO</th>
                    <th className="w-20 border border-[#c5cbd2] px-2 py-2 text-center font-bold">AKSI</th>
                    <th className="border border-[#c5cbd2] px-3 py-2 text-left font-bold">NAMA POSYANDU</th>
                    <th className="border border-[#c5cbd2] px-3 py-2 text-left font-bold">DUSUN &amp; ALAMAT</th>
                    <th className="border border-[#c5cbd2] px-3 py-2 text-left font-bold">KETUA KADER</th>
                    <th className="w-24 border border-[#c5cbd2] px-2 py-2 text-center font-bold">JML KADER</th>
                    <th className="border border-[#c5cbd2] px-3 py-2 text-left font-bold">JADWAL RUTIN</th>
                    <th className="w-24 border border-[#c5cbd2] px-2 py-2 text-center font-bold">STATUS</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredUnits.length === 0 ? (
                    <tr><td colSpan={8} className="border border-[#e5e5e5] py-6 text-center text-slate-500">Tidak ada data yang tersedia pada tabel ini</td></tr>
                  ) : (
                    filteredUnits.map((u, idx) => (
                      <tr key={u.id} className={idx % 2 === 1 ? 'bg-[#f9f9f9]' : 'bg-white'}>
                        <td className="border border-[#e5e5e5] px-2 py-2 text-center font-mono">{idx + 1}</td>
                        <td className="border border-[#e5e5e5] px-2 py-2">
                          <div className="flex items-center justify-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingUnit(u);
                                setUnitForm({ nama: u.nama, dusun: u.dusun, alamat: u.alamat, ketuaKader: u.ketuaKader, noHp: u.noHp, jumlahKader: u.jumlahKader, jadwalRutin: u.jadwalRutin, status: u.status });
                                setUnitModalOpen(true);
                              }}
                              className="inline-flex h-6 w-6 items-center justify-center rounded-sm bg-[#f39c12] text-white hover:bg-[#d68910]"
                              title="Ubah"
                            >
                              <Pencil className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setPosyanduList((prev) => prev.filter((x) => x.id !== u.id));
                                onNotify(`Unit "${u.nama}" dihapus.`);
                              }}
                              className="inline-flex h-6 w-6 items-center justify-center rounded-sm bg-[#dd4b39] text-white hover:bg-[#c23321]"
                              title="Hapus"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        </td>
                        <td className="border border-[#e5e5e5] px-3 py-2 font-semibold text-slate-800">{u.nama}</td>
                        <td className="border border-[#e5e5e5] px-3 py-2">
                          <div className="font-medium text-slate-700">{u.dusun}</div>
                          <div className="text-[11px] text-slate-500">{u.alamat}</div>
                        </td>
                        <td className="border border-[#e5e5e5] px-3 py-2">
                          <div>{u.ketuaKader || '-'}</div>
                          {u.noHp && <div className="font-mono text-[11px] text-slate-500">{u.noHp}</div>}
                        </td>
                        <td className="border border-[#e5e5e5] px-2 py-2 text-center font-mono">{u.jumlahKader}</td>
                        <td className="border border-[#e5e5e5] px-3 py-2 text-slate-700">{u.jadwalRutin}</td>
                        <td className="border border-[#e5e5e5] px-2 py-2 text-center">
                          <span className={`inline-block rounded-sm border px-2 py-0.5 text-[10.5px] font-semibold ${statusPillClass(u.status)}`}>
                            {u.status}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            )}

            {posyanduTab === 'kunjungan' && (
              <table className="w-full border-collapse border border-[#dcdcdc] text-xs">
                <thead className="bg-[#cfd4da] text-[#333333]">
                  <tr>
                    <th className="w-10 border border-[#c5cbd2] px-2 py-2 text-center font-bold">NO</th>
                    <th className="w-20 border border-[#c5cbd2] px-2 py-2 text-center font-bold">AKSI</th>
                    <th className="border border-[#c5cbd2] px-2.5 py-2 text-center font-bold">TANGGAL</th>
                    <th className="border border-[#c5cbd2] px-3 py-2 text-left font-bold">NAMA &amp; NIK</th>
                    <th className="border border-[#c5cbd2] px-2.5 py-2 text-center font-bold">SASARAN</th>
                    <th className="border border-[#c5cbd2] px-3 py-2 text-left font-bold">POSYANDU / DUSUN</th>
                    <th className="border border-[#c5cbd2] px-3 py-2 text-center font-bold">BB / TB / TENSI</th>
                    <th className="border border-[#c5cbd2] px-3 py-2 text-left font-bold">LAYANAN</th>
                    <th className="border border-[#c5cbd2] px-2.5 py-2 text-center font-bold">STATUS GIZI</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredKunjungan.length === 0 ? (
                    <tr><td colSpan={9} className="border border-[#e5e5e5] py-6 text-center text-slate-500">Tidak ada data yang tersedia pada tabel ini</td></tr>
                  ) : (
                    filteredKunjungan.map((k, idx) => (
                      <tr key={k.id} className={idx % 2 === 1 ? 'bg-[#f9f9f9]' : 'bg-white'}>
                        <td className="border border-[#e5e5e5] px-2 py-2 text-center font-mono">{idx + 1}</td>
                        <td className="border border-[#e5e5e5] px-2 py-2">
                          <div className="flex items-center justify-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingKj(k);
                                setKjForm({ tanggal: k.tanggal, posyanduId: k.posyanduId, kategori: k.kategori, nik: k.nik, nama: k.nama, jk: k.jk, umurLabel: k.umurLabel, dusun: k.dusun, beratKg: k.beratKg, tinggiCm: k.tinggiCm, lingkarLenganCm: k.lingkarLenganCm, tensi: k.tensi, layanan: k.layanan, statusGizi: k.statusGizi, catatan: k.catatan });
                                setKjModalOpen(true);
                              }}
                              className="inline-flex h-6 w-6 items-center justify-center rounded-sm bg-[#f39c12] text-white hover:bg-[#d68910]"
                              title="Ubah"
                            >
                              <Pencil className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setKunjunganList((prev) => prev.filter((x) => x.id !== k.id));
                                onNotify(`Data kunjungan "${k.nama}" dihapus.`);
                              }}
                              className="inline-flex h-6 w-6 items-center justify-center rounded-sm bg-[#dd4b39] text-white hover:bg-[#c23321]"
                              title="Hapus"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        </td>
                        <td className="border border-[#e5e5e5] px-2.5 py-2 text-center font-mono whitespace-nowrap">{formatDisplayDate(k.tanggal)}</td>
                        <td className="border border-[#e5e5e5] px-3 py-2">
                          <div className="font-semibold text-slate-800">{k.nama}</div>
                          <div className="font-mono text-[11px] text-slate-500">{k.nik || '-'} · {k.jk} · {k.umurLabel || '-'}</div>
                        </td>
                        <td className="border border-[#e5e5e5] px-2.5 py-2 text-center">{k.kategori}</td>
                        <td className="border border-[#e5e5e5] px-3 py-2">
                          <div>{posyanduById[k.posyanduId]?.nama ?? '-'}</div>
                          <div className="text-[11px] text-slate-500">{k.dusun}</div>
                        </td>
                        <td className="border border-[#e5e5e5] px-3 py-2 text-center font-mono text-[11px] whitespace-nowrap">
                          {k.beratKg} kg / {k.tinggiCm} cm{k.tensi ? ` / ${k.tensi}` : ''}
                        </td>
                        <td className="border border-[#e5e5e5] px-3 py-2">
                          <div>{k.layanan}</div>
                          {k.catatan && <div className="text-[11px] text-slate-500">{k.catatan}</div>}
                        </td>
                        <td className="border border-[#e5e5e5] px-2.5 py-2 text-center whitespace-nowrap">
                          <span className={`inline-block rounded-sm border px-2 py-0.5 text-[10.5px] font-semibold ${statusPillClass(k.statusGizi)}`}>
                            {k.statusGizi}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            )}

            {posyanduTab === 'jadwal' && (
              <table className="w-full border-collapse border border-[#dcdcdc] text-xs">
                <thead className="bg-[#cfd4da] text-[#333333]">
                  <tr>
                    <th className="w-10 border border-[#c5cbd2] px-2 py-2 text-center font-bold">NO</th>
                    <th className="w-20 border border-[#c5cbd2] px-2 py-2 text-center font-bold">AKSI</th>
                    <th className="border border-[#c5cbd2] px-2.5 py-2 text-center font-bold">TANGGAL</th>
                    <th className="border border-[#c5cbd2] px-2.5 py-2 text-center font-bold">WAKTU</th>
                    <th className="border border-[#c5cbd2] px-3 py-2 text-left font-bold">POSYANDU</th>
                    <th className="border border-[#c5cbd2] px-3 py-2 text-left font-bold">KEGIATAN</th>
                    <th className="border border-[#c5cbd2] px-3 py-2 text-left font-bold">LOKASI &amp; PETUGAS</th>
                    <th className="border border-[#c5cbd2] px-2.5 py-2 text-center font-bold">STATUS</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredJadwal.length === 0 ? (
                    <tr><td colSpan={8} className="border border-[#e5e5e5] py-6 text-center text-slate-500">Tidak ada data yang tersedia pada tabel ini</td></tr>
                  ) : (
                    filteredJadwal.map((j, idx) => (
                      <tr key={j.id} className={idx % 2 === 1 ? 'bg-[#f9f9f9]' : 'bg-white'}>
                        <td className="border border-[#e5e5e5] px-2 py-2 text-center font-mono">{idx + 1}</td>
                        <td className="border border-[#e5e5e5] px-2 py-2">
                          <div className="flex items-center justify-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingJdw(j);
                                setJdwForm({ posyanduId: j.posyanduId, tanggal: j.tanggal, waktu: j.waktu, kegiatan: j.kegiatan, lokasi: j.lokasi, petugas: j.petugas, sasaran: j.sasaran, status: j.status });
                                setJdwModalOpen(true);
                              }}
                              className="inline-flex h-6 w-6 items-center justify-center rounded-sm bg-[#f39c12] text-white hover:bg-[#d68910]"
                              title="Ubah"
                            >
                              <Pencil className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setJadwalList((prev) => prev.filter((x) => x.id !== j.id));
                                onNotify('Jadwal Posyandu dihapus.');
                              }}
                              className="inline-flex h-6 w-6 items-center justify-center rounded-sm bg-[#dd4b39] text-white hover:bg-[#c23321]"
                              title="Hapus"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        </td>
                        <td className="border border-[#e5e5e5] px-2.5 py-2 text-center font-mono whitespace-nowrap">{formatDisplayDate(j.tanggal)}</td>
                        <td className="border border-[#e5e5e5] px-2.5 py-2 text-center font-mono whitespace-nowrap">{j.waktu}</td>
                        <td className="border border-[#e5e5e5] px-3 py-2 font-semibold">{posyanduById[j.posyanduId]?.nama ?? '-'}</td>
                        <td className="border border-[#e5e5e5] px-3 py-2">
                          <div>{j.kegiatan}</div>
                          <div className="text-[11px] text-slate-500">Sasaran: {j.sasaran}</div>
                        </td>
                        <td className="border border-[#e5e5e5] px-3 py-2">
                          <div>{j.lokasi}</div>
                          <div className="text-[11px] text-slate-500">{j.petugas}</div>
                        </td>
                        <td className="border border-[#e5e5e5] px-2.5 py-2 text-center">
                          <span className={`inline-block rounded-sm border px-2 py-0.5 text-[10.5px] font-semibold ${statusPillClass(j.status)}`}>
                            {j.status}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            )}
          </div>
        </section>

        {/* Modal Unit Posyandu */}
        {unitModalOpen && (
          <div className="fixed inset-0 z-[300] flex items-center justify-center bg-slate-900/50 p-4" onClick={() => setUnitModalOpen(false)}>
            <form onSubmit={handleSaveUnit} onClick={(e) => e.stopPropagation()} className="w-full max-w-md overflow-hidden rounded-sm border border-[#d2d6de] bg-white shadow-xl">
              <div className="flex items-center justify-between bg-[#3c8dbc] px-4 py-2.5 text-white">
                <span className="text-sm font-bold">{editingUnit ? 'Ubah Unit Posyandu' : 'Tambah Unit Posyandu'}</span>
                <button type="button" onClick={() => setUnitModalOpen(false)}><X className="h-4 w-4" /></button>
              </div>
              <div className="space-y-3 p-4 text-xs">
                <div>
                  <label className="mb-1 block font-bold text-slate-700">Nama Posyandu *</label>
                  <input type="text" required value={unitForm.nama} onChange={(e) => setUnitForm({ ...unitForm, nama: e.target.value })} placeholder="Posyandu Melati I" className="w-full rounded-sm border border-[#d2d6de] px-2.5 py-1.5" />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block font-bold text-slate-700">Dusun</label>
                    <select value={unitForm.dusun} onChange={(e) => setUnitForm({ ...unitForm, dusun: e.target.value })} className="w-full rounded-sm border border-[#d2d6de] bg-white px-2.5 py-1.5">
                      {dusunList.map((d) => <option key={d} value={d}>{d}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block font-bold text-slate-700">Jumlah Kader</label>
                    <input type="number" min="1" value={unitForm.jumlahKader} onChange={(e) => setUnitForm({ ...unitForm, jumlahKader: Number(e.target.value) || 1 })} className="w-full rounded-sm border border-[#d2d6de] px-2.5 py-1.5 font-mono" />
                  </div>
                </div>
                <div>
                  <label className="mb-1 block font-bold text-slate-700">Alamat / Lokasi</label>
                  <input type="text" value={unitForm.alamat} onChange={(e) => setUnitForm({ ...unitForm, alamat: e.target.value })} className="w-full rounded-sm border border-[#d2d6de] px-2.5 py-1.5" />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block font-bold text-slate-700">Ketua Kader</label>
                    <input type="text" value={unitForm.ketuaKader} onChange={(e) => setUnitForm({ ...unitForm, ketuaKader: e.target.value })} className="w-full rounded-sm border border-[#d2d6de] px-2.5 py-1.5" />
                  </div>
                  <div>
                    <label className="mb-1 block font-bold text-slate-700">No. HP</label>
                    <input type="text" value={unitForm.noHp} onChange={(e) => setUnitForm({ ...unitForm, noHp: e.target.value })} className="w-full rounded-sm border border-[#d2d6de] px-2.5 py-1.5 font-mono" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block font-bold text-slate-700">Jadwal Rutin</label>
                    <input type="text" value={unitForm.jadwalRutin} onChange={(e) => setUnitForm({ ...unitForm, jadwalRutin: e.target.value })} placeholder="Setiap tanggal 5" className="w-full rounded-sm border border-[#d2d6de] px-2.5 py-1.5" />
                  </div>
                  <div>
                    <label className="mb-1 block font-bold text-slate-700">Status</label>
                    <select value={unitForm.status} onChange={(e) => setUnitForm({ ...unitForm, status: e.target.value as 'Aktif' | 'Tidak Aktif' })} className="w-full rounded-sm border border-[#d2d6de] bg-white px-2.5 py-1.5">
                      <option value="Aktif">Aktif</option>
                      <option value="Tidak Aktif">Tidak Aktif</option>
                    </select>
                  </div>
                </div>
              </div>
              <div className="flex justify-end gap-2 border-t border-[#e5e5e5] bg-slate-50 px-4 py-2.5">
                <button type="button" onClick={() => setUnitModalOpen(false)} className="rounded-sm border border-[#d2d6de] bg-white px-3 py-1.5 text-xs font-semibold">Batal</button>
                <button type="submit" className="rounded-sm bg-[#00a65a] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#008d4c]">Simpan</button>
              </div>
            </form>
          </div>
        )}

        {/* Modal Kunjungan & Gizi */}
        {kjModalOpen && (
          <div className="fixed inset-0 z-[300] flex items-center justify-center bg-slate-900/50 p-4" onClick={() => setKjModalOpen(false)}>
            <form onSubmit={handleSaveKj} onClick={(e) => e.stopPropagation()} className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-sm border border-[#d2d6de] bg-white shadow-xl">
              <div className="flex items-center justify-between bg-[#3c8dbc] px-4 py-2.5 text-white">
                <span className="text-sm font-bold">{editingKj ? 'Ubah Kunjungan Posyandu' : 'Catat Kunjungan & Gizi'}</span>
                <button type="button" onClick={() => setKjModalOpen(false)}><X className="h-4 w-4" /></button>
              </div>
              <div className="space-y-3 p-4 text-xs">
                <ResidentPicker
                  residents={residents}
                  onPick={(r) => {
                    const age = computeAgeOnYear(r.tanggalLahir);
                    setKjForm((prev) => ({
                      ...prev,
                      nik: r.nik || '',
                      nama: r.nama,
                      jk: r.jk,
                      umurLabel: age >= 0 ? `${age} thn` : '',
                      dusun: r.dusun || prev.dusun,
                      kategori: age >= 0 && age <= 5 ? 'Balita' : age >= 60 ? 'Lansia' : prev.kategori,
                    }));
                  }}
                />
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block font-bold text-slate-700">Tanggal</label>
                    <input type="date" required value={kjForm.tanggal} onChange={(e) => setKjForm({ ...kjForm, tanggal: e.target.value })} className="w-full rounded-sm border border-[#d2d6de] px-2.5 py-1.5 font-mono" />
                  </div>
                  <div>
                    <label className="mb-1 block font-bold text-slate-700">Unit Posyandu</label>
                    <select value={kjForm.posyanduId} onChange={(e) => setKjForm({ ...kjForm, posyanduId: e.target.value })} className="w-full rounded-sm border border-[#d2d6de] bg-white px-2.5 py-1.5">
                      {posyanduList.map((u) => <option key={u.id} value={u.id}>{u.nama}</option>)}
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block font-bold text-slate-700">Nama Lengkap *</label>
                    <input type="text" required value={kjForm.nama} onChange={(e) => setKjForm({ ...kjForm, nama: e.target.value })} className="w-full rounded-sm border border-[#d2d6de] px-2.5 py-1.5" />
                  </div>
                  <div>
                    <label className="mb-1 block font-bold text-slate-700">NIK</label>
                    <input type="text" value={kjForm.nik} onChange={(e) => setKjForm({ ...kjForm, nik: e.target.value })} className="w-full rounded-sm border border-[#d2d6de] px-2.5 py-1.5 font-mono" />
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="mb-1 block font-bold text-slate-700">Sasaran</label>
                    <select value={kjForm.kategori} onChange={(e) => setKjForm({ ...kjForm, kategori: e.target.value as PosyanduKunjungan['kategori'] })} className="w-full rounded-sm border border-[#d2d6de] bg-white px-2.5 py-1.5">
                      <option value="Balita">Balita</option>
                      <option value="Ibu Hamil">Ibu Hamil</option>
                      <option value="Lansia">Lansia</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block font-bold text-slate-700">Jenis Kelamin</label>
                    <select value={kjForm.jk} onChange={(e) => setKjForm({ ...kjForm, jk: e.target.value as 'L' | 'P' })} className="w-full rounded-sm border border-[#d2d6de] bg-white px-2.5 py-1.5">
                      <option value="L">Laki-laki</option>
                      <option value="P">Perempuan</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block font-bold text-slate-700">Usia</label>
                    <input type="text" value={kjForm.umurLabel} onChange={(e) => setKjForm({ ...kjForm, umurLabel: e.target.value })} placeholder="2 thn 4 bln" className="w-full rounded-sm border border-[#d2d6de] px-2.5 py-1.5" />
                  </div>
                </div>
                <div className="grid grid-cols-4 gap-2">
                  <div>
                    <label className="mb-1 block font-bold text-slate-700">BB (kg)</label>
                    <input type="number" step="0.1" min="0" value={kjForm.beratKg} onChange={(e) => setKjForm({ ...kjForm, beratKg: Number(e.target.value) || 0 })} className="w-full rounded-sm border border-[#d2d6de] px-2 py-1.5 font-mono" />
                  </div>
                  <div>
                    <label className="mb-1 block font-bold text-slate-700">TB (cm)</label>
                    <input type="number" step="0.1" min="0" value={kjForm.tinggiCm} onChange={(e) => setKjForm({ ...kjForm, tinggiCm: Number(e.target.value) || 0 })} className="w-full rounded-sm border border-[#d2d6de] px-2 py-1.5 font-mono" />
                  </div>
                  <div>
                    <label className="mb-1 block font-bold text-slate-700">LiLA (cm)</label>
                    <input type="number" step="0.1" min="0" value={kjForm.lingkarLenganCm ?? 0} onChange={(e) => setKjForm({ ...kjForm, lingkarLenganCm: Number(e.target.value) || 0 })} className="w-full rounded-sm border border-[#d2d6de] px-2 py-1.5 font-mono" />
                  </div>
                  <div>
                    <label className="mb-1 block font-bold text-slate-700">Tensi</label>
                    <input type="text" value={kjForm.tensi ?? ''} onChange={(e) => setKjForm({ ...kjForm, tensi: e.target.value })} placeholder="120/80" className="w-full rounded-sm border border-[#d2d6de] px-2 py-1.5 font-mono" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block font-bold text-slate-700">Dusun</label>
                    <select value={kjForm.dusun} onChange={(e) => setKjForm({ ...kjForm, dusun: e.target.value })} className="w-full rounded-sm border border-[#d2d6de] bg-white px-2.5 py-1.5">
                      {dusunList.map((d) => <option key={d} value={d}>{d}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block font-bold text-slate-700">Status Gizi / Kondisi</label>
                    <select value={kjForm.statusGizi} onChange={(e) => setKjForm({ ...kjForm, statusGizi: e.target.value as PosyanduKunjungan['statusGizi'] })} className="w-full rounded-sm border border-[#d2d6de] bg-white px-2.5 py-1.5">
                      <option value="Normal">Normal</option>
                      <option value="Gizi Kurang">Gizi Kurang</option>
                      <option value="Gizi Buruk">Gizi Buruk</option>
                      <option value="Stunting">Stunting</option>
                      <option value="Risiko Tinggi">Risiko Tinggi</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="mb-1 block font-bold text-slate-700">Layanan yang Diberikan</label>
                  <input type="text" value={kjForm.layanan} onChange={(e) => setKjForm({ ...kjForm, layanan: e.target.value })} placeholder="Penimbangan, Vitamin A, PMT, Konseling" className="w-full rounded-sm border border-[#d2d6de] px-2.5 py-1.5" />
                </div>
                <div>
                  <label className="mb-1 block font-bold text-slate-700">Catatan Kader / Bidan</label>
                  <textarea rows={2} value={kjForm.catatan} onChange={(e) => setKjForm({ ...kjForm, catatan: e.target.value })} className="w-full rounded-sm border border-[#d2d6de] px-2.5 py-1.5" />
                </div>
              </div>
              <div className="flex justify-end gap-2 border-t border-[#e5e5e5] bg-slate-50 px-4 py-2.5">
                <button type="button" onClick={() => setKjModalOpen(false)} className="rounded-sm border border-[#d2d6de] bg-white px-3 py-1.5 text-xs font-semibold">Batal</button>
                <button type="submit" className="rounded-sm bg-[#00a65a] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#008d4c]">Simpan</button>
              </div>
            </form>
          </div>
        )}

        {/* Modal Jadwal Posyandu */}
        {jdwModalOpen && (
          <div className="fixed inset-0 z-[300] flex items-center justify-center bg-slate-900/50 p-4" onClick={() => setJdwModalOpen(false)}>
            <form onSubmit={handleSaveJdw} onClick={(e) => e.stopPropagation()} className="w-full max-w-md overflow-hidden rounded-sm border border-[#d2d6de] bg-white shadow-xl">
              <div className="flex items-center justify-between bg-[#3c8dbc] px-4 py-2.5 text-white">
                <span className="text-sm font-bold">{editingJdw ? 'Ubah Jadwal Posyandu' : 'Tambah Jadwal Posyandu'}</span>
                <button type="button" onClick={() => setJdwModalOpen(false)}><X className="h-4 w-4" /></button>
              </div>
              <div className="space-y-3 p-4 text-xs">
                <div>
                  <label className="mb-1 block font-bold text-slate-700">Unit Posyandu</label>
                  <select value={jdwForm.posyanduId} onChange={(e) => setJdwForm({ ...jdwForm, posyanduId: e.target.value })} className="w-full rounded-sm border border-[#d2d6de] bg-white px-2.5 py-1.5">
                    {posyanduList.map((u) => <option key={u.id} value={u.id}>{u.nama}</option>)}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block font-bold text-slate-700">Tanggal</label>
                    <input type="date" required value={jdwForm.tanggal} onChange={(e) => setJdwForm({ ...jdwForm, tanggal: e.target.value })} className="w-full rounded-sm border border-[#d2d6de] px-2.5 py-1.5 font-mono" />
                  </div>
                  <div>
                    <label className="mb-1 block font-bold text-slate-700">Waktu</label>
                    <input type="text" value={jdwForm.waktu} onChange={(e) => setJdwForm({ ...jdwForm, waktu: e.target.value })} placeholder="08:00 - 11:00" className="w-full rounded-sm border border-[#d2d6de] px-2.5 py-1.5 font-mono" />
                  </div>
                </div>
                <div>
                  <label className="mb-1 block font-bold text-slate-700">Kegiatan *</label>
                  <input type="text" required value={jdwForm.kegiatan} onChange={(e) => setJdwForm({ ...jdwForm, kegiatan: e.target.value })} className="w-full rounded-sm border border-[#d2d6de] px-2.5 py-1.5" />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block font-bold text-slate-700">Lokasi</label>
                    <input type="text" value={jdwForm.lokasi} onChange={(e) => setJdwForm({ ...jdwForm, lokasi: e.target.value })} className="w-full rounded-sm border border-[#d2d6de] px-2.5 py-1.5" />
                  </div>
                  <div>
                    <label className="mb-1 block font-bold text-slate-700">Petugas</label>
                    <input type="text" value={jdwForm.petugas} onChange={(e) => setJdwForm({ ...jdwForm, petugas: e.target.value })} className="w-full rounded-sm border border-[#d2d6de] px-2.5 py-1.5" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block font-bold text-slate-700">Sasaran</label>
                    <input type="text" value={jdwForm.sasaran} onChange={(e) => setJdwForm({ ...jdwForm, sasaran: e.target.value })} className="w-full rounded-sm border border-[#d2d6de] px-2.5 py-1.5" />
                  </div>
                  <div>
                    <label className="mb-1 block font-bold text-slate-700">Status</label>
                    <select value={jdwForm.status} onChange={(e) => setJdwForm({ ...jdwForm, status: e.target.value as PosyanduJadwal['status'] })} className="w-full rounded-sm border border-[#d2d6de] bg-white px-2.5 py-1.5">
                      <option value="Terjadwal">Terjadwal</option>
                      <option value="Selesai">Selesai</option>
                      <option value="Dibatalkan">Dibatalkan</option>
                    </select>
                  </div>
                </div>
              </div>
              <div className="flex justify-end gap-2 border-t border-[#e5e5e5] bg-slate-50 px-4 py-2.5">
                <button type="button" onClick={() => setJdwModalOpen(false)} className="rounded-sm border border-[#d2d6de] bg-white px-3 py-1.5 text-xs font-semibold">Batal</button>
                <button type="submit" className="rounded-sm bg-[#00a65a] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#008d4c]">Simpan</button>
              </div>
            </form>
          </div>
        )}
      </div>
    );
  }

  // =========================================================
  // MODE 2: VAKSIN
  // =========================================================
  if (mode === 'vaksin') {
    const q = search.trim().toLowerCase();
    const filteredVaksin = vaksinList.filter((v) => {
      if (dusunFilter && v.dusun !== dusunFilter) return false;
      if (yearFilter && extractYear(v.tanggal) !== yearFilter) return false;
      if (katFilter && v.kategori !== katFilter) return false;
      if (dosisFilter && v.dosis !== dosisFilter) return false;
      if (!q) return true;
      return (
        v.nama.toLowerCase().includes(q) ||
        v.nik.toLowerCase().includes(q) ||
        v.jenisVaksin.toLowerCase().includes(q) ||
        v.lokasi.toLowerCase().includes(q) ||
        v.noBatch.toLowerCase().includes(q)
      );
    });

    const totalVaksin = vaksinList.length;
    const lengkapCount = vaksinList.filter(
      (v) => v.dosis === 'Lengkap' || v.dosis === 'Booster 1' || v.dosis === 'Booster 2'
    ).length;
    const dosis1Count = vaksinList.filter((v) => v.dosis === 'Dosis 1').length;
    const cakupanPct = totalVaksin > 0 ? Math.round((lengkapCount / totalVaksin) * 100) : 0;

    const rekapByDusun = dusunList.map((d) => {
      const list = vaksinList.filter((v) => v.dusun === d && (!yearFilter || extractYear(v.tanggal) === yearFilter));
      const d1 = list.filter((v) => v.dosis === 'Dosis 1').length;
      const d2 = list.filter((v) => v.dosis === 'Dosis 2').length;
      const booster = list.filter((v) => v.dosis === 'Booster 1' || v.dosis === 'Booster 2').length;
      const lengkap = list.filter((v) => v.dosis === 'Lengkap').length;
      const total = list.length;
      const pct = total > 0 ? Math.round(((booster + lengkap) / total) * 100) : 0;
      return { dusun: d, d1, d2, booster, lengkap, total, pct };
    });

    const handleSaveVaksin = (e: FormEvent) => {
      e.preventDefault();
      if (!vaksinForm.nama.trim() || !vaksinForm.jenisVaksin.trim()) return;
      if (editingVaksin) {
        setVaksinList((prev) =>
          prev.map((v) => (v.id === editingVaksin.id ? { ...v, ...vaksinForm, nama: vaksinForm.nama.trim() } : v))
        );
        onNotify(`Data vaksin "${vaksinForm.nama.trim()}" diperbarui.`);
      } else {
        setVaksinList((prev) => [{ ...vaksinForm, nama: vaksinForm.nama.trim(), id: `vk-${Date.now()}` }, ...prev]);
        onNotify(`Data vaksinasi "${vaksinForm.nama.trim()}" ditambahkan.`);
      }
      recordSidebarUpdate('kesehatan', 'vaksin');
      setVaksinModalOpen(false);
    };

    const printVaksin = () => {
      if (vaksinTab === 'data') {
        printReportTemplate({
          title: 'Daftar Penerima Vaksin & Imunisasi',
          subtitle: `Dusun: ${dusunFilter || 'Semua'} | Tahun: ${yearFilter || 'Semua'} | Kategori: ${katFilter || 'Semua'}`,
          identity: state.identity,
          officials: state.officials,
          orientation: 'landscape',
          columns: [
            { label: 'No', align: 'center', width: '4%', mono: true },
            { label: 'Tanggal', align: 'center', width: '9%', mono: true },
            { label: 'NIK', width: '14%', mono: true },
            { label: 'Nama', width: '16%' },
            { label: 'Dusun', width: '10%' },
            { label: 'Kategori', width: '13%' },
            { label: 'Jenis Vaksin', width: '11%' },
            { label: 'Dosis', align: 'center', width: '9%' },
            { label: 'Lokasi / Batch', width: '14%' },
          ],
          rows: filteredVaksin.map((v, i) => [
            i + 1, formatDisplayDate(v.tanggal), v.nik || '-', `${v.nama} (${v.jk}, ${v.umur} th)`, v.dusun, v.kategori, v.jenisVaksin, v.dosis, `${v.lokasi || '-'}${v.noBatch ? ` / ${v.noBatch}` : ''}`,
          ]),
        });
      } else {
        printReportTemplate({
          title: 'Rekapitulasi Cakupan Vaksinasi per Dusun',
          identity: state.identity,
          officials: state.officials,
          columns: [
            { label: 'No', align: 'center', width: '6%', mono: true },
            { label: 'Dusun', width: '24%' },
            { label: 'Dosis 1', align: 'center', width: '12%', mono: true },
            { label: 'Dosis 2', align: 'center', width: '12%', mono: true },
            { label: 'Booster', align: 'center', width: '12%', mono: true },
            { label: 'Lengkap', align: 'center', width: '12%', mono: true },
            { label: 'Total', align: 'center', width: '10%', mono: true },
            { label: 'Tuntas (%)', align: 'center', width: '12%', mono: true },
          ],
          rows: rekapByDusun.map((r, i) => [i + 1, r.dusun, r.d1, r.d2, r.booster, r.lengkap, r.total, `${r.pct}%`]),
        });
      }
    };

    const excelVaksin = () => {
      if (vaksinTab === 'data') {
        downloadExcelTemplate({
          filename: 'data-vaksin-desa',
          sheetName: 'Data Vaksin',
          title: 'Daftar Penerima Vaksin & Imunisasi',
          identity: state.identity,
          headers: ['No', 'Tanggal', 'NIK', 'Nama', 'JK', 'Umur', 'Dusun', 'Kategori', 'Jenis Vaksin', 'Dosis', 'Lokasi', 'No Batch', 'Petugas', 'Keterangan'],
          rows: filteredVaksin.map((v, i) => [
            i + 1, v.tanggal, v.nik, v.nama, v.jk, v.umur, v.dusun, v.kategori, v.jenisVaksin, v.dosis, v.lokasi, v.noBatch, v.petugas, v.keterangan,
          ]),
        });
      } else {
        downloadExcelTemplate({
          filename: 'rekap-cakupan-vaksin',
          sheetName: 'Rekap Vaksin',
          title: 'Rekapitulasi Cakupan Vaksinasi per Dusun',
          identity: state.identity,
          headers: ['No', 'Dusun', 'Dosis 1', 'Dosis 2', 'Booster', 'Lengkap', 'Total', 'Tuntas (%)'],
          rows: rekapByDusun.map((r, i) => [i + 1, r.dusun, r.d1, r.d2, r.booster, r.lengkap, r.total, `${r.pct}%`]),
        });
      }
      onNotify('Berkas Excel (.xlsx) data Vaksin berhasil diunduh.');
    };

    return (
      <div className="space-y-3">
        {renderModuleNav()}

        {/* KPI Cards */}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="rounded-sm border border-[#d2d6de] border-t-[3px] border-t-[#3c8dbc] bg-white p-3.5">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Total Vaksinasi</p>
            <p className="mt-1 font-mono text-2xl font-bold text-[#3c8dbc]">{totalVaksin}</p>
            <p className="text-[11px] text-slate-500">catatan penerima vaksin</p>
          </div>
          <div className="rounded-sm border border-[#d2d6de] border-t-[3px] border-t-[#00a65a] bg-white p-3.5">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Lengkap / Booster</p>
            <p className="mt-1 font-mono text-2xl font-bold text-[#00a65a]">{lengkapCount}</p>
            <p className="text-[11px] text-slate-500">dosis tuntas</p>
          </div>
          <div className="rounded-sm border border-[#d2d6de] border-t-[3px] border-t-[#f39c12] bg-white p-3.5">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Baru Dosis 1</p>
            <p className="mt-1 font-mono text-2xl font-bold text-[#f39c12]">{dosis1Count}</p>
            <p className="text-[11px] text-slate-500">menunggu dosis lanjutan</p>
          </div>
          <div className="rounded-sm border border-[#d2d6de] border-t-[3px] border-t-[#605ca8] bg-white p-3.5">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Cakupan Tuntas</p>
            <p className="mt-1 font-mono text-2xl font-bold text-[#605ca8]">{cakupanPct}%</p>
            <p className="text-[11px] text-slate-500">dari total tercatat</p>
          </div>
        </div>

        <section className="rounded-sm border border-[#d2d6de] border-t-[3px] border-t-[#00c0ef] bg-white shadow-[0_1px_1px_rgba(0,0,0,0.06)]">
          <div className="flex flex-wrap items-center border-b border-[#CBD5E1] bg-[#E8F1F8]/70 text-[12.5px]" role="tablist" aria-label="Sub Menu Vaksin">
            <button
              type="button"
              role="tab"
              aria-selected={vaksinTab === 'data'}
              onClick={() => setVaksinTab('data')}
              className={`inline-flex h-[40px] shrink-0 items-center gap-2 whitespace-nowrap px-4 border-r border-[#CBD5E1]/70 transition-colors ${
                vaksinTab === 'data'
                  ? 'bg-white text-[#0077B6] font-bold border-b-2 border-b-[#0077B6] -mb-px shadow-[0_1px_0_#fff]'
                  : 'font-medium text-[#334155] hover:bg-white/65 hover:text-[#0F172A]'
              }`}
            >
              <Syringe className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Data Penerima Vaksin</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={vaksinTab === 'rekap'}
              onClick={() => setVaksinTab('rekap')}
              className={`inline-flex h-[40px] shrink-0 items-center gap-2 whitespace-nowrap px-4 border-r border-[#CBD5E1]/70 transition-colors ${
                vaksinTab === 'rekap'
                  ? 'bg-white text-[#0077B6] font-bold border-b-2 border-b-[#0077B6] -mb-px shadow-[0_1px_0_#fff]'
                  : 'font-medium text-[#334155] hover:bg-white/65 hover:text-[#0F172A]'
              }`}
            >
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Rekap Cakupan</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 border-b border-[#f0f0f0] px-4 py-3">
            <button
              type="button"
              onClick={() => {
                setEditingVaksin(null);
                setVaksinForm({
                  tanggal: getTodayIso(),
                  nik: '',
                  nama: '',
                  jk: 'L',
                  umur: 0,
                  dusun: dusunList[0] ?? 'Krajan',
                  kategori: 'Imunisasi Dasar Balita',
                  jenisVaksin: '',
                  dosis: 'Dosis 1',
                  lokasi: '',
                  noBatch: '',
                  petugas: '',
                  keterangan: '',
                });
                setVaksinModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-sm bg-[#00a65a] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#008d4c]"
            >
              <Plus className="h-3.5 w-3.5 stroke-[2.5]" />
              <span>Tambah Vaksinasi</span>
            </button>
            <ExportDropdown onPrint={printVaksin} onExcel={excelVaksin} />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#f0f0f0] px-4 py-2.5 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              {vaksinTab === 'data' && (
                <>
                  <select value={katFilter} onChange={(e) => setKatFilter(e.target.value)} className="rounded-sm border border-[#d2d6de] bg-white px-2.5 py-1.5 outline-none focus:border-[#3c8dbc]">
                    <option value="">Semua Kategori</option>
                    <option value="Imunisasi Dasar Balita">Imunisasi Dasar Balita</option>
                    <option value="COVID-19">COVID-19</option>
                    <option value="HPV">HPV</option>
                    <option value="Tetanus (TT)">Tetanus (TT)</option>
                    <option value="Influenza">Influenza</option>
                    <option value="Lainnya">Lainnya</option>
                  </select>
                  <select value={dosisFilter} onChange={(e) => setDosisFilter(e.target.value)} className="rounded-sm border border-[#d2d6de] bg-white px-2.5 py-1.5 outline-none focus:border-[#3c8dbc]">
                    <option value="">Semua Dosis</option>
                    <option value="Dosis 1">Dosis 1</option>
                    <option value="Dosis 2">Dosis 2</option>
                    <option value="Booster 1">Booster 1</option>
                    <option value="Booster 2">Booster 2</option>
                    <option value="Lengkap">Lengkap</option>
                  </select>
                  <select value={dusunFilter} onChange={(e) => setDusunFilter(e.target.value)} className="rounded-sm border border-[#d2d6de] bg-white px-2.5 py-1.5 outline-none focus:border-[#3c8dbc]">
                    <option value="">Semua Dusun</option>
                    {dusunList.map((d) => <option key={d} value={d}>{d}</option>)}
                  </select>
                </>
              )}
              <select value={yearFilter} onChange={(e) => setYearFilter(e.target.value)} className="rounded-sm border border-[#d2d6de] bg-white px-2.5 py-1.5 outline-none focus:border-[#3c8dbc]">
                <option value="">Semua Tahun</option>
                {yearOptions.map((y) => <option key={y} value={y}>{y}</option>)}
              </select>
            </div>
            {vaksinTab === 'data' && (
              <div className="flex items-center gap-2">
                <label htmlFor="vaksin-search" className="text-slate-600">Cari:</label>
                <input
                  id="vaksin-search"
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="kata kunci pencarian"
                  className="w-48 rounded-sm border border-[#d2d6de] bg-white px-2.5 py-1 text-xs outline-none focus:border-[#3c8dbc]"
                />
              </div>
            )}
          </div>

          <div className="overflow-x-auto p-4">
            {vaksinTab === 'data' ? (
              <table className="w-full border-collapse border border-[#dcdcdc] text-xs">
                <thead className="bg-[#cfd4da] text-[#333333]">
                  <tr>
                    <th className="w-10 border border-[#c5cbd2] px-2 py-2 text-center font-bold">NO</th>
                    <th className="w-20 border border-[#c5cbd2] px-2 py-2 text-center font-bold">AKSI</th>
                    <th className="border border-[#c5cbd2] px-2.5 py-2 text-center font-bold">TANGGAL</th>
                    <th className="border border-[#c5cbd2] px-3 py-2 text-left font-bold">PENERIMA &amp; NIK</th>
                    <th className="border border-[#c5cbd2] px-3 py-2 text-left font-bold">DUSUN</th>
                    <th className="border border-[#c5cbd2] px-3 py-2 text-left font-bold">KATEGORI &amp; VAKSIN</th>
                    <th className="border border-[#c5cbd2] px-2.5 py-2 text-center font-bold">DOSIS</th>
                    <th className="border border-[#c5cbd2] px-3 py-2 text-left font-bold">LOKASI / BATCH</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredVaksin.length === 0 ? (
                    <tr><td colSpan={8} className="border border-[#e5e5e5] py-6 text-center text-slate-500">Tidak ada data yang tersedia pada tabel ini</td></tr>
                  ) : (
                    filteredVaksin.map((v, idx) => (
                      <tr key={v.id} className={idx % 2 === 1 ? 'bg-[#f9f9f9]' : 'bg-white'}>
                        <td className="border border-[#e5e5e5] px-2 py-2 text-center font-mono">{idx + 1}</td>
                        <td className="border border-[#e5e5e5] px-2 py-2">
                          <div className="flex items-center justify-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingVaksin(v);
                                setVaksinForm({ tanggal: v.tanggal, nik: v.nik, nama: v.nama, jk: v.jk, umur: v.umur, dusun: v.dusun, kategori: v.kategori, jenisVaksin: v.jenisVaksin, dosis: v.dosis, lokasi: v.lokasi, noBatch: v.noBatch, petugas: v.petugas, keterangan: v.keterangan });
                                setVaksinModalOpen(true);
                              }}
                              className="inline-flex h-6 w-6 items-center justify-center rounded-sm bg-[#f39c12] text-white hover:bg-[#d68910]"
                              title="Ubah"
                            >
                              <Pencil className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setVaksinList((prev) => prev.filter((x) => x.id !== v.id));
                                onNotify(`Data vaksin "${v.nama}" dihapus.`);
                              }}
                              className="inline-flex h-6 w-6 items-center justify-center rounded-sm bg-[#dd4b39] text-white hover:bg-[#c23321]"
                              title="Hapus"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        </td>
                        <td className="border border-[#e5e5e5] px-2.5 py-2 text-center font-mono whitespace-nowrap">{formatDisplayDate(v.tanggal)}</td>
                        <td className="border border-[#e5e5e5] px-3 py-2">
                          <div className="font-semibold text-slate-800">{v.nama}</div>
                          <div className="font-mono text-[11px] text-slate-500">{v.nik || '-'} · {v.jk} · {v.umur} thn</div>
                        </td>
                        <td className="border border-[#e5e5e5] px-3 py-2">{v.dusun}</td>
                        <td className="border border-[#e5e5e5] px-3 py-2">
                          <div className="font-medium text-slate-800">{v.jenisVaksin}</div>
                          <div className="text-[11px] text-slate-500">{v.kategori}</div>
                        </td>
                        <td className="border border-[#e5e5e5] px-2.5 py-2 text-center whitespace-nowrap">
                          <span className={`inline-block rounded-sm border px-2 py-0.5 text-[10.5px] font-semibold ${statusPillClass(v.dosis)}`}>
                            {v.dosis}
                          </span>
                        </td>
                        <td className="border border-[#e5e5e5] px-3 py-2">
                          <div>{v.lokasi || '-'}</div>
                          <div className="font-mono text-[11px] text-slate-500">
                            {v.noBatch ? `Batch: ${v.noBatch}` : ''}{v.petugas ? ` · ${v.petugas}` : ''}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            ) : (
              <table className="w-full border-collapse border border-[#dcdcdc] text-xs">
                <thead className="bg-[#cfd4da] text-[#333333]">
                  <tr>
                    <th className="w-10 border border-[#c5cbd2] px-2 py-2 text-center font-bold">NO</th>
                    <th className="border border-[#c5cbd2] px-3 py-2 text-left font-bold">DUSUN</th>
                    <th className="w-24 border border-[#c5cbd2] px-2 py-2 text-center font-bold">DOSIS 1</th>
                    <th className="w-24 border border-[#c5cbd2] px-2 py-2 text-center font-bold">DOSIS 2</th>
                    <th className="w-24 border border-[#c5cbd2] px-2 py-2 text-center font-bold">BOOSTER</th>
                    <th className="w-24 border border-[#c5cbd2] px-2 py-2 text-center font-bold">LENGKAP</th>
                    <th className="w-20 border border-[#c5cbd2] px-2 py-2 text-center font-bold">TOTAL</th>
                    <th className="w-44 border border-[#c5cbd2] px-3 py-2 text-center font-bold">CAPAIAN TUNTAS</th>
                  </tr>
                </thead>
                <tbody>
                  {rekapByDusun.map((r, idx) => (
                    <tr key={r.dusun} className={idx % 2 === 1 ? 'bg-[#f9f9f9]' : 'bg-white'}>
                      <td className="border border-[#e5e5e5] px-2 py-2 text-center font-mono">{idx + 1}</td>
                      <td className="border border-[#e5e5e5] px-3 py-2 font-semibold">{r.dusun}</td>
                      <td className="border border-[#e5e5e5] px-2 py-2 text-center font-mono">{r.d1}</td>
                      <td className="border border-[#e5e5e5] px-2 py-2 text-center font-mono">{r.d2}</td>
                      <td className="border border-[#e5e5e5] px-2 py-2 text-center font-mono">{r.booster}</td>
                      <td className="border border-[#e5e5e5] px-2 py-2 text-center font-mono">{r.lengkap}</td>
                      <td className="border border-[#e5e5e5] px-2 py-2 text-center font-mono font-bold">{r.total}</td>
                      <td className="border border-[#e5e5e5] px-3 py-2">
                        <div className="flex items-center gap-2">
                          <ProgressSvgBar percent={r.pct} color={r.pct >= 70 ? '#00a65a' : '#3c8dbc'} />
                          <span className="w-9 text-right font-mono text-[11px] font-semibold">{r.pct}%</span>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </section>

        {/* Modal Vaksinasi */}
        {vaksinModalOpen && (
          <div className="fixed inset-0 z-[300] flex items-center justify-center bg-slate-900/50 p-4" onClick={() => setVaksinModalOpen(false)}>
            <form onSubmit={handleSaveVaksin} onClick={(e) => e.stopPropagation()} className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-sm border border-[#d2d6de] bg-white shadow-xl">
              <div className="flex items-center justify-between bg-[#3c8dbc] px-4 py-2.5 text-white">
                <span className="text-sm font-bold">{editingVaksin ? 'Ubah Data Vaksinasi' : 'Tambah Data Vaksinasi'}</span>
                <button type="button" onClick={() => setVaksinModalOpen(false)}><X className="h-4 w-4" /></button>
              </div>
              <div className="space-y-3 p-4 text-xs">
                <ResidentPicker
                  residents={residents}
                  onPick={(r) => {
                    const age = computeAgeOnYear(r.tanggalLahir);
                    setVaksinForm((prev) => ({
                      ...prev,
                      nik: r.nik || '',
                      nama: r.nama,
                      jk: r.jk,
                      umur: age >= 0 ? age : 0,
                      dusun: r.dusun || prev.dusun,
                    }));
                  }}
                />
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block font-bold text-slate-700">Tanggal Vaksin</label>
                    <input type="date" required value={vaksinForm.tanggal} onChange={(e) => setVaksinForm({ ...vaksinForm, tanggal: e.target.value })} className="w-full rounded-sm border border-[#d2d6de] px-2.5 py-1.5 font-mono" />
                  </div>
                  <div>
                    <label className="mb-1 block font-bold text-slate-700">Dusun</label>
                    <select value={vaksinForm.dusun} onChange={(e) => setVaksinForm({ ...vaksinForm, dusun: e.target.value })} className="w-full rounded-sm border border-[#d2d6de] bg-white px-2.5 py-1.5">
                      {dusunList.map((d) => <option key={d} value={d}>{d}</option>)}
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block font-bold text-slate-700">Nama Penerima *</label>
                    <input type="text" required value={vaksinForm.nama} onChange={(e) => setVaksinForm({ ...vaksinForm, nama: e.target.value })} className="w-full rounded-sm border border-[#d2d6de] px-2.5 py-1.5" />
                  </div>
                  <div>
                    <label className="mb-1 block font-bold text-slate-700">NIK</label>
                    <input type="text" value={vaksinForm.nik} onChange={(e) => setVaksinForm({ ...vaksinForm, nik: e.target.value })} className="w-full rounded-sm border border-[#d2d6de] px-2.5 py-1.5 font-mono" />
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="mb-1 block font-bold text-slate-700">Jenis Kelamin</label>
                    <select value={vaksinForm.jk} onChange={(e) => setVaksinForm({ ...vaksinForm, jk: e.target.value as 'L' | 'P' })} className="w-full rounded-sm border border-[#d2d6de] bg-white px-2.5 py-1.5">
                      <option value="L">Laki-laki</option>
                      <option value="P">Perempuan</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block font-bold text-slate-700">Umur (thn)</label>
                    <input type="number" min="0" value={vaksinForm.umur} onChange={(e) => setVaksinForm({ ...vaksinForm, umur: Number(e.target.value) || 0 })} className="w-full rounded-sm border border-[#d2d6de] px-2.5 py-1.5 font-mono" />
                  </div>
                  <div>
                    <label className="mb-1 block font-bold text-slate-700">Dosis</label>
                    <select value={vaksinForm.dosis} onChange={(e) => setVaksinForm({ ...vaksinForm, dosis: e.target.value as VaksinRecord['dosis'] })} className="w-full rounded-sm border border-[#d2d6de] bg-white px-2.5 py-1.5">
                      <option value="Dosis 1">Dosis 1</option>
                      <option value="Dosis 2">Dosis 2</option>
                      <option value="Booster 1">Booster 1</option>
                      <option value="Booster 2">Booster 2</option>
                      <option value="Lengkap">Lengkap</option>
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block font-bold text-slate-700">Kategori</label>
                    <select value={vaksinForm.kategori} onChange={(e) => setVaksinForm({ ...vaksinForm, kategori: e.target.value as VaksinRecord['kategori'] })} className="w-full rounded-sm border border-[#d2d6de] bg-white px-2.5 py-1.5">
                      <option value="Imunisasi Dasar Balita">Imunisasi Dasar Balita</option>
                      <option value="COVID-19">COVID-19</option>
                      <option value="HPV">HPV</option>
                      <option value="Tetanus (TT)">Tetanus (TT)</option>
                      <option value="Influenza">Influenza</option>
                      <option value="Lainnya">Lainnya</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block font-bold text-slate-700">Jenis Vaksin *</label>
                    <input type="text" required value={vaksinForm.jenisVaksin} onChange={(e) => setVaksinForm({ ...vaksinForm, jenisVaksin: e.target.value })} placeholder="BCG / DPT / Pfizer / TT" className="w-full rounded-sm border border-[#d2d6de] px-2.5 py-1.5" />
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="mb-1 block font-bold text-slate-700">Lokasi / Faskes</label>
                    <input type="text" value={vaksinForm.lokasi} onChange={(e) => setVaksinForm({ ...vaksinForm, lokasi: e.target.value })} className="w-full rounded-sm border border-[#d2d6de] px-2 py-1.5" />
                  </div>
                  <div>
                    <label className="mb-1 block font-bold text-slate-700">No. Batch</label>
                    <input type="text" value={vaksinForm.noBatch} onChange={(e) => setVaksinForm({ ...vaksinForm, noBatch: e.target.value })} className="w-full rounded-sm border border-[#d2d6de] px-2 py-1.5 font-mono" />
                  </div>
                  <div>
                    <label className="mb-1 block font-bold text-slate-700">Petugas</label>
                    <input type="text" value={vaksinForm.petugas} onChange={(e) => setVaksinForm({ ...vaksinForm, petugas: e.target.value })} className="w-full rounded-sm border border-[#d2d6de] px-2 py-1.5" />
                  </div>
                </div>
                <div>
                  <label className="mb-1 block font-bold text-slate-700">Keterangan / KIPI</label>
                  <input type="text" value={vaksinForm.keterangan} onChange={(e) => setVaksinForm({ ...vaksinForm, keterangan: e.target.value })} className="w-full rounded-sm border border-[#d2d6de] px-2.5 py-1.5" />
                </div>
              </div>
              <div className="flex justify-end gap-2 border-t border-[#e5e5e5] bg-slate-50 px-4 py-2.5">
                <button type="button" onClick={() => setVaksinModalOpen(false)} className="rounded-sm border border-[#d2d6de] bg-white px-3 py-1.5 text-xs font-semibold">Batal</button>
                <button type="submit" className="rounded-sm bg-[#00a65a] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#008d4c]">Simpan</button>
              </div>
            </form>
          </div>
        )}
      </div>
    );
  }

  // =========================================================
  // MODE 3: PEMANTAUAN KESEHATAN
  // =========================================================
  const q = search.trim().toLowerCase();
  const filteredPm = pemantauanList.filter((p) => {
    if (dusunFilter && p.dusun !== dusunFilter) return false;
    if (yearFilter && extractYear(p.tanggal) !== yearFilter) return false;
    if (katFilter && p.kategori !== katFilter) return false;
    if (risikoFilter && p.risiko !== risikoFilter) return false;
    if (statusFilter && p.status !== statusFilter) return false;
    if (!q) return true;
    return (
      p.nama.toLowerCase().includes(q) ||
      p.nik.toLowerCase().includes(q) ||
      p.diagnosis.toLowerCase().includes(q) ||
      p.tindakLanjut.toLowerCase().includes(q)
    );
  });

  const pmAktif = pemantauanList.filter((p) => p.status === 'Dalam Pemantauan').length;
  const pmRujuk = pemantauanList.filter((p) => p.status === 'Rujuk Puskesmas' || p.status === 'Rujuk RS').length;
  const pmTinggi = pemantauanList.filter((p) => p.risiko === 'Tinggi').length;
  const pmSelesai = pemantauanList.filter((p) => p.status === 'Sembuh / Selesai').length;

  const kategoriList: PemantauanRecord['kategori'][] = [
    'Ibu Hamil',
    'Balita Stunting',
    'Lansia Rentan',
    'Penyakit Menular',
    'Penyakit Tidak Menular',
    'Pemulihan Pasca Rawat',
  ];

  const handleSavePm = (e: FormEvent) => {
    e.preventDefault();
    if (!pmForm.nama.trim() || !pmForm.diagnosis.trim()) return;
    if (editingPm) {
      setPemantauanList((prev) =>
        prev.map((p) => (p.id === editingPm.id ? { ...p, ...pmForm, nama: pmForm.nama.trim() } : p))
      );
      onNotify(`Pemantauan "${pmForm.nama.trim()}" diperbarui.`);
    } else {
      setPemantauanList((prev) => [{ ...pmForm, nama: pmForm.nama.trim(), id: `pm-${Date.now()}` }, ...prev]);
      onNotify(`Data pemantauan "${pmForm.nama.trim()}" ditambahkan.`);
    }
    recordSidebarUpdate('kesehatan', 'pemantauan-kesehatan');
    setPmModalOpen(false);
  };

  const printPm = () => {
    printReportTemplate({
      title: 'Laporan Pemantauan Kesehatan Warga',
      subtitle: `Dusun: ${dusunFilter || 'Semua'} | Tahun: ${yearFilter || 'Semua'}`,
      identity: state.identity,
      officials: state.officials,
      orientation: 'landscape',
      columns: [
        { label: 'No', align: 'center', width: '4%', mono: true },
        { label: 'Tanggal', align: 'center', width: '9%', mono: true },
        { label: 'Warga & NIK', width: '16%' },
        { label: 'Dusun', width: '9%' },
        { label: 'Kategori', width: '12%' },
        { label: 'Tanda Vital', align: 'center', width: '13%', mono: true },
        { label: 'Diagnosis & Tindak Lanjut', width: '21%' },
        { label: 'Risiko', align: 'center', width: '7%' },
        { label: 'Status', align: 'center', width: '9%' },
      ],
      rows: filteredPm.map((p, i) => [
        i + 1,
        formatDisplayDate(p.tanggal),
        `${p.nama} (${p.nik || '-'})`,
        p.dusun,
        p.kategori,
        `TD ${p.tensi || '-'} | ${p.suhuC}°C | ${p.beratKg}kg`,
        `${p.diagnosis}. ${p.tindakLanjut}`,
        p.risiko,
        p.status,
      ]),
    });
  };

  const excelPm = () => {
    downloadExcelTemplate({
      filename: 'pemantauan-kesehatan-warga',
      sheetName: 'Pemantauan Kesehatan',
      title: 'Laporan Pemantauan Kesehatan Warga',
      identity: state.identity,
      headers: ['No', 'Tanggal', 'NIK', 'Nama', 'JK', 'Umur', 'Dusun', 'Kategori', 'Diagnosis', 'Tensi', 'Suhu (C)', 'Berat (kg)', 'Tinggi (cm)', 'Gula Darah', 'Risiko', 'Status', 'Petugas', 'Tindak Lanjut'],
      rows: filteredPm.map((p, i) => [
        i + 1, p.tanggal, p.nik, p.nama, p.jk, p.umur, p.dusun, p.kategori, p.diagnosis, p.tensi, p.suhuC, p.beratKg, p.tinggiCm, p.gulaDarah ?? '', p.risiko, p.status, p.petugas, p.tindakLanjut,
      ]),
    });
    onNotify('Berkas Excel (.xlsx) Pemantauan Kesehatan berhasil diunduh.');
  };

  return (
    <div className="space-y-3">
      {renderModuleNav()}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-sm border border-[#d2d6de] border-t-[3px] border-t-[#f39c12] bg-white p-3.5">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Dalam Pemantauan</p>
          <p className="mt-1 font-mono text-2xl font-bold text-[#f39c12]">{pmAktif}</p>
          <p className="text-[11px] text-slate-500">kasus aktif dipantau</p>
        </div>
        <div className="rounded-sm border border-[#d2d6de] border-t-[3px] border-t-[#3c8dbc] bg-white p-3.5">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Dirujuk Faskes</p>
          <p className="mt-1 font-mono text-2xl font-bold text-[#3c8dbc]">{pmRujuk}</p>
          <p className="text-[11px] text-slate-500">Puskesmas / RS</p>
        </div>
        <div className="rounded-sm border border-[#d2d6de] border-t-[3px] border-t-[#dd4b39] bg-white p-3.5">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Risiko Tinggi</p>
          <p className="mt-1 font-mono text-2xl font-bold text-[#dd4b39]">{pmTinggi}</p>
          <p className="text-[11px] text-slate-500">prioritas penanganan</p>
        </div>
        <div className="rounded-sm border border-[#d2d6de] border-t-[3px] border-t-[#00a65a] bg-white p-3.5">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Sembuh / Selesai</p>
          <p className="mt-1 font-mono text-2xl font-bold text-[#00a65a]">{pmSelesai}</p>
          <p className="text-[11px] text-slate-500">dari {pemantauanList.length} total catatan</p>
        </div>
      </div>

      <section className="rounded-sm border border-[#d2d6de] border-t-[3px] border-t-[#00c0ef] bg-white shadow-[0_1px_1px_rgba(0,0,0,0.06)]">
        <div className="flex flex-wrap items-center border-b border-[#CBD5E1] bg-[#E8F1F8]/70 text-[12.5px]" role="tablist" aria-label="Sub Menu Pemantauan Kesehatan">
          <button
            type="button"
            role="tab"
            aria-selected={pemantauanTab === 'data'}
            onClick={() => setPemantauanTab('data')}
            className={`inline-flex h-[40px] shrink-0 items-center gap-2 whitespace-nowrap px-4 border-r border-[#CBD5E1]/70 transition-colors ${
              pemantauanTab === 'data'
                ? 'bg-white text-[#0077B6] font-bold border-b-2 border-b-[#0077B6] -mb-px shadow-[0_1px_0_#fff]'
                : 'font-medium text-[#334155] hover:bg-white/65 hover:text-[#0F172A]'
            }`}
          >
            <HeartPulse className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Catatan Pemantauan</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={pemantauanTab === 'ringkasan'}
            onClick={() => setPemantauanTab('ringkasan')}
            className={`inline-flex h-[40px] shrink-0 items-center gap-2 whitespace-nowrap px-4 border-r border-[#CBD5E1]/70 transition-colors ${
              pemantauanTab === 'ringkasan'
                ? 'bg-white text-[#0077B6] font-bold border-b-2 border-b-[#0077B6] -mb-px shadow-[0_1px_0_#fff]'
                : 'font-medium text-[#334155] hover:bg-white/65 hover:text-[#0F172A]'
            }`}
          >
            <Activity className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Ringkasan &amp; Statistik</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 border-b border-[#f0f0f0] px-4 py-3">
          <button
            type="button"
            onClick={() => {
              setEditingPm(null);
              setPmForm({
                tanggal: getTodayIso(),
                nik: '',
                nama: '',
                jk: 'L',
                umur: 0,
                dusun: dusunList[0] ?? 'Krajan',
                kategori: 'Ibu Hamil',
                diagnosis: '',
                tensi: '',
                suhuC: 36.5,
                beratKg: 0,
                tinggiCm: 0,
                gulaDarah: '',
                risiko: 'Rendah',
                status: 'Dalam Pemantauan',
                petugas: '',
                tindakLanjut: '',
              });
              setPmModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-sm bg-[#00a65a] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#008d4c]"
          >
            <Plus className="h-3.5 w-3.5 stroke-[2.5]" />
            <span>Tambah Pemantauan</span>
          </button>
          <ExportDropdown onPrint={printPm} onExcel={excelPm} />
        </div>

        {pemantauanTab === 'data' ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#f0f0f0] px-4 py-2.5 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <select value={katFilter} onChange={(e) => setKatFilter(e.target.value)} className="rounded-sm border border-[#d2d6de] bg-white px-2.5 py-1.5 outline-none focus:border-[#3c8dbc]">
                  <option value="">Semua Kategori</option>
                  {kategoriList.map((k) => <option key={k} value={k}>{k}</option>)}
                </select>
                <select value={risikoFilter} onChange={(e) => setRisikoFilter(e.target.value)} className="rounded-sm border border-[#d2d6de] bg-white px-2.5 py-1.5 outline-none focus:border-[#3c8dbc]">
                  <option value="">Semua Risiko</option>
                  <option value="Rendah">Rendah</option>
                  <option value="Sedang">Sedang</option>
                  <option value="Tinggi">Tinggi</option>
                </select>
                <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="rounded-sm border border-[#d2d6de] bg-white px-2.5 py-1.5 outline-none focus:border-[#3c8dbc]">
                  <option value="">Semua Status</option>
                  <option value="Dalam Pemantauan">Dalam Pemantauan</option>
                  <option value="Rujuk Puskesmas">Rujuk Puskesmas</option>
                  <option value="Rujuk RS">Rujuk RS</option>
                  <option value="Sembuh / Selesai">Sembuh / Selesai</option>
                </select>
                <select value={dusunFilter} onChange={(e) => setDusunFilter(e.target.value)} className="rounded-sm border border-[#d2d6de] bg-white px-2.5 py-1.5 outline-none focus:border-[#3c8dbc]">
                  <option value="">Semua Dusun</option>
                  {dusunList.map((d) => <option key={d} value={d}>{d}</option>)}
                </select>
                <select value={yearFilter} onChange={(e) => setYearFilter(e.target.value)} className="rounded-sm border border-[#d2d6de] bg-white px-2.5 py-1.5 outline-none focus:border-[#3c8dbc]">
                  <option value="">Semua Tahun</option>
                  {yearOptions.map((y) => <option key={y} value={y}>{y}</option>)}
                </select>
              </div>
              <div className="flex items-center gap-2">
                <label htmlFor="pm-search" className="text-slate-600">Cari:</label>
                <input
                  id="pm-search"
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="kata kunci pencarian"
                  className="w-48 rounded-sm border border-[#d2d6de] bg-white px-2.5 py-1 text-xs outline-none focus:border-[#3c8dbc]"
                />
              </div>
            </div>

            <div className="overflow-x-auto p-4">
              <table className="w-full border-collapse border border-[#dcdcdc] text-xs">
                <thead className="bg-[#cfd4da] text-[#333333]">
                  <tr>
                    <th className="w-10 border border-[#c5cbd2] px-2 py-2 text-center font-bold">NO</th>
                    <th className="w-20 border border-[#c5cbd2] px-2 py-2 text-center font-bold">AKSI</th>
                    <th className="border border-[#c5cbd2] px-2.5 py-2 text-center font-bold">TANGGAL</th>
                    <th className="border border-[#c5cbd2] px-3 py-2 text-left font-bold">WARGA &amp; DUSUN</th>
                    <th className="border border-[#c5cbd2] px-3 py-2 text-left font-bold">KATEGORI &amp; DIAGNOSIS</th>
                    <th className="border border-[#c5cbd2] px-3 py-2 text-center font-bold">TANDA VITAL</th>
                    <th className="border border-[#c5cbd2] px-2.5 py-2 text-center font-bold">RISIKO</th>
                    <th className="border border-[#c5cbd2] px-2.5 py-2 text-center font-bold">STATUS</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredPm.length === 0 ? (
                    <tr><td colSpan={8} className="border border-[#e5e5e5] py-6 text-center text-slate-500">Tidak ada data yang tersedia pada tabel ini</td></tr>
                  ) : (
                    filteredPm.map((p, idx) => (
                      <tr key={p.id} className={idx % 2 === 1 ? 'bg-[#f9f9f9]' : 'bg-white'}>
                        <td className="border border-[#e5e5e5] px-2 py-2 text-center font-mono">{idx + 1}</td>
                        <td className="border border-[#e5e5e5] px-2 py-2">
                          <div className="flex items-center justify-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingPm(p);
                                setPmForm({ tanggal: p.tanggal, nik: p.nik, nama: p.nama, jk: p.jk, umur: p.umur, dusun: p.dusun, kategori: p.kategori, diagnosis: p.diagnosis, tensi: p.tensi, suhuC: p.suhuC, beratKg: p.beratKg, tinggiCm: p.tinggiCm, gulaDarah: p.gulaDarah, risiko: p.risiko, status: p.status, petugas: p.petugas, tindakLanjut: p.tindakLanjut });
                                setPmModalOpen(true);
                              }}
                              className="inline-flex h-6 w-6 items-center justify-center rounded-sm bg-[#f39c12] text-white hover:bg-[#d68910]"
                              title="Ubah"
                            >
                              <Pencil className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setPemantauanList((prev) => prev.filter((x) => x.id !== p.id));
                                onNotify(`Data pemantauan "${p.nama}" dihapus.`);
                              }}
                              className="inline-flex h-6 w-6 items-center justify-center rounded-sm bg-[#dd4b39] text-white hover:bg-[#c23321]"
                              title="Hapus"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        </td>
                        <td className="border border-[#e5e5e5] px-2.5 py-2 text-center font-mono whitespace-nowrap">{formatDisplayDate(p.tanggal)}</td>
                        <td className="border border-[#e5e5e5] px-3 py-2">
                          <div className="font-semibold text-slate-800">{p.nama}</div>
                          <div className="text-[11px] text-slate-500"><span className="font-mono">{p.nik || '-'}</span> · {p.dusun} · {p.umur} thn</div>
                        </td>
                        <td className="border border-[#e5e5e5] px-3 py-2">
                          <div className="font-medium text-slate-800">{p.kategori}</div>
                          <div className="text-[11px] text-slate-600">{p.diagnosis}</div>
                          {p.tindakLanjut && <div className="text-[11px] text-slate-500">Tindak lanjut: {p.tindakLanjut}</div>}
                        </td>
                        <td className="border border-[#e5e5e5] px-3 py-2 text-center font-mono text-[11px] whitespace-nowrap">
                          <div>TD: {p.tensi || '-'} · {p.suhuC}°C</div>
                          <div className="text-slate-500">{p.beratKg} kg / {p.tinggiCm} cm{p.gulaDarah ? ` · GDS ${p.gulaDarah}` : ''}</div>
                        </td>
                        <td className="border border-[#e5e5e5] px-2.5 py-2 text-center whitespace-nowrap">
                          <span className={`inline-block rounded-sm border px-2 py-0.5 text-[10.5px] font-semibold ${statusPillClass(p.risiko)}`}>
                            {p.risiko}
                          </span>
                        </td>
                        <td className="border border-[#e5e5e5] px-2.5 py-2 text-center whitespace-nowrap">
                          <span className={`inline-block rounded-sm border px-2 py-0.5 text-[10.5px] font-semibold ${statusPillClass(p.status)}`}>
                            {p.status}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </>
        ) : (
          <div className="grid grid-cols-1 gap-4 p-4 lg:grid-cols-2">
            <div className="rounded-sm border border-[#e5e5e5] p-3.5">
              <h3 className="mb-3 border-b border-[#e5e5e5] pb-1.5 text-xs font-bold uppercase text-slate-700">
                Sebaran Berdasarkan Kategori
              </h3>
              <div className="space-y-2.5 text-xs">
                {kategoriList.map((k) => {
                  const count = pemantauanList.filter((p) => p.kategori === k).length;
                  const pct = pemantauanList.length > 0 ? Math.round((count / pemantauanList.length) * 100) : 0;
                  return (
                    <div key={k} className="space-y-1">
                      <div className="flex justify-between">
                        <span className="font-medium text-slate-700">{k}</span>
                        <span className="font-mono text-slate-600">{count} ({pct}%)</span>
                      </div>
                      <ProgressSvgBar percent={pct} color="#3c8dbc" />
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="rounded-sm border border-[#e5e5e5] p-3.5">
              <h3 className="mb-3 border-b border-[#e5e5e5] pb-1.5 text-xs font-bold uppercase text-slate-700">
                Sebaran Berdasarkan Dusun
              </h3>
              <div className="space-y-2.5 text-xs">
                {dusunList.map((d) => {
                  const count = pemantauanList.filter((p) => p.dusun === d).length;
                  const pct = pemantauanList.length > 0 ? Math.round((count / pemantauanList.length) * 100) : 0;
                  return (
                    <div key={d} className="space-y-1">
                      <div className="flex justify-between">
                        <span className="font-medium text-slate-700">{d}</span>
                        <span className="font-mono text-slate-600">{count} ({pct}%)</span>
                      </div>
                      <ProgressSvgBar percent={pct} color="#00a65a" />
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Modal Pemantauan Kesehatan */}
      {pmModalOpen && (
        <div className="fixed inset-0 z-[300] flex items-center justify-center bg-slate-900/50 p-4" onClick={() => setPmModalOpen(false)}>
          <form onSubmit={handleSavePm} onClick={(e) => e.stopPropagation()} className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-sm border border-[#d2d6de] bg-white shadow-xl">
            <div className="flex items-center justify-between bg-[#3c8dbc] px-4 py-2.5 text-white">
              <span className="text-sm font-bold">{editingPm ? 'Ubah Pemantauan Kesehatan' : 'Tambah Pemantauan Kesehatan'}</span>
              <button type="button" onClick={() => setPmModalOpen(false)}><X className="h-4 w-4" /></button>
            </div>
            <div className="space-y-3 p-4 text-xs">
              <ResidentPicker
                residents={residents}
                onPick={(r) => {
                  const age = computeAgeOnYear(r.tanggalLahir);
                  setPmForm((prev) => ({
                    ...prev,
                    nik: r.nik || '',
                    nama: r.nama,
                    jk: r.jk,
                    umur: age >= 0 ? age : 0,
                    dusun: r.dusun || prev.dusun,
                  }));
                }}
              />
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-bold text-slate-700">Tanggal Pemeriksaan</label>
                  <input type="date" required value={pmForm.tanggal} onChange={(e) => setPmForm({ ...pmForm, tanggal: e.target.value })} className="w-full rounded-sm border border-[#d2d6de] px-2.5 py-1.5 font-mono" />
                </div>
                <div>
                  <label className="mb-1 block font-bold text-slate-700">Dusun</label>
                  <select value={pmForm.dusun} onChange={(e) => setPmForm({ ...pmForm, dusun: e.target.value })} className="w-full rounded-sm border border-[#d2d6de] bg-white px-2.5 py-1.5">
                    {dusunList.map((d) => <option key={d} value={d}>{d}</option>)}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-bold text-slate-700">Nama Warga *</label>
                  <input type="text" required value={pmForm.nama} onChange={(e) => setPmForm({ ...pmForm, nama: e.target.value })} className="w-full rounded-sm border border-[#d2d6de] px-2.5 py-1.5" />
                </div>
                <div>
                  <label className="mb-1 block font-bold text-slate-700">NIK</label>
                  <input type="text" value={pmForm.nik} onChange={(e) => setPmForm({ ...pmForm, nik: e.target.value })} className="w-full rounded-sm border border-[#d2d6de] px-2.5 py-1.5 font-mono" />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="mb-1 block font-bold text-slate-700">JK</label>
                  <select value={pmForm.jk} onChange={(e) => setPmForm({ ...pmForm, jk: e.target.value as 'L' | 'P' })} className="w-full rounded-sm border border-[#d2d6de] bg-white px-2.5 py-1.5">
                    <option value="L">Laki-laki</option>
                    <option value="P">Perempuan</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-bold text-slate-700">Umur (thn)</label>
                  <input type="number" min="0" value={pmForm.umur} onChange={(e) => setPmForm({ ...pmForm, umur: Number(e.target.value) || 0 })} className="w-full rounded-sm border border-[#d2d6de] px-2.5 py-1.5 font-mono" />
                </div>
                <div>
                  <label className="mb-1 block font-bold text-slate-700">Kategori</label>
                  <select value={pmForm.kategori} onChange={(e) => setPmForm({ ...pmForm, kategori: e.target.value as PemantauanRecord['kategori'] })} className="w-full rounded-sm border border-[#d2d6de] bg-white px-2.5 py-1.5">
                    {kategoriList.map((k) => <option key={k} value={k}>{k}</option>)}
                  </select>
                </div>
              </div>
              <div>
                <label className="mb-1 block font-bold text-slate-700">Keluhan / Diagnosis *</label>
                <input type="text" required value={pmForm.diagnosis} onChange={(e) => setPmForm({ ...pmForm, diagnosis: e.target.value })} className="w-full rounded-sm border border-[#d2d6de] px-2.5 py-1.5" />
              </div>
              <div className="grid grid-cols-4 gap-2">
                <div>
                  <label className="mb-1 block font-bold text-slate-700">Tensi</label>
                  <input type="text" value={pmForm.tensi} onChange={(e) => setPmForm({ ...pmForm, tensi: e.target.value })} placeholder="120/80" className="w-full rounded-sm border border-[#d2d6de] px-2 py-1.5 font-mono" />
                </div>
                <div>
                  <label className="mb-1 block font-bold text-slate-700">Suhu (°C)</label>
                  <input type="number" step="0.1" value={pmForm.suhuC} onChange={(e) => setPmForm({ ...pmForm, suhuC: Number(e.target.value) || 0 })} className="w-full rounded-sm border border-[#d2d6de] px-2 py-1.5 font-mono" />
                </div>
                <div>
                  <label className="mb-1 block font-bold text-slate-700">BB (kg)</label>
                  <input type="number" step="0.1" min="0" value={pmForm.beratKg} onChange={(e) => setPmForm({ ...pmForm, beratKg: Number(e.target.value) || 0 })} className="w-full rounded-sm border border-[#d2d6de] px-2 py-1.5 font-mono" />
                </div>
                <div>
                  <label className="mb-1 block font-bold text-slate-700">TB (cm)</label>
                  <input type="number" step="0.1" min="0" value={pmForm.tinggiCm} onChange={(e) => setPmForm({ ...pmForm, tinggiCm: Number(e.target.value) || 0 })} className="w-full rounded-sm border border-[#d2d6de] px-2 py-1.5 font-mono" />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="mb-1 block font-bold text-slate-700">Gula Darah</label>
                  <input type="text" value={pmForm.gulaDarah ?? ''} onChange={(e) => setPmForm({ ...pmForm, gulaDarah: e.target.value })} placeholder="110 mg/dL" className="w-full rounded-sm border border-[#d2d6de] px-2 py-1.5 font-mono" />
                </div>
                <div>
                  <label className="mb-1 block font-bold text-slate-700">Risiko</label>
                  <select value={pmForm.risiko} onChange={(e) => setPmForm({ ...pmForm, risiko: e.target.value as PemantauanRecord['risiko'] })} className="w-full rounded-sm border border-[#d2d6de] bg-white px-2 py-1.5">
                    <option value="Rendah">Rendah</option>
                    <option value="Sedang">Sedang</option>
                    <option value="Tinggi">Tinggi</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-bold text-slate-700">Status</label>
                  <select value={pmForm.status} onChange={(e) => setPmForm({ ...pmForm, status: e.target.value as PemantauanRecord['status'] })} className="w-full rounded-sm border border-[#d2d6de] bg-white px-2 py-1.5">
                    <option value="Dalam Pemantauan">Dalam Pemantauan</option>
                    <option value="Rujuk Puskesmas">Rujuk Puskesmas</option>
                    <option value="Rujuk RS">Rujuk RS</option>
                    <option value="Sembuh / Selesai">Sembuh / Selesai</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="mb-1 block font-bold text-slate-700">Petugas Kesehatan</label>
                <input type="text" value={pmForm.petugas} onChange={(e) => setPmForm({ ...pmForm, petugas: e.target.value })} className="w-full rounded-sm border border-[#d2d6de] px-2.5 py-1.5" />
              </div>
              <div>
                <label className="mb-1 block font-bold text-slate-700">Tindak Lanjut / Obat</label>
                <textarea rows={2} value={pmForm.tindakLanjut} onChange={(e) => setPmForm({ ...pmForm, tindakLanjut: e.target.value })} className="w-full rounded-sm border border-[#d2d6de] px-2.5 py-1.5" />
              </div>
            </div>
            <div className="flex justify-end gap-2 border-t border-[#e5e5e5] bg-slate-50 px-4 py-2.5">
              <button type="button" onClick={() => setPmModalOpen(false)} className="rounded-sm border border-[#d2d6de] bg-white px-3 py-1.5 text-xs font-semibold">Batal</button>
              <button type="submit" className="rounded-sm bg-[#00a65a] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#008d4c]">Simpan</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
