import { type FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  BookOpen,
  Building2,
  ChevronLeft,
  ChevronRight,
  CornerUpRight,
  Download,
  Eye,
  HardHat,
  Layers,
  List,
  MapPin,
  Pencil,
  Plus,
  Printer,
  RotateCcw,
  Route,
  Trash2,
  Wrench,
  X,
} from 'lucide-react';
import { usePortal } from '../context/PortalContext';
import { ModuleSummaryCards } from './ModuleSummaryCards';
import { formatNumberID } from '../utils/formatters';
import { downloadExcelTemplate, printReportTemplate } from '../utils/exportTemplate';

export type InventarisMode = 'inventaris' | 'mutasi';
export type InventarisCategoryId =
  | 'semua'
  | 'tanah'
  | 'peralatan'
  | 'gedung'
  | 'jalan'
  | 'aset-lain'
  | 'konstruksi';

interface CategoryDef {
  id: InventarisCategoryId;
  label: string;
  description: string;
}

const CATEGORIES: CategoryDef[] = [
  {
    id: 'semua',
    label: 'Laporan Semua Aset',
    description: 'Ringkasan keseluruhan aset desa berdasarkan kategori dan asal perolehan barang.',
  },
  {
    id: 'tanah',
    label: 'Tanah',
    description: 'Informasi mengenai segala yang menyangkut dengan tanah (dalam hal ini tanah kas desa/aset desa).',
  },
  {
    id: 'peralatan',
    label: 'Peralatan Dan Mesin',
    description: 'Informasi mengenai peralatan dan mesin milik desa seperti kendaraan, komputer, printer, dan inventaris kantor lainnya.',
  },
  {
    id: 'gedung',
    label: 'Gedung dan Bangunan',
    description: 'Informasi mengenai gedung dan bangunan milik desa beserta dokumen gedung dan status tanah.',
  },
  {
    id: 'jalan',
    label: 'Jalan, Irigasi, dan Jaringan',
    description: 'Informasi mengenai jalan desa, saluran irigasi, drainase, dan jaringan utilitas milik desa.',
  },
  {
    id: 'aset-lain',
    label: 'Aset Tetap Lainnya',
    description: 'Informasi mengenai aset tetap lainnya seperti buku perpustakaan, koleksi kesenian, dan barang bercorak kebudayaan.',
  },
  {
    id: 'konstruksi',
    label: 'Konstruksi dalam pengerjaan',
    description: 'Informasi mengenai aset desa yang masih dalam tahap pelaksanaan atau pengerjaan konstruksi.',
  },
];

const ASSET_CATEGORIES = CATEGORIES.filter((c): c is CategoryDef & { id: Exclude<InventarisCategoryId, 'semua'> } => c.id !== 'semua');

export interface InventarisRecord {
  id: string;
  category: Exclude<InventarisCategoryId, 'semua'>;
  namaBarang: string;
  kodeBarang: string;
  kondisi: 'Baik' | 'Kurang Baik' | 'Rusak Berat';
  lokasi: string;
  dokTanggal: string;
  dokNomor: string;
  statusTanah: string;
  asalUsul: string;
  tahun: string;
  spesifikasi: string;
  luas?: number;
  merkType?: string;
  noPolisi?: string;
  noBpkb?: string;
  harga: number;
  keterangan: string;
}

export interface InventarisMutasiRecord extends InventarisRecord {
  jenisMutasi: 'Dihapus' | 'Rusak Berat' | 'Hibah' | 'Dijual' | 'Sumbangkan';
  tahunMutasi: string;
  tanggalMutasi: string;
  keteranganMutasi: string;
}

const STORAGE_KEY_ITEMS = 'opensid_inventaris_items_v1';
const STORAGE_KEY_MUTASI = 'opensid_inventaris_mutasi_v1';

const DEFAULT_ITEMS: InventarisRecord[] = [
  {
    id: 'inv-1',
    category: 'tanah',
    namaBarang: 'Tanah Kas Desa Blok Krajan',
    kodeBarang: '01.01.01.01.001 / 0001',
    kondisi: 'Baik',
    lokasi: 'Dusun Krajan RT 001 / RW 001',
    dokTanggal: '2012-06-18',
    dokNomor: 'SHM-10.02.04.01.0012',
    statusTanah: 'Hak Pakai',
    asalUsul: 'APBDes',
    tahun: '2012',
    spesifikasi: 'Luas 2.400 m² — Pertanian / Lahan Desa',
    luas: 2400,
    harga: 240000000,
    keterangan: 'Aset produktif kas desa',
  },
  {
    id: 'inv-2',
    category: 'peralatan',
    namaBarang: 'Komputer & Printer Layanan Desa',
    kodeBarang: '02.06.03.02.004 / 0002',
    kondisi: 'Baik',
    lokasi: 'Ruang Pelayanan Kantor Desa',
    dokTanggal: '2025-03-10',
    dokNomor: 'BAST/012/2025',
    statusTanah: '-',
    asalUsul: 'APBDes',
    tahun: '2025',
    spesifikasi: 'PC Core i5 / Printer InkTank',
    merkType: 'Lenovo Core i5 / Epson L3210',
    noPolisi: '-',
    noBpkb: '-',
    harga: 18500000,
    keterangan: 'Operasional administrasi kependudukan',
  },
  {
    id: 'inv-3',
    category: 'gedung',
    namaBarang: 'Gedung Kantor Desa',
    kodeBarang: '03.11.01.01.001 / 0001',
    kondisi: 'Baik',
    lokasi: 'Jl. Raya Desa No. 01',
    dokTanggal: '2019-08-22',
    dokNomor: 'IMB-503/118/2019',
    statusTanah: 'Milik Desa',
    asalUsul: 'Bantuan Pemerintah',
    tahun: '2019',
    spesifikasi: 'Bangunan permanen 1 lantai (180 m²)',
    harga: 450000000,
    keterangan: 'Pusat pemerintahan dan pelayanan warga',
  },
  {
    id: 'inv-4',
    category: 'jalan',
    namaBarang: 'Jalan Usaha Tani Dusun Wetan',
    kodeBarang: '04.13.01.02.002 / 0001',
    kondisi: 'Baik',
    lokasi: 'Dusun Wetan RT 003 / RW 002',
    dokTanggal: '2024-11-15',
    dokNomor: 'BAST/045/2024',
    statusTanah: 'Milik Desa',
    asalUsul: 'APBDes',
    tahun: '2024',
    spesifikasi: 'Panjang 450 m, Lebar 3 m (Rabat Beton)',
    harga: 185000000,
    keterangan: 'Akses distribusi hasil pertanian',
  },
  {
    id: 'inv-5',
    category: 'aset-lain',
    namaBarang: 'Koleksi Buku Perpustakaan Desa',
    kodeBarang: '05.17.01.01.001 / 0001',
    kondisi: 'Baik',
    lokasi: 'Balai Baca Desa',
    dokTanggal: '2023-05-04',
    dokNomor: 'BAST/009/2023',
    statusTanah: '-',
    asalUsul: 'Hibah',
    tahun: '2023',
    spesifikasi: '350 eksemplar buku umum & anak',
    harga: 12000000,
    keterangan: 'Hibah Dinas Perpustakaan Kabupaten',
  },
  {
    id: 'inv-6',
    category: 'konstruksi',
    namaBarang: 'Pembangunan Posyandu Melati',
    kodeBarang: '06.20.01.01.001 / 0001',
    kondisi: 'Baik',
    lokasi: 'Dusun Sawah Kidul RT 001 / RW 003',
    dokTanggal: '2026-02-01',
    dokNomor: 'SPK-02/2026',
    statusTanah: 'Milik Desa',
    asalUsul: 'Bantuan Kabupaten',
    tahun: '2026',
    spesifikasi: 'Progres fisik 65% (Target selesai Q3 2026)',
    harga: 95000000,
    keterangan: 'Dalam tahap pengerjaan',
  },
];

const ASAL_USUL_OPTIONS = ['Dibeli Sendiri', 'APBDes', 'Bantuan Pemerintah', 'Bantuan Provinsi', 'Bantuan Kabupaten', 'Hibah', 'Sumbangan', 'Swadaya', 'Lainnya'];
const STATUS_TANAH_OPTIONS = ['Milik Desa', 'Hak Pakai', 'Hak Milik', 'Tanah Negara', 'Pinjam Pakai', 'Lainnya', '-'];
const KONDISI_OPTIONS: InventarisRecord['kondisi'][] = ['Baik', 'Kurang Baik', 'Rusak Berat'];
const JENIS_MUTASI_OPTIONS: InventarisMutasiRecord['jenisMutasi'][] = ['Dihapus', 'Rusak Berat', 'Hibah', 'Dijual', 'Sumbangkan'];

type SortKey =
  | 'namaBarang'
  | 'kodeBarang'
  | 'kondisi'
  | 'lokasi'
  | 'dokTanggal'
  | 'dokNomor'
  | 'statusTanah'
  | 'asalUsul'
  | 'harga'
  | 'tahun'
  | 'category'
  | 'luas'
  | 'merkType'
  | 'noPolisi'
  | 'noBpkb';
type SummarySortKey = 'label' | 'keterangan' | 'dibeliSendiri' | 'pemerintah' | 'provinsi' | 'kabupaten' | 'sumbangan';

function loadJson<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function getCategoryLabel(id: InventarisCategoryId): string {
  return CATEGORIES.find((c) => c.id === id)?.label ?? 'Inventaris';
}

function formatRupiah(n: number): string {
  return formatNumberID(Number.isFinite(n) ? n : 0);
}

function formatDateID(iso: string): string {
  if (!iso) return '-';
  const parts = iso.split('-');
  if (parts.length !== 3) return iso;
  return `${parts[2]}-${parts[1]}-${parts[0]}`;
}

function classifyAsalBarang(asalUsul: string): 'dibeliSendiri' | 'pemerintah' | 'provinsi' | 'kabupaten' | 'sumbangan' {
  const s = (asalUsul ?? '').toLowerCase();
  if (s.includes('provinsi')) return 'provinsi';
  if (s.includes('kabupaten') || s.includes('kota')) return 'kabupaten';
  if (s.includes('pemerintah')) return 'pemerintah';
  if (s.includes('hibah') || s.includes('sumbang')) return 'sumbangan';
  return 'dibeliSendiri';
}

interface SummaryRow {
  id: Exclude<InventarisCategoryId, 'semua'>;
  label: string;
  keterangan: string;
  dibeliSendiri: number;
  pemerintah: number;
  provinsi: number;
  kabupaten: number;
  sumbangan: number;
  totalNilai: number;
}

interface InventarisPanelProps {
  onNotify?: (msg: string) => void;
}

