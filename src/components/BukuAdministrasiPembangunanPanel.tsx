import { type FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowDownCircle,
  ArrowUp,
  ArrowUpDown,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
  Home,
  Pencil,
  Plus,
  Printer,
  Trash2,
  X,
} from 'lucide-react';
import { usePortal } from '../context/PortalContext';
import { formatNumberID } from '../utils/formatters';
import { downloadExcelTemplate, printReportTemplate } from '../utils/exportTemplate';

export type BukuPembangunanId = 'rencana-kerja' | 'kegiatan' | 'inventaris' | 'kader';

interface RencanaKerjaItem {
  id: string;
  namaProyek: string;
  lokasi: string;
  pemerintah: number;
  provinsi: number;
  kabKota: number;
  swadaya: number;
  pelaksana: string;
  manfaat: string;
  tahun: string;
  ket: string;
}

interface KegiatanPembangunanItem {
  id: string;
  namaProyek: string;
  volume: string;
  pemerintah: number;
  provinsi: number;
  kabKota: number;
  swadaya: number;
  waktu: string;
  sifatProyek: 'Baru' | 'Lanjutan';
  pelaksana: string;
  tahun: string;
  ket: string;
}

interface InventarisHasilItem {
  id: string;
  namaHasil: string;
  volume: string;
  biaya: number;
  lokasi: string;
  tahun: string;
  ket: string;
}

interface KaderPemberdayaanItem {
  id: string;
  nama: string;
  umur: string;
  jk: 'Laki-laki' | 'Perempuan';
  pendidikan: string;
  bidang: string;
  alamat: string;
  tahun: string;
  ket: string;
}

const STORAGE_KEYS = {
  rencana: 'opensid_pemdes_pembangunan_v1',
  kegiatan: 'opensid_adm_pembangunan_kegiatan_v1',
  inventaris: 'opensid_adm_pembangunan_inventaris_v1',
  kader: 'opensid_adm_pembangunan_kader_v1',
};

const NAV_ITEMS: { id: BukuPembangunanId; label: string; breadcrumb: string }[] = [
  {
    id: 'rencana-kerja',
    label: 'Buku Rencana Kerja Pembangunan',
    breadcrumb: 'Buku Rencana Pembangunan',
  },
  {
    id: 'kegiatan',
    label: 'Buku Kegiatan Pembangunan',
    breadcrumb: 'Buku Kegiatan Pembangunan',
  },
  {
    id: 'inventaris',
    label: 'Buku Inventaris Hasil-Hasil Pembangunan',
    breadcrumb: 'Buku Inventaris Hasil-Hasil Pembangunan',
  },
  {
    id: 'kader',
    label: 'Buku Kader Pemberdayaan Masyarakat',
    breadcrumb: 'Buku Kader Pemberdayaan Masyarakat',
  },
];

function loadRencanaList(): RencanaKerjaItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.rencana);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map((r: Record<string, unknown>, idx: number) => {
      // Support both new RencanaKerjaItem shape and legacy { kegiatan, sumberDana, anggaran, keterangan }
      if ('namaProyek' in r) {
        return {
          id: String(r.id || `rk-${idx}`),
          namaProyek: String(r.namaProyek || ''),
          lokasi: String(r.lokasi || ''),
          pemerintah: Number(r.pemerintah || 0),
          provinsi: Number(r.provinsi || 0),
          kabKota: Number(r.kabKota || 0),
          swadaya: Number(r.swadaya || 0),
          pelaksana: String(r.pelaksana || ''),
          manfaat: String(r.manfaat || ''),
          tahun: String(r.tahun || new Date().getFullYear()),
          ket: String(r.ket || '-'),
        };
      }
      const sumber = String(r.sumberDana || '').toLowerCase();
      const anggaran = Number(r.anggaran || 0);
      return {
        id: String(r.id || `rk-${idx}`),
        namaProyek: String(r.kegiatan || ''),
        lokasi: String(r.lokasi || ''),
        pemerintah: sumber.includes('prov') || sumber.includes('kab') || sumber.includes('swadaya') ? 0 : anggaran,
        provinsi: sumber.includes('prov') ? anggaran : 0,
        kabKota: sumber.includes('kab') ? anggaran : 0,
        swadaya: sumber.includes('swadaya') ? anggaran : 0,
        pelaksana: String(r.pelaksana || ''),
        manfaat: String(r.volume || '-'),
        tahun: String(r.tahun || new Date().getFullYear()),
        ket: String(r.keterangan || '-'),
      };
    });
  } catch {
    return [];
  }
}

