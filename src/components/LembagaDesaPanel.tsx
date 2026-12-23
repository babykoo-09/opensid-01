import { type FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Download,
  List,
  Pencil,
  Plus,
  Printer,
  RotateCcw,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { useDesaAktif, usePortal } from '../context/PortalContext';
import { ModuleSummaryCards } from './ModuleSummaryCards';
import { downloadExcelTemplate, printReportTemplate } from '../utils/exportTemplate';
import {
  POPULATION_UPDATED_EVENT,
  REPO_STORAGE_KEYS,
  readPendudukRecords,
} from '../utils/populationRepository';
import type { PendudukFullRecord } from './PendudukPanel';

export interface LembagaKategori {
  id: string;
  nama: string;
  deskripsi: string;
}

export interface LembagaAnggota {
  id: string;
  nik: string;
  nama: string;
  jabatan: string;
  noSk: string;
  tanggalSk: string;
  jenisKelamin: 'Laki-laki' | 'Perempuan';
  keterangan: string;
}

export interface LembagaDesaItem {
  id: string;
  kode_desa?: string;
  kode: string;
  nama: string;
  kategoriId: string;
  ketua: string;
  nikKetua: string;
  pendudukIdKetua?: string;
  status: 'Aktif' | 'Tidak Aktif';
  keterangan: string;
  anggota: LembagaAnggota[];
}

const STORAGE_KATEGORI_KEY = 'opensid_lembaga_kategori_v1';
const STORAGE_LEMBAGA_KEY = 'opensid_lembaga_desa_v1';

const DEFAULT_KATEGORI: LembagaKategori[] = [
  {
    id: 'kat-lkd',
    nama: 'Lembaga Kemasyarakatan Desa',
    deskripsi: 'Wadah partisipasi masyarakat dalam perencanaan dan pelaksanaan pembangunan desa.',
  },
  {
    id: 'kat-adat',
    nama: 'Lembaga Adat',
    deskripsi: 'Lembaga pelestarian adat istiadat dan kearifan lokal masyarakat desa.',
  },
  {
    id: 'kat-ekonomi',
    nama: 'Ekonomi & BUMDes',
    deskripsi: 'Badan usaha milik desa dan kelompok ekonomi produktif warga.',
  },
  {
    id: 'kat-agama',
    nama: 'Keagamaan',
    deskripsi: 'Organisasi kemasyarakatan bidang keagamaan dan sosial.',
  },
  {
    id: 'kat-kesehatan',
    nama: 'Kesehatan',
    deskripsi: 'Kader kesehatan, posyandu balita, ibu hamil, dan lansia.',
  },
  {
    id: 'kat-pendidikan',
    nama: 'Pendidikan',
    deskripsi: 'Lembaga pendidikan anak usia dini, taman bacaan, dan PKBM.',
  },
];

const DEFAULT_LEMBAGA: LembagaDesaItem[] = [
  {
    id: 'lmb-pkk',
    kode: 'PKK',
    nama: 'Tim Penggerak PKK Desa',
    kategoriId: 'kat-lkd',
    ketua: 'Ny. Sri Wahyuni',
    nikKetua: '3213055204840002',
    status: 'Aktif',
    keterangan: 'Pemberdayaan Kesejahteraan Keluarga tingkat desa.',
    anggota: [
      {
        id: 'ang-pkk-1',
        nik: '3213055204840002',
        nama: 'Ny. Sri Wahyuni',
        jabatan: 'Ketua',
        noSk: '141/SK-PKK/2025',
        tanggalSk: '2025-01-12',
        jenisKelamin: 'Perempuan',
        keterangan: 'Pengurus inti',
      },
      {
        id: 'ang-pkk-2',
        nik: '3213054908880001',
        nama: 'Siti Rahmawati',
        jabatan: 'Sekretaris',
        noSk: '141/SK-PKK/2025',
        tanggalSk: '2025-01-12',
        jenisKelamin: 'Perempuan',
        keterangan: 'Pengurus inti',
      },
    ],
  },
  {
    id: 'lmb-kt',
    kode: 'KTR',
    nama: 'Karang Taruna Bhakti Mandiri',
    kategoriId: 'kat-lkd',
    ketua: 'Dimas Pratama',
    nikKetua: '3213051703970004',
    status: 'Aktif',
    keterangan: 'Organisasi kepemudaan dan kegiatan sosial olahraga desa.',
    anggota: [
      {
        id: 'ang-kt-1',
        nik: '3213051703970004',
        nama: 'Dimas Pratama',
        jabatan: 'Ketua',
        noSk: '142/SK-KTR/2025',
        tanggalSk: '2025-02-05',
        jenisKelamin: 'Laki-laki',
        keterangan: 'Aktif',
      },
    ],
  },
  {
    id: 'lmb-lpmd',
    kode: 'LPMD',
    nama: 'Lembaga Pemberdayaan Masyarakat Desa',
    kategoriId: 'kat-lkd',
    ketua: 'H. Ahmad Fauzi',
    nikKetua: '3213050809720003',
    status: 'Aktif',
    keterangan: 'Mitra pemerintah desa dalam perencanaan pembangunan.',
    anggota: [],
  },
  {
    id: 'lmb-linmas',
    kode: 'LINMAS',
    nama: 'Satuan Perlindungan Masyarakat',
    kategoriId: 'kat-lkd',
    ketua: 'Supardi',
    nikKetua: '3213052105790005',
    status: 'Aktif',
    keterangan: 'Menjaga keamanan, ketertiban, dan kesiapsiagaan bencana desa.',
    anggota: [],
  },
  {
    id: 'lmb-posyandu',
    kode: 'PSY',
    nama: 'Posyandu Melati',
    kategoriId: 'kat-kesehatan',
    ketua: 'Rina Marlina',
    nikKetua: '3213056301900001',
    status: 'Aktif',
    keterangan: 'Pelayanan kesehatan rutin ibu, balita, dan lansia.',
    anggota: [],
  },
  {
    id: 'lmb-bumdes',
    kode: 'BUMDES',
    nama: 'BUMDes Maju Bersama',
    kategoriId: 'kat-ekonomi',
    ketua: 'Hendri Kurniawan',
    nikKetua: '3213051411860002',
    status: 'Aktif',
    keterangan: 'Unit usaha perdagangan hasil tani dan kerajinan desa.',
    anggota: [],
  },
];

function loadFromStorage<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

interface LembagaDesaPanelProps {
  onTitleChange?: (title: string, breadcrumb: string[]) => void;
}

export function LembagaDesaPanel({ onTitleChange }: LembagaDesaPanelProps) {
  const { state } = usePortal();
  const { desaAktif } = useDesaAktif();

  const [kategoriList, setKategoriList] = useState<LembagaKategori[]>(() =>
    loadFromStorage(STORAGE_KATEGORI_KEY, DEFAULT_KATEGORI)
  );
  const [allLembagaList, setAllLembagaList] = useState<LembagaDesaItem[]>(() =>
    loadFromStorage(STORAGE_LEMBAGA_KEY, DEFAULT_LEMBAGA)
  );
  const [pendudukTick, setPendudukTick] = useState(0);

  useEffect(() => {
    const onPopUpdate = () => setPendudukTick((t) => t + 1);
    const onStorage = (e: StorageEvent) => {
      if (!e.key || e.key === REPO_STORAGE_KEYS.penduduk) onPopUpdate();
      if (!e.key || e.key === STORAGE_LEMBAGA_KEY) {
        setAllLembagaList(loadFromStorage(STORAGE_LEMBAGA_KEY, DEFAULT_LEMBAGA));
      }
    };
    window.addEventListener(POPULATION_UPDATED_EVENT, onPopUpdate);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(POPULATION_UPDATED_EVENT, onPopUpdate);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const pendudukList = useMemo<PendudukFullRecord[]>(() => {
    void pendudukTick;
    return readPendudukRecords();
  }, [pendudukTick]);

  const activeKode = desaAktif.kode_desa.trim();
  const lembagaList = useMemo(
    () =>
      activeKode
        ? allLembagaList.filter((item) => !item.kode_desa || item.kode_desa === activeKode)
        : allLembagaList,
    [allLembagaList, activeKode]
  );

  const setLembagaList = (
    updater: LembagaDesaItem[] | ((prev: LembagaDesaItem[]) => LembagaDesaItem[])
  ) => {
    setAllLembagaList((prevAll) => {
      const scopedPrev = activeKode
        ? prevAll.filter((item) => !item.kode_desa || item.kode_desa === activeKode)
        : prevAll;
      const otherDesa = activeKode
        ? prevAll.filter((item) => item.kode_desa && item.kode_desa !== activeKode)
        : [];
      const nextScoped =
        typeof updater === 'function' ? updater(scopedPrev) : updater;
      const stamped = nextScoped.map((item) => ({
        ...item,
        kode_desa: item.kode_desa || activeKode || undefined,
      }));
      return [...stamped, ...otherDesa];
    });
  };

  // Views: list | kategori | anggota
  const [viewMode, setViewMode] = useState<'list' | 'kategori' | 'anggota'>('list');
  const [selectedLembagaId, setSelectedLembagaId] = useState<string | null>(null);

  // Filters & table state
  const [filterKategori, setFilterKategori] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [perPage, setPerPage] = useState(10);
  const [page, setPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const navScrollRef = useRef<HTMLDivElement | null>(null);

  const slideCategories = (direction: 'left' | 'right') => {
    const el = navScrollRef.current;
    if (!el) return;
    el.scrollBy({
      left: direction === 'left' ? -260 : 260,
      behavior: 'smooth',
    });
  };

  // Notices
  const [notice, setNotice] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Lembaga form modal
  const [lembagaModalOpen, setLembagaModalOpen] = useState(false);
  const [editingLembagaId, setEditingLembagaId] = useState<string | null>(null);
  const [lembagaForm, setLembagaForm] = useState({
    kode: '',
    nama: '',
    kategoriId: 'kat-lkd',
    ketua: '',
    nikKetua: '',
    pendudukIdKetua: '',
    status: 'Aktif' as 'Aktif' | 'Tidak Aktif',
    keterangan: '',
  });
  const [ketuaSearch, setKetuaSearch] = useState('');
  const [anggotaResidentSearch, setAnggotaResidentSearch] = useState('');
  const [lembagaFormError, setLembagaFormError] = useState('');

  // Kategori form modal
  const [kategoriModalOpen, setKategoriModalOpen] = useState(false);
  const [editingKategoriId, setEditingKategoriId] = useState<string | null>(null);
  const [kategoriForm, setKategoriForm] = useState({ nama: '', deskripsi: '' });

  // Anggota form modal
  const [anggotaModalOpen, setAnggotaModalOpen] = useState(false);
  const [editingAnggotaId, setEditingAnggotaId] = useState<string | null>(null);
  const [anggotaForm, setAnggotaForm] = useState({
    nik: '',
    nama: '',
    jabatan: 'Anggota',
    noSk: '',
    tanggalSk: '',
    jenisKelamin: 'Laki-laki' as 'Laki-laki' | 'Perempuan',
    keterangan: '',
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KATEGORI_KEY, JSON.stringify(kategoriList));
    } catch {
      // Ignore quota errors
    }
  }, [kategoriList]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_LEMBAGA_KEY, JSON.stringify(allLembagaList));
    } catch {
      // Ignore quota errors
    }
  }, [allLembagaList]);

  const selectedLembaga = useMemo(
    () => lembagaList.find((l) => l.id === selectedLembagaId) ?? null,
    [lembagaList, selectedLembagaId]
  );

  useEffect(() => {
    if (!onTitleChange) return;
    if (viewMode === 'kategori') {
      onTitleChange('Pengelolaan Kategori Lembaga', ['Lembaga Desa', 'Kategori Lembaga']);
    } else if (viewMode === 'anggota' && selectedLembaga) {
      onTitleChange(`Data Anggota Lembaga`, ['Lembaga Desa', selectedLembaga.nama]);
    } else {
      onTitleChange('Pengelolaan Lembaga Desa', ['Pengelolaan Lembaga Desa']);
    }
  }, [viewMode, selectedLembaga, onTitleChange]);

  const showNotice = (msg: string) => {
    setErrorMsg('');
    setNotice(msg);
    window.setTimeout(() => setNotice(''), 3500);
  };

  const showError = (msg: string) => {
    setNotice('');
    setErrorMsg(msg);
    window.setTimeout(() => setErrorMsg(''), 4500);
  };

  const getKategoriName = (id: string) =>
    kategoriList.find((k) => k.id === id)?.nama ?? '-';

  const filteredLembaga = useMemo(() => {
    const q = search.trim().toLowerCase();
    return lembagaList.filter((item) => {
      if (filterKategori !== 'all' && item.kategoriId !== filterKategori) return false;
      if (filterStatus !== 'all' && item.status !== filterStatus) return false;
      if (!q) return true;
      return (
        item.kode.toLowerCase().includes(q) ||
        item.nama.toLowerCase().includes(q) ||
        item.ketua.toLowerCase().includes(q) ||
        getKategoriName(item.kategoriId).toLowerCase().includes(q)
      );
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lembagaList, filterKategori, filterStatus, search, kategoriList]);

  const totalPages = Math.max(1, Math.ceil(filteredLembaga.length / perPage));
  const safePage = Math.min(page, totalPages);
  const startIdx = (safePage - 1) * perPage;
  const pagedLembaga = filteredLembaga.slice(startIdx, startIdx + perPage);
  const allVisibleSelected =
    pagedLembaga.length > 0 && pagedLembaga.every((item) => selectedIds.includes(item.id));

  const toggleSelectAll = () => {
    if (allVisibleSelected) {
      setSelectedIds((prev) => prev.filter((id) => !pagedLembaga.some((item) => item.id === id)));
    } else {
      const next = new Set(selectedIds);
      pagedLembaga.forEach((item) => next.add(item.id));
      setSelectedIds(Array.from(next));
    }
  };

  const toggleSelectRow = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleResetFilters = () => {
    setFilterKategori('all');
    setFilterStatus('all');
    setSearch('');
    setPage(1);
    setSelectedIds([]);
  };

  const ketuaCandidates = useMemo(() => {
    const rq = ketuaSearch.trim().toLowerCase();
    const sorted = [...pendudukList].sort((a, b) => a.nama.localeCompare(b.nama, 'id'));
    if (!rq) return sorted.slice(0, 150);
    return sorted
      .filter(
        (p) =>
          p.nama.toLowerCase().includes(rq) ||
          p.nik.toLowerCase().includes(rq) ||
          (p.dusun || '').toLowerCase().includes(rq)
      )
      .slice(0, 150);
  }, [pendudukList, ketuaSearch]);

  const anggotaCandidates = useMemo(() => {
    const rq = anggotaResidentSearch.trim().toLowerCase();
    const sorted = [...pendudukList].sort((a, b) => a.nama.localeCompare(b.nama, 'id'));
    if (!rq) return sorted.slice(0, 150);
    return sorted
      .filter(
        (p) =>
          p.nama.toLowerCase().includes(rq) ||
          p.nik.toLowerCase().includes(rq) ||
          (p.dusun || '').toLowerCase().includes(rq)
      )
      .slice(0, 150);
  }, [pendudukList, anggotaResidentSearch]);

  const findKetuaResident = (item: Pick<LembagaDesaItem, 'pendudukIdKetua' | 'nikKetua'>) => {
    if (item.pendudukIdKetua) {
      const byId = pendudukList.find((p) => p.id === item.pendudukIdKetua);
      if (byId) return byId;
    }
    const cleanNik = (item.nikKetua || '').replace(/\D/g, '');
    if (cleanNik) {
      return pendudukList.find((p) => p.nik.replace(/\D/g, '') === cleanNik);
    }
    return undefined;
  };

  // Lembaga CRUD
  const openAddLembaga = () => {
    setEditingLembagaId(null);
    setKetuaSearch('');
    setLembagaFormError('');
    setLembagaForm({
      kode: '',
      nama: '',
      kategoriId: filterKategori !== 'all' ? filterKategori : kategoriList[0]?.id ?? '',
      ketua: '',
      nikKetua: '',
      pendudukIdKetua: '',
      status: 'Aktif',
      keterangan: '',
    });
    setLembagaModalOpen(true);
  };

  const openEditLembaga = (item: LembagaDesaItem) => {
    const matched = findKetuaResident(item);
    setEditingLembagaId(item.id);
    setKetuaSearch('');
    setLembagaFormError('');
    setLembagaForm({
      kode: item.kode,
      nama: item.nama,
      kategoriId: item.kategoriId,
      ketua: matched ? matched.nama : item.ketua,
      nikKetua: matched ? matched.nik : item.nikKetua,
      pendudukIdKetua: matched?.id ?? item.pendudukIdKetua ?? '',
      status: item.status,
      keterangan: item.keterangan,
    });
    setLembagaModalOpen(true);
  };

  const handleSaveLembaga = (e: FormEvent) => {
    e.preventDefault();
    const kode = lembagaForm.kode.trim().toUpperCase();
    const nama = lembagaForm.nama.trim();
    if (!kode || !nama) return;

    const duplicate = lembagaList.some(
      (item) => item.kode.toUpperCase() === kode && item.id !== editingLembagaId
    );
    if (duplicate) {
      setLembagaFormError(`Kode lembaga "${kode}" sudah digunakan. Kode lembaga harus unik.`);
      return;
    }

    const pickedResident =
      pendudukList.find((p) => p.id === lembagaForm.pendudukIdKetua) ??
      (lembagaForm.nikKetua.replace(/\D/g, '')
        ? pendudukList.find(
            (p) => p.nik.replace(/\D/g, '') === lembagaForm.nikKetua.replace(/\D/g, '')
          )
        : undefined);

    if (!pickedResident) {
      setLembagaFormError(
        'Ketua Lembaga wajib dipilih dari data warga Kependudukan desa. Tambahkan warga terlebih dahulu di menu Kependudukan > Penduduk jika belum tersedia.'
      );
      return;
    }

    if (editingLembagaId) {
      setLembagaList((prev) =>
        prev.map((item) =>
          item.id === editingLembagaId
            ? {
                ...item,
                kode_desa: activeKode || item.kode_desa,
                kode,
                nama,
                kategoriId: lembagaForm.kategoriId,
                ketua: pickedResident.nama,
                nikKetua: pickedResident.nik,
                pendudukIdKetua: pickedResident.id,
                status: lembagaForm.status,
                keterangan: lembagaForm.keterangan.trim(),
              }
            : item
        )
      );
      showNotice(`Data lembaga "${nama}" berhasil diperbarui.`);
    } else {
      setLembagaList((prev) => [
        {
          id: `lmb-${Date.now()}`,
          kode_desa: activeKode || undefined,
          kode,
          nama,
          kategoriId: lembagaForm.kategoriId,
          ketua: pickedResident.nama,
          nikKetua: pickedResident.nik,
          pendudukIdKetua: pickedResident.id,
          status: lembagaForm.status,
          keterangan: lembagaForm.keterangan.trim(),
          anggota: [
            {
              id: `ang-${Date.now()}`,
              nik: pickedResident.nik,
              nama: pickedResident.nama,
              jabatan: 'Ketua',
              noSk: '',
              tanggalSk: new Date().toISOString().slice(0, 10),
              jenisKelamin: pickedResident.jk === 'P' ? 'Perempuan' : 'Laki-laki',
              keterangan: 'Disinkronkan dari Kependudukan',
            },
          ],
        },
        ...prev,
      ]);
      showNotice(`Lembaga "${nama}" berhasil ditambahkan dengan Ketua dari Kependudukan.`);
    }
    setLembagaFormError('');
    setLembagaModalOpen(false);
  };

  const handleDeleteLembaga = (item: LembagaDesaItem) => {
    if (item.anggota.length > 0) {
      showError(
        `Lembaga "${item.nama}" tidak dapat dihapus karena masih memiliki ${item.anggota.length} anggota. Hapus seluruh anggota terlebih dahulu melalui tombol Rincian.`
      );
      return;
    }
    setLembagaList((prev) => prev.filter((x) => x.id !== item.id));
    setSelectedIds((prev) => prev.filter((x) => x !== item.id));
    showNotice(`Lembaga "${item.nama}" berhasil dihapus.`);
  };

  const handleBulkDelete = () => {
    if (selectedIds.length === 0) return;
    const blocked = lembagaList.filter(
      (item) => selectedIds.includes(item.id) && item.anggota.length > 0
    );
    const deletableIds = selectedIds.filter(
      (id) => !blocked.some((b) => b.id === id)
    );
    if (deletableIds.length > 0) {
      setLembagaList((prev) => prev.filter((item) => !deletableIds.includes(item.id)));
      setSelectedIds([]);
      if (blocked.length > 0) {
        showError(
          `${deletableIds.length} lembaga dihapus, namun ${blocked.length} lembaga masih memiliki anggota sehingga tidak dapat dihapus.`
        );
      } else {
        showNotice(`${deletableIds.length} lembaga berhasil dihapus.`);
      }
    } else {
      showError(
        'Seluruh lembaga yang dipilih masih memiliki anggota. Hapus anggotanya terlebih dahulu.'
      );
    }
  };

  const handleDownloadCsv = () => {
    downloadExcelTemplate({
      filename: `lembaga-desa-${state.identity.namaDesa}`,
      sheetName: 'Lembaga Desa',
      title: 'Daftar Lembaga Desa',
      subtitle: `Kategori: ${filterKategori === 'all' ? 'Semua Kategori' : getKategoriName(filterKategori)} | Status: ${filterStatus === 'all' ? 'Semua Status' : filterStatus}`,
      identity: state.identity,
      headers: ['No', 'Kode Lembaga', 'Nama Lembaga', 'Ketua', 'Kategori', 'Jumlah Anggota', 'Status'],
      rows: filteredLembaga.map((item, idx) => [
        idx + 1, item.kode, item.nama, item.ketua, getKategoriName(item.kategoriId), item.anggota.length, item.status,
      ]),
    });
    showNotice('Berkas Excel (.xlsx) Lembaga Desa berhasil diunduh.');
  };

  const handlePrintLembaga = () => {
    const totalAnggota = filteredLembaga.reduce((sum, item) => sum + item.anggota.length, 0);
    printReportTemplate({
      title: 'Daftar Lembaga Desa',
      subtitle: `Kategori: ${filterKategori === 'all' ? 'Semua Kategori' : getKategoriName(filterKategori)} — Status: ${filterStatus === 'all' ? 'Semua Status' : filterStatus}`,
      identity: state.identity,
      officials: state.officials,
      orientation: 'landscape',
      summaryCards: [
        { label: 'Total Lembaga', value: filteredLembaga.length },
        { label: 'Total Anggota', value: totalAnggota },
      ],
      columns: [
        { label: 'No', align: 'center', width: '5%', mono: true },
        { label: 'Kode', align: 'center', width: '11%', mono: true },
        { label: 'Nama Lembaga', width: '28%' },
        { label: 'Ketua', width: '20%' },
        { label: 'Kategori', width: '16%' },
        { label: 'Anggota', align: 'center', width: '10%', mono: true },
        { label: 'Status', align: 'center', width: '10%' },
      ],
      rows: filteredLembaga.map((item, idx) => [
        idx + 1, item.kode, item.nama, item.ketua, getKategoriName(item.kategoriId), item.anggota.length, item.status,
      ]),
      footerRow: ['', '', 'TOTAL', '', '', totalAnggota, ''],
    });
  };

  // Kategori CRUD
  const openAddKategori = () => {
    setEditingKategoriId(null);
    setKategoriForm({ nama: '', deskripsi: '' });
    setKategoriModalOpen(true);
  };

  const openEditKategori = (kat: LembagaKategori) => {
    setEditingKategoriId(kat.id);
    setKategoriForm({ nama: kat.nama, deskripsi: kat.deskripsi });
    setKategoriModalOpen(true);
  };

  const handleSaveKategori = (e: FormEvent) => {
    e.preventDefault();
    const nama = kategoriForm.nama.trim();
    if (!nama) return;
    if (editingKategoriId) {
      setKategoriList((prev) =>
        prev.map((k) =>
          k.id === editingKategoriId
            ? { ...k, nama, deskripsi: kategoriForm.deskripsi.trim() }
            : k
        )
      );
      showNotice(`Kategori "${nama}" berhasil diperbarui.`);
    } else {
      setKategoriList((prev) => [
        ...prev,
        { id: `kat-${Date.now()}`, nama, deskripsi: kategoriForm.deskripsi.trim() },
      ]);
      showNotice(`Kategori "${nama}" berhasil ditambahkan.`);
    }
    setKategoriModalOpen(false);
  };

  const handleDeleteKategori = (kat: LembagaKategori) => {
    const usedCount = lembagaList.filter((l) => l.kategoriId === kat.id).length;
    if (usedCount > 0) {
      showError(
        `Kategori "${kat.nama}" tidak dapat dihapus karena sedang digunakan oleh ${usedCount} lembaga.`
      );
      return;
    }
    setKategoriList((prev) => prev.filter((k) => k.id !== kat.id));
    if (filterKategori === kat.id) setFilterKategori('all');
    showNotice(`Kategori "${kat.nama}" berhasil dihapus.`);
  };

  // Anggota CRUD
  const openAddAnggota = () => {
    setEditingAnggotaId(null);
    setAnggotaForm({
      nik: '',
      nama: '',
      jabatan: 'Anggota',
      noSk: '',
      tanggalSk: new Date().toISOString().slice(0, 10),
      jenisKelamin: 'Laki-laki',
      keterangan: '',
    });
    setAnggotaModalOpen(true);
  };

  const openEditAnggota = (ang: LembagaAnggota) => {
    setEditingAnggotaId(ang.id);
    setAnggotaForm({
      nik: ang.nik,
      nama: ang.nama,
      jabatan: ang.jabatan,
      noSk: ang.noSk,
      tanggalSk: ang.tanggalSk,
      jenisKelamin: ang.jenisKelamin,
      keterangan: ang.keterangan,
    });
    setAnggotaModalOpen(true);
  };

  const handleSaveAnggota = (e: FormEvent) => {
    e.preventDefault();
    if (!selectedLembaga) return;
    const nama = anggotaForm.nama.trim();
    if (!nama) return;

    if (editingAnggotaId) {
      setLembagaList((prev) =>
        prev.map((l) =>
          l.id === selectedLembaga.id
            ? {
                ...l,
                anggota: l.anggota.map((a) =>
                  a.id === editingAnggotaId
                    ? { ...a, ...anggotaForm, nama, nik: anggotaForm.nik.trim() }
                    : a
                ),
              }
            : l
        )
      );
      showNotice(`Data anggota "${nama}" berhasil diperbarui.`);
    } else {
      setLembagaList((prev) =>
        prev.map((l) =>
          l.id === selectedLembaga.id
            ? {
                ...l,
                anggota: [
                  ...l.anggota,
                  {
                    id: `ang-${Date.now()}`,
                    ...anggotaForm,
                    nama,
                    nik: anggotaForm.nik.trim(),
                  },
                ],
              }
            : l
        )
      );
      showNotice(`Anggota "${nama}" berhasil ditambahkan.`);
    }
    setAnggotaModalOpen(false);
  };

  const handleDeleteAnggota = (ang: LembagaAnggota) => {
    if (!selectedLembaga) return;
    setLembagaList((prev) =>
      prev.map((l) =>
        l.id === selectedLembaga.id
          ? { ...l, anggota: l.anggota.filter((a) => a.id !== ang.id) }
          : l
      )
    );
    showNotice(`Anggota "${ang.nama}" berhasil dihapus.`);
  };

  const handleDownloadAnggotaCsv = () => {
    if (!selectedLembaga) return;
    downloadExcelTemplate({
      filename: `anggota-${selectedLembaga.kode}`,
      sheetName: 'Anggota Lembaga',
      title: `Daftar Anggota ${selectedLembaga.nama}`,
      subtitle: `Kode Lembaga: ${selectedLembaga.kode} | Ketua: ${selectedLembaga.ketua}`,
      identity: state.identity,
      headers: ['No', 'NIK', 'Nama Anggota', 'Jabatan', 'No SK', 'Tanggal SK', 'Jenis Kelamin', 'Keterangan'],
      rows: selectedLembaga.anggota.map((a, i) => [
        i + 1, a.nik, a.nama, a.jabatan, a.noSk, a.tanggalSk, a.jenisKelamin, a.keterangan,
      ]),
    });
    showNotice(`Berkas Excel (.xlsx) Anggota ${selectedLembaga.nama} berhasil diunduh.`);
  };

  const handlePrintAnggota = () => {
    if (!selectedLembaga) return;
    printReportTemplate({
      title: `Daftar Anggota ${selectedLembaga.nama}`,
      subtitle: `Kode Lembaga: ${selectedLembaga.kode} — Ketua: ${selectedLembaga.ketua}`,
      identity: state.identity,
      officials: state.officials,
      orientation: 'landscape',
      meta: [
        { label: 'Kategori', value: getKategoriName(selectedLembaga.kategoriId) },
        { label: 'Status', value: selectedLembaga.status },
      ],
      columns: [
        { label: 'No', align: 'center', width: '5%', mono: true },
        { label: 'NIK', width: '16%', mono: true },
        { label: 'Nama Anggota', width: '20%' },
        { label: 'Jabatan', width: '14%' },
        { label: 'No. SK', width: '14%', mono: true },
        { label: 'Tanggal SK', align: 'center', width: '11%', mono: true },
        { label: 'L/P', align: 'center', width: '6%' },
        { label: 'Keterangan', width: '14%' },
      ],
      rows: selectedLembaga.anggota.map((a, i) => [
        i + 1, a.nik, a.nama, a.jabatan, a.noSk, a.tanggalSk, a.jenisKelamin, a.keterangan || '-',
      ]),
    });
  };

  const alerts = (
    <>
      {notice && (
        <div className="mb-3 flex items-center justify-between rounded-sm bg-[#00a65a] px-3.5 py-2 text-xs font-medium text-white">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice('')} className="text-white/80 hover:text-white">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
      {errorMsg && (
        <div className="mb-3 flex items-center justify-between rounded-sm bg-[#dd4b39] px-3.5 py-2 text-xs font-medium text-white">
          <span>{errorMsg}</span>
          <button type="button" onClick={() => setErrorMsg('')} className="text-white/80 hover:text-white">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </>
  );

  // =========================================================================
  // VIEW 2: KATEGORI LEMBAGA
  // =========================================================================
  if (viewMode === 'kategori') {
    return (
      <section className="rounded-sm border border-[#d2d6de] border-t-[3px] border-t-[#3c8dbc] bg-white shadow-xs p-4">
        {alerts}
        <div className="flex flex-wrap items-center gap-1.5 border-b border-[#f4f4f4] pb-3 mb-3">
          <button
            type="button"
            onClick={() => setViewMode('list')}
            className="inline-flex items-center gap-1.5 rounded-[2px] bg-[#00c0ef] px-3 py-1.5 text-[12px] font-medium text-white hover:bg-[#00a7d0]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Kembali Ke Daftar Lembaga</span>
          </button>
          <button
            type="button"
            onClick={openAddKategori}
            className="inline-flex items-center gap-1.5 rounded-[2px] bg-[#00a65a] px-3 py-1.5 text-[12px] font-medium text-white hover:bg-[#008d4c]"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Tambah</span>
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse border border-[#d2d6de] text-[12.5px]">
            <thead>
              <tr className="bg-[#d2d6de]/80 text-[#333] uppercase text-[11px] font-bold">
                <th className="w-10 border border-[#c5cad3] px-2 py-2.5 text-center">NO</th>
                <th className="w-[82px] border border-[#c5cad3] px-2 py-2.5 text-center">AKSI</th>
                <th className="min-w-[200px] border border-[#c5cad3] px-2.5 py-2.5 text-left">
                  KATEGORI LEMBAGA
                </th>
                <th className="min-w-[240px] border border-[#c5cad3] px-2.5 py-2.5 text-left">
                  DESKRIPSI
                </th>
                <th className="w-[120px] border border-[#c5cad3] px-2.5 py-2.5 text-center">
                  JUMLAH LEMBAGA
                </th>
              </tr>
            </thead>
            <tbody>
              {kategoriList.map((kat, idx) => {
                const count = lembagaList.filter((l) => l.kategoriId === kat.id).length;
                return (
                  <tr key={kat.id} className="bg-white hover:bg-[#f9fafc]">
                    <td className="border border-[#d2d6de] px-2 py-2 text-center font-mono text-[12px] tabular-nums">
                      {idx + 1}
                    </td>
                    <td className="border border-[#d2d6de] px-2 py-2 text-center">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditKategori(kat)}
                          title="Ubah Kategori"
                          className="inline-flex h-[26px] w-[26px] items-center justify-center rounded-[2px] bg-[#f39c12] text-white hover:bg-[#e08e0b]"
                        >
                          <Pencil className="h-3 w-3" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteKategori(kat)}
                          title="Hapus Kategori"
                          className="inline-flex h-[26px] w-[26px] items-center justify-center rounded-[2px] bg-[#dd4b39] text-white hover:bg-[#c23321]"
                        >
                          <Trash2 className="h-3 w-3" aria-hidden="true" />
                        </button>
                      </div>
                    </td>
                    <td className="border border-[#d2d6de] px-2.5 py-2 font-medium text-[#333]">
                      {kat.nama}
                    </td>
                    <td className="border border-[#d2d6de] px-2.5 py-2 text-[#555]">
                      {kat.deskripsi || '-'}
                    </td>
                    <td className="border border-[#d2d6de] px-2.5 py-2 text-center font-mono text-[12px] tabular-nums">
                      {count}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Kategori Modal */}
        {kategoriModalOpen && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4"
            role="dialog"
            aria-modal="true"
            onClick={() => setKategoriModalOpen(false)}
          >
            <div
              className="w-full max-w-md rounded-sm border border-[#d2d6de] bg-white shadow-xl overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between bg-[#605ca8] px-4 py-3 text-white">
                <h3 className="text-sm font-bold">
                  {editingKategoriId ? 'Ubah Kategori Lembaga' : 'Tambah Kategori Lembaga'}
                </h3>
                <button
                  type="button"
                  onClick={() => setKategoriModalOpen(false)}
                  className="rounded p-1 hover:bg-white/20"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <form onSubmit={handleSaveKategori} className="p-4 space-y-3">
                <div>
                  <label className="block text-xs font-bold text-[#333] mb-1">
                    Nama Kategori Lembaga
                  </label>
                  <input
                    type="text"
                    required
                    value={kategoriForm.nama}
                    onChange={(e) => setKategoriForm({ ...kategoriForm, nama: e.target.value })}
                    className="w-full rounded-none border border-[#d2d6de] px-2.5 py-1.5 text-xs focus:border-[#3c8dbc] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#333] mb-1">
                    Deskripsi
                  </label>
                  <textarea
                    rows={3}
                    value={kategoriForm.deskripsi}
                    onChange={(e) =>
                      setKategoriForm({ ...kategoriForm, deskripsi: e.target.value })
                    }
                    className="w-full rounded-none border border-[#d2d6de] px-2.5 py-1.5 text-xs focus:border-[#3c8dbc] focus:outline-none"
                  />
                </div>
                <div className="flex items-center justify-between border-t border-[#f4f4f4] pt-3">
                  <button
                    type="button"
                    onClick={() => setKategoriModalOpen(false)}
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
    );
  }

  // =========================================================================
  // VIEW 3: RINCIAN & ANGGOTA LEMBAGA
  // =========================================================================
  if (viewMode === 'anggota' && selectedLembaga) {
    return (
      <section className="rounded-sm border border-[#d2d6de] border-t-[3px] border-t-[#3c8dbc] bg-white shadow-xs p-4 space-y-4">
        {alerts}

        <div className="flex flex-wrap items-center gap-1.5 border-b border-[#f4f4f4] pb-3">
          <button
            type="button"
            onClick={() => {
              setViewMode('list');
              setSelectedLembagaId(null);
            }}
            className="inline-flex items-center gap-1.5 rounded-[2px] bg-[#00c0ef] px-3 py-1.5 text-[12px] font-medium text-white hover:bg-[#00a7d0]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Kembali Ke Daftar Lembaga</span>
          </button>
          <button
            type="button"
            onClick={openAddAnggota}
            className="inline-flex items-center gap-1.5 rounded-[2px] bg-[#00a65a] px-3 py-1.5 text-[12px] font-medium text-white hover:bg-[#008d4c]"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Tambah Anggota</span>
          </button>
          <button
            type="button"
            onClick={handlePrintAnggota}
            className="inline-flex items-center gap-1.5 rounded-[2px] bg-[#605ca8] px-3 py-1.5 text-[12px] font-medium text-white hover:bg-[#555299]"
          >
            <Printer className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Cetak</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadAnggotaCsv}
            className="inline-flex items-center gap-1.5 rounded-[2px] bg-[#0073b7] px-3 py-1.5 text-[12px] font-medium text-white hover:bg-[#005a8f]"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Unduh</span>
          </button>
        </div>

        {/* Rincian Lembaga Header Table */}
        <div>
          <h3 className="text-[13px] font-bold text-[#333] mb-2">Rincian Lembaga</h3>
          <table className="w-full border-collapse border border-[#d2d6de] text-[12.5px]">
            <tbody>
              <tr className="bg-[#f9fafc]">
                <th className="w-[200px] border border-[#d2d6de] px-3 py-1.5 text-left font-medium">
                  Kode Lembaga
                </th>
                <td className="border border-[#d2d6de] px-3 py-1.5 font-mono">
                  {selectedLembaga.kode}
                </td>
              </tr>
              <tr>
                <th className="border border-[#d2d6de] px-3 py-1.5 text-left font-medium">
                  Nama Lembaga
                </th>
                <td className="border border-[#d2d6de] px-3 py-1.5 font-semibold">
                  {selectedLembaga.nama}
                </td>
              </tr>
              <tr className="bg-[#f9fafc]">
                <th className="border border-[#d2d6de] px-3 py-1.5 text-left font-medium">
                  Kategori Lembaga
                </th>
                <td className="border border-[#d2d6de] px-3 py-1.5">
                  {getKategoriName(selectedLembaga.kategoriId)}
                </td>
              </tr>
              <tr>
                <th className="border border-[#d2d6de] px-3 py-1.5 text-left font-medium">
                  Ketua Lembaga
                </th>
                <td className="border border-[#d2d6de] px-3 py-1.5">
                  {selectedLembaga.ketua || '-'}
                  {selectedLembaga.nikKetua ? ` (NIK: ${selectedLembaga.nikKetua})` : ''}
                </td>
              </tr>
              <tr className="bg-[#f9fafc]">
                <th className="border border-[#d2d6de] px-3 py-1.5 text-left font-medium">
                  Jumlah Anggota
                </th>
                <td className="border border-[#d2d6de] px-3 py-1.5 font-mono font-bold">
                  {selectedLembaga.anggota.length} orang
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* Tabel Daftar Anggota */}
        <div className="overflow-x-auto">
          <table className="w-full border-collapse border border-[#d2d6de] text-[12.5px]">
            <thead>
              <tr className="bg-[#d2d6de]/80 text-[#333] uppercase text-[11px] font-bold">
                <th className="w-10 border border-[#c5cad3] px-2 py-2.5 text-center">NO</th>
                <th className="w-[82px] border border-[#c5cad3] px-2 py-2.5 text-center">AKSI</th>
                <th className="min-w-[140px] border border-[#c5cad3] px-2.5 py-2.5 text-left">
                  NIK
                </th>
                <th className="min-w-[180px] border border-[#c5cad3] px-2.5 py-2.5 text-left">
                  NAMA
                </th>
                <th className="min-w-[120px] border border-[#c5cad3] px-2.5 py-2.5 text-left">
                  JABATAN
                </th>
                <th className="min-w-[130px] border border-[#c5cad3] px-2.5 py-2.5 text-left">
                  NO. SK
                </th>
                <th className="min-w-[110px] border border-[#c5cad3] px-2.5 py-2.5 text-left">
                  TGL. SK
                </th>
                <th className="min-w-[100px] border border-[#c5cad3] px-2.5 py-2.5 text-left">
                  JENIS KELAMIN
                </th>
                <th className="min-w-[140px] border border-[#c5cad3] px-2.5 py-2.5 text-left">
                  KETERANGAN
                </th>
              </tr>
            </thead>
            <tbody>
              {selectedLembaga.anggota.length === 0 ? (
                <tr>
                  <td
                    colSpan={9}
                    className="border border-[#d2d6de] px-3 py-6 text-center text-[#777]"
                  >
                    Belum ada anggota terdaftar pada lembaga ini.
                  </td>
                </tr>
              ) : (
                selectedLembaga.anggota.map((ang, i) => (
                  <tr key={ang.id} className="bg-white hover:bg-[#f9fafc]">
                    <td className="border border-[#d2d6de] px-2 py-2 text-center font-mono text-[12px] tabular-nums">
                      {i + 1}
                    </td>
                    <td className="border border-[#d2d6de] px-2 py-2 text-center">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditAnggota(ang)}
                          title="Ubah Anggota"
                          className="inline-flex h-[26px] w-[26px] items-center justify-center rounded-[2px] bg-[#f39c12] text-white hover:bg-[#e08e0b]"
                        >
                          <Pencil className="h-3 w-3" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteAnggota(ang)}
                          title="Hapus Anggota"
                          className="inline-flex h-[26px] w-[26px] items-center justify-center rounded-[2px] bg-[#dd4b39] text-white hover:bg-[#c23321]"
                        >
                          <Trash2 className="h-3 w-3" aria-hidden="true" />
                        </button>
                      </div>
                    </td>
                    <td className="border border-[#d2d6de] px-2.5 py-2 font-mono text-[12px] tabular-nums">
                      {ang.nik || '-'}
                    </td>
                    <td className="border border-[#d2d6de] px-2.5 py-2 font-medium text-[#333]">
                      {ang.nama}
                    </td>
                    <td className="border border-[#d2d6de] px-2.5 py-2">{ang.jabatan}</td>
                    <td className="border border-[#d2d6de] px-2.5 py-2 font-mono text-[12px]">
                      {ang.noSk || '-'}
                    </td>
                    <td className="border border-[#d2d6de] px-2.5 py-2 font-mono text-[12px]">
                      {ang.tanggalSk || '-'}
                    </td>
                    <td className="border border-[#d2d6de] px-2.5 py-2">{ang.jenisKelamin}</td>
                    <td className="border border-[#d2d6de] px-2.5 py-2 text-[#555]">
                      {ang.keterangan || '-'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Anggota Modal */}
        {anggotaModalOpen && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4"
            role="dialog"
            aria-modal="true"
            onClick={() => setAnggotaModalOpen(false)}
          >
            <div
              className="w-full max-w-lg rounded-sm border border-[#d2d6de] bg-white shadow-xl overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between bg-[#605ca8] px-4 py-3 text-white">
                <h3 className="text-sm font-bold">
                  {editingAnggotaId ? 'Ubah Anggota Lembaga' : 'Tambah Anggota Lembaga'}
                </h3>
                <button
                  type="button"
                  onClick={() => setAnggotaModalOpen(false)}
                  className="rounded p-1 hover:bg-white/20"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <form onSubmit={handleSaveAnggota} className="p-4 space-y-3">
                <div className="rounded-sm border border-[#bee5eb] bg-[#f1f9fc] p-2.5 space-y-1.5">
                  <label className="block text-[11px] font-bold text-[#0c5460]">
                    Pilih dari Data Penduduk (Sinkronisasi NIK)
                  </label>
                  <input
                    type="text"
                    value={anggotaResidentSearch}
                    onChange={(e) => setAnggotaResidentSearch(e.target.value)}
                    placeholder="Cari nama, NIK, atau dusun..."
                    className="w-full rounded-none border border-[#d2d6de] bg-white px-2.5 py-1 text-xs focus:border-[#3c8dbc] focus:outline-none"
                  />
                  <select
                    defaultValue=""
                    onChange={(e) => {
                      const p = pendudukList.find((item) => item.id === e.target.value);
                      if (!p) return;
                      setAnggotaForm((prev) => ({
                        ...prev,
                        nik: p.nik,
                        nama: p.nama,
                        jenisKelamin: p.jk === 'P' ? 'Perempuan' : 'Laki-laki',
                      }));
                    }}
                    className="w-full rounded-none border border-[#d2d6de] bg-white px-2.5 py-1 text-xs focus:border-[#3c8dbc] focus:outline-none"
                  >
                    <option value="">
                      {pendudukList.length > 0
                        ? '-- Pilih warga dari Data Penduduk --'
                        : '-- Data Penduduk masih kosong --'}
                    </option>
                    {anggotaCandidates.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.nik} — {p.nama} ({p.dusun || 'Tanpa Dusun'})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-bold text-[#333] mb-1">NIK</label>
                    <input
                      type="text"
                      value={anggotaForm.nik}
                      onChange={(e) => setAnggotaForm({ ...anggotaForm, nik: e.target.value })}
                      placeholder="16 digit NIK"
                      className="w-full rounded-none border border-[#d2d6de] px-2.5 py-1.5 font-mono text-xs tabular-nums focus:border-[#3c8dbc] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#333] mb-1">
                      Nama Anggota
                    </label>
                    <input
                      type="text"
                      required
                      value={anggotaForm.nama}
                      onChange={(e) => setAnggotaForm({ ...anggotaForm, nama: e.target.value })}
                      className="w-full rounded-none border border-[#d2d6de] px-2.5 py-1.5 text-xs focus:border-[#3c8dbc] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#333] mb-1">Jabatan</label>
                    <select
                      value={anggotaForm.jabatan}
                      onChange={(e) =>
                        setAnggotaForm({ ...anggotaForm, jabatan: e.target.value })
                      }
                      className="w-full rounded-none border border-[#d2d6de] bg-white px-2.5 py-1.5 text-xs focus:border-[#3c8dbc] focus:outline-none"
                    >
                      <option value="Ketua">Ketua</option>
                      <option value="Wakil Ketua">Wakil Ketua</option>
                      <option value="Sekretaris">Sekretaris</option>
                      <option value="Bendahara">Bendahara</option>
                      <option value="Anggota">Anggota</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#333] mb-1">
                      Jenis Kelamin
                    </label>
                    <select
                      value={anggotaForm.jenisKelamin}
                      onChange={(e) =>
                        setAnggotaForm({
                          ...anggotaForm,
                          jenisKelamin: e.target.value as 'Laki-laki' | 'Perempuan',
                        })
                      }
                      className="w-full rounded-none border border-[#d2d6de] bg-white px-2.5 py-1.5 text-xs focus:border-[#3c8dbc] focus:outline-none"
                    >
                      <option value="Laki-laki">Laki-laki</option>
                      <option value="Perempuan">Perempuan</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#333] mb-1">No. SK</label>
                    <input
                      type="text"
                      value={anggotaForm.noSk}
                      onChange={(e) => setAnggotaForm({ ...anggotaForm, noSk: e.target.value })}
                      className="w-full rounded-none border border-[#d2d6de] px-2.5 py-1.5 font-mono text-xs focus:border-[#3c8dbc] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#333] mb-1">
                      Tanggal SK
                    </label>
                    <input
                      type="date"
                      value={anggotaForm.tanggalSk}
                      onChange={(e) =>
                        setAnggotaForm({ ...anggotaForm, tanggalSk: e.target.value })
                      }
                      className="w-full rounded-none border border-[#d2d6de] px-2.5 py-1.5 text-xs focus:border-[#3c8dbc] focus:outline-none"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#333] mb-1">Keterangan</label>
                  <input
                    type="text"
                    value={anggotaForm.keterangan}
                    onChange={(e) =>
                      setAnggotaForm({ ...anggotaForm, keterangan: e.target.value })
                    }
                    className="w-full rounded-none border border-[#d2d6de] px-2.5 py-1.5 text-xs focus:border-[#3c8dbc] focus:outline-none"
                  />
                </div>
                <div className="flex items-center justify-between border-t border-[#f4f4f4] pt-3">
                  <button
                    type="button"
                    onClick={() => setAnggotaModalOpen(false)}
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
    );
  }

  // =========================================================================
  // VIEW 1: PENGELOLAAN LEMBAGA DESA (demosid.opendesa.id/lembaga)
  // =========================================================================
  const showingFrom = filteredLembaga.length === 0 ? 0 : startIdx + 1;
  const showingTo = Math.min(startIdx + perPage, filteredLembaga.length);

  const lembagaAktifCount = lembagaList.filter((l) => l.status === 'Aktif').length;
  const totalAnggotaLembaga = lembagaList.reduce((sum, l) => sum + (l.anggota?.length ?? 0), 0);

  return (
    <div className="space-y-3">
      <ModuleSummaryCards
        items={[
          {
            label: 'Total Lembaga Desa',
            value: lembagaList.length,
            subtitle: `${filteredLembaga.length} ditampilkan sesuai filter`,
            accent: 'green',
          },
          {
            label: 'Lembaga Aktif',
            value: lembagaAktifCount,
            subtitle: `dari ${lembagaList.length} lembaga terdaftar`,
            accent: 'blue',
            highlight: true,
          },
          {
            label: 'Kategori Lembaga',
            value: kategoriList.length,
            subtitle: 'kelompok kelembagaan',
            accent: 'purple',
          },
          {
            label: 'Total Pengurus/Anggota',
            value: totalAnggotaLembaga,
            subtitle: 'anggota tercatat aktif',
            accent: 'amber',
          },
        ]}
      />
      <div className="space-y-3">
        {/* Top Sub-Navbar: Kategori Lembaga (Light sticky sub-navbar matching Pemerintah Desa) */}
        <nav
          className="sticky top-[56px] z-[40] flex items-center overflow-hidden rounded-t-lg border border-[#CBD5E1] bg-[#E8F1F8] shadow-[0_2px_6px_rgba(15,23,42,0.06)]"
          aria-label="Kategori Lembaga Desa"
        >
          <button
            type="button"
            onClick={() => slideCategories('left')}
            aria-label="Geser kategori lembaga ke kiri"
            className="inline-flex h-[42px] w-8 shrink-0 items-center justify-center border-r border-[#CBD5E1] text-[#334155] hover:bg-white/70 hover:text-[#0077B6] transition-colors"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>

          <div
            ref={navScrollRef}
            className="flex flex-1 items-center overflow-x-auto no-scrollbar scroll-smooth"
            role="tablist"
            aria-label="Pilih Kategori Lembaga"
          >
            <button
              type="button"
              role="tab"
              aria-selected={filterKategori === 'all'}
              onClick={() => {
                setFilterKategori('all');
                setPage(1);
              }}
              className={`inline-flex h-[42px] shrink-0 items-center gap-2 whitespace-nowrap px-4 text-[12.5px] border-r border-[#CBD5E1]/80 transition-colors ${
                filterKategori === 'all'
                  ? 'bg-white text-[#0077B6] font-bold border-b-2 border-b-[#0077B6] -mb-px shadow-[0_1px_0_#fff]'
                  : 'font-medium text-[#334155] hover:bg-white/65 hover:text-[#0F172A]'
              }`}
            >
              <span>Semua Kategori</span>
              <span
                className={`rounded-sm px-1.5 py-0.5 font-mono text-[10.5px] tabular-nums leading-none ${
                  filterKategori === 'all'
                    ? 'bg-[#E0F2FE] text-[#0369A1]'
                    : 'border border-[#CBD5E1] bg-white/90 text-[#475569]'
                }`}
              >
                {lembagaList.length}
              </span>
            </button>
            {kategoriList.map((kat) => {
              const count = lembagaList.filter((l) => l.kategoriId === kat.id).length;
              const active = filterKategori === kat.id;
              return (
                <button
                  key={kat.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    setFilterKategori(kat.id);
                    setPage(1);
                  }}
                  className={`inline-flex h-[42px] shrink-0 items-center gap-2 whitespace-nowrap px-4 text-[12.5px] border-r border-[#CBD5E1]/80 transition-colors ${
                    active
                      ? 'bg-white text-[#0077B6] font-bold border-b-2 border-b-[#0077B6] -mb-px shadow-[0_1px_0_#fff]'
                      : 'font-medium text-[#334155] hover:bg-white/65 hover:text-[#0F172A]'
                  }`}
                >
                  <span>{kat.nama}</span>
                  <span
                    className={`rounded-sm px-1.5 py-0.5 font-mono text-[10.5px] tabular-nums leading-none ${
                      active
                        ? 'bg-[#E0F2FE] text-[#0369A1]'
                        : 'border border-[#CBD5E1] bg-white/90 text-[#475569]'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => slideCategories('right')}
            aria-label="Geser kategori lembaga ke kanan"
            className="inline-flex h-[42px] w-8 shrink-0 items-center justify-center border-l border-[#CBD5E1] text-[#334155] hover:bg-white/70 hover:text-[#0077B6] transition-colors"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </nav>

        {/* Full-Width Main Card: Daftar Lembaga Desa */}
        <section className="min-w-0 rounded-sm border border-[#d2d6de] border-t-[3px] border-t-[#3c8dbc] bg-white shadow-xs">
        <div className="p-4 pb-0">{alerts}</div>

        {/* Action Toolbar */}
        <div className="flex flex-wrap items-center gap-1.5 border-b border-[#f4f4f4] px-4 pb-3 pt-1">
          <button
            type="button"
            onClick={openAddLembaga}
            className="inline-flex items-center gap-1.5 rounded-[2px] bg-[#00a65a] px-3 py-1.5 text-[12px] font-medium text-white hover:bg-[#008d4c] transition-colors"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Tambah</span>
          </button>

          <button
            type="button"
            disabled={selectedIds.length === 0}
            onClick={handleBulkDelete}
            className="inline-flex items-center gap-1.5 rounded-[2px] bg-[#dd4b39] px-3 py-1.5 text-[12px] font-medium text-white hover:bg-[#c23321] disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Hapus</span>
          </button>

          <button
            type="button"
            onClick={handlePrintLembaga}
            className="inline-flex items-center gap-1.5 rounded-[2px] bg-[#605ca8] px-3 py-1.5 text-[12px] font-medium text-white hover:bg-[#555299] transition-colors"
          >
            <Printer className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Cetak</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadCsv}
            className="inline-flex items-center gap-1.5 rounded-[2px] bg-[#0073b7] px-3 py-1.5 text-[12px] font-medium text-white hover:bg-[#005a8f] transition-colors"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Unduh</span>
          </button>

          <button
            type="button"
            onClick={() => setViewMode('kategori')}
            className="inline-flex items-center gap-1.5 rounded-[2px] bg-[#00c0ef] px-3 py-1.5 text-[12px] font-medium text-white hover:bg-[#00a7d0] transition-colors"
          >
            <List className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Kategori Lembaga</span>
          </button>

          <button
            type="button"
            onClick={handleResetFilters}
            className="inline-flex items-center gap-1.5 rounded-[2px] bg-[#777] px-3 py-1.5 text-[12px] font-medium text-white hover:bg-[#666] transition-colors"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Bersihkan</span>
          </button>
        </div>

        {/* Filter Status & Kategori */}
        <div className="flex flex-wrap items-center gap-2 border-b border-[#f4f4f4] px-4 py-2.5 text-[12px]">
          <select
            value={filterStatus}
            onChange={(e) => {
              setFilterStatus(e.target.value);
              setPage(1);
            }}
            aria-label="Filter Status"
            className="rounded-none border border-[#d2d6de] bg-white px-2.5 py-1 text-[12px] text-[#333] focus:border-[#3c8dbc] focus:outline-none"
          >
            <option value="all">Semua Status</option>
            <option value="Aktif">Aktif</option>
            <option value="Tidak Aktif">Tidak Aktif</option>
          </select>

          <select
            value={filterKategori}
            onChange={(e) => {
              setFilterKategori(e.target.value);
              setPage(1);
            }}
            aria-label="Filter Kategori Lembaga"
            className="rounded-none border border-[#d2d6de] bg-white px-2.5 py-1 text-[12px] text-[#333] focus:border-[#3c8dbc] focus:outline-none"
          >
            <option value="all">Semua Kategori</option>
            {kategoriList.map((kat) => (
              <option key={kat.id} value={kat.id}>
                {kat.nama}
              </option>
            ))}
          </select>
        </div>

        {/* DataTables Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 pt-3 pb-2.5 text-[12.5px] text-[#333]">
          <div className="flex items-center gap-1.5">
            <span>Tampilkan</span>
            <select
              value={perPage}
              onChange={(e) => {
                setPerPage(Number(e.target.value));
                setPage(1);
              }}
              className="rounded-none border border-[#d2d6de] bg-white px-2 py-1 text-[12px] focus:border-[#3c8dbc] focus:outline-none"
            >
              <option value={10}>10</option>
              <option value={25}>25</option>
              <option value={50}>50</option>
            </select>
            <span>entri</span>
          </div>

          <div className="flex items-center gap-1.5">
            <label htmlFor="lembaga-search">Cari:</label>
            <input
              id="lembaga-search"
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="kata kunci pencarian"
              className="w-[180px] sm:w-[210px] rounded-none border border-[#d2d6de] bg-white px-2.5 py-1 text-[12px] text-[#333] placeholder:text-[#999] focus:border-[#3c8dbc] focus:outline-none"
            />
          </div>
        </div>

        {/* Data Table */}
        <div className="px-4 overflow-x-auto">
          <table className="w-full border-collapse border border-[#d2d6de] text-[12.5px]">
            <thead>
              <tr className="bg-[#d2d6de]/80 text-[#333] uppercase text-[11px] font-bold">
                <th className="w-9 border border-[#c5cad3] px-2 py-2.5 text-center">
                  <input
                    type="checkbox"
                    checked={allVisibleSelected}
                    onChange={toggleSelectAll}
                    aria-label="Pilih semua lembaga"
                  />
                </th>
                <th className="w-10 border border-[#c5cad3] px-2 py-2.5 text-center">NO</th>
                <th className="w-[106px] border border-[#c5cad3] px-2 py-2.5 text-center">
                  AKSI
                </th>
                <th className="w-[105px] border border-[#c5cad3] px-2.5 py-2.5 text-left">
                  KODE LEMBAGA
                </th>
                <th className="min-w-[180px] border border-[#c5cad3] px-2.5 py-2.5 text-left">
                  NAMA LEMBAGA
                </th>
                <th className="min-w-[140px] border border-[#c5cad3] px-2.5 py-2.5 text-left">
                  KETUA
                </th>
                <th className="min-w-[150px] border border-[#c5cad3] px-2.5 py-2.5 text-left">
                  KATEGORI LEMBAGA
                </th>
                <th className="w-[100px] border border-[#c5cad3] px-2 py-2.5 text-center">
                  JUMLAH ANGGOTA
                </th>
                <th className="w-[90px] border border-[#c5cad3] px-2 py-2.5 text-center">
                  STATUS
                </th>
              </tr>
            </thead>
            <tbody>
              {pagedLembaga.length === 0 ? (
                <tr>
                  <td
                    colSpan={9}
                    className="border border-[#d2d6de] px-3 py-6 text-center text-[#777]"
                  >
                    Tidak ada data lembaga desa yang sesuai.
                  </td>
                </tr>
              ) : (
                pagedLembaga.map((item, idx) => (
                  <tr key={item.id} className="bg-white hover:bg-[#f9fafc]">
                    <td className="border border-[#d2d6de] px-2 py-2 text-center">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(item.id)}
                        onChange={() => toggleSelectRow(item.id)}
                        aria-label={`Pilih ${item.nama}`}
                      />
                    </td>
                    <td className="border border-[#d2d6de] px-2 py-2 text-center font-mono text-[12px] tabular-nums">
                      {startIdx + idx + 1}
                    </td>
                    <td className="border border-[#d2d6de] px-2 py-2 text-center">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedLembagaId(item.id);
                            setViewMode('anggota');
                          }}
                          title="Rincian & Anggota Lembaga"
                          aria-label={`Rincian ${item.nama}`}
                          className="inline-flex h-[26px] w-[26px] items-center justify-center rounded-[2px] bg-[#605ca8] text-white hover:bg-[#555299]"
                        >
                          <Users className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditLembaga(item)}
                          title="Ubah Data Lembaga"
                          aria-label={`Ubah ${item.nama}`}
                          className="inline-flex h-[26px] w-[26px] items-center justify-center rounded-[2px] bg-[#f39c12] text-white hover:bg-[#e08e0b]"
                        >
                          <Pencil className="h-3 w-3" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteLembaga(item)}
                          title={
                            item.anggota.length > 0
                              ? 'Tidak dapat dihapus selama masih memiliki anggota'
                              : 'Hapus Lembaga'
                          }
                          aria-label={`Hapus ${item.nama}`}
                          className={`inline-flex h-[26px] w-[26px] items-center justify-center rounded-[2px] text-white ${
                            item.anggota.length > 0
                              ? 'bg-[#dd4b39]/40 cursor-not-allowed'
                              : 'bg-[#dd4b39] hover:bg-[#c23321]'
                          }`}
                        >
                          <Trash2 className="h-3 w-3" aria-hidden="true" />
                        </button>
                      </div>
                    </td>
                    <td className="border border-[#d2d6de] px-2.5 py-2 font-mono text-[12px] font-medium text-[#333]">
                      {item.kode}
                    </td>
                    <td className="border border-[#d2d6de] px-2.5 py-2 text-[#333] font-medium">
                      {item.nama}
                    </td>
                    <td className="border border-[#d2d6de] px-2.5 py-2 text-[#333]">
                      {(() => {
                        const linked = findKetuaResident(item);
                        return (
                          <div>
                            <div>{linked ? linked.nama : item.ketua || '-'}</div>
                            {linked ? (
                              <div className="mt-0.5 font-mono text-[10px] text-[#008d4c]">
                                NIK {linked.nik} · Terhubung Penduduk
                              </div>
                            ) : item.ketua ? (
                              <div className="mt-0.5 text-[10px] text-[#b45309]">
                                Belum terhubung Data Penduduk
                              </div>
                            ) : null}
                          </div>
                        );
                      })()}
                    </td>
                    <td className="border border-[#d2d6de] px-2.5 py-2 text-[#555]">
                      {getKategoriName(item.kategoriId)}
                    </td>
                    <td className="border border-[#d2d6de] px-2 py-2 text-center font-mono text-[12px] tabular-nums">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedLembagaId(item.id);
                          setViewMode('anggota');
                        }}
                        className="font-semibold text-[#3c8dbc] hover:underline"
                      >
                        {item.anggota.length}
                      </button>
                    </td>
                    <td className="border border-[#d2d6de] px-2 py-2 text-center text-[11.5px] font-medium">
                      <span
                        className={
                          item.status === 'Aktif' ? 'text-[#008d4c]' : 'text-[#c23321]'
                        }
                      >
                        {item.status}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-[12px] text-[#333]">
          <span>
            Menampilkan {showingFrom} sampai {showingTo} dari {filteredLembaga.length} entri
          </span>
          <div className="inline-flex items-center border border-[#d2d6de] rounded-[2px] overflow-hidden">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="border-r border-[#d2d6de] bg-white px-2.5 py-1.5 text-[#555] hover:bg-[#f4f4f4] disabled:opacity-50"
            >
              Sebelumnya
            </button>
            {Array.from({ length: totalPages }, (_, i) => i + 1).map((pNum) => (
              <button
                key={pNum}
                type="button"
                onClick={() => setPage(pNum)}
                className={`border-r border-[#d2d6de] px-2.5 py-1.5 font-medium ${
                  pNum === safePage
                    ? 'bg-[#337ab7] text-white'
                    : 'bg-white text-[#337ab7] hover:bg-[#f4f4f4]'
                }`}
              >
                {pNum}
              </button>
            ))}
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="bg-white px-2.5 py-1.5 text-[#555] hover:bg-[#f4f4f4] disabled:opacity-50"
            >
              Selanjutnya
            </button>
          </div>
        </div>
      </section>

      {/* Modal: Tambah / Ubah Lembaga */}
      {lembagaModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setLembagaModalOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-sm border border-[#d2d6de] bg-white shadow-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between bg-[#605ca8] px-4 py-3 text-white">
              <h3 className="text-sm font-bold">
                {editingLembagaId ? 'Ubah Data Lembaga Desa' : 'Tambah Lembaga Desa'}
              </h3>
              <button
                type="button"
                onClick={() => setLembagaModalOpen(false)}
                className="rounded p-1 hover:bg-white/20"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSaveLembaga} className="p-4 space-y-3">
              {lembagaFormError && (
                <div className="rounded-sm border border-[#ebccd1] bg-[#f2dede] px-3 py-2 text-xs text-[#a94442]">
                  {lembagaFormError}
                </div>
              )}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-bold text-[#333] mb-1">
                    Kode Lembaga
                  </label>
                  <input
                    type="text"
                    required
                    value={lembagaForm.kode}
                    onChange={(e) => setLembagaForm({ ...lembagaForm, kode: e.target.value })}
                    placeholder="Contoh: PKK"
                    className="w-full rounded-none border border-[#d2d6de] px-2.5 py-1.5 font-mono text-xs uppercase focus:border-[#3c8dbc] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#333] mb-1">Status</label>
                  <select
                    value={lembagaForm.status}
                    onChange={(e) =>
                      setLembagaForm({
                        ...lembagaForm,
                        status: e.target.value as 'Aktif' | 'Tidak Aktif',
                      })
                    }
                    className="w-full rounded-none border border-[#d2d6de] bg-white px-2.5 py-1.5 text-xs focus:border-[#3c8dbc] focus:outline-none"
                  >
                    <option value="Aktif">Aktif</option>
                    <option value="Tidak Aktif">Tidak Aktif</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-[#333] mb-1">
                    Nama Lembaga
                  </label>
                  <input
                    type="text"
                    required
                    value={lembagaForm.nama}
                    onChange={(e) => setLembagaForm({ ...lembagaForm, nama: e.target.value })}
                    placeholder="Nama lengkap lembaga"
                    className="w-full rounded-none border border-[#d2d6de] px-2.5 py-1.5 text-xs focus:border-[#3c8dbc] focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-[#333] mb-1">
                    Kategori Lembaga
                  </label>
                  <select
                    value={lembagaForm.kategoriId}
                    onChange={(e) =>
                      setLembagaForm({ ...lembagaForm, kategoriId: e.target.value })
                    }
                    className="w-full rounded-none border border-[#d2d6de] bg-white px-2.5 py-1.5 text-xs focus:border-[#3c8dbc] focus:outline-none"
                  >
                    {kategoriList.map((kat) => (
                      <option key={kat.id} value={kat.id}>
                        {kat.nama}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-2 rounded-sm border border-[#bee5eb] bg-[#f1f9fc] p-2.5 space-y-1.5">
                  <label className="block text-xs font-bold text-[#0c5460]">
                    Pilih Ketua Lembaga dari Data Penduduk *
                  </label>
                  <input
                    type="text"
                    value={ketuaSearch}
                    onChange={(e) => setKetuaSearch(e.target.value)}
                    placeholder="Cari nama, NIK, atau dusun warga..."
                    className="w-full rounded-none border border-[#d2d6de] bg-white px-2.5 py-1.5 text-xs focus:border-[#3c8dbc] focus:outline-none"
                  />
                  <select
                    value={lembagaForm.pendudukIdKetua}
                    onChange={(e) => {
                      const picked = pendudukList.find((p) => p.id === e.target.value);
                      setLembagaFormError('');
                      if (!picked) {
                        setLembagaForm((prev) => ({
                          ...prev,
                          pendudukIdKetua: '',
                          ketua: '',
                          nikKetua: '',
                        }));
                        return;
                      }
                      setLembagaForm((prev) => ({
                        ...prev,
                        pendudukIdKetua: picked.id,
                        ketua: picked.nama,
                        nikKetua: picked.nik,
                      }));
                    }}
                    className="w-full rounded-none border border-[#d2d6de] bg-white px-2.5 py-1.5 text-xs focus:border-[#3c8dbc] focus:outline-none"
                  >
                    <option value="">
                      {pendudukList.length > 0
                        ? '-- Pilih warga desa sebagai Ketua Lembaga --'
                        : '-- Data Penduduk masih kosong (tambahkan dulu di Kependudukan > Penduduk) --'}
                    </option>
                    {ketuaCandidates.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.nik} — {p.nama} ({p.dusun || 'Tanpa Dusun'})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#333] mb-1">
                    Nama Ketua Lembaga
                  </label>
                  <input
                    type="text"
                    readOnly
                    value={lembagaForm.ketua}
                    placeholder="Otomatis terisi dari Penduduk"
                    className="w-full rounded-none border border-[#d2d6de] bg-[#f4f7f9] px-2.5 py-1.5 text-xs text-[#334155]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#333] mb-1">NIK Ketua</label>
                  <input
                    type="text"
                    readOnly
                    value={lembagaForm.nikKetua}
                    placeholder="Otomatis terisi dari Penduduk"
                    className="w-full rounded-none border border-[#d2d6de] bg-[#f4f7f9] px-2.5 py-1.5 font-mono text-xs tabular-nums text-[#334155]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-[#333] mb-1">
                    Deskripsi / Keterangan
                  </label>
                  <textarea
                    rows={2}
                    value={lembagaForm.keterangan}
                    onChange={(e) =>
                      setLembagaForm({ ...lembagaForm, keterangan: e.target.value })
                    }
                    className="w-full rounded-none border border-[#d2d6de] px-2.5 py-1.5 text-xs focus:border-[#3c8dbc] focus:outline-none"
                  />
                </div>
              </div>
              <div className="flex items-center justify-between border-t border-[#f4f4f4] pt-3">
                <button
                  type="button"
                  onClick={() => setLembagaModalOpen(false)}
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
      </div>
    </div>
  );
}
