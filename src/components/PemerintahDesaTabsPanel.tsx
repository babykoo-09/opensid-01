import { type FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ArrowRightCircle,
  ChevronLeft,
  ChevronRight,
  Download,
  FileArchive,
  FileText,
  Hammer,
  Mail,
  Pencil,
  Plus,
  Printer,
  Trash2,
  User,
  Users,
  X,
} from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { formatNumberID } from '../utils/formatters';
import { usePortal } from '../context/PortalContext';
import { ModuleSummaryCards } from './ModuleSummaryCards';
import { downloadExcelTemplate, printReportTemplate } from '../utils/exportTemplate';
import { BukuAdministrasiUmumPanel } from './BukuAdministrasiUmumPanel';
import {
  type BukuAdmPendudukId,
  BukuAdministrasiPendudukPanel,
} from './BukuAdministrasiPendudukPanel';
import { BukuAdministrasiPembangunanPanel } from './BukuAdministrasiPembangunanPanel';

type PemdesTab =
  | 'peraturan'
  | 'penduduk-induk'
  | 'rencana-pembangunan'
  | 'arsip';

interface PeraturanItem {
  id: string;
  judul: string;
  jenis: 'Peraturan Desa' | 'Peraturan Kepala Desa' | 'Peraturan Bersama Kepala Desa';
  nomorDitetapkan: string;
  tanggalDitetapkan: string;
  uraianSingkat: string;
  tahun: string;
  status: 'Aktif' | 'Tidak Aktif';
}

interface PendudukIndukItem {
  id: string;
  nik: string;
  noKk: string;
  nama: string;
  jk: 'L' | 'P';
  tempatLahir: string;
  tanggalLahir: string;
  agama: string;
  pendidikan: string;
  pekerjaan: string;
  statusKawin: string;
  alamat: string;
}

interface RencanaPembangunanItem {
  id: string;
  kegiatan: string;
  lokasi: string;
  sumberDana: string;
  anggaran: number;
  volume: string;
  pelaksana: string;
  tahun: string;
  keterangan: string;
}

type ArsipKategori =
  | 'Dokumen Desa'
  | 'Surat Masuk'
  | 'Surat Keluar'
  | 'Kependudukan'
  | 'Layanan Surat';

interface ArsipDesaItem {
  id: string;
  nomorDokumen: string;
  tanggal: string;
  kategori: ArsipKategori;
  asalTujuan: string;
  perihal: string;
  lokasiArsip: string;
}

const STORAGE_KEYS = {
  peraturan: 'opensid_pemdes_peraturan_v1',
  penduduk: 'opensid_pemdes_induk_v1',
  pembangunan: 'opensid_pemdes_pembangunan_v1',
  arsip: 'opensid_pemdes_arsip_v1',
};

const DEFAULT_PERATURAN: PeraturanItem[] = [];

const DEFAULT_PENDUDUK: PendudukIndukItem[] = [];

const DEFAULT_PEMBANGUNAN: RencanaPembangunanItem[] = [];

const ARSIP_KATEGORI_LIST: ArsipKategori[] = [
  'Dokumen Desa',
  'Surat Masuk',
  'Surat Keluar',
  'Kependudukan',
  'Layanan Surat',
];

function loadArsipList(): ArsipDesaItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.arsip);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map((r: Record<string, string>, idx: number) => {
      const katRaw = String(r.kategori || 'Dokumen Desa');
      const kategori: ArsipKategori =
        katRaw === 'Produk Hukum'
          ? 'Dokumen Desa'
          : ARSIP_KATEGORI_LIST.includes(katRaw as ArsipKategori)
            ? (katRaw as ArsipKategori)
            : 'Dokumen Desa';
      return {
        id: r.id || `ars-mig-${idx + 1}`,
        nomorDokumen: r.nomorDokumen || '',
        tanggal: r.tanggal || '',
        kategori,
        asalTujuan: r.asalTujuan || '',
        perihal: r.perihal || '',
        lokasiArsip: r.lokasiArsip || '',
      };
    });
  } catch {
    return [];
  }
}