export function InventarisPanel({ onNotify }: InventarisPanelProps) {
  const { state } = usePortal();
  const [mode, setMode] = useState<InventarisMode>('inventaris');
  const [category, setCategory] = useState<InventarisCategoryId>('semua');

  const [items, setItems] = useState<InventarisRecord[]>(() => loadJson(STORAGE_KEY_ITEMS, DEFAULT_ITEMS));
  const [mutasiItems, setMutasiItems] = useState<InventarisMutasiRecord[]>(() => loadJson(STORAGE_KEY_MUTASI, []));

  const [search, setSearch] = useState('');
  const [yearFilter, setYearFilter] = useState('all');
  const [asalFilter, setAsalFilter] = useState('all');
  const [pageSize, setPageSize] = useState(10);
  const [page, setPage] = useState(1);
  const [sortKey, setSortKey] = useState<SortKey>('namaBarang');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');

  const [summarySortKey, setSummarySortKey] = useState<SummarySortKey>('label');
  const [summarySortDir, setSummarySortDir] = useState<'asc' | 'desc'>('asc');

  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const exportRef = useRef<HTMLDivElement | null>(null);
  const navScrollRef = useRef<HTMLDivElement | null>(null);

  const slideTabs = (direction: 'left' | 'right') => {
    navScrollRef.current?.scrollBy({
      left: direction === 'left' ? -260 : 260,
      behavior: 'smooth',
    });
  };

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [mutasiTarget, setMutasiTarget] = useState<InventarisRecord | null>(null);
  const [mutasiForm, setMutasiForm] = useState({
    jenisMutasi: 'Rusak Berat' as InventarisMutasiRecord['jenisMutasi'],
    tanggalMutasi: new Date().toISOString().slice(0, 10),
    keteranganMutasi: '',
  });
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; nama: string; fromMutasi: boolean } | null>(null);

  const [form, setForm] = useState<Omit<InventarisRecord, 'id'>>({
    category: 'gedung',
    namaBarang: '',
    kodeBarang: '',
    kondisi: 'Baik',
    lokasi: '',
    dokTanggal: new Date().toISOString().slice(0, 10),
    dokNomor: '',
    statusTanah: 'Milik Desa',
    asalUsul: 'APBDes',
    tahun: String(new Date().getFullYear()),
    spesifikasi: '',
    harga: 0,
    keterangan: '',
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY_ITEMS, JSON.stringify(items));
    } catch { /* ignore */ }
  }, [items]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY_MUTASI, JSON.stringify(mutasiItems));
    } catch { /* ignore */ }
  }, [mutasiItems]);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (exportRef.current && !exportRef.current.contains(e.target as Node)) {
        setExportMenuOpen(false);
      }
    };
    if (exportMenuOpen) document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [exportMenuOpen]);

  const activeCategoryLabel = getCategoryLabel(category);
  const panelTitle =
    category === 'semua'
      ? mode === 'mutasi'
        ? 'Laporan Aset Yang Dihapus'
        : 'Laporan Keseluruhan Aset Desa'
      : `${mode === 'mutasi' ? 'Daftar Mutasi' : 'Daftar Inventaris'} ${activeCategoryLabel}`;

  const yearOptions = useMemo(() => {
    const set = new Set<string>(['2024', '2025', '2026', String(new Date().getFullYear())]);
    items.forEach((r) => r.tahun && set.add(r.tahun));
    mutasiItems.forEach((m) => m.tahunMutasi && set.add(m.tahunMutasi));
    return Array.from(set).sort((a, b) => Number(b) - Number(a));
  }, [items, mutasiItems]);

  // Summary rows for Laporan Semua Aset / Laporan Aset Yang Dihapus (exact screenshot layout)
  const summaryRows = useMemo<SummaryRow[]>(() => {
    const q = search.trim().toLowerCase();
    const sourceList: Array<InventarisRecord | InventarisMutasiRecord> = mode === 'mutasi' ? mutasiItems : items;
    const scoped = sourceList.filter((r) => {
      if (yearFilter !== 'all') {
        const y = mode === 'mutasi' ? (r as InventarisMutasiRecord).tahunMutasi : r.tahun;
        if (y !== yearFilter) return false;
      }
      return true;
    });

    const rows: SummaryRow[] = ASSET_CATEGORIES.map((cat) => {
      const matched = scoped.filter((r) => r.category === cat.id);
      const counts = { dibeliSendiri: 0, pemerintah: 0, provinsi: 0, kabupaten: 0, sumbangan: 0, totalNilai: 0 };
      matched.forEach((m) => {
        const bucket = classifyAsalBarang(m.asalUsul);
        counts[bucket] += 1;
        counts.totalNilai += Number(m.harga) || 0;
      });
      return {
        id: cat.id,
        label: cat.label,
        keterangan: cat.description,
        ...counts,
      };
    }).filter((r) => {
      if (!q) return true;
      return r.label.toLowerCase().includes(q) || r.keterangan.toLowerCase().includes(q);
    });

    return [...rows].sort((a, b) => {
      if (summarySortKey === 'label' || summarySortKey === 'keterangan') {
        const cmp = a[summarySortKey].localeCompare(b[summarySortKey], 'id');
        return summarySortDir === 'asc' ? cmp : -cmp;
      }
      return summarySortDir === 'asc'
        ? a[summarySortKey] - b[summarySortKey]
        : b[summarySortKey] - a[summarySortKey];
    });
  }, [mode, items, mutasiItems, yearFilter, search, summarySortKey, summarySortDir]);

  const summaryTotals = useMemo(
    () =>
      summaryRows.reduce(
        (acc, r) => ({
          dibeliSendiri: acc.dibeliSendiri + r.dibeliSendiri,
          pemerintah: acc.pemerintah + r.pemerintah,
          provinsi: acc.provinsi + r.provinsi,
          kabupaten: acc.kabupaten + r.kabupaten,
          sumbangan: acc.sumbangan + r.sumbangan,
          totalNilai: acc.totalNilai + r.totalNilai,
        }),
        { dibeliSendiri: 0, pemerintah: 0, provinsi: 0, kabupaten: 0, sumbangan: 0, totalNilai: 0 }
      ),
    [summaryRows]
  );

  // Detailed category rows
  const filteredList = useMemo(() => {
    const q = search.trim().toLowerCase();
    const base: Array<InventarisRecord | InventarisMutasiRecord> = mode === 'mutasi' ? mutasiItems : items;
    const filtered = base.filter((r) => {
      if (category !== 'semua' && r.category !== category) return false;
      if (yearFilter !== 'all') {
        const y = mode === 'mutasi' ? (r as InventarisMutasiRecord).tahunMutasi : r.tahun;
        if (y !== yearFilter) return false;
      }
      if (asalFilter !== 'all' && r.asalUsul !== asalFilter) return false;
      if (!q) return true;
      return (
        r.namaBarang.toLowerCase().includes(q) ||
        r.kodeBarang.toLowerCase().includes(q) ||
        r.lokasi.toLowerCase().includes(q) ||
        r.dokNomor.toLowerCase().includes(q) ||
        r.asalUsul.toLowerCase().includes(q) ||
        r.keterangan.toLowerCase().includes(q)
      );
    });

    return [...filtered].sort((a, b) => {
      if (sortKey === 'harga' || sortKey === 'luas') {
        const av = Number((a as unknown as Record<string, unknown>)[sortKey]) || 0;
        const bv = Number((b as unknown as Record<string, unknown>)[sortKey]) || 0;
        return sortDir === 'asc' ? av - bv : bv - av;
      }
      const av = String((a as unknown as Record<string, unknown>)[sortKey] ?? '').toLowerCase();
      const bv = String((b as unknown as Record<string, unknown>)[sortKey] ?? '').toLowerCase();
      const cmp = av.localeCompare(bv, 'id', { numeric: true });
      return sortDir === 'asc' ? cmp : -cmp;
    });
  }, [mode, items, mutasiItems, category, yearFilter, asalFilter, search, sortKey, sortDir]);

  const totalHarga = useMemo(
    () => filteredList.reduce((acc, r) => acc + (Number(r.harga) || 0), 0),
    [filteredList]
  );

  const activeRowsCount = category === 'semua' ? summaryRows.length : filteredList.length;
  const totalPages = Math.max(1, Math.ceil(activeRowsCount / pageSize));
  const safePage = Math.min(page, totalPages);
  const startIdx = (safePage - 1) * pageSize;
  const pageRows = filteredList.slice(startIdx, startIdx + pageSize);
  const summaryPageRows = summaryRows.slice(startIdx, startIdx + pageSize);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else {
      setSortKey(key);
      setSortDir('asc');
    }
  };

  const toggleSummarySort = (key: SummarySortKey) => {
    if (summarySortKey === key) setSummarySortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else {
      setSummarySortKey(key);
      setSummarySortDir('asc');
    }
  };

  const renderSortIcon = (key: SortKey) => {
    if (sortKey !== key) return <ArrowUpDown className="h-3 w-3 shrink-0 opacity-60" />;
    return sortDir === 'asc' ? <ArrowUp className="h-3 w-3 shrink-0" /> : <ArrowDown className="h-3 w-3 shrink-0" />;
  };

  const renderSummarySortIcon = (key: SummarySortKey) => {
    if (summarySortKey !== key) return <ArrowUpDown className="h-3 w-3 shrink-0 opacity-60" />;
    return summarySortDir === 'asc' ? <ArrowUp className="h-3 w-3 shrink-0" /> : <ArrowDown className="h-3 w-3 shrink-0" />;
  };

  const openAddModal = () => {
    setEditingId(null);
    setForm({
      category: category === 'semua' ? 'gedung' : category,
      namaBarang: '',
      kodeBarang: '',
      kondisi: 'Baik',
      lokasi: '',
      dokTanggal: new Date().toISOString().slice(0, 10),
      dokNomor: '',
      statusTanah: 'Milik Desa',
      asalUsul: 'APBDes',
      tahun: yearFilter !== 'all' ? yearFilter : String(new Date().getFullYear()),
      spesifikasi: '',
      luas: 0,
      merkType: '',
      noPolisi: '',
      noBpkb: '',
      harga: 0,
      keterangan: '',
    });
    setFormOpen(true);
  };

  const openEditModal = (rec: InventarisRecord) => {
    setEditingId(rec.id);
    setForm({
      category: rec.category,
      namaBarang: rec.namaBarang,
      kodeBarang: rec.kodeBarang,
      kondisi: rec.kondisi,
      lokasi: rec.lokasi,
      dokTanggal: rec.dokTanggal,
      dokNomor: rec.dokNomor,
      statusTanah: rec.statusTanah,
      asalUsul: rec.asalUsul,
      tahun: rec.tahun,
      spesifikasi: rec.spesifikasi,
      luas: rec.luas ?? 0,
      merkType: rec.merkType ?? '',
      noPolisi: rec.noPolisi ?? '',
      noBpkb: rec.noBpkb ?? '',
      harga: rec.harga,
      keterangan: rec.keterangan,
    });
    setFormOpen(true);
  };

  const handleSave = (e: FormEvent) => {
    e.preventDefault();
    if (!form.namaBarang.trim() || !form.kodeBarang.trim()) return;
    const cleaned = {
      ...form,
      namaBarang: form.namaBarang.trim(),
      kodeBarang: form.kodeBarang.trim(),
      harga: Math.max(0, Number(form.harga) || 0),
    };
    if (editingId) {
      setItems((prev) => prev.map((r) => (r.id === editingId ? { id: editingId, ...cleaned } : r)));
      onNotify?.(`Data inventaris "${cleaned.namaBarang}" diperbarui.`);
    } else {
      setItems((prev) => [{ id: `inv-${Date.now()}`, ...cleaned }, ...prev]);
      onNotify?.(`Data inventaris "${cleaned.namaBarang}" berhasil ditambahkan.`);
    }
    setFormOpen(false);
  };

  const handleConfirmMutasi = (e: FormEvent) => {
    e.preventDefault();
    if (!mutasiTarget) return;
    const mutRec: InventarisMutasiRecord = {
      ...mutasiTarget,
      jenisMutasi: mutasiForm.jenisMutasi,
      tanggalMutasi: mutasiForm.tanggalMutasi,
      tahunMutasi: mutasiForm.tanggalMutasi.slice(0, 4) || String(new Date().getFullYear()),
      keteranganMutasi: mutasiForm.keteranganMutasi.trim() || '-',
    };
    setMutasiItems((prev) => [mutRec, ...prev]);
    setItems((prev) => prev.filter((r) => r.id !== mutasiTarget.id));
    onNotify?.(`"${mutasiTarget.namaBarang}" dipindahkan ke Daftar Mutasi.`);
    setMutasiTarget(null);
  };

  const handleRestoreMutasi = (m: InventarisMutasiRecord) => {
    const { jenisMutasi: _j, tahunMutasi: _tm, tanggalMutasi: _tgl, keteranganMutasi: _km, ...rest } = m;
    setItems((prev) => [rest, ...prev]);
    setMutasiItems((prev) => prev.filter((x) => x.id !== m.id));
    onNotify?.(`"${m.namaBarang}" dikembalikan ke Daftar Inventaris.`);
  };

  const executeDelete = () => {
    if (!deleteTarget) return;
    if (deleteTarget.fromMutasi) {
      setMutasiItems((prev) => prev.filter((r) => r.id !== deleteTarget.id));
    } else {
      setItems((prev) => prev.filter((r) => r.id !== deleteTarget.id));
    }
    onNotify?.(`"${deleteTarget.nama}" berhasil dihapus.`);
    setDeleteTarget(null);
  };

  const isTanah = mode === 'inventaris' && category === 'tanah';
  const isPeralatan = mode === 'inventaris' && category === 'peralatan';
  const isGedungStyle = mode === 'inventaris' && (category === 'gedung' || category === 'jalan' || category === 'konstruksi');
  const colSpanEmpty = mode === 'mutasi' ? 9 : isGedungStyle ? 11 : isTanah || isPeralatan ? 10 : 9;

  const handleExportExcel = () => {
    setExportMenuOpen(false);
    const subtitle = `Tahun: ${yearFilter === 'all' ? 'Semua Tahun' : yearFilter}`;
    if (category === 'semua') {
      downloadExcelTemplate({
        filename: mode === 'mutasi' ? 'laporan-aset-dihapus' : 'laporan-keseluruhan-aset-desa',
        sheetName: mode === 'mutasi' ? 'Aset Dihapus' : 'Semua Aset',
        title: panelTitle,
        subtitle,
        identity: state.identity,
        headers: ['NO', 'JENIS BARANG', 'KETERANGAN', 'DIBELI SENDIRI', 'BANTUAN PEMERINTAH', 'BANTUAN PROVINSI', 'BANTUAN KABUPATEN', 'SUMBANGAN'],
        headerRows: [
          ['NO', 'JENIS BARANG', 'KETERANGAN', 'ASAL BARANG', '', '', '', ''],
          ['', '', '', 'DIBELI SENDIRI', 'BANTUAN', '', '', 'SUMBANGAN'],
          ['', '', '', '', 'PEMERINTAH', 'PROVINSI', 'KABUPATEN', ''],
        ],
        headerMerges: [
          { r1: 0, c1: 0, r2: 2, c2: 0 },
          { r1: 0, c1: 1, r2: 2, c2: 1 },
          { r1: 0, c1: 2, r2: 2, c2: 2 },
          { r1: 0, c1: 3, r2: 0, c2: 7 },
          { r1: 1, c1: 3, r2: 2, c2: 3 },
          { r1: 1, c1: 4, r2: 1, c2: 6 },
          { r1: 1, c1: 7, r2: 2, c2: 7 },
        ],
        rows: summaryRows.map((r, i) => [i + 1, r.label, r.keterangan, r.dibeliSendiri, r.pemerintah, r.provinsi, r.kabupaten, r.sumbangan]),
        summaryRow: ['', 'TOTAL', '', summaryTotals.dibeliSendiri, summaryTotals.pemerintah, summaryTotals.provinsi, summaryTotals.kabupaten, summaryTotals.sumbangan],
      });
    } else if (mode === 'mutasi') {
      downloadExcelTemplate({
        filename: `mutasi-inventaris-${category}`,
        sheetName: 'Daftar Mutasi',
        title: panelTitle,
        subtitle: `Kategori: ${activeCategoryLabel} | ${subtitle}`,
        identity: state.identity,
        headers: ['NO', 'KATEGORI', 'NAMA BARANG', 'KODE BARANG / NO REG', 'JENIS MUTASI', 'TANGGAL MUTASI', 'KETERANGAN', 'HARGA (RP)'],
        rows: (filteredList as InventarisMutasiRecord[]).map((r, i) => [
          i + 1, getCategoryLabel(r.category), r.namaBarang, r.kodeBarang, r.jenisMutasi, formatDateID(r.tanggalMutasi), r.keteranganMutasi, r.harga,
        ]),
        summaryRow: ['', 'TOTAL', `${filteredList.length} aset`, '', '', '', '', totalHarga],
      });
    } else if (isTanah) {
      downloadExcelTemplate({
        filename: 'inventaris-tanah',
        sheetName: 'Tanah',
        title: panelTitle,
        subtitle: `Kategori: ${activeCategoryLabel} | ${subtitle}`,
        identity: state.identity,
        headers: ['NO', 'NAMA BARANG', 'KODE BARANG / NOMOR REGISTRASI', 'LUAS (M²)', 'TAHUN PENGADAAN', 'LETAK/ALAMAT', 'NOMOR SERTIFIKAT', 'ASAL USUL', 'HARGA (RP)'],
        rows: filteredList.map((r, i) => [
          i + 1, r.namaBarang, r.kodeBarang, r.luas ?? 0, r.tahun, r.lokasi || '-', r.dokNomor || '-', r.asalUsul, r.harga,
        ]),
        summaryRow: ['', 'TOTAL', `${filteredList.length} aset`, '', '', '', '', '', totalHarga],
      });
    } else if (isPeralatan) {
      downloadExcelTemplate({
        filename: 'inventaris-peralatan-dan-mesin',
        sheetName: 'Peralatan Dan Mesin',
        title: panelTitle,
        subtitle: `Kategori: ${activeCategoryLabel} | ${subtitle}`,
        identity: state.identity,
        headers: ['NO', 'NAMA BARANG', 'KODE BARANG / NOMOR REGISTRASI', 'MERK/TYPE', 'TAHUN PEMBELIAN', 'NOMOR POLISI', 'NOMOR BPKB', 'ASAL USUL', 'HARGA (RP)'],
        headerRows: [
          ['NO', 'NAMA BARANG', 'KODE BARANG / NOMOR REGISTRASI', 'MERK/TYPE', 'TAHUN PEMBELIAN', 'NOMOR', '', 'ASAL USUL', 'HARGA (RP)'],
          ['', '', '', '', '', 'POLISI', 'BPKB', '', ''],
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
        ],
        rows: filteredList.map((r, i) => [
          i + 1, r.namaBarang, r.kodeBarang, r.merkType || '-', r.tahun, r.noPolisi || '-', r.noBpkb || '-', r.asalUsul, r.harga,
        ]),
        summaryRow: ['', 'TOTAL', `${filteredList.length} aset`, '', '', '', '', '', totalHarga],
      });
    } else if (isGedungStyle) {
      downloadExcelTemplate({
        filename: `inventaris-${category}`,
        sheetName: activeCategoryLabel.slice(0, 31),
        title: panelTitle,
        subtitle: `Kategori: ${activeCategoryLabel} | ${subtitle}`,
        identity: state.identity,
        headers: ['NO', 'NAMA BARANG', 'KODE BARANG / NOMOR REGISTRASI', 'KONDISI BANGUNAN (B, KB, RB)', 'LETAK/LOKASI', 'TANGGAL DOKUMEN', 'NOMOR DOKUMEN', 'STATUS TANAH', 'ASAL USUL', 'HARGA (RP)'],
        headerRows: [
          ['NO', 'NAMA BARANG', 'KODE BARANG / NOMOR REGISTRASI', 'KONDISI BANGUNAN (B, KB, RB)', 'LETAK/LOKASI', 'DOKUMEN GEDUNG', '', 'STATUS TANAH', 'ASAL USUL', 'HARGA (RP)'],
          ['', '', '', '', '', 'TANGGAL', 'NOMOR', '', '', ''],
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
        ],
        rows: filteredList.map((r, i) => [
          i + 1, r.namaBarang, r.kodeBarang, r.kondisi, r.lokasi || '-', formatDateID(r.dokTanggal), r.dokNomor || '-', r.statusTanah || '-', r.asalUsul, r.harga,
        ]),
        summaryRow: ['', 'TOTAL', `${filteredList.length} aset`, '', '', '', '', '', '', totalHarga],
      });
    } else {
      downloadExcelTemplate({
        filename: `inventaris-${category}`,
        sheetName: activeCategoryLabel.slice(0, 31),
        title: panelTitle,
        subtitle: `Kategori: ${activeCategoryLabel} | ${subtitle}`,
        identity: state.identity,
        headers: ['NO', 'KATEGORI', 'NAMA BARANG', 'KODE BARANG / NO REG', 'KONDISI', 'LETAK/LOKASI', 'TGL DOKUMEN', 'NO DOKUMEN', 'STATUS TANAH', 'ASAL USUL', 'TAHUN', 'HARGA (RP)'],
        rows: filteredList.map((r, i) => [
          i + 1, getCategoryLabel(r.category), r.namaBarang, r.kodeBarang, r.kondisi, r.lokasi, formatDateID(r.dokTanggal), r.dokNomor, r.statusTanah, r.asalUsul, r.tahun, r.harga,
        ]),
        summaryRow: ['', 'TOTAL', `${filteredList.length} aset`, '', '', '', '', '', '', '', '', totalHarga],
      });
    }
    onNotify?.(`Berkas Excel (.xlsx) ${panelTitle} berhasil diunduh.`);
  };

  const handlePrint = () => {
    setExportMenuOpen(false);
    const subtitle = `Tahun: ${yearFilter === 'all' ? 'Semua Tahun' : yearFilter}`;
    if (category === 'semua') {
      printReportTemplate({
        title: panelTitle,
        subtitle,
        identity: state.identity,
        officials: state.officials,
        orientation: 'landscape',
        headerRows: [
          [
            { label: 'NO', rowSpan: 3 },
            { label: 'JENIS BARANG', rowSpan: 3 },
            { label: 'KETERANGAN', rowSpan: 3 },
            { label: 'ASAL BARANG', colSpan: 5 },
          ],
          [
            { label: 'DIBELI SENDIRI', rowSpan: 2 },
            { label: 'BANTUAN', colSpan: 3 },
            { label: 'SUMBANGAN', rowSpan: 2 },
          ],
          [
            { label: 'PEMERINTAH' },
            { label: 'PROVINSI' },
            { label: 'KABUPATEN' },
          ],
        ],
        columns: [
          { label: 'NO', align: 'center', width: '5%' },
          { label: 'JENIS BARANG', width: '20%' },
          { label: 'KETERANGAN', width: '35%' },
          { label: 'DIBELI SENDIRI', align: 'center', mono: true },
          { label: 'PEMERINTAH', align: 'center', mono: true },
          { label: 'PROVINSI', align: 'center', mono: true },
          { label: 'KABUPATEN', align: 'center', mono: true },
          { label: 'SUMBANGAN', align: 'center', mono: true },
        ],
        rows: summaryRows.map((r, i) => [i + 1, r.label, r.keterangan, r.dibeliSendiri, r.pemerintah, r.provinsi, r.kabupaten, r.sumbangan]),
        footerRow: ['', 'TOTAL', '', summaryTotals.dibeliSendiri, summaryTotals.pemerintah, summaryTotals.provinsi, summaryTotals.kabupaten, summaryTotals.sumbangan],
      });
      return;
    }

    const basePrintMeta = {
      title: panelTitle,
      subtitle: `${subtitle} • Asal Usul: ${asalFilter === 'all' ? 'Semua' : asalFilter}`,
      identity: state.identity,
      officials: state.officials,
      orientation: 'landscape' as const,
      compact: true,
      summaryCards: [
        { label: 'Jumlah Aset', value: formatNumberID(filteredList.length) },
        { label: 'Total Nilai Aset', value: `Rp ${formatRupiah(totalHarga)}` },
      ],
    };

    if (isTanah) {
      printReportTemplate({
        ...basePrintMeta,
        columns: [
          { label: 'NO', align: 'center', width: '4%' },
          { label: 'NAMA BARANG' },
          { label: 'KODE BARANG / NOMOR REGISTRASI', mono: true },
          { label: 'LUAS (M²)', align: 'right', mono: true },
          { label: 'TAHUN PENGADAAN', align: 'center', mono: true },
          { label: 'LETAK/ALAMAT' },
          { label: 'NOMOR SERTIFIKAT', mono: true },
          { label: 'ASAL USUL' },
          { label: 'HARGA (RP)', align: 'right', mono: true },
        ],
        rows: filteredList.map((r, i) => [
          i + 1, r.namaBarang, r.kodeBarang, r.luas ? formatNumberID(r.luas) : '-', r.tahun, r.lokasi || '-', r.dokNomor || '-', r.asalUsul, formatRupiah(r.harga),
        ]),
        footerRow: ['', 'TOTAL', '', '', '', '', '', '', formatRupiah(totalHarga)],
      });
      return;
    }

    if (isPeralatan) {
      printReportTemplate({
        ...basePrintMeta,
        headerRows: [
          [
            { label: 'NO', rowSpan: 2 },
            { label: 'NAMA BARANG', rowSpan: 2 },
            { label: 'KODE BARANG / NOMOR REGISTRASI', rowSpan: 2 },
            { label: 'MERK/TYPE', rowSpan: 2 },
            { label: 'TAHUN PEMBELIAN', rowSpan: 2 },
            { label: 'NOMOR', colSpan: 2 },
            { label: 'ASAL USUL', rowSpan: 2 },
            { label: 'HARGA (RP)', rowSpan: 2 },
          ],
          [
            { label: 'POLISI' },
            { label: 'BPKB' },
          ],
        ],
        columns: [
          { label: 'NO', align: 'center', width: '4%' },
          { label: 'NAMA BARANG' },
          { label: 'KODE BARANG / NOMOR REGISTRASI', mono: true },
          { label: 'MERK/TYPE' },
          { label: 'TAHUN PEMBELIAN', align: 'center', mono: true },
          { label: 'POLISI', mono: true },
          { label: 'BPKB', mono: true },
          { label: 'ASAL USUL' },
          { label: 'HARGA (RP)', align: 'right', mono: true },
        ],
        rows: filteredList.map((r, i) => [
          i + 1, r.namaBarang, r.kodeBarang, r.merkType || '-', r.tahun, r.noPolisi || '-', r.noBpkb || '-', r.asalUsul, formatRupiah(r.harga),
        ]),
        footerRow: ['', 'TOTAL', '', '', '', '', '', '', formatRupiah(totalHarga)],
      });
      return;
    }

    if (isGedungStyle) {
      printReportTemplate({
        ...basePrintMeta,
        headerRows: [
          [
            { label: 'NO', rowSpan: 2 },
            { label: 'NAMA BARANG', rowSpan: 2 },
            { label: 'KODE BARANG / NOMOR REGISTRASI', rowSpan: 2 },
            { label: 'KONDISI BANGUNAN (B, KB, RB)', rowSpan: 2 },
            { label: 'LETAK/LOKASI', rowSpan: 2 },
            { label: 'DOKUMEN GEDUNG', colSpan: 2 },
            { label: 'STATUS TANAH', rowSpan: 2 },
            { label: 'ASAL USUL', rowSpan: 2 },
            { label: 'HARGA (RP)', rowSpan: 2 },
          ],
          [
            { label: 'TANGGAL' },
            { label: 'NOMOR' },
          ],
        ],
        columns: [
          { label: 'NO', align: 'center', width: '4%' },
          { label: 'NAMA BARANG' },
          { label: 'KODE BARANG / NOMOR REGISTRASI', mono: true },
          { label: 'KONDISI BANGUNAN (B, KB, RB)', align: 'center' },
          { label: 'LETAK/LOKASI' },
          { label: 'TANGGAL', align: 'center' },
          { label: 'NOMOR', mono: true },
          { label: 'STATUS TANAH' },
          { label: 'ASAL USUL' },
          { label: 'HARGA (RP)', align: 'right', mono: true },
        ],
        rows: filteredList.map((r, i) => [
          i + 1, r.namaBarang, r.kodeBarang, r.kondisi, r.lokasi || '-', formatDateID(r.dokTanggal), r.dokNomor || '-', r.statusTanah || '-', r.asalUsul, formatRupiah(r.harga),
        ]),
        footerRow: ['', 'TOTAL', '', '', '', '', '', '', '', formatRupiah(totalHarga)],
      });
      return;
    }

    printReportTemplate({
      ...basePrintMeta,
      columns:
        mode === 'mutasi'
          ? [
              { label: 'NO', align: 'center', width: '4%' },
              { label: 'KATEGORI' },
              { label: 'NAMA BARANG' },
              { label: 'KODE / REG', mono: true },
              { label: 'JENIS MUTASI', align: 'center' },
              { label: 'TANGGAL MUTASI', align: 'center' },
              { label: 'KETERANGAN' },
              { label: 'HARGA (RP)', align: 'right', mono: true },
            ]
          : [
              { label: 'NO', align: 'center', width: '4%' },
              { label: 'NAMA BARANG' },
              { label: 'KODE BARANG / NO. REG', mono: true },
              { label: 'KONDISI', align: 'center' },
              { label: 'LETAK / LOKASI' },
              { label: 'TGL DOKUMEN', align: 'center' },
              { label: 'NO DOKUMEN', mono: true },
              { label: 'STATUS TANAH' },
              { label: 'ASAL USUL' },
              { label: 'HARGA (RP)', align: 'right', mono: true },
            ],
      rows:
        mode === 'mutasi'
          ? (filteredList as InventarisMutasiRecord[]).map((r, i) => [
              i + 1, getCategoryLabel(r.category), r.namaBarang, r.kodeBarang, r.jenisMutasi, formatDateID(r.tanggalMutasi), r.keteranganMutasi, formatRupiah(r.harga),
            ])
          : filteredList.map((r, i) => [
              i + 1, r.namaBarang, r.kodeBarang, r.kondisi, r.lokasi || '-', formatDateID(r.dokTanggal), r.dokNomor || '-', r.statusTanah || '-', r.asalUsul, formatRupiah(r.harga),
            ]),
      footerRow:
        mode === 'mutasi'
          ? ['', 'TOTAL', '', '', '', '', '', formatRupiah(totalHarga)]
          : ['', 'TOTAL', '', '', '', '', '', '', '', formatRupiah(totalHarga)],
    });
  };

  const activeInvCount = items.filter((r) => category === 'semua' || r.category === category).length;
  const activeInvBaik = items.filter(
    (r) => (category === 'semua' || r.category === category) && r.kondisi === 'Baik'
  ).length;
  const activeInvNilai = items
    .filter((r) => category === 'semua' || r.category === category)
    .reduce((sum, r) => sum + (Number(r.harga) || 0), 0);
  const formatCompactInv = (val: number) => {
    if (val >= 1_000_000_000) return `Rp ${(val / 1_000_000_000).toFixed(2).replace('.', ',')} M`;
    if (val >= 1_000_000) return `Rp ${(val / 1_000_000).toFixed(1).replace('.', ',')} Jt`;
    return `Rp ${val.toLocaleString('id-ID')}`;
  };
  const mutasiCatCount = mutasiItems.filter((r) => category === 'semua' || r.category === category).length;

  return (
    <div className="space-y-3">
      {/* Page Title */}
      <h2 className="text-[18px] font-medium text-[#222d32]">{panelTitle}</h2>

      <ModuleSummaryCards
        items={[
          {
            label: mode === 'mutasi' ? 'Aset Dimutasi' : 'Total Item Aset',
            value: mode === 'mutasi' ? mutasiCatCount : activeInvCount,
            subtitle: category === 'semua' ? 'seluruh kategori inventaris' : 'pada kategori terpilih',
            accent: 'green',
          },
          {
            label: 'Kondisi Baik',
            value: activeInvBaik,
            subtitle:
              activeInvCount > 0
                ? `${Math.round((activeInvBaik / activeInvCount) * 100)}% dari aset aktif`
                : 'belum ada aset',
            accent: 'blue',
            highlight: true,
          },
          {
            label: 'Total Nilai Aset',
            value: formatCompactInv(activeInvNilai),
            subtitle: `Rp ${activeInvNilai.toLocaleString('id-ID')}`,
            accent: 'purple',
          },
          {
            label: 'Mutasi / Dihapus',
            value: mutasiCatCount,
            subtitle: `dari ${mutasiItems.length} total mutasi`,
            accent: mutasiCatCount > 0 ? 'red' : 'slate',
          },
        ]}
      />

      {/* FULL-WIDTH CONTENT CARD WITH STICKY HORIZONTAL SLIDE NAVBAR (matching Pemerintah Desa) */}
      <section className="rounded-sm border border-[#d2d6de] border-t-[3px] border-t-[#3c8dbc] bg-white shadow-xs">
        <div className="sticky top-[56px] z-[40] flex items-center border-b border-[#CBD5E1] bg-[#E8F1F8] shadow-[0_2px_6px_rgba(15,23,42,0.06)]">
          <button
            type="button"
            onClick={() => slideTabs('left')}
            aria-label="Geser menu kategori ke kiri"
            className="inline-flex h-[42px] w-8 shrink-0 items-center justify-center border-r border-[#CBD5E1] text-[#334155] hover:bg-white/70 hover:text-[#0077B6] transition-colors"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>

          <div
            ref={navScrollRef}
            className="flex flex-1 items-center overflow-x-auto no-scrollbar scroll-smooth"
            role="tablist"
            aria-label="Kategori Inventaris"
          >
            {CATEGORIES.map((cat) => {
              const isActive = cat.id === category;
              const CatIcon =
                cat.id === 'semua'
                  ? Layers
                  : cat.id === 'tanah'
                    ? MapPin
                    : cat.id === 'peralatan'
                      ? Wrench
                      : cat.id === 'gedung'
                        ? Building2
                        : cat.id === 'jalan'
                          ? Route
                          : cat.id === 'aset-lain'
                            ? BookOpen
                            : HardHat;
              return (
                <button
                  key={cat.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => {
                    setCategory(cat.id);
                    setPage(1);
                  }}
                  className={`inline-flex h-[42px] shrink-0 items-center gap-2 whitespace-nowrap px-4 text-[12.5px] border-r border-[#CBD5E1]/80 transition-colors ${
                    isActive
                      ? 'bg-white text-[#0077B6] font-bold border-b-2 border-b-[#0077B6] -mb-px shadow-[0_1px_0_#fff]'
                      : 'font-medium text-[#334155] hover:bg-white/65 hover:text-[#0F172A]'
                  }`}
                >
                  <CatIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{cat.label}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => slideTabs('right')}
            aria-label="Geser menu kategori ke kanan"
            className="inline-flex h-[42px] w-8 shrink-0 items-center justify-center border-l border-[#CBD5E1] text-[#334155] hover:bg-white/70 hover:text-[#0077B6] transition-colors"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-[#f0f0f0] px-4 py-3">
          <div className="flex flex-wrap items-center gap-2">
            {/* Compact Mode Switch (Semua Aset / Aset Dihapus or Daftar Inventaris / Mutasi) */}
            <div
              role="group"
              aria-label="Mode tampilan inventaris"
              className="inline-flex items-center rounded-md border border-[#CBD5E1] bg-[#F1F5F9] p-0.5"
            >
              <button
                type="button"
                onClick={() => {
                  setMode('inventaris');
                  setPage(1);
                }}
                className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-[12px] whitespace-nowrap transition-colors ${
                  mode === 'inventaris'
                    ? 'bg-white font-semibold text-[#0077B6] shadow-xs'
                    : 'font-medium text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                <List className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{category === 'semua' ? 'Laporan Semua Aset' : 'Daftar Inventaris'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('mutasi');
                  setPage(1);
                }}
                className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-[12px] whitespace-nowrap transition-colors ${
                  mode === 'mutasi'
                    ? 'bg-white font-semibold text-[#0077B6] shadow-xs'
                    : 'font-medium text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                <CornerUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{category === 'semua' ? 'Laporan Aset Yang Dihapus' : 'Daftar Mutasi'}</span>
              </button>
            </div>

            {mode === 'inventaris' && category !== 'semua' && (
              <button
                type="button"
                onClick={openAddModal}
                className="inline-flex items-center gap-1.5 rounded-[3px] bg-[#00a65a] px-3 py-1.5 text-[12px] font-semibold text-white hover:bg-[#008d4c]"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Tambah</span>
              </button>
            )}

            <div ref={exportRef} className="relative">
              <button
                type="button"
                onClick={() => setExportMenuOpen((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-[3px] bg-[#605ca8] px-3 py-1.5 text-[12px] font-semibold text-white hover:bg-[#524e91]"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Cetak/Unduh</span>
              </button>
              {exportMenuOpen && (
                <div className="absolute left-0 top-full mt-1 z-30 w-44 rounded-sm border border-[#d2d6de] bg-white shadow-md py-1 text-[12px]">
                  <button
                    type="button"
                    onClick={handlePrint}
                    className="flex w-full items-center gap-2 px-3 py-2 text-left text-[#333] hover:bg-[#f4f6f9]"
                  >
                    <Printer className="h-3.5 w-3.5 text-[#605ca8]" />
                    <span>Cetak Laporan</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleExportExcel}
                    className="flex w-full items-center gap-2 px-3 py-2 text-left text-[#333] hover:bg-[#f4f6f9]"
                  >
                    <Download className="h-3.5 w-3.5 text-[#0073b7]" />
                    <span>Unduh Excel (.xlsx)</span>
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-[12px]">
            <select
              value={yearFilter}
              onChange={(e) => { setYearFilter(e.target.value); setPage(1); }}
              aria-label="Filter Tahun"
              className="h-8 rounded-[3px] border border-[#d2d6de] bg-white px-2.5 text-[#333]"
            >
              <option value="all">Semua Tahun</option>
              {yearOptions.map((y) => <option key={y} value={y}>{y}</option>)}
            </select>
            {category !== 'semua' && (
              <select
                value={asalFilter}
                onChange={(e) => { setAsalFilter(e.target.value); setPage(1); }}
                aria-label="Filter Asal Usul"
                className="h-8 rounded-[3px] border border-[#d2d6de] bg-white px-2.5 text-[#333]"
              >
                <option value="all">Semua Asal Usul</option>
                {ASAL_USUL_OPTIONS.map((a) => <option key={a} value={a}>{a}</option>)}
              </select>
            )}
          </div>
        </div>

        {/* Length & Search Row */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-[12px] text-[#333]">
          <label className="inline-flex items-center gap-1.5">
            <span>Tampilkan</span>
            <select
              value={pageSize}
              onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1); }}
              className="h-7 rounded-[3px] border border-[#d2d6de] bg-white px-2 text-[12px]"
            >
              {[10, 25, 50, 100].map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
            <span>entri</span>
          </label>
          <label className="inline-flex items-center gap-1.5">
            <span>Cari:</span>
            <input
              type="text"
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              placeholder="kata kunci pencarian"
              className="h-7 w-48 rounded-[3px] border border-[#d2d6de] bg-white px-2.5 text-[12px] sm:w-56"
            />
          </label>
        </div>

        {/* TABLE: Laporan Semua Aset (Exact 3-row grouped header matching screenshot) */}
        {category === 'semua' ? (
          <div className="overflow-x-auto px-4">
            <table className="w-full min-w-[900px] border-collapse text-[12px] text-[#222d32]">
              <thead>
                <tr className="bg-[#D5D9E2] text-[11px] font-bold uppercase text-[#222d32]">
                  <th rowSpan={3} className="w-10 border border-white px-2 py-2.5 text-center">NO</th>
                  <th rowSpan={3} className="min-w-[190px] border border-white px-2.5 py-2.5 text-center">
                    <button type="button" onClick={() => toggleSummarySort('label')} className="inline-flex w-full items-center justify-between gap-2 uppercase font-bold">
                      <span>JENIS BARANG</span>
                      {renderSummarySortIcon('label')}
                    </button>
                  </th>
                  <th rowSpan={3} className="min-w-[260px] border border-white px-2.5 py-2.5 text-center">
                    <button type="button" onClick={() => toggleSummarySort('keterangan')} className="inline-flex w-full items-center justify-between gap-2 uppercase font-bold">
                      <span>KETERANGAN</span>
                      {renderSummarySortIcon('keterangan')}
                    </button>
                  </th>
                  <th colSpan={5} className="border border-white px-2 py-2 text-center">
                    ASAL BARANG
                  </th>
                  <th rowSpan={3} className="w-16 border border-white px-2 py-2.5 text-center">AKSI</th>
                </tr>
                <tr className="bg-[#D5D9E2] text-[11px] font-bold uppercase text-[#222d32]">
                  <th rowSpan={2} className="w-28 border border-white px-2 py-2 text-center">
                    <button type="button" onClick={() => toggleSummarySort('dibeliSendiri')} className="inline-flex items-center gap-1 uppercase font-bold">
                      <span>DIBELI SENDIRI</span>
                      {renderSummarySortIcon('dibeliSendiri')}
                    </button>
                  </th>
                  <th colSpan={3} className="border border-white px-2 py-1.5 text-center">
                    BANTUAN
                  </th>
                  <th rowSpan={2} className="w-28 border border-white px-2 py-2 text-center">
                    <button type="button" onClick={() => toggleSummarySort('sumbangan')} className="inline-flex items-center gap-1 uppercase font-bold">
                      <span>SUMBANGAN</span>
                      {renderSummarySortIcon('sumbangan')}
                    </button>
                  </th>
                </tr>
                <tr className="bg-[#D5D9E2] text-[11px] font-bold uppercase text-[#222d32]">
                  <th className="w-28 border border-white px-2 py-1.5 text-center">
                    <button type="button" onClick={() => toggleSummarySort('pemerintah')} className="inline-flex items-center gap-1 uppercase font-bold">
                      <span>PEMERINTAH</span>
                      {renderSummarySortIcon('pemerintah')}
                    </button>
                  </th>
                  <th className="w-24 border border-white px-2 py-1.5 text-center">
                    <button type="button" onClick={() => toggleSummarySort('provinsi')} className="inline-flex items-center gap-1 uppercase font-bold">
                      <span>PROVINSI</span>
                      {renderSummarySortIcon('provinsi')}
                    </button>
                  </th>
                  <th className="w-28 border border-white px-2 py-1.5 text-center">
                    <button type="button" onClick={() => toggleSummarySort('kabupaten')} className="inline-flex items-center gap-1 uppercase font-bold">
                      <span>KABUPATEN</span>
                      {renderSummarySortIcon('kabupaten')}
                    </button>
                  </th>
                </tr>
              </thead>
              <tbody>
                {summaryPageRows.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="border border-[#e5e7eb] px-4 py-6 text-center text-[#555]">
                      Tidak ada data yang tersedia pada tabel ini
                    </td>
                  </tr>
                ) : (
                  summaryPageRows.map((row, idx) => (
                    <tr key={row.id} className={idx % 2 === 1 ? 'bg-[#f9fafb] hover:bg-[#eef6fc]' : 'bg-white hover:bg-[#eef6fc]'}>
                      <td className="border border-[#e5e7eb] px-2 py-2.5 text-center tabular-nums">{startIdx + idx + 1}</td>
                      <td className="border border-[#e5e7eb] px-2.5 py-2.5 font-semibold text-[#222d32]">{row.label}</td>
                      <td className="border border-[#e5e7eb] px-2.5 py-2.5 text-[#4b5563]">{row.keterangan}</td>
                      <td className="border border-[#e5e7eb] px-2 py-2.5 text-center font-mono tabular-nums font-semibold">{row.dibeliSendiri}</td>
                      <td className="border border-[#e5e7eb] px-2 py-2.5 text-center font-mono tabular-nums font-semibold">{row.pemerintah}</td>
                      <td className="border border-[#e5e7eb] px-2 py-2.5 text-center font-mono tabular-nums font-semibold">{row.provinsi}</td>
                      <td className="border border-[#e5e7eb] px-2 py-2.5 text-center font-mono tabular-nums font-semibold">{row.kabupaten}</td>
                      <td className="border border-[#e5e7eb] px-2 py-2.5 text-center font-mono tabular-nums font-semibold">{row.sumbangan}</td>
                      <td className="border border-[#e5e7eb] px-2 py-2.5 text-center">
                        <button
                          type="button"
                          onClick={() => { setCategory(row.id); setPage(1); }}
                          title={`Lihat ${row.label}`}
                          className="inline-flex h-6 w-6 items-center justify-center rounded-[2px] bg-[#3c8dbc] text-white hover:bg-[#367fa9]"
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
              <tfoot>
                <tr className="bg-[#f4f6f9] font-bold text-[#222d32]">
                  <td colSpan={3} className="border border-[#e5e7eb] px-3 py-2 text-right uppercase">
                    Total Jumlah Aset
                  </td>
                  <td className="border border-[#e5e7eb] px-2 py-2 text-center font-mono tabular-nums">{summaryTotals.dibeliSendiri}</td>
                  <td className="border border-[#e5e7eb] px-2 py-2 text-center font-mono tabular-nums">{summaryTotals.pemerintah}</td>
                  <td className="border border-[#e5e7eb] px-2 py-2 text-center font-mono tabular-nums">{summaryTotals.provinsi}</td>
                  <td className="border border-[#e5e7eb] px-2 py-2 text-center font-mono tabular-nums">{summaryTotals.kabupaten}</td>
                  <td className="border border-[#e5e7eb] px-2 py-2 text-center font-mono tabular-nums">{summaryTotals.sumbangan}</td>
                  <td className="border border-[#e5e7eb] px-2 py-2 text-center font-mono text-[11px] text-[#3c8dbc]">
                    Rp {formatRupiah(summaryTotals.totalNilai)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        ) : (
          /* TABLE: Category Detail / Mutasi */
          <div className="overflow-x-auto px-4">
            <table className="w-full min-w-[960px] border-collapse text-[12px] text-[#222d32]">
              <thead>
                {mode === 'mutasi' ? (
                  <tr className="bg-[#D5D9E2] text-[11px] font-bold uppercase text-[#222d32]">
                    <th className="w-10 border border-white px-2 py-2.5 text-center">NO</th>
                    <th className="w-24 border border-white px-2 py-2.5 text-center">AKSI</th>
                    <th className="border border-white px-2.5 py-2.5 text-left">
                      <button type="button" onClick={() => toggleSort('category')} className="inline-flex items-center gap-1 uppercase font-bold">
                        KATEGORI {renderSortIcon('category')}
                      </button>
                    </th>
                    <th className="border border-white px-2.5 py-2.5 text-left">
                      <button type="button" onClick={() => toggleSort('namaBarang')} className="inline-flex items-center gap-1 uppercase font-bold">
                        NAMA BARANG {renderSortIcon('namaBarang')}
                      </button>
                    </th>
                    <th className="border border-white px-2.5 py-2.5 text-left">KODE BARANG / NO. REG</th>
                    <th className="border border-white px-2.5 py-2.5 text-center">JENIS MUTASI</th>
                    <th className="border border-white px-2.5 py-2.5 text-center">TGL MUTASI</th>
                    <th className="border border-white px-2.5 py-2.5 text-left">KETERANGAN</th>
                    <th className="border border-white px-2.5 py-2.5 text-right">
                      <button type="button" onClick={() => toggleSort('harga')} className="inline-flex items-center gap-1 uppercase font-bold">
                        HARGA (RP) {renderSortIcon('harga')}
                      </button>
                    </th>
                  </tr>
                ) : isGedungStyle ? (
                  <>
                    <tr className="bg-[#D5D9E2] text-[11px] font-bold uppercase text-[#222d32]">
                      <th rowSpan={2} className="w-10 border border-white px-2 py-2.5 text-center">NO</th>
                      <th rowSpan={2} className="w-24 border border-white px-2 py-2.5 text-center">AKSI</th>
                      <th rowSpan={2} className="border border-white px-2.5 py-2.5 text-left">
                        <button type="button" onClick={() => toggleSort('namaBarang')} className="inline-flex w-full items-center justify-between gap-1 uppercase font-bold">
                          <span>NAMA BARANG</span> {renderSortIcon('namaBarang')}
                        </button>
                      </th>
                      <th rowSpan={2} className="border border-white px-2.5 py-2.5 text-left">
                        <button type="button" onClick={() => toggleSort('kodeBarang')} className="inline-flex w-full items-center justify-between gap-1 uppercase font-bold">
                          <span>KODE BARANG / NOMOR REGISTRASI</span> {renderSortIcon('kodeBarang')}
                        </button>
                      </th>
                      <th rowSpan={2} className="border border-white px-2.5 py-2.5 text-center">
                        <button type="button" onClick={() => toggleSort('kondisi')} className="inline-flex w-full items-center justify-between gap-1 uppercase font-bold">
                          <span>KONDISI BANGUNAN (B, KB, RB)</span> {renderSortIcon('kondisi')}
                        </button>
                      </th>
                      <th rowSpan={2} className="border border-white px-2.5 py-2.5 text-left">
                        <button type="button" onClick={() => toggleSort('lokasi')} className="inline-flex w-full items-center justify-between gap-1 uppercase font-bold">
                          <span>LETAK/LOKASI</span> {renderSortIcon('lokasi')}
                        </button>
                      </th>
                      <th colSpan={2} className="border border-white px-2 py-1.5 text-center">
                        {category === 'gedung' ? 'DOKUMEN GEDUNG' : 'DOKUMEN'}
                      </th>
                      <th rowSpan={2} className="border border-white px-2.5 py-2.5 text-center">
                        <button type="button" onClick={() => toggleSort('statusTanah')} className="inline-flex w-full items-center justify-between gap-1 uppercase font-bold">
                          <span>STATUS TANAH</span> {renderSortIcon('statusTanah')}
                        </button>
                      </th>
                      <th rowSpan={2} className="border border-white px-2.5 py-2.5 text-left">
                        <button type="button" onClick={() => toggleSort('asalUsul')} className="inline-flex w-full items-center justify-between gap-1 uppercase font-bold">
                          <span>ASAL USUL</span> {renderSortIcon('asalUsul')}
                        </button>
                      </th>
                      <th rowSpan={2} className="border border-white px-2.5 py-2.5 text-right">
                        <button type="button" onClick={() => toggleSort('harga')} className="inline-flex w-full items-center justify-between gap-1 uppercase font-bold">
                          <span>HARGA (RP)</span> {renderSortIcon('harga')}
                        </button>
                      </th>
                    </tr>
                    <tr className="bg-[#D5D9E2] text-[11px] font-bold uppercase text-[#222d32]">
                      <th className="border border-white px-2 py-1.5 text-center">
                        <button type="button" onClick={() => toggleSort('dokTanggal')} className="inline-flex items-center gap-1 uppercase font-bold">
                          TANGGAL {renderSortIcon('dokTanggal')}
                        </button>
                      </th>
                      <th className="border border-white px-2 py-1.5 text-center">
                        <button type="button" onClick={() => toggleSort('dokNomor')} className="inline-flex items-center gap-1 uppercase font-bold">
                          NOMOR {renderSortIcon('dokNomor')}
                        </button>
                      </th>
                    </tr>
                  </>
                ) : isTanah ? (
                  <tr className="bg-[#D5D9E2] text-[11px] font-bold uppercase text-[#222d32]">
                    <th className="w-10 border border-white px-2 py-2.5 text-center">NO</th>
                    <th className="w-24 border border-white px-2 py-2.5 text-center">AKSI</th>
                    <th className="border border-white px-2.5 py-2.5 text-left">
                      <button type="button" onClick={() => toggleSort('namaBarang')} className="inline-flex w-full items-center justify-between gap-1 uppercase font-bold">
                        <span>NAMA BARANG</span> {renderSortIcon('namaBarang')}
                      </button>
                    </th>
                    <th className="border border-white px-2.5 py-2.5 text-left">
                      <button type="button" onClick={() => toggleSort('kodeBarang')} className="inline-flex w-full items-center justify-between gap-1 uppercase font-bold">
                        <span>KODE BARANG / NOMOR REGISTRASI</span> {renderSortIcon('kodeBarang')}
                      </button>
                    </th>
                    <th className="border border-white px-2.5 py-2.5 text-center">
                      <button type="button" onClick={() => toggleSort('luas')} className="inline-flex items-center gap-1 uppercase font-bold">
                        <span>LUAS (M²)</span> {renderSortIcon('luas')}
                      </button>
                    </th>
                    <th className="border border-white px-2.5 py-2.5 text-center">
                      <button type="button" onClick={() => toggleSort('tahun')} className="inline-flex items-center gap-1 uppercase font-bold">
                        <span>TAHUN PENGADAAN</span> {renderSortIcon('tahun')}
                      </button>
                    </th>
                    <th className="border border-white px-2.5 py-2.5 text-left">
                      <button type="button" onClick={() => toggleSort('lokasi')} className="inline-flex w-full items-center justify-between gap-1 uppercase font-bold">
                        <span>LETAK/ALAMAT</span> {renderSortIcon('lokasi')}
                      </button>
                    </th>
                    <th className="border border-white px-2.5 py-2.5 text-left">
                      <button type="button" onClick={() => toggleSort('dokNomor')} className="inline-flex w-full items-center justify-between gap-1 uppercase font-bold">
                        <span>NOMOR SERTIFIKAT</span> {renderSortIcon('dokNomor')}
                      </button>
                    </th>
                    <th className="border border-white px-2.5 py-2.5 text-left">
                      <button type="button" onClick={() => toggleSort('asalUsul')} className="inline-flex w-full items-center justify-between gap-1 uppercase font-bold">
                        <span>ASAL USUL</span> {renderSortIcon('asalUsul')}
                      </button>
                    </th>
                    <th className="border border-white px-2.5 py-2.5 text-right">
                      <button type="button" onClick={() => toggleSort('harga')} className="inline-flex w-full items-center justify-between gap-1 uppercase font-bold">
                        <span>HARGA (RP)</span> {renderSortIcon('harga')}
                      </button>
                    </th>
                  </tr>
                ) : isPeralatan ? (
                  <>
                    <tr className="bg-[#D5D9E2] text-[11px] font-bold uppercase text-[#222d32]">
                      <th rowSpan={2} className="w-10 border border-white px-2 py-2.5 text-center">NO</th>
                      <th rowSpan={2} className="w-24 border border-white px-2 py-2.5 text-center">AKSI</th>
                      <th rowSpan={2} className="border border-white px-2.5 py-2.5 text-left">
                        <button type="button" onClick={() => toggleSort('namaBarang')} className="inline-flex w-full items-center justify-between gap-1 uppercase font-bold">
                          <span>NAMA BARANG</span> {renderSortIcon('namaBarang')}
                        </button>
                      </th>
                      <th rowSpan={2} className="border border-white px-2.5 py-2.5 text-left">
                        <button type="button" onClick={() => toggleSort('kodeBarang')} className="inline-flex w-full items-center justify-between gap-1 uppercase font-bold">
                          <span>KODE BARANG / NOMOR REGISTRASI</span> {renderSortIcon('kodeBarang')}
                        </button>
                      </th>
                      <th rowSpan={2} className="border border-white px-2.5 py-2.5 text-left">
                        <button type="button" onClick={() => toggleSort('merkType')} className="inline-flex w-full items-center justify-between gap-1 uppercase font-bold">
                          <span>MERK/TYPE</span> {renderSortIcon('merkType')}
                        </button>
                      </th>
                      <th rowSpan={2} className="border border-white px-2.5 py-2.5 text-center">
                        <button type="button" onClick={() => toggleSort('tahun')} className="inline-flex items-center gap-1 uppercase font-bold">
                          <span>TAHUN PEMBELIAN</span> {renderSortIcon('tahun')}
                        </button>
                      </th>
                      <th colSpan={2} className="border border-white px-2 py-1.5 text-center">NOMOR</th>
                      <th rowSpan={2} className="border border-white px-2.5 py-2.5 text-left">
                        <button type="button" onClick={() => toggleSort('asalUsul')} className="inline-flex w-full items-center justify-between gap-1 uppercase font-bold">
                          <span>ASAL USUL</span> {renderSortIcon('asalUsul')}
                        </button>
                      </th>
                      <th rowSpan={2} className="border border-white px-2.5 py-2.5 text-right">
                        <button type="button" onClick={() => toggleSort('harga')} className="inline-flex w-full items-center justify-between gap-1 uppercase font-bold">
                          <span>HARGA (RP)</span> {renderSortIcon('harga')}
                        </button>
                      </th>
                    </tr>
                    <tr className="bg-[#D5D9E2] text-[11px] font-bold uppercase text-[#222d32]">
                      <th className="border border-white px-2 py-1.5 text-center">
                        <button type="button" onClick={() => toggleSort('noPolisi')} className="inline-flex items-center gap-1 uppercase font-bold">
                          POLISI {renderSortIcon('noPolisi')}
                        </button>
                      </th>
                      <th className="border border-white px-2 py-1.5 text-center">
                        <button type="button" onClick={() => toggleSort('noBpkb')} className="inline-flex items-center gap-1 uppercase font-bold">
                          BPKB {renderSortIcon('noBpkb')}
                        </button>
                      </th>
                    </tr>
                  </>
                ) : (
                  <tr className="bg-[#D5D9E2] text-[11px] font-bold uppercase text-[#222d32]">
                    <th className="w-10 border border-white px-2 py-2.5 text-center">NO</th>
                    <th className="w-24 border border-white px-2 py-2.5 text-center">AKSI</th>
                    <th className="border border-white px-2.5 py-2.5 text-left">
                      <button type="button" onClick={() => toggleSort('namaBarang')} className="inline-flex items-center gap-1 uppercase font-bold">
                        NAMA BARANG {renderSortIcon('namaBarang')}
                      </button>
                    </th>
                    <th className="border border-white px-2.5 py-2.5 text-left">KODE BARANG / NO. REG</th>
                    <th className="border border-white px-2.5 py-2.5 text-left">SPESIFIKASI / MERK</th>
                    <th className="border border-white px-2.5 py-2.5 text-center">
                      <button type="button" onClick={() => toggleSort('tahun')} className="inline-flex items-center gap-1 uppercase font-bold">
                        TAHUN {renderSortIcon('tahun')}
                      </button>
                    </th>
                    <th className="border border-white px-2.5 py-2.5 text-center">KONDISI</th>
                    <th className="border border-white px-2.5 py-2.5 text-left">ASAL USUL</th>
                    <th className="border border-white px-2.5 py-2.5 text-right">
                      <button type="button" onClick={() => toggleSort('harga')} className="inline-flex items-center gap-1 uppercase font-bold">
                        HARGA (RP) {renderSortIcon('harga')}
                      </button>
                    </th>
                  </tr>
                )}
              </thead>
              <tbody>
                {pageRows.length === 0 ? (
                  <tr className="bg-white">
                    <td colSpan={colSpanEmpty} className="border border-[#e5e7eb] px-4 py-6 text-center text-[12px] text-[#555]">
                      Tidak ada data yang tersedia pada tabel ini
                    </td>
                  </tr>
                ) : mode === 'mutasi' ? (
                  (pageRows as InventarisMutasiRecord[]).map((row, idx) => (
                    <tr key={row.id} className={idx % 2 === 1 ? 'bg-[#f9fafb] hover:bg-[#eef6fc]' : 'bg-white hover:bg-[#eef6fc]'}>
                      <td className="border border-[#e5e7eb] px-2 py-2 text-center tabular-nums">{startIdx + idx + 1}</td>
                      <td className="border border-[#e5e7eb] px-2 py-2 text-center">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleRestoreMutasi(row)}
                            title="Kembalikan ke Daftar Inventaris"
                            className="inline-flex h-6 w-6 items-center justify-center rounded-[2px] bg-[#00a65a] text-white hover:bg-[#008d4c]"
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget({ id: row.id, nama: row.namaBarang, fromMutasi: true })}
                            title="Hapus Permanen"
                            className="inline-flex h-6 w-6 items-center justify-center rounded-[2px] bg-[#dd4b39] text-white hover:bg-[#c23321]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                      <td className="border border-[#e5e7eb] px-2.5 py-2">{getCategoryLabel(row.category)}</td>
                      <td className="border border-[#e5e7eb] px-2.5 py-2 font-medium">{row.namaBarang}</td>
                      <td className="border border-[#e5e7eb] px-2.5 py-2 font-mono text-[11px]">{row.kodeBarang}</td>
                      <td className="border border-[#e5e7eb] px-2.5 py-2 text-center">{row.jenisMutasi}</td>
                      <td className="border border-[#e5e7eb] px-2.5 py-2 text-center font-mono text-[11px]">{formatDateID(row.tanggalMutasi)}</td>
                      <td className="border border-[#e5e7eb] px-2.5 py-2">{row.keteranganMutasi}</td>
                      <td className="border border-[#e5e7eb] px-2.5 py-2 text-right font-mono tabular-nums">{formatRupiah(row.harga)}</td>
                    </tr>
                  ))
                ) : isGedungStyle ? (
                  pageRows.map((row, idx) => (
                    <tr key={row.id} className={idx % 2 === 1 ? 'bg-[#f9fafb] hover:bg-[#eef6fc]' : 'bg-white hover:bg-[#eef6fc]'}>
                      <td className="border border-[#e5e7eb] px-2 py-2 text-center tabular-nums">{startIdx + idx + 1}</td>
                      <td className="border border-[#e5e7eb] px-2 py-2 text-center">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditModal(row)}
                            title="Ubah Data"
                            className="inline-flex h-6 w-6 items-center justify-center rounded-[2px] bg-[#f39c12] text-white hover:bg-[#d68910]"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setMutasiTarget(row);
                              setMutasiForm({ jenisMutasi: 'Rusak Berat', tanggalMutasi: new Date().toISOString().slice(0, 10), keteranganMutasi: '' });
                            }}
                            title="Mutasi Aset"
                            className="inline-flex h-6 w-6 items-center justify-center rounded-[2px] bg-[#605ca8] text-white hover:bg-[#4f4b90]"
                          >
                            <CornerUpRight className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget({ id: row.id, nama: row.namaBarang, fromMutasi: false })}
                            title="Hapus Data"
                            className="inline-flex h-6 w-6 items-center justify-center rounded-[2px] bg-[#dd4b39] text-white hover:bg-[#c23321]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                      <td className="border border-[#e5e7eb] px-2.5 py-2 font-medium">{row.namaBarang}</td>
                      <td className="border border-[#e5e7eb] px-2.5 py-2 font-mono text-[11px]">{row.kodeBarang}</td>
                      <td className="border border-[#e5e7eb] px-2.5 py-2 text-center">{row.kondisi}</td>
                      <td className="border border-[#e5e7eb] px-2.5 py-2">{row.lokasi || '-'}</td>
                      <td className="border border-[#e5e7eb] px-2 py-2 text-center font-mono text-[11px] whitespace-nowrap">{formatDateID(row.dokTanggal)}</td>
                      <td className="border border-[#e5e7eb] px-2 py-2 font-mono text-[11px]">{row.dokNomor || '-'}</td>
                      <td className="border border-[#e5e7eb] px-2.5 py-2 text-center">{row.statusTanah || '-'}</td>
                      <td className="border border-[#e5e7eb] px-2.5 py-2">{row.asalUsul}</td>
                      <td className="border border-[#e5e7eb] px-2.5 py-2 text-right font-mono tabular-nums">{formatRupiah(row.harga)}</td>
                    </tr>
                  ))
                ) : isTanah ? (
                  pageRows.map((row, idx) => (
                    <tr key={row.id} className={idx % 2 === 1 ? 'bg-[#f9fafb] hover:bg-[#eef6fc]' : 'bg-white hover:bg-[#eef6fc]'}>
                      <td className="border border-[#e5e7eb] px-2 py-2 text-center tabular-nums">{startIdx + idx + 1}</td>
                      <td className="border border-[#e5e7eb] px-2 py-2 text-center">
                        <div className="inline-flex items-center gap-1">
                          <button type="button" onClick={() => openEditModal(row)} title="Ubah Data" className="inline-flex h-6 w-6 items-center justify-center rounded-[2px] bg-[#f39c12] text-white hover:bg-[#d68910]">
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button type="button" onClick={() => { setMutasiTarget(row); setMutasiForm({ jenisMutasi: 'Rusak Berat', tanggalMutasi: new Date().toISOString().slice(0, 10), keteranganMutasi: '' }); }} title="Mutasi Aset" className="inline-flex h-6 w-6 items-center justify-center rounded-[2px] bg-[#605ca8] text-white hover:bg-[#4f4b90]">
                            <CornerUpRight className="h-3.5 w-3.5" />
                          </button>
                          <button type="button" onClick={() => setDeleteTarget({ id: row.id, nama: row.namaBarang, fromMutasi: false })} title="Hapus Data" className="inline-flex h-6 w-6 items-center justify-center rounded-[2px] bg-[#dd4b39] text-white hover:bg-[#c23321]">
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                      <td className="border border-[#e5e7eb] px-2.5 py-2 font-medium">{row.namaBarang}</td>
                      <td className="border border-[#e5e7eb] px-2.5 py-2 font-mono text-[11px]">{row.kodeBarang}</td>
                      <td className="border border-[#e5e7eb] px-2.5 py-2 text-center font-mono tabular-nums">{row.luas ? formatNumberID(row.luas) : '-'}</td>
                      <td className="border border-[#e5e7eb] px-2.5 py-2 text-center font-mono">{row.tahun || '-'}</td>
                      <td className="border border-[#e5e7eb] px-2.5 py-2">{row.lokasi || '-'}</td>
                      <td className="border border-[#e5e7eb] px-2.5 py-2 font-mono text-[11px]">{row.dokNomor || '-'}</td>
                      <td className="border border-[#e5e7eb] px-2.5 py-2">{row.asalUsul}</td>
                      <td className="border border-[#e5e7eb] px-2.5 py-2 text-right font-mono tabular-nums">{formatRupiah(row.harga)}</td>
                    </tr>
                  ))
                ) : isPeralatan ? (
                  pageRows.map((row, idx) => (
                    <tr key={row.id} className={idx % 2 === 1 ? 'bg-[#f9fafb] hover:bg-[#eef6fc]' : 'bg-white hover:bg-[#eef6fc]'}>
                      <td className="border border-[#e5e7eb] px-2 py-2 text-center tabular-nums">{startIdx + idx + 1}</td>
                      <td className="border border-[#e5e7eb] px-2 py-2 text-center">
                        <div className="inline-flex items-center gap-1">
                          <button type="button" onClick={() => openEditModal(row)} title="Ubah Data" className="inline-flex h-6 w-6 items-center justify-center rounded-[2px] bg-[#f39c12] text-white hover:bg-[#d68910]">
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button type="button" onClick={() => { setMutasiTarget(row); setMutasiForm({ jenisMutasi: 'Rusak Berat', tanggalMutasi: new Date().toISOString().slice(0, 10), keteranganMutasi: '' }); }} title="Mutasi Aset" className="inline-flex h-6 w-6 items-center justify-center rounded-[2px] bg-[#605ca8] text-white hover:bg-[#4f4b90]">
                            <CornerUpRight className="h-3.5 w-3.5" />
                          </button>
                          <button type="button" onClick={() => setDeleteTarget({ id: row.id, nama: row.namaBarang, fromMutasi: false })} title="Hapus Data" className="inline-flex h-6 w-6 items-center justify-center rounded-[2px] bg-[#dd4b39] text-white hover:bg-[#c23321]">
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                      <td className="border border-[#e5e7eb] px-2.5 py-2 font-medium">{row.namaBarang}</td>
                      <td className="border border-[#e5e7eb] px-2.5 py-2 font-mono text-[11px]">{row.kodeBarang}</td>
                      <td className="border border-[#e5e7eb] px-2.5 py-2">{row.merkType || row.spesifikasi || '-'}</td>
                      <td className="border border-[#e5e7eb] px-2.5 py-2 text-center font-mono">{row.tahun || '-'}</td>
                      <td className="border border-[#e5e7eb] px-2 py-2 text-center font-mono text-[11px]">{row.noPolisi || '-'}</td>
                      <td className="border border-[#e5e7eb] px-2 py-2 text-center font-mono text-[11px]">{row.noBpkb || '-'}</td>
                      <td className="border border-[#e5e7eb] px-2.5 py-2">{row.asalUsul}</td>
                      <td className="border border-[#e5e7eb] px-2.5 py-2 text-right font-mono tabular-nums">{formatRupiah(row.harga)}</td>
                    </tr>
                  ))
                ) : (
                  pageRows.map((row, idx) => (
                    <tr key={row.id} className={idx % 2 === 1 ? 'bg-[#f9fafb] hover:bg-[#eef6fc]' : 'bg-white hover:bg-[#eef6fc]'}>
                      <td className="border border-[#e5e7eb] px-2 py-2 text-center tabular-nums">{startIdx + idx + 1}</td>
                      <td className="border border-[#e5e7eb] px-2 py-2 text-center">
                        <div className="inline-flex items-center gap-1">
                          <button type="button" onClick={() => openEditModal(row)} title="Ubah Data" className="inline-flex h-6 w-6 items-center justify-center rounded-[2px] bg-[#f39c12] text-white hover:bg-[#d68910]">
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button type="button" onClick={() => { setMutasiTarget(row); setMutasiForm({ jenisMutasi: 'Rusak Berat', tanggalMutasi: new Date().toISOString().slice(0, 10), keteranganMutasi: '' }); }} title="Mutasi Aset" className="inline-flex h-6 w-6 items-center justify-center rounded-[2px] bg-[#605ca8] text-white hover:bg-[#4f4b90]">
                            <CornerUpRight className="h-3.5 w-3.5" />
                          </button>
                          <button type="button" onClick={() => setDeleteTarget({ id: row.id, nama: row.namaBarang, fromMutasi: false })} title="Hapus Data" className="inline-flex h-6 w-6 items-center justify-center rounded-[2px] bg-[#dd4b39] text-white hover:bg-[#c23321]">
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                      <td className="border border-[#e5e7eb] px-2.5 py-2 font-medium">{row.namaBarang}</td>
                      <td className="border border-[#e5e7eb] px-2.5 py-2 font-mono text-[11px]">{row.kodeBarang}</td>
                      <td className="border border-[#e5e7eb] px-2.5 py-2">{row.spesifikasi || row.lokasi || '-'}</td>
                      <td className="border border-[#e5e7eb] px-2.5 py-2 text-center font-mono">{row.tahun}</td>
                      <td className="border border-[#e5e7eb] px-2.5 py-2 text-center">{row.kondisi}</td>
                      <td className="border border-[#e5e7eb] px-2.5 py-2">{row.asalUsul}</td>
                      <td className="border border-[#e5e7eb] px-2.5 py-2 text-right font-mono tabular-nums">{formatRupiah(row.harga)}</td>
                    </tr>
                  ))
                )}
              </tbody>
              <tfoot>
                <tr className="bg-[#f9fafb] font-bold text-[#222d32]">
                  <td colSpan={colSpanEmpty - 1} className="border border-[#e5e7eb] px-3 py-2 text-right">
                    Total
                  </td>
                  <td className="border border-[#e5e7eb] px-2.5 py-2 text-right font-mono tabular-nums">
                    {formatRupiah(totalHarga)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}

        {/* Pagination Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-[12px] text-[#333]">
          <div>
            Menampilkan {activeRowsCount === 0 ? 0 : startIdx + 1} sampai{' '}
            {Math.min(startIdx + pageSize, activeRowsCount)} dari {activeRowsCount} entri
          </div>
          <div className="inline-flex">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="rounded-l-[3px] border border-[#d2d6de] bg-white px-3 py-1 text-[12px] text-[#555] hover:bg-[#f4f4f4] disabled:cursor-not-allowed disabled:opacity-50"
            >
              Sebelumnya
            </button>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="rounded-r-[3px] border border-l-0 border-[#d2d6de] bg-white px-3 py-1 text-[12px] text-[#555] hover:bg-[#f4f4f4] disabled:cursor-not-allowed disabled:opacity-50"
            >
              Selanjutnya
            </button>
          </div>
        </div>
      </section>

      {/* Add / Edit Modal */}
      {formOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={() => setFormOpen(false)}>
          <div className="w-full max-w-2xl rounded-sm border border-[#d2d6de] bg-white shadow-xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between bg-[#3c8dbc] px-4 py-3 text-white">
              <h3 className="text-[14px] font-bold">{editingId ? 'Ubah Data Inventaris' : 'Tambah Data Inventaris'}</h3>
              <button type="button" onClick={() => setFormOpen(false)} aria-label="Tutup modal"><X className="h-4 w-4" /></button>
            </div>
            <form onSubmit={handleSave} className="max-h-[80vh] space-y-3 overflow-y-auto p-4 text-[12px]">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="font-semibold">Kategori Aset *</span>
                  <select
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value as InventarisRecord['category'] })}
                    className="mt-1 h-8 w-full rounded-[3px] border border-[#d2d6de] bg-white px-2.5"
                  >
                    {ASSET_CATEGORIES.map((c) => (
                      <option key={c.id} value={c.id}>{c.label}</option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="font-semibold">
                    {form.category === 'peralatan' ? 'Tahun Pembelian' : 'Tahun Pengadaan'}
                  </span>
                  <input
                    type="text"
                    maxLength={4}
                    value={form.tahun}
                    onChange={(e) => setForm({ ...form, tahun: e.target.value.replace(/\D/g, '') })}
                    className="mt-1 h-8 w-full rounded-[3px] border border-[#d2d6de] px-2.5 font-mono"
                  />
                </label>
                <label className="block">
                  <span className="font-semibold">Nama Barang *</span>
                  <input
                    type="text"
                    required
                    value={form.namaBarang}
                    onChange={(e) => setForm({ ...form, namaBarang: e.target.value })}
                    className="mt-1 h-8 w-full rounded-[3px] border border-[#d2d6de] px-2.5"
                  />
                </label>
                <label className="block">
                  <span className="font-semibold">Kode Barang / Nomor Registrasi *</span>
                  <input
                    type="text"
                    required
                    value={form.kodeBarang}
                    onChange={(e) => setForm({ ...form, kodeBarang: e.target.value })}
                    className="mt-1 h-8 w-full rounded-[3px] border border-[#d2d6de] px-2.5 font-mono"
                  />
                </label>

                {form.category === 'tanah' && (
                  <>
                    <label className="block">
                      <span className="font-semibold">Luas (m²)</span>
                      <input
                        type="number"
                        min={0}
                        value={form.luas ?? 0}
                        onChange={(e) => setForm({ ...form, luas: Number(e.target.value) || 0 })}
                        className="mt-1 h-8 w-full rounded-[3px] border border-[#d2d6de] px-2.5 font-mono"
                      />
                    </label>
                    <label className="block">
                      <span className="font-semibold">Nomor Sertifikat</span>
                      <input
                        type="text"
                        value={form.dokNomor}
                        onChange={(e) => setForm({ ...form, dokNomor: e.target.value })}
                        className="mt-1 h-8 w-full rounded-[3px] border border-[#d2d6de] px-2.5 font-mono"
                      />
                    </label>
                  </>
                )}

                {form.category === 'peralatan' && (
                  <>
                    <label className="block">
                      <span className="font-semibold">Merk / Type</span>
                      <input
                        type="text"
                        value={form.merkType ?? ''}
                        onChange={(e) => setForm({ ...form, merkType: e.target.value })}
                        className="mt-1 h-8 w-full rounded-[3px] border border-[#d2d6de] px-2.5"
                      />
                    </label>
                    <label className="block">
                      <span className="font-semibold">Nomor Polisi</span>
                      <input
                        type="text"
                        value={form.noPolisi ?? ''}
                        onChange={(e) => setForm({ ...form, noPolisi: e.target.value })}
                        className="mt-1 h-8 w-full rounded-[3px] border border-[#d2d6de] px-2.5 font-mono"
                      />
                    </label>
                    <label className="block">
                      <span className="font-semibold">Nomor BPKB</span>
                      <input
                        type="text"
                        value={form.noBpkb ?? ''}
                        onChange={(e) => setForm({ ...form, noBpkb: e.target.value })}
                        className="mt-1 h-8 w-full rounded-[3px] border border-[#d2d6de] px-2.5 font-mono"
                      />
                    </label>
                  </>
                )}

                {form.category !== 'tanah' && form.category !== 'peralatan' && (
                  <>
                    <label className="block">
                      <span className="font-semibold">Kondisi Bangunan (B, KB, RB)</span>
                      <select
                        value={form.kondisi}
                        onChange={(e) => setForm({ ...form, kondisi: e.target.value as InventarisRecord['kondisi'] })}
                        className="mt-1 h-8 w-full rounded-[3px] border border-[#d2d6de] bg-white px-2.5"
                      >
                        {KONDISI_OPTIONS.map((k) => <option key={k} value={k}>{k}</option>)}
                      </select>
                    </label>
                    <label className="block">
                      <span className="font-semibold">Status Tanah</span>
                      <select
                        value={form.statusTanah}
                        onChange={(e) => setForm({ ...form, statusTanah: e.target.value })}
                        className="mt-1 h-8 w-full rounded-[3px] border border-[#d2d6de] bg-white px-2.5"
                      >
                        {STATUS_TANAH_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
                      </select>
                    </label>
                    <label className="block">
                      <span className="font-semibold">Tanggal Dokumen</span>
                      <input
                        type="date"
                        value={form.dokTanggal}
                        onChange={(e) => setForm({ ...form, dokTanggal: e.target.value })}
                        className="mt-1 h-8 w-full rounded-[3px] border border-[#d2d6de] px-2.5"
                      />
                    </label>
                    <label className="block">
                      <span className="font-semibold">Nomor Dokumen</span>
                      <input
                        type="text"
                        value={form.dokNomor}
                        onChange={(e) => setForm({ ...form, dokNomor: e.target.value })}
                        className="mt-1 h-8 w-full rounded-[3px] border border-[#d2d6de] px-2.5 font-mono"
                      />
                    </label>
                  </>
                )}

                <label className="block">
                  <span className="font-semibold">Asal Usul</span>
                  <select
                    value={form.asalUsul}
                    onChange={(e) => setForm({ ...form, asalUsul: e.target.value })}
                    className="mt-1 h-8 w-full rounded-[3px] border border-[#d2d6de] bg-white px-2.5"
                  >
                    {ASAL_USUL_OPTIONS.map((a) => <option key={a} value={a}>{a}</option>)}
                  </select>
                </label>
                <label className="block">
                  <span className="font-semibold">Harga (Rp)</span>
                  <input
                    type="number"
                    min={0}
                    value={form.harga}
                    onChange={(e) => setForm({ ...form, harga: Number(e.target.value) || 0 })}
                    className="mt-1 h-8 w-full rounded-[3px] border border-[#d2d6de] px-2.5 font-mono"
                  />
                </label>
                <label className="block sm:col-span-2">
                  <span className="font-semibold">{form.category === 'tanah' ? 'Letak / Alamat' : 'Letak / Lokasi'}</span>
                  <input
                    type="text"
                    value={form.lokasi}
                    onChange={(e) => setForm({ ...form, lokasi: e.target.value })}
                    className="mt-1 h-8 w-full rounded-[3px] border border-[#d2d6de] px-2.5"
                  />
                </label>
                <label className="block sm:col-span-2">
                  <span className="font-semibold">Spesifikasi / Keterangan Singkat</span>
                  <input
                    type="text"
                    value={form.spesifikasi}
                    onChange={(e) => setForm({ ...form, spesifikasi: e.target.value })}
                    className="mt-1 h-8 w-full rounded-[3px] border border-[#d2d6de] px-2.5"
                  />
                </label>
              </div>
              <div className="flex justify-end gap-2 border-t border-[#e5e7eb] pt-3">
                <button type="button" onClick={() => setFormOpen(false)} className="rounded-[3px] border border-[#d2d6de] bg-white px-3 py-1.5 font-semibold text-[#333]">Batal</button>
                <button type="submit" className="rounded-[3px] bg-[#00a65a] px-4 py-1.5 font-semibold text-white hover:bg-[#008d4c]">Simpan</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Mutasi Modal */}
      {mutasiTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={() => setMutasiTarget(null)}>
          <div className="w-full max-w-md rounded-sm border border-[#d2d6de] bg-white shadow-xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between bg-[#605ca8] px-4 py-3 text-white">
              <h3 className="text-[14px] font-bold">Mutasi Aset Inventaris</h3>
              <button type="button" onClick={() => setMutasiTarget(null)} aria-label="Tutup modal"><X className="h-4 w-4" /></button>
            </div>
            <form onSubmit={handleConfirmMutasi} className="space-y-3 p-4 text-[12px]">
              <p className="text-[#444]">
                Pindahkan <strong>{mutasiTarget.namaBarang}</strong> ke Daftar Mutasi?
              </p>
              <label className="block">
                <span className="font-semibold">Jenis Mutasi</span>
                <select
                  value={mutasiForm.jenisMutasi}
                  onChange={(e) => setMutasiForm({ ...mutasiForm, jenisMutasi: e.target.value as InventarisMutasiRecord['jenisMutasi'] })}
                  className="mt-1 h-8 w-full rounded-[3px] border border-[#d2d6de] bg-white px-2.5"
                >
                  {JENIS_MUTASI_OPTIONS.map((j) => <option key={j} value={j}>{j}</option>)}
                </select>
              </label>
              <label className="block">
                <span className="font-semibold">Tanggal Mutasi</span>
                <input
                  type="date"
                  value={mutasiForm.tanggalMutasi}
                  onChange={(e) => setMutasiForm({ ...mutasiForm, tanggalMutasi: e.target.value })}
                  className="mt-1 h-8 w-full rounded-[3px] border border-[#d2d6de] px-2.5"
                />
              </label>
              <label className="block">
                <span className="font-semibold">Keterangan</span>
                <input
                  type="text"
                  value={mutasiForm.keteranganMutasi}
                  onChange={(e) => setMutasiForm({ ...mutasiForm, keteranganMutasi: e.target.value })}
                  placeholder="Alasan / berita acara mutasi"
                  className="mt-1 h-8 w-full rounded-[3px] border border-[#d2d6de] px-2.5"
                />
              </label>
              <div className="flex justify-end gap-2 border-t border-[#e5e7eb] pt-3">
                <button type="button" onClick={() => setMutasiTarget(null)} className="rounded-[3px] border border-[#d2d6de] bg-white px-3 py-1.5 font-semibold text-[#333]">Batal</button>
                <button type="submit" className="rounded-[3px] bg-[#605ca8] px-4 py-1.5 font-semibold text-white hover:bg-[#524e91]">Simpan Mutasi</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={() => setDeleteTarget(null)}>
          <div className="w-full max-w-md rounded-sm border border-[#d2d6de] bg-white shadow-xl" onClick={(e) => e.stopPropagation()}>
            <div className="bg-[#dd4b39] px-4 py-3 text-[14px] font-bold text-white">Konfirmasi Hapus</div>
            <div className="p-4 text-[13px] text-[#333]">
              Hapus data <strong>{deleteTarget.nama}</strong>? Tindakan ini tidak dapat dibatalkan.
            </div>
            <div className="flex justify-end gap-2 border-t border-[#e5e7eb] px-4 py-3 text-[12px]">
              <button type="button" onClick={() => setDeleteTarget(null)} className="rounded-[3px] border border-[#d2d6de] bg-white px-3 py-1.5 font-semibold text-[#333]">Batal</button>
              <button type="button" onClick={executeDelete} className="rounded-[3px] bg-[#dd4b39] px-4 py-1.5 font-semibold text-white hover:bg-[#c23321]">Ya, Hapus</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