function loadList<T>(key: string): T[] {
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

export function BukuAdministrasiPembangunanPanel() {
  const { state } = usePortal();
  const [activeBook, setActiveBook] = useState<BukuPembangunanId>('rencana-kerja');
  const [yearFilter, setYearFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [pageSize, setPageSize] = useState(10);
  const [page, setPage] = useState(1);
  const [sortKey, setSortKey] = useState<string>('');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [exportOpen, setExportOpen] = useState(false);
  const exportRef = useRef<HTMLDivElement>(null);
  const navScrollRef = useRef<HTMLDivElement | null>(null);

  const slideBooks = (direction: 'left' | 'right') => {
    const el = navScrollRef.current;
    if (!el) return;
    el.scrollBy({
      left: direction === 'left' ? -240 : 240,
      behavior: 'smooth',
    });
  };
  const [notice, setNotice] = useState('');

  const [rencanaList, setRencanaList] = useState<RencanaKerjaItem[]>(loadRencanaList);
  const [kegiatanList, setKegiatanList] = useState<KegiatanPembangunanItem[]>(() =>
    loadList<KegiatanPembangunanItem>(STORAGE_KEYS.kegiatan)
  );
  const [inventarisList, setInventarisList] = useState<InventarisHasilItem[]>(() =>
    loadList<InventarisHasilItem>(STORAGE_KEYS.inventaris)
  );
  const [kaderList, setKaderList] = useState<KaderPemberdayaanItem[]>(() =>
    loadList<KaderPemberdayaanItem>(STORAGE_KEYS.kader)
  );

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const currentYear = String(new Date().getFullYear());

  const [rencanaForm, setRencanaForm] = useState({
    namaProyek: '',
    lokasi: '',
    pemerintah: '0',
    provinsi: '0',
    kabKota: '0',
    swadaya: '0',
    pelaksana: '',
    manfaat: '',
    tahun: currentYear,
    ket: '',
  });
  const [kegiatanForm, setKegiatanForm] = useState({
    namaProyek: '',
    volume: '',
    pemerintah: '0',
    provinsi: '0',
    kabKota: '0',
    swadaya: '0',
    waktu: '',
    sifatProyek: 'Baru' as 'Baru' | 'Lanjutan',
    pelaksana: '',
    tahun: currentYear,
    ket: '',
  });
  const [inventarisForm, setInventarisForm] = useState({
    namaHasil: '',
    volume: '',
    biaya: '0',
    lokasi: '',
    tahun: currentYear,
    ket: '',
  });
  const [kaderForm, setKaderForm] = useState({
    nama: '',
    umur: '',
    jk: 'Laki-laki' as 'Laki-laki' | 'Perempuan',
    pendidikan: '',
    bidang: '',
    alamat: '',
    tahun: currentYear,
    ket: '',
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.rencana, JSON.stringify(rencanaList));
    } catch {
      // ignore
    }
  }, [rencanaList]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.kegiatan, JSON.stringify(kegiatanList));
    } catch {
      // ignore
    }
  }, [kegiatanList]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.inventaris, JSON.stringify(inventarisList));
    } catch {
      // ignore
    }
  }, [inventarisList]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.kader, JSON.stringify(kaderList));
    } catch {
      // ignore
    }
  }, [kaderList]);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (exportRef.current && !exportRef.current.contains(e.target as Node)) {
        setExportOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  const showNotice = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(''), 3200);
  };

  const activeMeta = NAV_ITEMS.find((n) => n.id === activeBook) ?? NAV_ITEMS[0];

  const switchBook = (id: BukuPembangunanId) => {
    setActiveBook(id);
    setSearch('');
    setYearFilter('all');
    setPage(1);
    setSortKey('');
    setSortDir('asc');
    setExportOpen(false);
  };

  const yearOptions = useMemo(() => {
    const set = new Set<string>([currentYear, String(Number(currentYear) - 1)]);
    const source =
      activeBook === 'rencana-kerja'
        ? rencanaList
        : activeBook === 'kegiatan'
          ? kegiatanList
          : activeBook === 'inventaris'
            ? inventarisList
            : kaderList;
    source.forEach((r) => {
      if (r.tahun) set.add(r.tahun);
    });
    return Array.from(set).sort((a, b) => Number(b) - Number(a));
  }, [activeBook, rencanaList, kegiatanList, inventarisList, kaderList, currentYear]);

  const toggleSort = (key: string) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('asc');
    }
    setPage(1);
  };

  const renderSortIcon = (key: string) => {
    if (sortKey !== key) {
      return <ArrowUpDown className="h-3 w-3 text-[#6b7280] shrink-0" aria-hidden="true" />;
    }
    return sortDir === 'asc' ? (
      <ArrowUp className="h-3 w-3 text-[#0F172A] shrink-0" aria-hidden="true" />
    ) : (
      <ArrowDown className="h-3 w-3 text-[#0F172A] shrink-0" aria-hidden="true" />
    );
  };

  const q = search.trim().toLowerCase();

  const filteredRencana = useMemo(() => {
    const base = rencanaList.filter((r) => {
      if (yearFilter !== 'all' && r.tahun !== yearFilter) return false;
      if (!q) return true;
      return (
        r.namaProyek.toLowerCase().includes(q) ||
        r.lokasi.toLowerCase().includes(q) ||
        r.pelaksana.toLowerCase().includes(q) ||
        r.manfaat.toLowerCase().includes(q) ||
        r.ket.toLowerCase().includes(q)
      );
    });
    if (!sortKey) return base;
    return [...base].sort((a, b) => {
      const valA =
        sortKey === 'jumlah'
          ? a.pemerintah + a.provinsi + a.kabKota + a.swadaya
          : (a as unknown as Record<string, string | number>)[sortKey];
      const valB =
        sortKey === 'jumlah'
          ? b.pemerintah + b.provinsi + b.kabKota + b.swadaya
          : (b as unknown as Record<string, string | number>)[sortKey];
      const cmp =
        typeof valA === 'number' && typeof valB === 'number'
          ? valA - valB
          : String(valA || '').localeCompare(String(valB || ''), 'id');
      return sortDir === 'asc' ? cmp : -cmp;
    });
  }, [rencanaList, yearFilter, q, sortKey, sortDir]);

  const filteredKegiatan = useMemo(() => {
    const base = kegiatanList.filter((r) => {
      if (yearFilter !== 'all' && r.tahun !== yearFilter) return false;
      if (!q) return true;
      return (
        r.namaProyek.toLowerCase().includes(q) ||
        r.volume.toLowerCase().includes(q) ||
        r.pelaksana.toLowerCase().includes(q) ||
        r.sifatProyek.toLowerCase().includes(q) ||
        r.ket.toLowerCase().includes(q)
      );
    });
    if (!sortKey) return base;
    return [...base].sort((a, b) => {
      const valA =
        sortKey === 'jumlah'
          ? a.pemerintah + a.provinsi + a.kabKota + a.swadaya
          : (a as unknown as Record<string, string | number>)[sortKey];
      const valB =
        sortKey === 'jumlah'
          ? b.pemerintah + b.provinsi + b.kabKota + b.swadaya
          : (b as unknown as Record<string, string | number>)[sortKey];
      const cmp =
        typeof valA === 'number' && typeof valB === 'number'
          ? valA - valB
          : String(valA || '').localeCompare(String(valB || ''), 'id');
      return sortDir === 'asc' ? cmp : -cmp;
    });
  }, [kegiatanList, yearFilter, q, sortKey, sortDir]);

  const filteredInventaris = useMemo(() => {
    const base = inventarisList.filter((r) => {
      if (yearFilter !== 'all' && r.tahun !== yearFilter) return false;
      if (!q) return true;
      return (
        r.namaHasil.toLowerCase().includes(q) ||
        r.lokasi.toLowerCase().includes(q) ||
        r.volume.toLowerCase().includes(q) ||
        r.ket.toLowerCase().includes(q)
      );
    });
    if (!sortKey) return base;
    return [...base].sort((a, b) => {
      const valA = (a as unknown as Record<string, string | number>)[sortKey];
      const valB = (b as unknown as Record<string, string | number>)[sortKey];
      const cmp =
        typeof valA === 'number' && typeof valB === 'number'
          ? valA - valB
          : String(valA || '').localeCompare(String(valB || ''), 'id');
      return sortDir === 'asc' ? cmp : -cmp;
    });
  }, [inventarisList, yearFilter, q, sortKey, sortDir]);

  const filteredKader = useMemo(() => {
    const base = kaderList.filter((r) => {
      if (yearFilter !== 'all' && r.tahun !== yearFilter) return false;
      if (!q) return true;
      return (
        r.nama.toLowerCase().includes(q) ||
        r.bidang.toLowerCase().includes(q) ||
        r.pendidikan.toLowerCase().includes(q) ||
        r.alamat.toLowerCase().includes(q) ||
        r.ket.toLowerCase().includes(q)
      );
    });
    if (!sortKey) return base;
    return [...base].sort((a, b) => {
      const valA = (a as unknown as Record<string, string>)[sortKey] || '';
      const valB = (b as unknown as Record<string, string>)[sortKey] || '';
      const cmp = valA.localeCompare(valB, 'id');
      return sortDir === 'asc' ? cmp : -cmp;
    });
  }, [kaderList, yearFilter, q, sortKey, sortDir]);

  const totalItems =
    activeBook === 'rencana-kerja'
      ? filteredRencana.length
      : activeBook === 'kegiatan'
        ? filteredKegiatan.length
        : activeBook === 'inventaris'
          ? filteredInventaris.length
          : filteredKader.length;

  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(page, totalPages);
  const startIdx = (safePage - 1) * pageSize;

  const pagedRencana = filteredRencana.slice(startIdx, startIdx + pageSize);
  const pagedKegiatan = filteredKegiatan.slice(startIdx, startIdx + pageSize);
  const pagedInventaris = filteredInventaris.slice(startIdx, startIdx + pageSize);
  const pagedKader = filteredKader.slice(startIdx, startIdx + pageSize);

  const openAddModal = () => {
    setEditId(null);
    if (activeBook === 'rencana-kerja') {
      setRencanaForm({
        namaProyek: '',
        lokasi: '',
        pemerintah: '0',
        provinsi: '0',
        kabKota: '0',
        swadaya: '0',
        pelaksana: '',
        manfaat: '',
        tahun: yearFilter !== 'all' ? yearFilter : currentYear,
        ket: '',
      });
    } else if (activeBook === 'kegiatan') {
      setKegiatanForm({
        namaProyek: '',
        volume: '',
        pemerintah: '0',
        provinsi: '0',
        kabKota: '0',
        swadaya: '0',
        waktu: '',
        sifatProyek: 'Baru',
        pelaksana: '',
        tahun: yearFilter !== 'all' ? yearFilter : currentYear,
        ket: '',
      });
    } else if (activeBook === 'inventaris') {
      setInventarisForm({
        namaHasil: '',
        volume: '',
        biaya: '0',
        lokasi: '',
        tahun: yearFilter !== 'all' ? yearFilter : currentYear,
        ket: '',
      });
    } else {
      setKaderForm({
        nama: '',
        umur: '',
        jk: 'Laki-laki',
        pendidikan: '',
        bidang: '',
        alamat: '',
        tahun: yearFilter !== 'all' ? yearFilter : currentYear,
        ket: '',
      });
    }
    setModalOpen(true);
  };

  const handleSave = (e: FormEvent) => {
    e.preventDefault();
    if (activeBook === 'rencana-kerja') {
      if (!rencanaForm.namaProyek.trim()) return;
      const payload: Omit<RencanaKerjaItem, 'id'> = {
        namaProyek: rencanaForm.namaProyek.trim(),
        lokasi: rencanaForm.lokasi.trim(),
        pemerintah: Number(rencanaForm.pemerintah) || 0,
        provinsi: Number(rencanaForm.provinsi) || 0,
        kabKota: Number(rencanaForm.kabKota) || 0,
        swadaya: Number(rencanaForm.swadaya) || 0,
        pelaksana: rencanaForm.pelaksana.trim(),
        manfaat: rencanaForm.manfaat.trim(),
        tahun: rencanaForm.tahun.trim() || currentYear,
        ket: rencanaForm.ket.trim() || '-',
      };
      if (editId) {
        setRencanaList((prev) => prev.map((r) => (r.id === editId ? { id: editId, ...payload } : r)));
        showNotice('Data rencana kerja pembangunan berhasil diperbarui.');
      } else {
        setRencanaList((prev) => [{ id: `rk-${Date.now()}`, ...payload }, ...prev]);
        showNotice('Data rencana kerja pembangunan berhasil ditambahkan.');
      }
    } else if (activeBook === 'kegiatan') {
      if (!kegiatanForm.namaProyek.trim()) return;
      const payload: Omit<KegiatanPembangunanItem, 'id'> = {
        namaProyek: kegiatanForm.namaProyek.trim(),
        volume: kegiatanForm.volume.trim(),
        pemerintah: Number(kegiatanForm.pemerintah) || 0,
        provinsi: Number(kegiatanForm.provinsi) || 0,
        kabKota: Number(kegiatanForm.kabKota) || 0,
        swadaya: Number(kegiatanForm.swadaya) || 0,
        waktu: kegiatanForm.waktu.trim(),
        sifatProyek: kegiatanForm.sifatProyek,
        pelaksana: kegiatanForm.pelaksana.trim(),
        tahun: kegiatanForm.tahun.trim() || currentYear,
        ket: kegiatanForm.ket.trim() || '-',
      };
      if (editId) {
        setKegiatanList((prev) => prev.map((r) => (r.id === editId ? { id: editId, ...payload } : r)));
        showNotice('Data kegiatan pembangunan berhasil diperbarui.');
      } else {
        setKegiatanList((prev) => [{ id: `kg-${Date.now()}`, ...payload }, ...prev]);
        showNotice('Data kegiatan pembangunan berhasil ditambahkan.');
      }
    } else if (activeBook === 'inventaris') {
      if (!inventarisForm.namaHasil.trim()) return;
      const payload: Omit<InventarisHasilItem, 'id'> = {
        namaHasil: inventarisForm.namaHasil.trim(),
        volume: inventarisForm.volume.trim(),
        biaya: Number(inventarisForm.biaya) || 0,
        lokasi: inventarisForm.lokasi.trim(),
        tahun: inventarisForm.tahun.trim() || currentYear,
        ket: inventarisForm.ket.trim() || '-',
      };
      if (editId) {
        setInventarisList((prev) => prev.map((r) => (r.id === editId ? { id: editId, ...payload } : r)));
        showNotice('Data inventaris hasil pembangunan berhasil diperbarui.');
      } else {
        setInventarisList((prev) => [{ id: `inv-${Date.now()}`, ...payload }, ...prev]);
        showNotice('Data inventaris hasil pembangunan berhasil ditambahkan.');
      }
    } else {
      if (!kaderForm.nama.trim()) return;
      const payload: Omit<KaderPemberdayaanItem, 'id'> = {
        nama: kaderForm.nama.trim(),
        umur: kaderForm.umur.trim(),
        jk: kaderForm.jk,
        pendidikan: kaderForm.pendidikan.trim(),
        bidang: kaderForm.bidang.trim(),
        alamat: kaderForm.alamat.trim(),
        tahun: kaderForm.tahun.trim() || currentYear,
        ket: kaderForm.ket.trim() || '-',
      };
      if (editId) {
        setKaderList((prev) => prev.map((r) => (r.id === editId ? { id: editId, ...payload } : r)));
        showNotice('Data kader pemberdayaan masyarakat berhasil diperbarui.');
      } else {
        setKaderList((prev) => [{ id: `kdr-${Date.now()}`, ...payload }, ...prev]);
        showNotice('Data kader pemberdayaan masyarakat berhasil ditambahkan.');
      }
    }
    setModalOpen(false);
  };

  const handlePrint = () => {
    setExportOpen(false);
    const subtitle = yearFilter === 'all' ? 'Semua Tahun' : `Tahun ${yearFilter}`;
    if (activeBook === 'rencana-kerja') {
      printReportTemplate({
        title: 'Buku Rencana Kerja Pembangunan',
        subtitle,
        identity: state.identity,
        officials: state.officials,
        orientation: 'landscape',
        columns: [
          { label: 'No', align: 'center', mono: true },
          { label: 'Nama Proyek / Kegiatan', align: 'left' },
          { label: 'Lokasi', align: 'left' },
          { label: 'Pemerintah', align: 'right', mono: true },
          { label: 'Provinsi', align: 'right', mono: true },
          { label: 'Kab/Kota', align: 'right', mono: true },
          { label: 'Swadaya', align: 'right', mono: true },
          { label: 'Jumlah', align: 'right', mono: true },
          { label: 'Pelaksana', align: 'left' },
          { label: 'Manfaat', align: 'left' },
          { label: 'Ket', align: 'left' },
        ],
        rows: filteredRencana.map((r, i) => [
          i + 1,
          r.namaProyek,
          r.lokasi,
          formatNumberID(r.pemerintah),
          formatNumberID(r.provinsi),
          formatNumberID(r.kabKota),
          formatNumberID(r.swadaya),
          formatNumberID(r.pemerintah + r.provinsi + r.kabKota + r.swadaya),
          r.pelaksana,
          r.manfaat,
          r.ket,
        ]),
      });
    } else if (activeBook === 'kegiatan') {
      printReportTemplate({
        title: 'Buku Kegiatan Pembangunan',
        subtitle,
        identity: state.identity,
        officials: state.officials,
        orientation: 'landscape',
        columns: [
          { label: 'No', align: 'center', mono: true },
          { label: 'Nama Proyek / Kegiatan', align: 'left' },
          { label: 'Volume', align: 'left' },
          { label: 'Pemerintah', align: 'right', mono: true },
          { label: 'Provinsi', align: 'right', mono: true },
          { label: 'Kab/Kota', align: 'right', mono: true },
          { label: 'Swadaya', align: 'right', mono: true },
          { label: 'Jumlah', align: 'right', mono: true },
          { label: 'Waktu', align: 'left' },
          { label: 'Sifat Proyek', align: 'center' },
          { label: 'Pelaksana', align: 'left' },
          { label: 'Ket', align: 'left' },
        ],
        rows: filteredKegiatan.map((r, i) => [
          i + 1,
          r.namaProyek,
          r.volume,
          formatNumberID(r.pemerintah),
          formatNumberID(r.provinsi),
          formatNumberID(r.kabKota),
          formatNumberID(r.swadaya),
          formatNumberID(r.pemerintah + r.provinsi + r.kabKota + r.swadaya),
          r.waktu,
          r.sifatProyek,
          r.pelaksana,
          r.ket,
        ]),
      });
    } else if (activeBook === 'inventaris') {
      printReportTemplate({
        title: 'Buku Inventaris Hasil-Hasil Pembangunan',
        subtitle,
        identity: state.identity,
        officials: state.officials,
        orientation: 'landscape',
        columns: [
          { label: 'No', align: 'center', mono: true },
          { label: 'Jenis / Nama Hasil Pembangunan', align: 'left' },
          { label: 'Volume', align: 'left' },
          { label: 'Biaya (Rp)', align: 'right', mono: true },
          { label: 'Lokasi', align: 'left' },
          { label: 'Ket', align: 'left' },
        ],
        rows: filteredInventaris.map((r, i) => [
          i + 1,
          r.namaHasil,
          r.volume,
          formatNumberID(r.biaya),
          r.lokasi,
          r.ket,
        ]),
      });
    } else {
      printReportTemplate({
        title: 'Buku Kader Pemberdayaan Masyarakat',
        subtitle,
        identity: state.identity,
        officials: state.officials,
        orientation: 'landscape',
        columns: [
          { label: 'No', align: 'center', mono: true },
          { label: 'Nama', align: 'left' },
          { label: 'Umur', align: 'center', mono: true },
          { label: 'Jenis Kelamin', align: 'center' },
          { label: 'Pendidikan / Kursus', align: 'left' },
          { label: 'Bidang', align: 'left' },
          { label: 'Alamat', align: 'left' },
          { label: 'Ket', align: 'left' },
        ],
        rows: filteredKader.map((r, i) => [
          i + 1,
          r.nama,
          r.umur,
          r.jk,
          r.pendidikan,
          r.bidang,
          r.alamat,
          r.ket,
        ]),
      });
    }
  };

  const handleDownloadExcel = () => {
    setExportOpen(false);
    const subtitle = yearFilter === 'all' ? 'Semua Tahun' : `Tahun ${yearFilter}`;
    if (activeBook === 'rencana-kerja') {
      downloadExcelTemplate({
        filename: 'buku-rencana-kerja-pembangunan',
        sheetName: 'Rencana Kerja',
        title: 'Buku Rencana Kerja Pembangunan',
        subtitle,
        identity: state.identity,
        headers: [
          'NOMOR URUT',
          'NAMA PROYEK / KEGIATAN',
          'LOKASI',
          'PEMERINTAH',
          'PROVINSI',
          'KAB/KOTA',
          'SWADAYA',
          'JUMLAH',
          'PELAKSANA',
          'MANFAAT',
          'KET',
        ],
        headerRows: [
          ['NOMOR URUT', 'NAMA PROYEK / KEGIATAN', 'LOKASI', 'SUMBER DANA', '', '', '', 'JUMLAH', 'PELAKSANA', 'MANFAAT', 'KET'],
          ['', '', '', 'PEMERINTAH', 'PROVINSI', 'KAB/KOTA', 'SWADAYA', '', '', '', ''],
        ],
        headerMerges: [
          { r1: 0, c1: 0, r2: 1, c2: 0 },
          { r1: 0, c1: 1, r2: 1, c2: 1 },
          { r1: 0, c1: 2, r2: 1, c2: 2 },
          { r1: 0, c1: 3, r2: 0, c2: 6 },
          { r1: 0, c1: 7, r2: 1, c2: 7 },
          { r1: 0, c1: 8, r2: 1, c2: 8 },
          { r1: 0, c1: 9, r2: 1, c2: 9 },
          { r1: 0, c1: 10, r2: 1, c2: 10 },
        ],
        rows: filteredRencana.map((r, i) => [
          i + 1,
          r.namaProyek,
          r.lokasi,
          r.pemerintah,
          r.provinsi,
          r.kabKota,
          r.swadaya,
          r.pemerintah + r.provinsi + r.kabKota + r.swadaya,
          r.pelaksana,
          r.manfaat,
          r.ket,
        ]),
      });
    } else if (activeBook === 'kegiatan') {
      downloadExcelTemplate({
        filename: 'buku-kegiatan-pembangunan',
        sheetName: 'Kegiatan Pembangunan',
        title: 'Buku Kegiatan Pembangunan',
        subtitle,
        identity: state.identity,
        headers: [
          'NOMOR URUT',
          'NAMA PROYEK / KEGIATAN',
          'VOLUME',
          'PEMERINTAH',
          'PROVINSI',
          'KAB/KOTA',
          'SWADAYA',
          'JUMLAH',
          'WAKTU',
          'SIFAT PROYEK',
          'PELAKSANA',
          'KET',
        ],
        rows: filteredKegiatan.map((r, i) => [
          i + 1,
          r.namaProyek,
          r.volume,
          r.pemerintah,
          r.provinsi,
          r.kabKota,
          r.swadaya,
          r.pemerintah + r.provinsi + r.kabKota + r.swadaya,
          r.waktu,
          r.sifatProyek,
          r.pelaksana,
          r.ket,
        ]),
      });
    } else if (activeBook === 'inventaris') {
      downloadExcelTemplate({
        filename: 'buku-inventaris-hasil-pembangunan',
        sheetName: 'Inventaris Hasil',
        title: 'Buku Inventaris Hasil-Hasil Pembangunan',
        subtitle,
        identity: state.identity,
        headers: ['NOMOR URUT', 'JENIS / NAMA HASIL PEMBANGUNAN', 'VOLUME', 'BIAYA (RP)', 'LOKASI', 'KET'],
        rows: filteredInventaris.map((r, i) => [i + 1, r.namaHasil, r.volume, r.biaya, r.lokasi, r.ket]),
      });
    } else {
      downloadExcelTemplate({
        filename: 'buku-kader-pemberdayaan-masyarakat',
        sheetName: 'Kader Pemberdayaan',
        title: 'Buku Kader Pemberdayaan Masyarakat',
        subtitle,
        identity: state.identity,
        headers: ['NOMOR URUT', 'NAMA', 'UMUR', 'JENIS KELAMIN', 'PENDIDIKAN / KURSUS', 'BIDANG', 'ALAMAT', 'KET'],
        rows: filteredKader.map((r, i) => [i + 1, r.nama, r.umur, r.jk, r.pendidikan, r.bidang, r.alamat, r.ket]),
      });
    }
    showNotice('Berkas Excel (.xlsx) berhasil diunduh.');
  };

  return (
    <div className="space-y-3">
      {/* Header matching screenshot */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-lg font-medium text-[#222]">Buku Administrasi Pembangunan</h3>
        <div className="inline-flex items-center gap-1.5 text-[11.5px] text-[#555]">
          <Home className="h-3.5 w-3.5 text-[#333]" aria-hidden="true" />
          <span>Beranda</span>
          <span className="text-[#999]">&gt;</span>
          <span className="text-[#777]">{activeMeta.breadcrumb}</span>
        </div>
      </div>

      {notice && (
        <div className="flex items-center justify-between rounded-[2px] bg-[#00a65a] px-3.5 py-2 text-xs font-medium text-white">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice('')} className="text-white/80 hover:text-white">
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Full-width stacked layout: Sticky horizontal sub-navbar + full-width data card */}
      <div className="space-y-3">
        <nav
          aria-label="Navigasi Buku Administrasi Pembangunan"
          className="sticky top-[98px] z-[35] flex items-center overflow-hidden rounded-t-lg border border-[#CBD5E1] bg-[#E8F1F8] shadow-[0_2px_6px_rgba(15,23,42,0.06)]"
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
            aria-label="Pilih Buku Administrasi Pembangunan"
          >
            {NAV_ITEMS.map((item) => {
              const active = item.id === activeBook;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => switchBook(item.id)}
                  className={`inline-flex h-[42px] shrink-0 items-center whitespace-nowrap px-4 text-[12.5px] border-r border-[#CBD5E1]/80 transition-colors ${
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

        <section className="min-w-0 overflow-hidden rounded-lg border border-[#E2E8F0] border-t-[3px] border-t-[#00c0ef] bg-white shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
          {/* Toolbar */}
          <div className="flex flex-wrap items-center gap-1.5 border-b border-[#F1F5F9] px-4 py-3">
            <div ref={exportRef} className="relative">
              <button
                type="button"
                onClick={() => setExportOpen((v) => !v)}
                className="inline-flex h-[32px] items-center gap-1.5 rounded-[3px] bg-[#605ca8] px-3 text-xs font-semibold text-white hover:bg-[#555299] transition-colors"
              >
                <ArrowDownCircle className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Cetak/Unduh</span>
                <ChevronDown className="h-3 w-3 opacity-80" aria-hidden="true" />
              </button>
              {exportOpen && (
                <div className="absolute left-0 top-full z-20 mt-1 w-44 rounded-[2px] border border-[#d2d6de] bg-white py-1 shadow-md text-xs">
                  <button
                    type="button"
                    onClick={handlePrint}
                    className="flex w-full items-center gap-2 px-3 py-2 text-left text-[#333] hover:bg-[#f4f4f4]"
                  >
                    <Printer className="h-3.5 w-3.5 text-[#605ca8]" aria-hidden="true" />
                    <span>Cetak Laporan</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadExcel}
                    className="flex w-full items-center gap-2 px-3 py-2 text-left text-[#333] hover:bg-[#f4f4f4]"
                  >
                    <Download className="h-3.5 w-3.5 text-[#00a65a]" aria-hidden="true" />
                    <span>Unduh Excel (.xlsx)</span>
                  </button>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={openAddModal}
              className="inline-flex h-[32px] items-center gap-1.5 rounded-[3px] bg-[#00a65a] px-3 text-xs font-semibold text-white hover:bg-[#008d4c] transition-colors"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Tambah</span>
            </button>
          </div>

          {/* Filter year */}
          <div className="border-b border-[#F1F5F9] px-4 py-2.5">
            <select
              aria-label="Pilih Tahun"
              value={yearFilter}
              onChange={(e) => {
                setYearFilter(e.target.value);
                setPage(1);
              }}
              className="h-[32px] min-w-[145px] rounded-[2px] border border-[#d2d6de] bg-white px-2.5 text-xs text-[#333] focus:border-[#3c8dbc] focus:outline-none"
            >
              <option value="all">Pilih Tahun</option>
              {yearOptions.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>

          {/* Table controls */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs text-[#333]">
            <div className="inline-flex items-center gap-1.5">
              <span>Tampilkan</span>
              <select
                aria-label="Jumlah entri"
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setPage(1);
                }}
                className="h-[28px] rounded-[2px] border border-[#d2d6de] bg-white px-2 text-xs"
              >
                {[10, 25, 50, 100].map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
              <span>entri</span>
            </div>

            <div className="inline-flex items-center gap-1.5">
              <label htmlFor="pembangunan-search">Cari:</label>
              <input
                id="pembangunan-search"
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="kata kunci pencarian"
                className="h-[28px] w-[190px] rounded-[2px] border border-[#d2d6de] px-2.5 text-xs focus:border-[#3c8dbc] focus:outline-none"
              />
            </div>
          </div>

          {/* Table */}
          <div className="px-4 overflow-x-auto">
            {activeBook === 'rencana-kerja' && (
              <table className="w-full min-w-[900px] border-collapse text-xs">
                <thead>
                  <tr className="bg-[#D5D9E2] text-[10.5px] font-bold uppercase tracking-[0.02em] text-[#0F172A]">
                    <th rowSpan={2} className="w-[74px] border border-white px-2 py-2.5 text-center">
                      NOMOR URUT
                    </th>
                    {pagedRencana.length > 0 && (
                      <th rowSpan={2} className="w-[70px] border border-white px-2 py-2.5 text-center">
                        AKSI
                      </th>
                    )}
                    <th
                      rowSpan={2}
                      onClick={() => toggleSort('namaProyek')}
                      className="min-w-[180px] cursor-pointer border border-white px-2.5 py-2.5 text-center hover:bg-[#c8cdd8]"
                    >
                      <span className="inline-flex items-center justify-center gap-1">
                        NAMA PROYEK / KEGIATAN {renderSortIcon('namaProyek')}
                      </span>
                    </th>
                    <th
                      rowSpan={2}
                      onClick={() => toggleSort('lokasi')}
                      className="cursor-pointer border border-white px-2.5 py-2.5 text-center hover:bg-[#c8cdd8]"
                    >
                      <span className="inline-flex items-center justify-center gap-1">
                        LOKASI {renderSortIcon('lokasi')}
                      </span>
                    </th>
                    <th colSpan={4} className="border border-white px-2 py-2 text-center">
                      SUMBER DANA
                    </th>
                    <th
                      rowSpan={2}
                      onClick={() => toggleSort('jumlah')}
                      className="cursor-pointer border border-white px-2.5 py-2.5 text-center hover:bg-[#c8cdd8]"
                    >
                      <span className="inline-flex items-center justify-center gap-1">
                        JUMLAH {renderSortIcon('jumlah')}
                      </span>
                    </th>
                    <th
                      rowSpan={2}
                      onClick={() => toggleSort('pelaksana')}
                      className="cursor-pointer border border-white px-2.5 py-2.5 text-center hover:bg-[#c8cdd8]"
                    >
                      <span className="inline-flex items-center justify-center gap-1">
                        PELAKSANA {renderSortIcon('pelaksana')}
                      </span>
                    </th>
                    <th
                      rowSpan={2}
                      onClick={() => toggleSort('manfaat')}
                      className="cursor-pointer border border-white px-2.5 py-2.5 text-center hover:bg-[#c8cdd8]"
                    >
                      <span className="inline-flex items-center justify-center gap-1">
                        MANFAAT {renderSortIcon('manfaat')}
                      </span>
                    </th>
                    <th
                      rowSpan={2}
                      onClick={() => toggleSort('ket')}
                      className="cursor-pointer border border-white px-2.5 py-2.5 text-center hover:bg-[#c8cdd8]"
                    >
                      <span className="inline-flex items-center justify-center gap-1">
                        KET {renderSortIcon('ket')}
                      </span>
                    </th>
                  </tr>
                  <tr className="bg-[#D5D9E2] text-[10.5px] font-bold uppercase tracking-[0.02em] text-[#0F172A]">
                    {(
                      [
                        ['pemerintah', 'PEMERINTAH'],
                        ['provinsi', 'PROVINSI'],
                        ['kabKota', 'KAB/KOTA'],
                        ['swadaya', 'SWADAYA'],
                      ] as const
                    ).map(([k, label]) => (
                      <th
                        key={k}
                        onClick={() => toggleSort(k)}
                        className="cursor-pointer border border-white px-2 py-2 text-center hover:bg-[#c8cdd8]"
                      >
                        <span className="inline-flex items-center justify-center gap-1">
                          {label} {renderSortIcon(k)}
                        </span>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {pagedRencana.length === 0 ? (
                    <tr>
                      <td
                        colSpan={11}
                        className="border border-[#E2E8F0] px-3 py-5 text-center text-[#333]"
                      >
                        Tidak ada data yang tersedia pada tabel ini
                      </td>
                    </tr>
                  ) : (
                    pagedRencana.map((r, i) => (
                      <tr key={r.id} className="bg-white hover:bg-[#FAFCFF]">
                        <td className="border border-[#E2E8F0] px-2 py-2 text-center font-mono tabular-nums">
                          {startIdx + i + 1}
                        </td>
                        <td className="border border-[#E2E8F0] px-2 py-2 text-center">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setEditId(r.id);
                                setRencanaForm({
                                  namaProyek: r.namaProyek,
                                  lokasi: r.lokasi,
                                  pemerintah: String(r.pemerintah),
                                  provinsi: String(r.provinsi),
                                  kabKota: String(r.kabKota),
                                  swadaya: String(r.swadaya),
                                  pelaksana: r.pelaksana,
                                  manfaat: r.manfaat,
                                  tahun: r.tahun,
                                  ket: r.ket,
                                });
                                setModalOpen(true);
                              }}
                              title="Ubah"
                              className="inline-flex h-[24px] w-[24px] items-center justify-center rounded-[2px] bg-[#f39c12] text-white hover:bg-[#e08e0b]"
                            >
                              <Pencil className="h-3 w-3" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setRencanaList((prev) => prev.filter((x) => x.id !== r.id));
                                showNotice('Data berhasil dihapus.');
                              }}
                              title="Hapus"
                              className="inline-flex h-[24px] w-[24px] items-center justify-center rounded-[2px] bg-[#dd4b39] text-white hover:bg-[#c23321]"
                            >
                              <Trash2 className="h-3 w-3" aria-hidden="true" />
                            </button>
                          </div>
                        </td>
                        <td className="border border-[#E2E8F0] px-2.5 py-2 font-medium text-[#0F172A]">
                          {r.namaProyek}
                        </td>
                        <td className="border border-[#E2E8F0] px-2.5 py-2">{r.lokasi || '-'}</td>
                        <td className="border border-[#E2E8F0] px-2 py-2 text-right font-mono tabular-nums">
                          {formatNumberID(r.pemerintah)}
                        </td>
                        <td className="border border-[#E2E8F0] px-2 py-2 text-right font-mono tabular-nums">
                          {formatNumberID(r.provinsi)}
                        </td>
                        <td className="border border-[#E2E8F0] px-2 py-2 text-right font-mono tabular-nums">
                          {formatNumberID(r.kabKota)}
                        </td>
                        <td className="border border-[#E2E8F0] px-2 py-2 text-right font-mono tabular-nums">
                          {formatNumberID(r.swadaya)}
                        </td>
                        <td className="border border-[#E2E8F0] px-2 py-2 text-right font-mono font-semibold tabular-nums">
                          {formatNumberID(r.pemerintah + r.provinsi + r.kabKota + r.swadaya)}
                        </td>
                        <td className="border border-[#E2E8F0] px-2.5 py-2">{r.pelaksana || '-'}</td>
                        <td className="border border-[#E2E8F0] px-2.5 py-2">{r.manfaat || '-'}</td>
                        <td className="border border-[#E2E8F0] px-2.5 py-2">{r.ket || '-'}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            )}

            {activeBook === 'kegiatan' && (
              <table className="w-full min-w-[920px] border-collapse text-xs">
                <thead>
                  <tr className="bg-[#D5D9E2] text-[10.5px] font-bold uppercase tracking-[0.02em] text-[#0F172A]">
                    <th rowSpan={2} className="w-[74px] border border-white px-2 py-2.5 text-center">
                      NOMOR URUT
                    </th>
                    {pagedKegiatan.length > 0 && (
                      <th rowSpan={2} className="w-[70px] border border-white px-2 py-2.5 text-center">
                        AKSI
                      </th>
                    )}
                    <th
                      rowSpan={2}
                      onClick={() => toggleSort('namaProyek')}
                      className="cursor-pointer border border-white px-2.5 py-2.5 text-center hover:bg-[#c8cdd8]"
                    >
                      <span className="inline-flex items-center gap-1">
                        NAMA PROYEK / KEGIATAN {renderSortIcon('namaProyek')}
                      </span>
                    </th>
                    <th
                      rowSpan={2}
                      onClick={() => toggleSort('volume')}
                      className="cursor-pointer border border-white px-2.5 py-2.5 text-center hover:bg-[#c8cdd8]"
                    >
                      <span className="inline-flex items-center gap-1">
                        VOLUME {renderSortIcon('volume')}
                      </span>
                    </th>
                    <th colSpan={4} className="border border-white px-2 py-2 text-center">
                      SUMBER DANA
                    </th>
                    <th
                      rowSpan={2}
                      onClick={() => toggleSort('jumlah')}
                      className="cursor-pointer border border-white px-2.5 py-2.5 text-center hover:bg-[#c8cdd8]"
                    >
                      <span className="inline-flex items-center gap-1">
                        JUMLAH {renderSortIcon('jumlah')}
                      </span>
                    </th>
                    <th rowSpan={2} className="border border-white px-2 py-2.5 text-center">
                      WAKTU
                    </th>
                    <th rowSpan={2} className="border border-white px-2 py-2.5 text-center">
                      SIFAT PROYEK
                    </th>
                    <th rowSpan={2} className="border border-white px-2 py-2.5 text-center">
                      PELAKSANA
                    </th>
                    <th rowSpan={2} className="border border-white px-2 py-2.5 text-center">
                      KET
                    </th>
                  </tr>
                  <tr className="bg-[#D5D9E2] text-[10.5px] font-bold uppercase tracking-[0.02em] text-[#0F172A]">
                    <th className="border border-white px-2 py-2 text-center">PEMERINTAH</th>
                    <th className="border border-white px-2 py-2 text-center">PROVINSI</th>
                    <th className="border border-white px-2 py-2 text-center">KAB/KOTA</th>
                    <th className="border border-white px-2 py-2 text-center">SWADAYA</th>
                  </tr>
                </thead>
                <tbody>
                  {pagedKegiatan.length === 0 ? (
                    <tr>
                      <td
                        colSpan={12}
                        className="border border-[#E2E8F0] px-3 py-5 text-center text-[#333]"
                      >
                        Tidak ada data yang tersedia pada tabel ini
                      </td>
                    </tr>
                  ) : (
                    pagedKegiatan.map((r, i) => (
                      <tr key={r.id} className="bg-white hover:bg-[#FAFCFF]">
                        <td className="border border-[#E2E8F0] px-2 py-2 text-center font-mono tabular-nums">
                          {startIdx + i + 1}
                        </td>
                        <td className="border border-[#E2E8F0] px-2 py-2 text-center">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setEditId(r.id);
                                setKegiatanForm({
                                  namaProyek: r.namaProyek,
                                  volume: r.volume,
                                  pemerintah: String(r.pemerintah),
                                  provinsi: String(r.provinsi),
                                  kabKota: String(r.kabKota),
                                  swadaya: String(r.swadaya),
                                  waktu: r.waktu,
                                  sifatProyek: r.sifatProyek,
                                  pelaksana: r.pelaksana,
                                  tahun: r.tahun,
                                  ket: r.ket,
                                });
                                setModalOpen(true);
                              }}
                              title="Ubah"
                              className="inline-flex h-[24px] w-[24px] items-center justify-center rounded-[2px] bg-[#f39c12] text-white hover:bg-[#e08e0b]"
                            >
                              <Pencil className="h-3 w-3" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setKegiatanList((prev) => prev.filter((x) => x.id !== r.id));
                                showNotice('Data berhasil dihapus.');
                              }}
                              title="Hapus"
                              className="inline-flex h-[24px] w-[24px] items-center justify-center rounded-[2px] bg-[#dd4b39] text-white hover:bg-[#c23321]"
                            >
                              <Trash2 className="h-3 w-3" aria-hidden="true" />
                            </button>
                          </div>
                        </td>
                        <td className="border border-[#E2E8F0] px-2.5 py-2 font-medium text-[#0F172A]">
                          {r.namaProyek}
                        </td>
                        <td className="border border-[#E2E8F0] px-2.5 py-2">{r.volume || '-'}</td>
                        <td className="border border-[#E2E8F0] px-2 py-2 text-right font-mono tabular-nums">
                          {formatNumberID(r.pemerintah)}
                        </td>
                        <td className="border border-[#E2E8F0] px-2 py-2 text-right font-mono tabular-nums">
                          {formatNumberID(r.provinsi)}
                        </td>
                        <td className="border border-[#E2E8F0] px-2 py-2 text-right font-mono tabular-nums">
                          {formatNumberID(r.kabKota)}
                        </td>
                        <td className="border border-[#E2E8F0] px-2 py-2 text-right font-mono tabular-nums">
                          {formatNumberID(r.swadaya)}
                        </td>
                        <td className="border border-[#E2E8F0] px-2 py-2 text-right font-mono font-semibold tabular-nums">
                          {formatNumberID(r.pemerintah + r.provinsi + r.kabKota + r.swadaya)}
                        </td>
                        <td className="border border-[#E2E8F0] px-2.5 py-2">{r.waktu || '-'}</td>
                        <td className="border border-[#E2E8F0] px-2.5 py-2 text-center">
                          {r.sifatProyek}
                        </td>
                        <td className="border border-[#E2E8F0] px-2.5 py-2">{r.pelaksana || '-'}</td>
                        <td className="border border-[#E2E8F0] px-2.5 py-2">{r.ket || '-'}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            )}

            {activeBook === 'inventaris' && (
              <table className="w-full min-w-[700px] border-collapse text-xs">
                <thead>
                  <tr className="bg-[#D5D9E2] text-[10.5px] font-bold uppercase tracking-[0.02em] text-[#0F172A]">
                    <th className="w-[74px] border border-white px-2 py-2.5 text-center">NOMOR URUT</th>
                    {pagedInventaris.length > 0 && (
                      <th className="w-[70px] border border-white px-2 py-2.5 text-center">AKSI</th>
                    )}
                    <th
                      onClick={() => toggleSort('namaHasil')}
                      className="cursor-pointer border border-white px-2.5 py-2.5 text-center hover:bg-[#c8cdd8]"
                    >
                      <span className="inline-flex items-center gap-1">
                        JENIS / NAMA HASIL PEMBANGUNAN {renderSortIcon('namaHasil')}
                      </span>
                    </th>
                    <th className="border border-white px-2.5 py-2.5 text-center">VOLUME</th>
                    <th
                      onClick={() => toggleSort('biaya')}
                      className="cursor-pointer border border-white px-2.5 py-2.5 text-center hover:bg-[#c8cdd8]"
                    >
                      <span className="inline-flex items-center gap-1">
                        BIAYA (RP) {renderSortIcon('biaya')}
                      </span>
                    </th>
                    <th className="border border-white px-2.5 py-2.5 text-center">LOKASI</th>
                    <th className="border border-white px-2.5 py-2.5 text-center">KET</th>
                  </tr>
                </thead>
                <tbody>
                  {pagedInventaris.length === 0 ? (
                    <tr>
                      <td
                        colSpan={6}
                        className="border border-[#E2E8F0] px-3 py-5 text-center text-[#333]"
                      >
                        Tidak ada data yang tersedia pada tabel ini
                      </td>
                    </tr>
                  ) : (
                    pagedInventaris.map((r, i) => (
                      <tr key={r.id} className="bg-white hover:bg-[#FAFCFF]">
                        <td className="border border-[#E2E8F0] px-2 py-2 text-center font-mono tabular-nums">
                          {startIdx + i + 1}
                        </td>
                        <td className="border border-[#E2E8F0] px-2 py-2 text-center">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setEditId(r.id);
                                setInventarisForm({
                                  namaHasil: r.namaHasil,
                                  volume: r.volume,
                                  biaya: String(r.biaya),
                                  lokasi: r.lokasi,
                                  tahun: r.tahun,
                                  ket: r.ket,
                                });
                                setModalOpen(true);
                              }}
                              title="Ubah"
                              className="inline-flex h-[24px] w-[24px] items-center justify-center rounded-[2px] bg-[#f39c12] text-white hover:bg-[#e08e0b]"
                            >
                              <Pencil className="h-3 w-3" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setInventarisList((prev) => prev.filter((x) => x.id !== r.id));
                                showNotice('Data berhasil dihapus.');
                              }}
                              title="Hapus"
                              className="inline-flex h-[24px] w-[24px] items-center justify-center rounded-[2px] bg-[#dd4b39] text-white hover:bg-[#c23321]"
                            >
                              <Trash2 className="h-3 w-3" aria-hidden="true" />
                            </button>
                          </div>
                        </td>
                        <td className="border border-[#E2E8F0] px-2.5 py-2 font-medium text-[#0F172A]">
                          {r.namaHasil}
                        </td>
                        <td className="border border-[#E2E8F0] px-2.5 py-2">{r.volume || '-'}</td>
                        <td className="border border-[#E2E8F0] px-2.5 py-2 text-right font-mono tabular-nums">
                          {formatNumberID(r.biaya)}
                        </td>
                        <td className="border border-[#E2E8F0] px-2.5 py-2">{r.lokasi || '-'}</td>
                        <td className="border border-[#E2E8F0] px-2.5 py-2">{r.ket || '-'}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            )}

            {activeBook === 'kader' && (
              <table className="w-full min-w-[740px] border-collapse text-xs">
                <thead>
                  <tr className="bg-[#D5D9E2] text-[10.5px] font-bold uppercase tracking-[0.02em] text-[#0F172A]">
                    <th className="w-[74px] border border-white px-2 py-2.5 text-center">NOMOR URUT</th>
                    {pagedKader.length > 0 && (
                      <th className="w-[70px] border border-white px-2 py-2.5 text-center">AKSI</th>
                    )}
                    <th
                      onClick={() => toggleSort('nama')}
                      className="cursor-pointer border border-white px-2.5 py-2.5 text-center hover:bg-[#c8cdd8]"
                    >
                      <span className="inline-flex items-center gap-1">
                        NAMA {renderSortIcon('nama')}
                      </span>
                    </th>
                    <th className="border border-white px-2 py-2.5 text-center">UMUR</th>
                    <th className="border border-white px-2 py-2.5 text-center">JENIS KELAMIN</th>
                    <th className="border border-white px-2.5 py-2.5 text-center">
                      PENDIDIKAN / KURSUS
                    </th>
                    <th className="border border-white px-2.5 py-2.5 text-center">BIDANG</th>
                    <th className="border border-white px-2.5 py-2.5 text-center">ALAMAT</th>
                    <th className="border border-white px-2.5 py-2.5 text-center">KET</th>
                  </tr>
                </thead>
                <tbody>
                  {pagedKader.length === 0 ? (
                    <tr>
                      <td
                        colSpan={8}
                        className="border border-[#E2E8F0] px-3 py-5 text-center text-[#333]"
                      >
                        Tidak ada data yang tersedia pada tabel ini
                      </td>
                    </tr>
                  ) : (
                    pagedKader.map((r, i) => (
                      <tr key={r.id} className="bg-white hover:bg-[#FAFCFF]">
                        <td className="border border-[#E2E8F0] px-2 py-2 text-center font-mono tabular-nums">
                          {startIdx + i + 1}
                        </td>
                        <td className="border border-[#E2E8F0] px-2 py-2 text-center">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setEditId(r.id);
                                setKaderForm({
                                  nama: r.nama,
                                  umur: r.umur,
                                  jk: r.jk,
                                  pendidikan: r.pendidikan,
                                  bidang: r.bidang,
                                  alamat: r.alamat,
                                  tahun: r.tahun,
                                  ket: r.ket,
                                });
                                setModalOpen(true);
                              }}
                              title="Ubah"
                              className="inline-flex h-[24px] w-[24px] items-center justify-center rounded-[2px] bg-[#f39c12] text-white hover:bg-[#e08e0b]"
                            >
                              <Pencil className="h-3 w-3" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setKaderList((prev) => prev.filter((x) => x.id !== r.id));
                                showNotice('Data berhasil dihapus.');
                              }}
                              title="Hapus"
                              className="inline-flex h-[24px] w-[24px] items-center justify-center rounded-[2px] bg-[#dd4b39] text-white hover:bg-[#c23321]"
                            >
                              <Trash2 className="h-3 w-3" aria-hidden="true" />
                            </button>
                          </div>
                        </td>
                        <td className="border border-[#E2E8F0] px-2.5 py-2 font-medium text-[#0F172A]">
                          {r.nama}
                        </td>
                        <td className="border border-[#E2E8F0] px-2 py-2 text-center font-mono tabular-nums">
                          {r.umur || '-'}
                        </td>
                        <td className="border border-[#E2E8F0] px-2 py-2 text-center">{r.jk}</td>
                        <td className="border border-[#E2E8F0] px-2.5 py-2">
                          {r.pendidikan || '-'}
                        </td>
                        <td className="border border-[#E2E8F0] px-2.5 py-2">{r.bidang || '-'}</td>
                        <td className="border border-[#E2E8F0] px-2.5 py-2">{r.alamat || '-'}</td>
                        <td className="border border-[#E2E8F0] px-2.5 py-2">{r.ket || '-'}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            )}
          </div>

          {/* Pagination */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs text-[#333]">
            <span>
              Menampilkan {totalItems === 0 ? 0 : startIdx + 1} sampai{' '}
              {Math.min(startIdx + pageSize, totalItems)} dari {totalItems} entri
            </span>
            <div className="inline-flex items-center overflow-hidden rounded-[2px] border border-[#d2d6de] bg-white">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-3 py-1.5 text-xs text-[#555] hover:bg-[#f4f4f4] disabled:opacity-50"
              >
                Sebelumnya
              </button>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="border-l border-[#d2d6de] px-3 py-1.5 text-xs text-[#555] hover:bg-[#f4f4f4] disabled:opacity-50"
              >
                Selanjutnya
              </button>
            </div>
          </div>
        </section>
      </div>

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-[2px] border border-[#d2d6de] bg-white shadow-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between bg-[#337ab7] px-4 py-3 text-white">
              <h4 className="text-sm font-bold">
                {editId ? 'Ubah' : 'Tambah'} {activeMeta.label}
              </h4>
              <button type="button" onClick={() => setModalOpen(false)} className="text-white/80 hover:text-white">
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSave} className="max-h-[75vh] overflow-y-auto p-4 space-y-3 text-xs">
              {activeBook === 'rencana-kerja' && (
                <>
                  <div>
                    <label className="block font-semibold text-[#333] mb-1">Nama Proyek / Kegiatan *</label>
                    <input
                      type="text"
                      required
                      value={rencanaForm.namaProyek}
                      onChange={(e) => setRencanaForm((f) => ({ ...f, namaProyek: e.target.value }))}
                      className="w-full rounded-[2px] border border-[#d2d6de] px-2.5 py-1.5"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block font-semibold text-[#333] mb-1">Lokasi</label>
                      <input
                        type="text"
                        value={rencanaForm.lokasi}
                        onChange={(e) => setRencanaForm((f) => ({ ...f, lokasi: e.target.value }))}
                        className="w-full rounded-[2px] border border-[#d2d6de] px-2.5 py-1.5"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-[#333] mb-1">Tahun</label>
                      <input
                        type="text"
                        value={rencanaForm.tahun}
                        onChange={(e) => setRencanaForm((f) => ({ ...f, tahun: e.target.value }))}
                        className="w-full rounded-[2px] border border-[#d2d6de] px-2.5 py-1.5 font-mono"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block font-semibold text-[#333] mb-1">Sumber Dana Pemerintah (Rp)</label>
                      <input
                        type="number"
                        min={0}
                        value={rencanaForm.pemerintah}
                        onChange={(e) => setRencanaForm((f) => ({ ...f, pemerintah: e.target.value }))}
                        className="w-full rounded-[2px] border border-[#d2d6de] px-2.5 py-1.5 font-mono"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-[#333] mb-1">Sumber Dana Provinsi (Rp)</label>
                      <input
                        type="number"
                        min={0}
                        value={rencanaForm.provinsi}
                        onChange={(e) => setRencanaForm((f) => ({ ...f, provinsi: e.target.value }))}
                        className="w-full rounded-[2px] border border-[#d2d6de] px-2.5 py-1.5 font-mono"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-[#333] mb-1">Sumber Dana Kab/Kota (Rp)</label>
                      <input
                        type="number"
                        min={0}
                        value={rencanaForm.kabKota}
                        onChange={(e) => setRencanaForm((f) => ({ ...f, kabKota: e.target.value }))}
                        className="w-full rounded-[2px] border border-[#d2d6de] px-2.5 py-1.5 font-mono"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-[#333] mb-1">Sumber Dana Swadaya (Rp)</label>
                      <input
                        type="number"
                        min={0}
                        value={rencanaForm.swadaya}
                        onChange={(e) => setRencanaForm((f) => ({ ...f, swadaya: e.target.value }))}
                        className="w-full rounded-[2px] border border-[#d2d6de] px-2.5 py-1.5 font-mono"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block font-semibold text-[#333] mb-1">Pelaksana</label>
                      <input
                        type="text"
                        value={rencanaForm.pelaksana}
                        onChange={(e) => setRencanaForm((f) => ({ ...f, pelaksana: e.target.value }))}
                        className="w-full rounded-[2px] border border-[#d2d6de] px-2.5 py-1.5"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-[#333] mb-1">Manfaat</label>
                      <input
                        type="text"
                        value={rencanaForm.manfaat}
                        onChange={(e) => setRencanaForm((f) => ({ ...f, manfaat: e.target.value }))}
                        className="w-full rounded-[2px] border border-[#d2d6de] px-2.5 py-1.5"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block font-semibold text-[#333] mb-1">Keterangan</label>
                    <textarea
                      rows={2}
                      value={rencanaForm.ket}
                      onChange={(e) => setRencanaForm((f) => ({ ...f, ket: e.target.value }))}
                      className="w-full rounded-[2px] border border-[#d2d6de] px-2.5 py-1.5"
                    />
                  </div>
                </>
              )}

              {activeBook === 'kegiatan' && (
                <>
                  <div>
                    <label className="block font-semibold text-[#333] mb-1">Nama Proyek / Kegiatan *</label>
                    <input
                      type="text"
                      required
                      value={kegiatanForm.namaProyek}
                      onChange={(e) => setKegiatanForm((f) => ({ ...f, namaProyek: e.target.value }))}
                      className="w-full rounded-[2px] border border-[#d2d6de] px-2.5 py-1.5"
                    />
                  </div>
                  <div className="grid grid-cols-3 gap-2.5">
                    <div>
                      <label className="block font-semibold text-[#333] mb-1">Volume</label>
                      <input
                        type="text"
                        value={kegiatanForm.volume}
                        onChange={(e) => setKegiatanForm((f) => ({ ...f, volume: e.target.value }))}
                        className="w-full rounded-[2px] border border-[#d2d6de] px-2.5 py-1.5"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-[#333] mb-1">Waktu</label>
                      <input
                        type="text"
                        value={kegiatanForm.waktu}
                        onChange={(e) => setKegiatanForm((f) => ({ ...f, waktu: e.target.value }))}
                        placeholder="mis. 60 hari"
                        className="w-full rounded-[2px] border border-[#d2d6de] px-2.5 py-1.5"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-[#333] mb-1">Sifat Proyek</label>
                      <select
                        value={kegiatanForm.sifatProyek}
                        onChange={(e) =>
                          setKegiatanForm((f) => ({
                            ...f,
                            sifatProyek: e.target.value as 'Baru' | 'Lanjutan',
                          }))
                        }
                        className="w-full rounded-[2px] border border-[#d2d6de] bg-white px-2.5 py-1.5"
                      >
                        <option value="Baru">Baru</option>
                        <option value="Lanjutan">Lanjutan</option>
                      </select>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block font-semibold text-[#333] mb-1">Pemerintah (Rp)</label>
                      <input
                        type="number"
                        min={0}
                        value={kegiatanForm.pemerintah}
                        onChange={(e) => setKegiatanForm((f) => ({ ...f, pemerintah: e.target.value }))}
                        className="w-full rounded-[2px] border border-[#d2d6de] px-2.5 py-1.5 font-mono"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-[#333] mb-1">Provinsi (Rp)</label>
                      <input
                        type="number"
                        min={0}
                        value={kegiatanForm.provinsi}
                        onChange={(e) => setKegiatanForm((f) => ({ ...f, provinsi: e.target.value }))}
                        className="w-full rounded-[2px] border border-[#d2d6de] px-2.5 py-1.5 font-mono"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-[#333] mb-1">Kab/Kota (Rp)</label>
                      <input
                        type="number"
                        min={0}
                        value={kegiatanForm.kabKota}
                        onChange={(e) => setKegiatanForm((f) => ({ ...f, kabKota: e.target.value }))}
                        className="w-full rounded-[2px] border border-[#d2d6de] px-2.5 py-1.5 font-mono"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-[#333] mb-1">Swadaya (Rp)</label>
                      <input
                        type="number"
                        min={0}
                        value={kegiatanForm.swadaya}
                        onChange={(e) => setKegiatanForm((f) => ({ ...f, swadaya: e.target.value }))}
                        className="w-full rounded-[2px] border border-[#d2d6de] px-2.5 py-1.5 font-mono"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block font-semibold text-[#333] mb-1">Pelaksana</label>
                      <input
                        type="text"
                        value={kegiatanForm.pelaksana}
                        onChange={(e) => setKegiatanForm((f) => ({ ...f, pelaksana: e.target.value }))}
                        className="w-full rounded-[2px] border border-[#d2d6de] px-2.5 py-1.5"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-[#333] mb-1">Tahun</label>
                      <input
                        type="text"
                        value={kegiatanForm.tahun}
                        onChange={(e) => setKegiatanForm((f) => ({ ...f, tahun: e.target.value }))}
                        className="w-full rounded-[2px] border border-[#d2d6de] px-2.5 py-1.5 font-mono"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block font-semibold text-[#333] mb-1">Keterangan</label>
                    <textarea
                      rows={2}
                      value={kegiatanForm.ket}
                      onChange={(e) => setKegiatanForm((f) => ({ ...f, ket: e.target.value }))}
                      className="w-full rounded-[2px] border border-[#d2d6de] px-2.5 py-1.5"
                    />
                  </div>
                </>
              )}

              {activeBook === 'inventaris' && (
                <>
                  <div>
                    <label className="block font-semibold text-[#333] mb-1">Jenis / Nama Hasil Pembangunan *</label>
                    <input
                      type="text"
                      required
                      value={inventarisForm.namaHasil}
                      onChange={(e) => setInventarisForm((f) => ({ ...f, namaHasil: e.target.value }))}
                      className="w-full rounded-[2px] border border-[#d2d6de] px-2.5 py-1.5"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block font-semibold text-[#333] mb-1">Volume</label>
                      <input
                        type="text"
                        value={inventarisForm.volume}
                        onChange={(e) => setInventarisForm((f) => ({ ...f, volume: e.target.value }))}
                        className="w-full rounded-[2px] border border-[#d2d6de] px-2.5 py-1.5"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-[#333] mb-1">Biaya (Rp)</label>
                      <input
                        type="number"
                        min={0}
                        value={inventarisForm.biaya}
                        onChange={(e) => setInventarisForm((f) => ({ ...f, biaya: e.target.value }))}
                        className="w-full rounded-[2px] border border-[#d2d6de] px-2.5 py-1.5 font-mono"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block font-semibold text-[#333] mb-1">Lokasi</label>
                      <input
                        type="text"
                        value={inventarisForm.lokasi}
                        onChange={(e) => setInventarisForm((f) => ({ ...f, lokasi: e.target.value }))}
                        className="w-full rounded-[2px] border border-[#d2d6de] px-2.5 py-1.5"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-[#333] mb-1">Tahun</label>
                      <input
                        type="text"
                        value={inventarisForm.tahun}
                        onChange={(e) => setInventarisForm((f) => ({ ...f, tahun: e.target.value }))}
                        className="w-full rounded-[2px] border border-[#d2d6de] px-2.5 py-1.5 font-mono"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block font-semibold text-[#333] mb-1">Keterangan</label>
                    <textarea
                      rows={2}
                      value={inventarisForm.ket}
                      onChange={(e) => setInventarisForm((f) => ({ ...f, ket: e.target.value }))}
                      className="w-full rounded-[2px] border border-[#d2d6de] px-2.5 py-1.5"
                    />
                  </div>
                </>
              )}

              {activeBook === 'kader' && (
                <>
                  <div className="grid grid-cols-[1fr_90px] gap-2.5">
                    <div>
                      <label className="block font-semibold text-[#333] mb-1">Nama Lengkap *</label>
                      <input
                        type="text"
                        required
                        value={kaderForm.nama}
                        onChange={(e) => setKaderForm((f) => ({ ...f, nama: e.target.value }))}
                        className="w-full rounded-[2px] border border-[#d2d6de] px-2.5 py-1.5"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-[#333] mb-1">Umur</label>
                      <input
                        type="text"
                        value={kaderForm.umur}
                        onChange={(e) => setKaderForm((f) => ({ ...f, umur: e.target.value }))}
                        className="w-full rounded-[2px] border border-[#d2d6de] px-2.5 py-1.5 font-mono"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block font-semibold text-[#333] mb-1">Jenis Kelamin</label>
                      <select
                        value={kaderForm.jk}
                        onChange={(e) =>
                          setKaderForm((f) => ({
                            ...f,
                            jk: e.target.value as 'Laki-laki' | 'Perempuan',
                          }))
                        }
                        className="w-full rounded-[2px] border border-[#d2d6de] bg-white px-2.5 py-1.5"
                      >
                        <option value="Laki-laki">Laki-laki</option>
                        <option value="Perempuan">Perempuan</option>
                      </select>
                    </div>
                    <div>
                      <label className="block font-semibold text-[#333] mb-1">Tahun</label>
                      <input
                        type="text"
                        value={kaderForm.tahun}
                        onChange={(e) => setKaderForm((f) => ({ ...f, tahun: e.target.value }))}
                        className="w-full rounded-[2px] border border-[#d2d6de] px-2.5 py-1.5 font-mono"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block font-semibold text-[#333] mb-1">Pendidikan / Kursus</label>
                      <input
                        type="text"
                        value={kaderForm.pendidikan}
                        onChange={(e) => setKaderForm((f) => ({ ...f, pendidikan: e.target.value }))}
                        className="w-full rounded-[2px] border border-[#d2d6de] px-2.5 py-1.5"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-[#333] mb-1">Bidang</label>
                      <input
                        type="text"
                        value={kaderForm.bidang}
                        onChange={(e) => setKaderForm((f) => ({ ...f, bidang: e.target.value }))}
                        className="w-full rounded-[2px] border border-[#d2d6de] px-2.5 py-1.5"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block font-semibold text-[#333] mb-1">Alamat</label>
                    <input
                      type="text"
                      value={kaderForm.alamat}
                      onChange={(e) => setKaderForm((f) => ({ ...f, alamat: e.target.value }))}
                      className="w-full rounded-[2px] border border-[#d2d6de] px-2.5 py-1.5"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[#333] mb-1">Keterangan</label>
                    <textarea
                      rows={2}
                      value={kaderForm.ket}
                      onChange={(e) => setKaderForm((f) => ({ ...f, ket: e.target.value }))}
                      className="w-full rounded-[2px] border border-[#d2d6de] px-2.5 py-1.5"
                    />
                  </div>
                </>
              )}

              <div className="flex items-center justify-end gap-2 border-t border-[#E2E8F0] pt-3">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-[2px] border border-[#d2d6de] bg-white px-3.5 py-1.5 font-semibold text-[#333] hover:bg-[#f4f4f4]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rounded-[2px] bg-[#00a65a] px-3.5 py-1.5 font-semibold text-white hover:bg-[#008d4c]"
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