function loadList<T>(key: string, fallback: T[]): T[] {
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

const TABS: { id: PemdesTab; label: string; icon: typeof FileText }[] = [
  { id: 'peraturan', label: 'Administrasi Umum', icon: FileText },
  { id: 'penduduk-induk', label: 'Administrasi Penduduk', icon: Users },
  { id: 'rencana-pembangunan', label: 'Administrasi Pembangunan', icon: Hammer },
  { id: 'arsip', label: 'Arsip Desa', icon: FileArchive },
];

export function PemerintahDesaTabsPanel() {
  const [searchParams] = useSearchParams();
  const urlSub = searchParams.get('sub') as PemdesTab | null;
  const urlBook = searchParams.get('book') as BukuAdmPendudukId | null;

  const [activeTab, setActiveTab] = useState<PemdesTab>(
    urlSub && TABS.some((t) => t.id === urlSub) ? urlSub : 'peraturan'
  );
  const { state } = usePortal();
  const navScrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (urlSub && TABS.some((t) => t.id === urlSub)) {
      setActiveTab(urlSub);
    }
  }, [urlSub]);

  const [peraturan, setPeraturan] = useState<PeraturanItem[]>(() =>
    loadList(STORAGE_KEYS.peraturan, DEFAULT_PERATURAN)
  );
  const [penduduk, setPenduduk] = useState<PendudukIndukItem[]>(() =>
    loadList(STORAGE_KEYS.penduduk, DEFAULT_PENDUDUK)
  );
  const [pembangunan, setPembangunan] = useState<RencanaPembangunanItem[]>(() =>
    loadList(STORAGE_KEYS.pembangunan, DEFAULT_PEMBANGUNAN)
  );
  const [arsip, setArsip] = useState<ArsipDesaItem[]>(loadArsipList);

  const [search, setSearch] = useState('');
  const [filterSub, setFilterSub] = useState('all');
  const [arsipYear, setArsipYear] = useState('all');
  const [arsipPageSize, setArsipPageSize] = useState(10);
  const [arsipPage, setArsipPage] = useState(1);
  const [arsipSortKey, setArsipSortKey] = useState<
    'nomorDokumen' | 'tanggal' | 'perihal' | 'kategori' | 'lokasiArsip' | null
  >(null);
  const [arsipSortDir, setArsipSortDir] = useState<'asc' | 'desc'>('asc');
  const [notice, setNotice] = useState('');

  // Modal state shared per tab
  const [modalOpen, setModalOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);

  const [perForm, setPerForm] = useState({
    judul: '',
    jenis: 'Peraturan Desa' as PeraturanItem['jenis'],
    nomorDitetapkan: '',
    tanggalDitetapkan: '',
    uraianSingkat: '',
    tahun: '2026',
    status: 'Aktif' as PeraturanItem['status'],
  });
  const [pndForm, setPndForm] = useState({
    nik: '',
    noKk: '',
    nama: '',
    jk: 'L' as 'L' | 'P',
    tempatLahir: '',
    tanggalLahir: '',
    agama: 'Islam',
    pendidikan: 'SLTA/Sederajat',
    pekerjaan: '',
    statusKawin: 'Belum Kawin',
    alamat: '',
  });
  const [pmbForm, setPmbForm] = useState({
    kegiatan: '',
    lokasi: '',
    sumberDana: 'Dana Desa (DD)',
    anggaran: '',
    volume: '',
    pelaksana: 'TPK Desa',
    tahun: '2026',
    keterangan: '',
  });
  const [arsForm, setArsForm] = useState({
    nomorDokumen: '',
    tanggal: '',
    kategori: 'Surat Masuk' as ArsipDesaItem['kategori'],
    asalTujuan: '',
    perihal: '',
    lokasiArsip: '',
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.peraturan, JSON.stringify(peraturan));
    } catch { /* ignore */ }
  }, [peraturan]);
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.pembangunan, JSON.stringify(pembangunan));
    } catch { /* ignore */ }
  }, [pembangunan]);
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.arsip, JSON.stringify(arsip));
    } catch { /* ignore */ }
  }, [arsip]);

  const showNotice = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(''), 3500);
  };

  const slideTabs = (dir: 'left' | 'right') => {
    navScrollRef.current?.scrollBy({
      left: dir === 'left' ? -220 : 220,
      behavior: 'smooth',
    });
  };

  const switchTab = (tab: PemdesTab) => {
    setActiveTab(tab);
    setSearch('');
    setFilterSub('all');
    setModalOpen(false);
  };

  const q = search.trim().toLowerCase();

  const filteredPeraturan = useMemo(
    () =>
      peraturan.filter((r) => {
        if (filterSub !== 'all' && r.jenis !== filterSub) return false;
        if (!q) return true;
        return (
          r.judul.toLowerCase().includes(q) ||
          r.nomorDitetapkan.toLowerCase().includes(q) ||
          r.uraianSingkat.toLowerCase().includes(q)
        );
      }),
    [peraturan, filterSub, q]
  );

  const filteredPenduduk = useMemo(
    () =>
      penduduk.filter((r) => {
        if (filterSub !== 'all' && r.jk !== filterSub) return false;
        if (!q) return true;
        return (
          r.nik.toLowerCase().includes(q) ||
          r.nama.toLowerCase().includes(q) ||
          r.noKk.toLowerCase().includes(q) ||
          r.alamat.toLowerCase().includes(q)
        );
      }),
    [penduduk, filterSub, q]
  );

  const filteredPembangunan = useMemo(
    () =>
      pembangunan.filter((r) => {
        if (filterSub !== 'all' && r.sumberDana !== filterSub) return false;
        if (!q) return true;
        return (
          r.kegiatan.toLowerCase().includes(q) ||
          r.lokasi.toLowerCase().includes(q) ||
          r.pelaksana.toLowerCase().includes(q)
        );
      }),
    [pembangunan, filterSub, q]
  );

  const totalAnggaran = useMemo(
    () => filteredPembangunan.reduce((sum, item) => sum + item.anggaran, 0),
    [filteredPembangunan]
  );

  const arsipCounts = useMemo(() => {
    const counts: Record<ArsipKategori, number> = {
      'Dokumen Desa': 0,
      'Surat Masuk': 0,
      'Surat Keluar': 0,
      Kependudukan: 0,
      'Layanan Surat': 0,
    };
    arsip.forEach((item) => {
      if (counts[item.kategori] !== undefined) counts[item.kategori] += 1;
    });
    return counts;
  }, [arsip]);

  const filteredArsip = useMemo(() => {
    const base = arsip.filter((r) => {
      if (filterSub !== 'all' && r.kategori !== filterSub) return false;
      if (arsipYear !== 'all' && !String(r.tanggal || '').startsWith(arsipYear)) return false;
      if (!q) return true;
      return (
        r.nomorDokumen.toLowerCase().includes(q) ||
        r.perihal.toLowerCase().includes(q) ||
        r.kategori.toLowerCase().includes(q) ||
        r.lokasiArsip.toLowerCase().includes(q) ||
        r.asalTujuan.toLowerCase().includes(q)
      );
    });
    if (!arsipSortKey) return base;
    return [...base].sort((a, b) => {
      const cmp = String(a[arsipSortKey] || '').localeCompare(
        String(b[arsipSortKey] || ''),
        'id'
      );
      return arsipSortDir === 'asc' ? cmp : -cmp;
    });
  }, [arsip, filterSub, arsipYear, q, arsipSortKey, arsipSortDir]);

  const arsipTotalPages = Math.max(1, Math.ceil(filteredArsip.length / arsipPageSize));
  const arsipSafePage = Math.min(arsipPage, arsipTotalPages);
  const arsipStartIdx = (arsipSafePage - 1) * arsipPageSize;
  const pagedArsip = filteredArsip.slice(arsipStartIdx, arsipStartIdx + arsipPageSize);

  const toggleArsipSort = (
    key: 'nomorDokumen' | 'tanggal' | 'perihal' | 'kategori' | 'lokasiArsip'
  ) => {
    if (arsipSortKey === key) {
      setArsipSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setArsipSortKey(key);
      setArsipSortDir('asc');
    }
  };

  const renderArsipSortIcon = (
    key: 'nomorDokumen' | 'tanggal' | 'perihal' | 'kategori' | 'lokasiArsip'
  ) => {
    if (arsipSortKey === key) {
      return arsipSortDir === 'asc' ? (
        <ArrowUp className="h-3 w-3 text-[#0077B6]" aria-hidden="true" />
      ) : (
        <ArrowDown className="h-3 w-3 text-[#0077B6]" aria-hidden="true" />
      );
    }
    return <ArrowUpDown className="h-3 w-3 text-[#475569]" aria-hidden="true" />;
  };

  const openAddModal = () => {
    setEditId(null);
    const today = new Date().toISOString().slice(0, 10);
    setPerForm({
      judul: '',
      jenis: 'Peraturan Desa',
      nomorDitetapkan: '',
      tanggalDitetapkan: today,
      uraianSingkat: '',
      tahun: '2026',
      status: 'Aktif',
    });
    setPndForm({
      nik: '',
      noKk: '',
      nama: '',
      jk: 'L',
      tempatLahir: '',
      tanggalLahir: '',
      agama: 'Islam',
      pendidikan: 'SLTA/Sederajat',
      pekerjaan: '',
      statusKawin: 'Belum Kawin',
      alamat: '',
    });
    setPmbForm({
      kegiatan: '',
      lokasi: '',
      sumberDana: 'Dana Desa (DD)',
      anggaran: '',
      volume: '',
      pelaksana: 'TPK Desa',
      tahun: '2026',
      keterangan: '',
    });
    setArsForm({
      nomorDokumen: '',
      tanggal: today,
      kategori: 'Surat Masuk',
      asalTujuan: '',
      perihal: '',
      lokasiArsip: '',
    });
    setModalOpen(true);
  };

  const handleSaveModal = (e: FormEvent) => {
    e.preventDefault();
    if (activeTab === 'peraturan') {
      if (editId) {
        setPeraturan((prev) =>
          prev.map((r) => (r.id === editId ? { ...r, ...perForm } : r))
        );
        showNotice('Data administrasi umum berhasil diperbarui.');
      } else {
        setPeraturan((prev) => [{ id: `per-${Date.now()}`, ...perForm }, ...prev]);
        showNotice('Data administrasi umum baru berhasil ditambahkan.');
      }
    } else if (activeTab === 'penduduk-induk') {
      if (editId) {
        setPenduduk((prev) =>
          prev.map((r) => (r.id === editId ? { ...r, ...pndForm } : r))
        );
        showNotice('Data administrasi penduduk berhasil diperbarui.');
      } else {
        setPenduduk((prev) => [{ id: `pnd-${Date.now()}`, ...pndForm }, ...prev]);
        showNotice('Data administrasi penduduk baru berhasil ditambahkan.');
      }
    } else if (activeTab === 'rencana-pembangunan') {
      const payload = {
        ...pmbForm,
        anggaran: Math.max(0, Number(pmbForm.anggaran) || 0),
      };
      if (editId) {
        setPembangunan((prev) =>
          prev.map((r) => (r.id === editId ? { ...r, ...payload } : r))
        );
        showNotice('Data administrasi pembangunan berhasil diperbarui.');
      } else {
        setPembangunan((prev) => [{ id: `pmb-${Date.now()}`, ...payload }, ...prev]);
        showNotice('Data administrasi pembangunan baru berhasil ditambahkan.');
      }
    } else if (activeTab === 'arsip') {
      if (editId) {
        setArsip((prev) =>
          prev.map((r) => (r.id === editId ? { ...r, ...arsForm } : r))
        );
        showNotice('Arsip desa berhasil diperbarui.');
      } else {
        setArsip((prev) => [{ id: `ars-${Date.now()}`, ...arsForm }, ...prev]);
        showNotice('Arsip desa baru berhasil ditambahkan.');
      }
    }
    setModalOpen(false);
  };

  const handleExportCsv = () => {
    if (activeTab === 'peraturan') {
      downloadExcelTemplate({
        filename: 'administrasi-umum',
        sheetName: 'Administrasi Umum',
        title: 'Buku Administrasi Umum (Peraturan & Keputusan Desa)',
        subtitle: filterSub === 'all' ? 'Semua Jenis Peraturan' : filterSub,
        identity: state.identity,
        headers: ['No', 'Judul', 'Jenis', 'No. Ditetapkan', 'Tgl. Ditetapkan', 'Uraian Singkat', 'Tahun', 'Status'],
        rows: filteredPeraturan.map((r, i) => [
          i + 1, r.judul, r.jenis, r.nomorDitetapkan, r.tanggalDitetapkan, r.uraianSingkat, r.tahun, r.status,
        ]),
      });
    } else if (activeTab === 'penduduk-induk') {
      downloadExcelTemplate({
        filename: 'administrasi-penduduk',
        sheetName: 'Induk Penduduk',
        title: 'Buku Induk Penduduk Desa',
        identity: state.identity,
        headers: ['No', 'NIK', 'No KK', 'Nama', 'L/P', 'Tempat Lahir', 'Tgl Lahir', 'Agama', 'Pendidikan', 'Pekerjaan', 'Status Kawin', 'Alamat'],
        rows: filteredPenduduk.map((r, i) => [
          i + 1, r.nik, r.noKk, r.nama, r.jk, r.tempatLahir, r.tanggalLahir, r.agama, r.pendidikan, r.pekerjaan, r.statusKawin, r.alamat,
        ]),
      });
    } else if (activeTab === 'rencana-pembangunan') {
      downloadExcelTemplate({
        filename: 'administrasi-pembangunan',
        sheetName: 'Rencana Pembangunan',
        title: 'Buku Rencana Pembangunan Desa',
        identity: state.identity,
        headers: ['No', 'Kegiatan', 'Lokasi', 'Sumber Dana', 'Anggaran', 'Volume', 'Pelaksana', 'Tahun', 'Keterangan'],
        rows: filteredPembangunan.map((r, i) => [
          i + 1, r.kegiatan, r.lokasi, r.sumberDana, r.anggaran, r.volume, r.pelaksana, r.tahun, r.keterangan,
        ]),
      });
    } else if (activeTab === 'arsip') {
      downloadExcelTemplate({
        filename: 'arsip-desa',
        sheetName: 'Arsip Desa',
        title: 'Buku Register Arsip Desa',
        identity: state.identity,
        headers: ['No', 'Nomor Dokumen', 'Tanggal', 'Kategori', 'Pengirim/Tujuan', 'Perihal', 'Lokasi Arsip'],
        rows: filteredArsip.map((r, i) => [
          i + 1, r.nomorDokumen, r.tanggal, r.kategori, r.asalTujuan, r.perihal, r.lokasiArsip,
        ]),
      });
    }
    showNotice('Berkas Excel (.xlsx) berhasil diunduh.');
  };

  const handlePrint = () => {
    if (activeTab === 'peraturan') {
      printReportTemplate({
        title: 'Buku Administrasi Umum (Peraturan Desa)',
        subtitle: filterSub === 'all' ? 'Semua Jenis Peraturan' : filterSub,
        identity: state.identity,
        officials: state.officials,
        orientation: 'landscape',
        columns: [
          { label: 'No', align: 'center', width: '5%', mono: true },
          { label: 'Judul Peraturan', width: '24%' },
          { label: 'Jenis', width: '15%' },
          { label: 'No. Ditetapkan', width: '13%', mono: true },
          { label: 'Tgl. Ditetapkan', align: 'center', width: '11%', mono: true },
          { label: 'Uraian Singkat', width: '19%' },
          { label: 'Tahun', align: 'center', width: '6%', mono: true },
          { label: 'Status', align: 'center', width: '7%' },
        ],
        rows: filteredPeraturan.map((r, i) => [
          i + 1, r.judul, r.jenis, r.nomorDitetapkan, r.tanggalDitetapkan, r.uraianSingkat, r.tahun, r.status,
        ]),
      });
    } else if (activeTab === 'penduduk-induk') {
      printReportTemplate({
        title: 'Buku Induk Penduduk Desa',
        identity: state.identity,
        officials: state.officials,
        orientation: 'landscape',
        columns: [
          { label: 'No', align: 'center', width: '4%', mono: true },
          { label: 'NIK', width: '14%', mono: true },
          { label: 'No. KK', width: '14%', mono: true },
          { label: 'Nama Lengkap', width: '15%' },
          { label: 'L/P', align: 'center', width: '4%', mono: true },
          { label: 'TTL', width: '13%' },
          { label: 'Agama', width: '7%' },
          { label: 'Pendidikan', width: '9%' },
          { label: 'Pekerjaan', width: '10%' },
          { label: 'Alamat', width: '10%' },
        ],
        rows: filteredPenduduk.map((r, i) => [
          i + 1, r.nik, r.noKk, r.nama, r.jk, `${r.tempatLahir}, ${r.tanggalLahir}`, r.agama, r.pendidikan, r.pekerjaan, r.alamat,
        ]),
      });
    } else if (activeTab === 'rencana-pembangunan') {
      printReportTemplate({
        title: 'Buku Rencana Kerja Pembangunan Desa',
        identity: state.identity,
        officials: state.officials,
        orientation: 'landscape',
        columns: [
          { label: 'No', align: 'center', width: '5%', mono: true },
          { label: 'Nama Kegiatan', width: '21%' },
          { label: 'Lokasi', width: '13%' },
          { label: 'Sumber Dana', width: '12%' },
          { label: 'Anggaran', align: 'right', width: '12%', mono: true },
          { label: 'Volume', width: '10%' },
          { label: 'Pelaksana', width: '11%' },
          { label: 'Tahun', align: 'center', width: '6%', mono: true },
          { label: 'Keterangan', width: '10%' },
        ],
        rows: filteredPembangunan.map((r, i) => [
          i + 1, r.kegiatan, r.lokasi, r.sumberDana, r.anggaran, r.volume, r.pelaksana, r.tahun, r.keterangan,
        ]),
      });
    } else if (activeTab === 'arsip') {
      printReportTemplate({
        title: 'Buku Register Arsip Desa',
        identity: state.identity,
        officials: state.officials,
        orientation: 'landscape',
        columns: [
          { label: 'No', align: 'center', width: '5%', mono: true },
          { label: 'Nomor Dokumen', width: '18%', mono: true },
          { label: 'Tanggal', align: 'center', width: '11%', mono: true },
          { label: 'Kategori', width: '13%' },
          { label: 'Pengirim / Tujuan', width: '18%' },
          { label: 'Perihal', width: '22%' },
          { label: 'Lokasi Arsip', width: '13%' },
        ],
        rows: filteredArsip.map((r, i) => [
          i + 1, r.nomorDokumen, r.tanggal, r.kategori, r.asalTujuan, r.perihal, r.lokasiArsip,
        ]),
      });
    }
  };

  return (
    <div className="space-y-3">
      <ModuleSummaryCards
        items={[
          {
            label: 'Peraturan Desa',
            value: peraturan.length,
            subtitle: 'produk hukum tercatat',
            accent: 'green',
            highlight: activeTab === 'peraturan',
          },
          {
            label: 'Buku Induk Penduduk',
            value: penduduk.length,
            subtitle: 'catatan administrasi warga',
            accent: 'blue',
            highlight: activeTab === 'penduduk-induk',
          },
          {
            label: 'Rencana Pembangunan',
            value: pembangunan.length,
            subtitle: 'program / kegiatan desa',
            accent: 'purple',
            highlight: activeTab === 'rencana-pembangunan',
          },
          {
            label: 'Arsip Desa',
            value: arsip.length,
            subtitle: 'dokumen tersimpan rapi',
            accent: 'amber',
            highlight: activeTab === 'arsip',
          },
        ]}
      />
      <section className="rounded-sm border border-[#d2d6de] border-t-[3px] border-t-[#3c8dbc] bg-white shadow-xs">
      {/* Compact Horizontal Slide Navbar (Sticky under top header) */}
      <div className="sticky top-[56px] z-[40] flex items-center border-b border-[#CBD5E1] bg-[#E8F1F8] shadow-[0_2px_6px_rgba(15,23,42,0.06)]">
        <button
          type="button"
          onClick={() => slideTabs('left')}
          aria-label="Geser menu ke kiri"
          className="inline-flex h-[42px] w-8 shrink-0 items-center justify-center border-r border-[#CBD5E1] text-[#334155] hover:bg-white/70 hover:text-[#0077B6] transition-colors"
        >
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
        </button>

        <div
          ref={navScrollRef}
          className="flex flex-1 items-center overflow-x-auto no-scrollbar scroll-smooth"
          role="tablist"
          aria-label="Menu Pemerintah Desa"
        >
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => switchTab(tab.id)}
                className={`inline-flex h-[42px] shrink-0 items-center gap-2 whitespace-nowrap px-4 text-[12.5px] border-r border-[#CBD5E1]/80 transition-colors ${
                  isActive
                    ? 'bg-white text-[#0077B6] font-bold border-b-2 border-b-[#0077B6] -mb-px shadow-[0_1px_0_#fff]'
                    : 'font-medium text-[#334155] hover:bg-white/65 hover:text-[#0F172A]'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => slideTabs('right')}
          aria-label="Geser menu ke kanan"
          className="inline-flex h-[42px] w-8 shrink-0 items-center justify-center border-l border-[#CBD5E1] text-[#334155] hover:bg-white/70 hover:text-[#0077B6] transition-colors"
        >
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {/* Notice */}
      {notice && (
        <div className="mx-4 mt-3 flex items-center justify-between rounded-sm bg-[#00a65a] px-3.5 py-2 text-xs font-medium text-white">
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

      {activeTab === 'peraturan' ? (
        <div className="p-4 bg-[#FAFCFF]">
          <BukuAdministrasiUmumPanel onOpenArsipTab={() => switchTab('arsip')} />
        </div>
      ) : activeTab === 'penduduk-induk' ? (
        <div className="p-4 bg-[#FAFCFF]">
          <BukuAdministrasiPendudukPanel initialBook={urlBook ?? undefined} />
        </div>
      ) : activeTab === 'arsip' ? (
        <div className="p-4 bg-[#ECF0F5] space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-lg font-medium text-[#222]">
              Arsip Desa <span className="text-[#666] font-normal">| Dokumen Desa</span>
            </h3>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={openAddModal}
                className="inline-flex items-center gap-1.5 rounded-[3px] bg-[#00a65a] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#008d4c]"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Tambah Dokumen</span>
              </button>
              <button
                type="button"
                onClick={handlePrint}
                className="inline-flex items-center gap-1.5 rounded-[3px] bg-[#605ca8] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#555299]"
              >
                <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Cetak</span>
              </button>
              <button
                type="button"
                onClick={handleExportCsv}
                className="inline-flex items-center gap-1.5 rounded-[3px] bg-[#0073b7] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#005a8f]"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Unduh</span>
              </button>
            </div>
          </div>

          {/* 5 KPI Cards (3 on top row, 2 on bottom row matching screenshot) */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {(
              [
                {
                  key: 'Dokumen Desa' as ArsipKategori,
                  bg: 'bg-[#f39c12]',
                  footer: 'bg-[#da8c10] hover:bg-[#c87f0a]',
                  icon: FileText,
                },
                {
                  key: 'Surat Masuk' as ArsipKategori,
                  bg: 'bg-[#00c0ef]',
                  footer: 'bg-[#00acd6] hover:bg-[#0099be]',
                  icon: Mail,
                },
                {
                  key: 'Surat Keluar' as ArsipKategori,
                  bg: 'bg-[#0073b7]',
                  footer: 'bg-[#0066a4] hover:bg-[#00598f]',
                  icon: Mail,
                },
                {
                  key: 'Kependudukan' as ArsipKategori,
                  bg: 'bg-[#605ca8]',
                  footer: 'bg-[#555299] hover:bg-[#494687]',
                  icon: User,
                },
                {
                  key: 'Layanan Surat' as ArsipKategori,
                  bg: 'bg-[#00a65a]',
                  footer: 'bg-[#009551] hover:bg-[#008246]',
                  icon: FileText,
                },
              ] as const
            ).map((card) => {
              const Icon = card.icon;
              const isSelected = filterSub === card.key;
              return (
                <div
                  key={card.key}
                  className={`relative overflow-hidden rounded-[2px] text-white shadow-xs ${card.bg} ${
                    isSelected ? 'ring-2 ring-[#0F172A]/40' : ''
                  }`}
                >
                  <div className="relative z-10 flex items-center justify-between px-4 pt-4 pb-5">
                    <div>
                      <div className="text-3xl font-bold leading-none tabular-nums">
                        {arsipCounts[card.key]}
                      </div>
                      <div className="mt-2 text-sm font-medium">{card.key}</div>
                    </div>
                    <Icon
                      className="h-16 w-16 text-black/15 shrink-0"
                      strokeWidth={1.6}
                      aria-hidden="true"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setFilterSub((prev) => (prev === card.key ? 'all' : card.key));
                      setArsipPage(1);
                    }}
                    className={`relative z-10 flex w-full items-center justify-center gap-1.5 py-1.5 text-xs font-medium text-white/95 transition-colors ${card.footer}`}
                  >
                    <span>Lihat Detail</span>
                    <ArrowRightCircle className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              );
            })}
          </div>

          {/* Arsip Table Card */}
          <div className="rounded-[2px] border border-[#d2d6de] border-t-[3px] border-t-[#00c0ef] bg-white shadow-xs">
            <div className="flex flex-wrap items-center gap-2 border-b border-[#f4f4f4] px-4 py-3">
              <select
                value={filterSub}
                onChange={(e) => {
                  setFilterSub(e.target.value);
                  setArsipPage(1);
                }}
                aria-label="Pilih Jenis Dokumen"
                className="min-h-[32px] min-w-[200px] rounded-[2px] border border-[#d2d6de] bg-white px-2.5 text-xs text-[#333] focus:border-[#00c0ef] focus:outline-none"
              >
                <option value="all">Pilih Jenis Dokumen</option>
                {ARSIP_KATEGORI_LIST.map((kat) => (
                  <option key={kat} value={kat}>
                    {kat}
                  </option>
                ))}
              </select>
              <select
                value={arsipYear}
                onChange={(e) => {
                  setArsipYear(e.target.value);
                  setArsipPage(1);
                }}
                aria-label="Pilih Tahun"
                className="min-h-[32px] min-w-[130px] rounded-[2px] border border-[#d2d6de] bg-white px-2.5 text-xs text-[#333] focus:border-[#00c0ef] focus:outline-none"
              >
                <option value="all">Pilih Tahun</option>
                <option value="2026">2026</option>
                <option value="2025">2025</option>
                <option value="2024">2024</option>
              </select>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-xs text-[#333]">
              <label className="inline-flex items-center gap-1.5">
                <span>Tampilkan</span>
                <select
                  value={arsipPageSize}
                  onChange={(e) => {
                    setArsipPageSize(Number(e.target.value));
                    setArsipPage(1);
                  }}
                  className="min-h-[30px] rounded-[2px] border border-[#d2d6de] bg-white px-2 text-xs"
                >
                  {[10, 25, 50].map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
                <span>entri</span>
              </label>
              <label className="inline-flex items-center gap-2">
                <span>Cari:</span>
                <input
                  type="text"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setArsipPage(1);
                  }}
                  placeholder="kata kunci pencarian"
                  aria-label="Cari dokumen arsip desa"
                  className="min-h-[30px] w-48 rounded-[2px] border border-[#d2d6de] px-2.5 text-xs focus:border-[#00c0ef] focus:outline-none"
                />
              </label>
            </div>

            <div className="px-4 overflow-x-auto">
              <table className="w-full min-w-[820px] border-collapse text-xs">
                <thead>
                  <tr className="bg-[#D5D9E2] text-[10.5px] font-bold uppercase tracking-[0.02em] text-[#0F172A]">
                    <th className="w-11 border border-white px-2 py-2.5 text-center">NO</th>
                    <th className="w-[78px] border border-white px-2 py-2.5 text-center">AKSI</th>
                    <th className="min-w-[155px] border border-white px-2.5 py-2.5 text-left">
                      <button
                        type="button"
                        onClick={() => toggleArsipSort('nomorDokumen')}
                        className="inline-flex w-full items-center justify-between gap-1 uppercase hover:text-[#0077B6]"
                      >
                        <span>NOMOR DOKUMEN</span>
                        {renderArsipSortIcon('nomorDokumen')}
                      </button>
                    </th>
                    <th className="w-[140px] border border-white px-2.5 py-2.5 text-left">
                      <button
                        type="button"
                        onClick={() => toggleArsipSort('tanggal')}
                        className="inline-flex w-full items-center justify-between gap-1 uppercase hover:text-[#0077B6]"
                      >
                        <span>TANGGAL DOKUMEN</span>
                        {renderArsipSortIcon('tanggal')}
                      </button>
                    </th>
                    <th className="min-w-[180px] border border-white px-2.5 py-2.5 text-left">
                      <button
                        type="button"
                        onClick={() => toggleArsipSort('perihal')}
                        className="inline-flex w-full items-center justify-between gap-1 uppercase hover:text-[#0077B6]"
                      >
                        <span>NAMA DOKUMEN</span>
                        {renderArsipSortIcon('perihal')}
                      </button>
                    </th>
                    <th className="min-w-[130px] border border-white px-2.5 py-2.5 text-left">
                      <button
                        type="button"
                        onClick={() => toggleArsipSort('kategori')}
                        className="inline-flex w-full items-center justify-between gap-1 uppercase hover:text-[#0077B6]"
                      >
                        <span>JENIS DOKUMEN</span>
                        {renderArsipSortIcon('kategori')}
                      </button>
                    </th>
                    <th className="min-w-[130px] border border-white px-2.5 py-2.5 text-left">
                      <button
                        type="button"
                        onClick={() => toggleArsipSort('lokasiArsip')}
                        className="inline-flex w-full items-center justify-between gap-1 uppercase hover:text-[#0077B6]"
                      >
                        <span>LOKASI ARSIP</span>
                        {renderArsipSortIcon('lokasiArsip')}
                      </button>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {pagedArsip.length === 0 ? (
                    <tr>
                      <td
                        colSpan={7}
                        className="border border-[#E2E8F0] px-4 py-6 text-center text-[#475569]"
                      >
                        Tidak ada data yang tersedia pada tabel ini
                      </td>
                    </tr>
                  ) : (
                    pagedArsip.map((r, i) => (
                      <tr key={r.id} className="bg-white hover:bg-[#FAFCFF]">
                        <td className="border border-[#E2E8F0] px-2 py-2 text-center font-mono tabular-nums text-[#334155]">
                          {arsipStartIdx + i + 1}
                        </td>
                        <td className="border border-[#E2E8F0] px-2 py-2 text-center">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setEditId(r.id);
                                setArsForm({
                                  nomorDokumen: r.nomorDokumen,
                                  tanggal: r.tanggal,
                                  kategori: r.kategori,
                                  asalTujuan: r.asalTujuan,
                                  perihal: r.perihal,
                                  lokasiArsip: r.lokasiArsip,
                                });
                                setModalOpen(true);
                              }}
                              title="Ubah"
                              className="inline-flex h-[26px] w-[26px] items-center justify-center rounded-[2px] bg-[#f39c12] text-white hover:bg-[#e08e0b]"
                            >
                              <Pencil className="h-3 w-3" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setArsip((prev) => prev.filter((x) => x.id !== r.id));
                                showNotice('Arsip desa berhasil dihapus.');
                              }}
                              title="Hapus"
                              className="inline-flex h-[26px] w-[26px] items-center justify-center rounded-[2px] bg-[#dd4b39] text-white hover:bg-[#c23321]"
                            >
                              <Trash2 className="h-3 w-3" aria-hidden="true" />
                            </button>
                          </div>
                        </td>
                        <td className="border border-[#E2E8F0] px-2.5 py-2 font-mono text-xs text-[#0F172A]">
                          {r.nomorDokumen}
                        </td>
                        <td className="border border-[#E2E8F0] px-2.5 py-2 font-mono text-xs text-[#334155]">
                          {r.tanggal || '-'}
                        </td>
                        <td className="border border-[#E2E8F0] px-2.5 py-2 font-medium text-[#0F172A]">
                          {r.perihal}
                        </td>
                        <td className="border border-[#E2E8F0] px-2.5 py-2 text-[#334155]">
                          {r.kategori}
                        </td>
                        <td className="border border-[#E2E8F0] px-2.5 py-2 text-[#475569]">
                          {r.lokasiArsip || '-'}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs text-[#475569]">
              <span>
                Menampilkan {filteredArsip.length === 0 ? 0 : arsipStartIdx + 1} sampai{' '}
                {Math.min(arsipStartIdx + arsipPageSize, filteredArsip.length)} dari{' '}
                {filteredArsip.length} entri
              </span>
              <div className="inline-flex items-center overflow-hidden rounded-[2px] border border-[#d2d6de] bg-white">
                <button
                  type="button"
                  disabled={arsipSafePage <= 1}
                  onClick={() => setArsipPage((p) => Math.max(1, p - 1))}
                  className="px-3 py-1.5 text-xs text-[#475569] hover:bg-[#f4f4f4] disabled:opacity-50"
                >
                  Sebelumnya
                </button>
                <button
                  type="button"
                  disabled={arsipSafePage >= arsipTotalPages}
                  onClick={() => setArsipPage((p) => Math.min(arsipTotalPages, p + 1))}
                  className="border-l border-[#d2d6de] px-3 py-1.5 text-xs text-[#475569] hover:bg-[#f4f4f4] disabled:opacity-50"
                >
                  Selanjutnya
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="p-4 bg-[#ECF0F5]">
          <BukuAdministrasiPembangunanPanel />
        </div>
      )}


      {/* SHARED ADD / EDIT MODAL */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-sm border border-[#d2d6de] bg-white shadow-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between bg-[#605ca8] px-4 py-3 text-white">
              <h3 className="text-sm font-bold">
                {editId ? 'Ubah' : 'Tambah'} Data{' '}
                {TABS.find((t) => t.id === activeTab)?.label}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded p-1 hover:bg-white/20"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSaveModal} className="p-4 space-y-3 text-xs">
              {activeTab === 'peraturan' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="sm:col-span-2">
                    <label className="block font-bold mb-1">Judul / Tentang</label>
                    <input
                      type="text"
                      required
                      value={perForm.judul}
                      onChange={(e) => setPerForm({ ...perForm, judul: e.target.value })}
                      className="w-full border border-[#d2d6de] px-2.5 py-1.5"
                    />
                  </div>
                  <div>
                    <label className="block font-bold mb-1">Jenis Peraturan</label>
                    <select
                      value={perForm.jenis}
                      onChange={(e) =>
                        setPerForm({ ...perForm, jenis: e.target.value as PeraturanItem['jenis'] })
                      }
                      className="w-full border border-[#d2d6de] bg-white px-2.5 py-1.5"
                    >
                      <option value="Peraturan Desa">Peraturan Desa</option>
                      <option value="Peraturan Kepala Desa">Peraturan Kepala Desa</option>
                      <option value="Peraturan Bersama Kepala Desa">
                        Peraturan Bersama Kepala Desa
                      </option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold mb-1">Status</label>
                    <select
                      value={perForm.status}
                      onChange={(e) =>
                        setPerForm({ ...perForm, status: e.target.value as PeraturanItem['status'] })
                      }
                      className="w-full border border-[#d2d6de] bg-white px-2.5 py-1.5"
                    >
                      <option value="Aktif">Aktif</option>
                      <option value="Tidak Aktif">Tidak Aktif</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold mb-1">No. Ditetapkan</label>
                    <input
                      type="text"
                      required
                      value={perForm.nomorDitetapkan}
                      onChange={(e) =>
                        setPerForm({ ...perForm, nomorDitetapkan: e.target.value })
                      }
                      className="w-full border border-[#d2d6de] px-2.5 py-1.5 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-bold mb-1">Tanggal Ditetapkan</label>
                    <input
                      type="date"
                      value={perForm.tanggalDitetapkan}
                      onChange={(e) =>
                        setPerForm({ ...perForm, tanggalDitetapkan: e.target.value })
                      }
                      className="w-full border border-[#d2d6de] px-2.5 py-1.5"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block font-bold mb-1">Uraian Singkat</label>
                    <textarea
                      rows={2}
                      value={perForm.uraianSingkat}
                      onChange={(e) =>
                        setPerForm({ ...perForm, uraianSingkat: e.target.value })
                      }
                      className="w-full border border-[#d2d6de] px-2.5 py-1.5"
                    />
                  </div>
                </div>
              )}

              {activeTab === 'penduduk-induk' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold mb-1">NIK</label>
                    <input
                      type="text"
                      required
                      value={pndForm.nik}
                      onChange={(e) => setPndForm({ ...pndForm, nik: e.target.value })}
                      className="w-full border border-[#d2d6de] px-2.5 py-1.5 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-bold mb-1">No. KK</label>
                    <input
                      type="text"
                      required
                      value={pndForm.noKk}
                      onChange={(e) => setPndForm({ ...pndForm, noKk: e.target.value })}
                      className="w-full border border-[#d2d6de] px-2.5 py-1.5 font-mono"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block font-bold mb-1">Nama Lengkap</label>
                    <input
                      type="text"
                      required
                      value={pndForm.nama}
                      onChange={(e) => setPndForm({ ...pndForm, nama: e.target.value })}
                      className="w-full border border-[#d2d6de] px-2.5 py-1.5"
                    />
                  </div>
                  <div>
                    <label className="block font-bold mb-1">Jenis Kelamin</label>
                    <select
                      value={pndForm.jk}
                      onChange={(e) => setPndForm({ ...pndForm, jk: e.target.value as 'L' | 'P' })}
                      className="w-full border border-[#d2d6de] bg-white px-2.5 py-1.5"
                    >
                      <option value="L">Laki-laki (L)</option>
                      <option value="P">Perempuan (P)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold mb-1">Agama</label>
                    <input
                      type="text"
                      value={pndForm.agama}
                      onChange={(e) => setPndForm({ ...pndForm, agama: e.target.value })}
                      className="w-full border border-[#d2d6de] px-2.5 py-1.5"
                    />
                  </div>
                  <div>
                    <label className="block font-bold mb-1">Tempat Lahir</label>
                    <input
                      type="text"
                      value={pndForm.tempatLahir}
                      onChange={(e) => setPndForm({ ...pndForm, tempatLahir: e.target.value })}
                      className="w-full border border-[#d2d6de] px-2.5 py-1.5"
                    />
                  </div>
                  <div>
                    <label className="block font-bold mb-1">Tanggal Lahir</label>
                    <input
                      type="date"
                      value={pndForm.tanggalLahir}
                      onChange={(e) => setPndForm({ ...pndForm, tanggalLahir: e.target.value })}
                      className="w-full border border-[#d2d6de] px-2.5 py-1.5"
                    />
                  </div>
                  <div>
                    <label className="block font-bold mb-1">Pendidikan</label>
                    <input
                      type="text"
                      value={pndForm.pendidikan}
                      onChange={(e) => setPndForm({ ...pndForm, pendidikan: e.target.value })}
                      className="w-full border border-[#d2d6de] px-2.5 py-1.5"
                    />
                  </div>
                  <div>
                    <label className="block font-bold mb-1">Pekerjaan</label>
                    <input
                      type="text"
                      value={pndForm.pekerjaan}
                      onChange={(e) => setPndForm({ ...pndForm, pekerjaan: e.target.value })}
                      className="w-full border border-[#d2d6de] px-2.5 py-1.5"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block font-bold mb-1">Alamat / Dusun</label>
                    <input
                      type="text"
                      value={pndForm.alamat}
                      onChange={(e) => setPndForm({ ...pndForm, alamat: e.target.value })}
                      className="w-full border border-[#d2d6de] px-2.5 py-1.5"
                    />
                  </div>
                </div>
              )}

              {activeTab === 'rencana-pembangunan' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="sm:col-span-2">
                    <label className="block font-bold mb-1">Nama Kegiatan / Proyek</label>
                    <input
                      type="text"
                      required
                      value={pmbForm.kegiatan}
                      onChange={(e) => setPmbForm({ ...pmbForm, kegiatan: e.target.value })}
                      className="w-full border border-[#d2d6de] px-2.5 py-1.5"
                    />
                  </div>
                  <div>
                    <label className="block font-bold mb-1">Lokasi</label>
                    <input
                      type="text"
                      required
                      value={pmbForm.lokasi}
                      onChange={(e) => setPmbForm({ ...pmbForm, lokasi: e.target.value })}
                      className="w-full border border-[#d2d6de] px-2.5 py-1.5"
                    />
                  </div>
                  <div>
                    <label className="block font-bold mb-1">Sumber Dana</label>
                    <select
                      value={pmbForm.sumberDana}
                      onChange={(e) => setPmbForm({ ...pmbForm, sumberDana: e.target.value })}
                      className="w-full border border-[#d2d6de] bg-white px-2.5 py-1.5"
                    >
                      <option value="Dana Desa (DD)">Dana Desa (DD)</option>
                      <option value="ADD">ADD</option>
                      <option value="PAD">PAD</option>
                      <option value="Swadaya">Swadaya</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold mb-1">Anggaran (Rp)</label>
                    <input
                      type="number"
                      min={0}
                      required
                      value={pmbForm.anggaran}
                      onChange={(e) => setPmbForm({ ...pmbForm, anggaran: e.target.value })}
                      className="w-full border border-[#d2d6de] px-2.5 py-1.5 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-bold mb-1">Volume</label>
                    <input
                      type="text"
                      value={pmbForm.volume}
                      onChange={(e) => setPmbForm({ ...pmbForm, volume: e.target.value })}
                      className="w-full border border-[#d2d6de] px-2.5 py-1.5"
                    />
                  </div>
                  <div>
                    <label className="block font-bold mb-1">Pelaksana</label>
                    <input
                      type="text"
                      value={pmbForm.pelaksana}
                      onChange={(e) => setPmbForm({ ...pmbForm, pelaksana: e.target.value })}
                      className="w-full border border-[#d2d6de] px-2.5 py-1.5"
                    />
                  </div>
                  <div>
                    <label className="block font-bold mb-1">Tahun</label>
                    <input
                      type="text"
                      value={pmbForm.tahun}
                      onChange={(e) => setPmbForm({ ...pmbForm, tahun: e.target.value })}
                      className="w-full border border-[#d2d6de] px-2.5 py-1.5 font-mono"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block font-bold mb-1">Keterangan</label>
                    <input
                      type="text"
                      value={pmbForm.keterangan}
                      onChange={(e) => setPmbForm({ ...pmbForm, keterangan: e.target.value })}
                      className="w-full border border-[#d2d6de] px-2.5 py-1.5"
                    />
                  </div>
                </div>
              )}

              {activeTab === 'arsip' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold mb-1">Nomor Dokumen</label>
                    <input
                      type="text"
                      required
                      value={arsForm.nomorDokumen}
                      onChange={(e) => setArsForm({ ...arsForm, nomorDokumen: e.target.value })}
                      className="w-full border border-[#d2d6de] px-2.5 py-1.5 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-bold mb-1">Tanggal Dokumen</label>
                    <input
                      type="date"
                      value={arsForm.tanggal}
                      onChange={(e) => setArsForm({ ...arsForm, tanggal: e.target.value })}
                      className="w-full border border-[#d2d6de] px-2.5 py-1.5"
                    />
                  </div>
                  <div>
                    <label className="block font-bold mb-1">Jenis Dokumen</label>
                    <select
                      value={arsForm.kategori}
                      onChange={(e) =>
                        setArsForm({
                          ...arsForm,
                          kategori: e.target.value as ArsipDesaItem['kategori'],
                        })
                      }
                      className="w-full border border-[#d2d6de] bg-white px-2.5 py-1.5"
                    >
                      {ARSIP_KATEGORI_LIST.map((kat) => (
                        <option key={kat} value={kat}>
                          {kat}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold mb-1">Lokasi Arsip</label>
                    <input
                      type="text"
                      value={arsForm.lokasiArsip}
                      onChange={(e) => setArsForm({ ...arsForm, lokasiArsip: e.target.value })}
                      className="w-full border border-[#d2d6de] px-2.5 py-1.5"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block font-bold mb-1">Pengirim / Tujuan</label>
                    <input
                      type="text"
                      value={arsForm.asalTujuan}
                      onChange={(e) => setArsForm({ ...arsForm, asalTujuan: e.target.value })}
                      className="w-full border border-[#d2d6de] px-2.5 py-1.5"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block font-bold mb-1">Nama Dokumen / Perihal</label>
                    <textarea
                      rows={2}
                      required
                      value={arsForm.perihal}
                      onChange={(e) => setArsForm({ ...arsForm, perihal: e.target.value })}
                      className="w-full border border-[#d2d6de] px-2.5 py-1.5"
                    />
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between border-t border-[#f4f4f4] pt-3">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-[2px] bg-[#dd4b39] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#c23321]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rounded-[2px] bg-[#00a65a] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#008d4c]"
                >
                  Simpan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      </section>
    </div>
  );
}
