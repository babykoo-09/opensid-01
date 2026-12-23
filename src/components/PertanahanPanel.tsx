import { type FormEvent, useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronDown,
  Download,
  Eye,
  Pencil,
  Plus,
  Printer,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { recordSidebarUpdate } from '../utils/sidebarNotifications';
import { usePortal } from '../context/PortalContext';
import { ModuleSummaryCards } from './ModuleSummaryCards';
import { downloadExcelTemplate, printReportTemplate } from '../utils/exportTemplate';

const STORAGE_PERSIL_KEY = 'opensid_pertanahan_persil_v1';
const STORAGE_CDESA_KEY = 'opensid_pertanahan_cdesa_v1';

export interface CDesaItem {
  id: string;
  noC: string;
  namaDiCdesa?: string;
  namaPemilik: string;
  nik: string;
  jenisPemilik: 'Warga Desa' | 'Luar Desa' | 'Kas Desa';
  alamat: string;
  status: 'Aktif' | 'Tidak Aktif';
}

export interface PersilItem {
  id: string;
  noPersil: string;
  noUrutBidang?: string;
  kelasTanah: string;
  jenisTanah: 'Basah (Sawah)' | 'Kering (Darat)';
  tipeLokasi?: 'Dalam Desa' | 'Luar Desa';
  luas: number;
  lokasi: string;
  cdesaId: string;
  keterangan: string;
  jmlMutasi?: number;
  status: 'Aktif' | 'Tidak Aktif';
}

const SEED_CDESA: CDesaItem[] = [
  {
    id: 'cd-1',
    noC: '104',
    namaPemilik: 'Slamet Riyadi',
    nik: '3213051203810002',
    jenisPemilik: 'Warga Desa',
    alamat: 'Dusun Sawah Kidul RT 01 / RW 02',
    status: 'Aktif',
  },
  {
    id: 'cd-2',
    noC: '112',
    namaPemilik: 'Budi Santoso',
    nik: '3213051504850001',
    jenisPemilik: 'Warga Desa',
    alamat: 'Dusun Krajan RT 02 / RW 01',
    status: 'Aktif',
  },
  {
    id: 'cd-3',
    noC: '001',
    namaPemilik: 'Kas Desa Pringkasap',
    nik: '-',
    jenisPemilik: 'Kas Desa',
    alamat: 'Blok Balai Desa',
    status: 'Aktif',
  },
];

const SEED_PERSIL: PersilItem[] = [
  {
    id: 'ps-1',
    noPersil: '012 / S.I',
    kelasTanah: 'S.I',
    jenisTanah: 'Basah (Sawah)',
    luas: 2450,
    lokasi: 'Blok Sawah Kidul',
    cdesaId: 'cd-1',
    keterangan: 'Sawah irigasi teknis',
    status: 'Aktif',
  },
  {
    id: 'ps-2',
    noPersil: '019 / S.II',
    kelasTanah: 'S.II',
    jenisTanah: 'Basah (Sawah)',
    luas: 1620,
    lokasi: 'Blok Sawah Wetan',
    cdesaId: 'cd-1',
    keterangan: 'Waris tahun 2019',
    status: 'Aktif',
  },
  {
    id: 'ps-3',
    noPersil: '045 / D.II',
    kelasTanah: 'D.II',
    jenisTanah: 'Kering (Darat)',
    luas: 420,
    lokasi: 'Dusun Krajan RT 02',
    cdesaId: 'cd-2',
    keterangan: 'Pekarangan rumah tinggal',
    status: 'Aktif',
  },
  {
    id: 'ps-4',
    noPersil: '001 / S.I',
    kelasTanah: 'S.I',
    jenisTanah: 'Basah (Sawah)',
    luas: 12000,
    lokasi: 'Blok Sawah Wetan',
    cdesaId: 'cd-3',
    keterangan: 'Tanah bengkok desa',
    status: 'Aktif',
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

interface PertanahanPanelProps {
  mode: 'persil' | 'cdesa';
  onNotify: (msg: string) => void;
  onNavigateMode?: (target: 'persil' | 'cdesa') => void;
}

export function PertanahanPanel({
  mode,
  onNotify,
  onNavigateMode,
}: PertanahanPanelProps) {
  const [cdesaList, setCdesaList] = useState<CDesaItem[]>(() =>
    readJson(STORAGE_CDESA_KEY, SEED_CDESA)
  );
  const { state } = usePortal();
  const [persilList, setPersilList] = useState<PersilItem[]>(() =>
    readJson(STORAGE_PERSIL_KEY, SEED_PERSIL)
  );

  const [search, setSearch] = useState('');
  const [jenisTanahFilter, setJenisTanahFilter] = useState<string>('');
  const [kelasTanahFilter, setKelasTanahFilter] = useState<string>('');
  const [tipeLokasiFilter, setTipeLokasiFilter] = useState<string>('');
  const [cdesaFilter, setCdesaFilter] = useState<string>('semua');
  const [persilPageSize, setPersilPageSize] = useState<number>(10);
  const [persilPage, setPersilPage] = useState<number>(1);
  const [mutasiSortDir, setMutasiSortDir] = useState<'none' | 'asc' | 'desc'>('none');
  const [exportMenuOpen, setExportMenuOpen] = useState(false);

  const [cdesaPageSize, setCdesaPageSize] = useState<number>(10);
  const [cdesaPage, setCdesaPage] = useState<number>(1);
  const [cdesaSortDir, setCdesaSortDir] = useState<'none' | 'asc' | 'desc'>('none');
  const [selectedCdesaIds, setSelectedCdesaIds] = useState<string[]>([]);
  const [cdesaExportMenuOpen, setCdesaExportMenuOpen] = useState(false);

  // Modals
  const [persilModalOpen, setPersilModalOpen] = useState(false);
  const [editingPersil, setEditingPersil] = useState<PersilItem | null>(null);
  const [persilForm, setPersilForm] = useState<Omit<PersilItem, 'id'>>({
    noPersil: '',
    noUrutBidang: '1',
    kelasTanah: 'S.I',
    jenisTanah: 'Basah (Sawah)',
    tipeLokasi: 'Dalam Desa',
    luas: 0,
    lokasi: '',
    cdesaId: '',
    keterangan: '',
    jmlMutasi: 0,
    status: 'Aktif',
  });

  const [cdesaModalOpen, setCdesaModalOpen] = useState(false);
  const [editingCdesa, setEditingCdesa] = useState<CDesaItem | null>(null);
  const [cdesaForm, setCdesaForm] = useState<Omit<CDesaItem, 'id'>>({
    noC: '',
    namaDiCdesa: '',
    namaPemilik: '',
    nik: '',
    jenisPemilik: 'Warga Desa',
    alamat: '',
    status: 'Aktif',
  });

  const [detailCdesa, setDetailCdesa] = useState<CDesaItem | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_CDESA_KEY, JSON.stringify(cdesaList));
    } catch {
      // Ignore quota errors
    }
  }, [cdesaList]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_PERSIL_KEY, JSON.stringify(persilList));
    } catch {
      // Ignore quota errors
    }
  }, [persilList]);

  const cdesaById = useMemo(
    () => Object.fromEntries(cdesaList.map((c) => [c.id, c])),
    [cdesaList]
  );

  const persilStatsByCdesa = useMemo(() => {
    const map: Record<string, { count: number; totalLuas: number }> = {};
    for (const p of persilList) {
      const cur = map[p.cdesaId] ?? { count: 0, totalLuas: 0 };
      map[p.cdesaId] = {
        count: cur.count + 1,
        totalLuas: cur.totalLuas + p.luas,
      };
    }
    return map;
  }, [persilList]);

  useEffect(() => {
    setPersilPage(1);
  }, [jenisTanahFilter, kelasTanahFilter, tipeLokasiFilter, cdesaFilter, search, persilPageSize]);

  const kelasTanahOptions = useMemo(() => {
    const defaults = ['S.I', 'S.II', 'S.III', 'D.I', 'D.II', 'D.III'];
    const set = new Set<string>(defaults);
    persilList.forEach((p) => {
      if (p.kelasTanah?.trim()) set.add(p.kelasTanah.trim());
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'id'));
  }, [persilList]);

  const filteredPersil = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = persilList.filter((p) => {
      if (jenisTanahFilter && p.jenisTanah !== jenisTanahFilter) return false;
      if (kelasTanahFilter && p.kelasTanah !== kelasTanahFilter) return false;
      if (tipeLokasiFilter && (p.tipeLokasi || 'Dalam Desa') !== tipeLokasiFilter) return false;
      if (cdesaFilter !== 'semua' && p.cdesaId !== cdesaFilter) return false;
      if (!q) return true;
      const owner = cdesaById[p.cdesaId];
      return (
        p.noPersil.toLowerCase().includes(q) ||
        (p.noUrutBidang ?? '').toLowerCase().includes(q) ||
        p.lokasi.toLowerCase().includes(q) ||
        p.kelasTanah.toLowerCase().includes(q) ||
        (owner?.namaPemilik ?? '').toLowerCase().includes(q) ||
        (owner?.noC ?? '').toLowerCase().includes(q)
      );
    });
    if (mutasiSortDir === 'none') return list;
    const mul = mutasiSortDir === 'asc' ? 1 : -1;
    return [...list].sort((a, b) => ((a.jmlMutasi ?? 0) - (b.jmlMutasi ?? 0)) * mul);
  }, [persilList, jenisTanahFilter, kelasTanahFilter, tipeLokasiFilter, cdesaFilter, search, cdesaById, mutasiSortDir]);

  const persilTotalPages = Math.max(1, Math.ceil(filteredPersil.length / persilPageSize));
  const safePersilPage = Math.min(persilPage, persilTotalPages);
  const paginatedPersil = useMemo(() => {
    const start = (safePersilPage - 1) * persilPageSize;
    return filteredPersil.slice(start, start + persilPageSize);
  }, [filteredPersil, safePersilPage, persilPageSize]);

  useEffect(() => {
    setCdesaPage(1);
    setSelectedCdesaIds([]);
  }, [search, cdesaPageSize]);

  const filteredCdesa = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = cdesaList.filter((c) => {
      if (!q) return true;
      return (
        c.noC.toLowerCase().includes(q) ||
        (c.namaDiCdesa ?? '').toLowerCase().includes(q) ||
        c.namaPemilik.toLowerCase().includes(q) ||
        c.nik.toLowerCase().includes(q) ||
        c.alamat.toLowerCase().includes(q)
      );
    });
    if (cdesaSortDir === 'none') return list;
    const mul = cdesaSortDir === 'asc' ? 1 : -1;
    return [...list].sort(
      (a, b) => a.noC.localeCompare(b.noC, 'id', { numeric: true }) * mul
    );
  }, [cdesaList, search, cdesaSortDir]);

  const cdesaTotalPages = Math.max(1, Math.ceil(filteredCdesa.length / cdesaPageSize));
  const safeCdesaPage = Math.min(cdesaPage, cdesaTotalPages);
  const paginatedCdesa = useMemo(() => {
    const start = (safeCdesaPage - 1) * cdesaPageSize;
    return filteredCdesa.slice(start, start + cdesaPageSize);
  }, [filteredCdesa, safeCdesaPage, cdesaPageSize]);

  const countBasah = persilList.filter((p) => p.jenisTanah === 'Basah (Sawah)').length;
  const countKering = persilList.filter((p) => p.jenisTanah === 'Kering (Darat)').length;

  const handlePrintCdesa = () => {
    const totalPersil = filteredCdesa.reduce(
      (sum, c) => sum + (persilStatsByCdesa[c.id]?.count ?? 0),
      0
    );
    printReportTemplate({
      title: 'Buku Daftar C-Desa',
      identity: state.identity,
      officials: state.officials,
      orientation: 'landscape',
      summaryCards: [
        { label: 'Total C-Desa', value: filteredCdesa.length },
        { label: 'Total Persil Tercatat', value: totalPersil },
      ],
      columns: [
        { label: 'No', align: 'center', width: '6%', mono: true },
        { label: 'No. CDesa', align: 'left', width: '14%', mono: true },
        { label: 'Nama di C-Desa', width: '24%' },
        { label: 'Nama Pemilik', width: '24%' },
        { label: 'NIK', width: '20%', mono: true },
        { label: 'Jumlah Persil', align: 'center', width: '12%', mono: true },
      ],
      rows: filteredCdesa.map((c, i) => {
        const st = persilStatsByCdesa[c.id] ?? { count: 0, totalLuas: 0 };
        return [i + 1, c.noC, c.namaDiCdesa || c.namaPemilik, c.namaPemilik, c.nik, st.count];
      }),
      footerRow: ['', 'TOTAL', `${filteredCdesa.length} buku C-Desa`, '', '', totalPersil],
    });
  };

  const handleExportCdesaCsv = () => {
    const totalPersil = filteredCdesa.reduce(
      (sum, c) => sum + (persilStatsByCdesa[c.id]?.count ?? 0),
      0
    );
    downloadExcelTemplate({
      filename: 'buku-c-desa',
      sheetName: 'Buku C-Desa',
      title: 'Buku Daftar C-Desa',
      identity: state.identity,
      headers: ['No', 'No. CDesa', 'Nama di C-Desa', 'Nama Pemilik', 'NIK', 'Jumlah Persil'],
      rows: filteredCdesa.map((c, i) => {
        const st = persilStatsByCdesa[c.id] ?? { count: 0, totalLuas: 0 };
        return [i + 1, c.noC, c.namaDiCdesa || c.namaPemilik, c.namaPemilik, c.nik, st.count];
      }),
      summaryRow: ['', 'TOTAL', `${filteredCdesa.length} buku C-Desa`, '', '', totalPersil],
    });
    onNotify('Berkas Excel (.xlsx) Buku C-Desa berhasil diunduh.');
  };

  const handlePrintPersil = () => {
    const totalLuas = filteredPersil.reduce((sum, p) => sum + p.luas, 0);
    printReportTemplate({
      title: 'Daftar Persil Tanah Desa',
      subtitle: `Tipe Tanah: ${jenisTanahFilter || 'Semua'} | Kelas: ${kelasTanahFilter || 'Semua'} | Tipe Lokasi: ${tipeLokasiFilter || 'Semua'}`,
      identity: state.identity,
      officials: state.officials,
      orientation: 'landscape',
      summaryCards: [
        { label: 'Jumlah Persil', value: filteredPersil.length },
        { label: 'Basah (Sawah)', value: countBasah },
        { label: 'Kering (Darat)', value: countKering },
        { label: 'Total Luas', value: `${totalLuas.toLocaleString('id-ID')} m²` },
      ],
      columns: [
        { label: 'No', align: 'center', width: '5%', mono: true },
        { label: 'No. Persil : No. Urut Bidang', align: 'left', width: '18%', mono: true },
        { label: 'Kelas Tanah', align: 'center', width: '10%', mono: true },
        { label: 'Luas (m²)', align: 'right', width: '11%', mono: true },
        { label: 'Lokasi', width: '20%' },
        { label: 'C-Desa Awal', width: '24%' },
        { label: 'Jml Mutasi', align: 'center', width: '12%', mono: true },
      ],
      rows: filteredPersil.map((p, i) => {
        const owner = cdesaById[p.cdesaId];
        return [
          i + 1,
          `${p.noPersil} : ${p.noUrutBidang || '1'}`,
          p.kelasTanah,
          p.luas.toLocaleString('id-ID'),
          p.lokasi,
          owner ? `C-${owner.noC} (${owner.namaPemilik})` : '-',
          p.jmlMutasi ?? 0,
        ];
      }),
      footerRow: ['', 'TOTAL', `${filteredPersil.length} persil`, totalLuas.toLocaleString('id-ID'), '', '', ''],
    });
  };

  const handleExportPersilCsv = () => {
    const totalLuas = filteredPersil.reduce((sum, p) => sum + p.luas, 0);
    downloadExcelTemplate({
      filename: 'daftar-persil-desa',
      sheetName: 'Daftar Persil',
      title: 'Daftar Persil Tanah Desa',
      subtitle: `Tipe Tanah: ${jenisTanahFilter || 'Semua'} | Kelas: ${kelasTanahFilter || 'Semua'} | Tipe Lokasi: ${tipeLokasiFilter || 'Semua'}`,
      identity: state.identity,
      headers: ['No', 'No. Persil : No. Urut Bidang', 'Kelas Tanah', 'Luas (M2)', 'Lokasi', 'C-Desa Awal', 'Jml Mutasi'],
      rows: filteredPersil.map((p, i) => {
        const owner = cdesaById[p.cdesaId];
        return [
          i + 1,
          `${p.noPersil} : ${p.noUrutBidang || '1'}`,
          p.kelasTanah,
          p.luas,
          p.lokasi,
          owner ? `C-${owner.noC} (${owner.namaPemilik})` : '-',
          p.jmlMutasi ?? 0,
        ];
      }),
      summaryRow: ['', 'TOTAL', `${filteredPersil.length} persil`, totalLuas, '', '', ''],
    });
    onNotify('Berkas Excel (.xlsx) Daftar Persil berhasil diunduh.');
  };

  // Persil CRUD
  const openAddPersil = () => {
    setEditingPersil(null);
    setPersilForm({
      noPersil: '',
      noUrutBidang: '1',
      kelasTanah: 'S.I',
      jenisTanah: 'Basah (Sawah)',
      tipeLokasi: 'Dalam Desa',
      luas: 0,
      lokasi: '',
      cdesaId: cdesaFilter !== 'semua' ? cdesaFilter : cdesaList[0]?.id ?? '',
      keterangan: '',
      jmlMutasi: 0,
      status: 'Aktif',
    });
    setPersilModalOpen(true);
  };

  const openEditPersil = (item: PersilItem) => {
    setEditingPersil(item);
    setPersilForm({
      noPersil: item.noPersil,
      noUrutBidang: item.noUrutBidang ?? '1',
      kelasTanah: item.kelasTanah,
      jenisTanah: item.jenisTanah,
      tipeLokasi: item.tipeLokasi ?? 'Dalam Desa',
      luas: item.luas,
      lokasi: item.lokasi,
      cdesaId: item.cdesaId,
      keterangan: item.keterangan,
      jmlMutasi: item.jmlMutasi ?? 0,
      status: item.status,
    });
    setPersilModalOpen(true);
  };

  const submitPersil = (e: FormEvent) => {
    e.preventDefault();
    if (!persilForm.noPersil.trim()) return;
    if (editingPersil) {
      setPersilList((prev) =>
        prev.map((p) => (p.id === editingPersil.id ? { ...p, ...persilForm } : p))
      );
      onNotify(`Persil "${persilForm.noPersil}" diperbarui.`);
    } else {
      setPersilList((prev) => [{ ...persilForm, id: `ps-${Date.now()}` }, ...prev]);
      onNotify(`Persil "${persilForm.noPersil}" berhasil ditambahkan.`);
    }
    recordSidebarUpdate('pertanahan', 'daftar-persil');
    setPersilModalOpen(false);
  };

  // C-Desa CRUD
  const openAddCdesa = () => {
    setEditingCdesa(null);
    setCdesaForm({
      noC: '',
      namaDiCdesa: '',
      namaPemilik: '',
      nik: '',
      jenisPemilik: 'Warga Desa',
      alamat: '',
      status: 'Aktif',
    });
    setCdesaModalOpen(true);
  };

  const openEditCdesa = (item: CDesaItem) => {
    setEditingCdesa(item);
    setCdesaForm({
      noC: item.noC,
      namaDiCdesa: item.namaDiCdesa ?? item.namaPemilik,
      namaPemilik: item.namaPemilik,
      nik: item.nik,
      jenisPemilik: item.jenisPemilik,
      alamat: item.alamat,
      status: item.status,
    });
    setCdesaModalOpen(true);
  };

  const submitCdesa = (e: FormEvent) => {
    e.preventDefault();
    if (!cdesaForm.noC.trim() || !cdesaForm.namaPemilik.trim()) return;
    if (editingCdesa) {
      setCdesaList((prev) =>
        prev.map((c) => (c.id === editingCdesa.id ? { ...c, ...cdesaForm } : c))
      );
      onNotify(`Buku C-Desa No. ${cdesaForm.noC} diperbarui.`);
    } else {
      setCdesaList((prev) => [{ ...cdesaForm, id: `cd-${Date.now()}` }, ...prev]);
      onNotify(`Buku C-Desa No. ${cdesaForm.noC} ditambahkan.`);
    }
    recordSidebarUpdate('pertanahan', 'c-desa');
    setCdesaModalOpen(false);
  };

  if (mode === 'cdesa') {
    const startEntry = filteredCdesa.length === 0 ? 0 : (safeCdesaPage - 1) * cdesaPageSize + 1;
    const endEntry = Math.min(safeCdesaPage * cdesaPageSize, filteredCdesa.length);
    const allVisibleSelected =
      paginatedCdesa.length > 0 &&
      paginatedCdesa.every((c) => selectedCdesaIds.includes(c.id));

    const toggleSelectAllCdesa = () => {
      if (allVisibleSelected) {
        const visibleIds = new Set(paginatedCdesa.map((c) => c.id));
        setSelectedCdesaIds((prev) => prev.filter((id) => !visibleIds.has(id)));
      } else {
        const merged = new Set([...selectedCdesaIds, ...paginatedCdesa.map((c) => c.id)]);
        setSelectedCdesaIds(Array.from(merged));
      }
    };

    const toggleSelectCdesa = (id: string) => {
      setSelectedCdesaIds((prev) =>
        prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
      );
    };

    const deleteSelectedCdesa = () => {
      if (selectedCdesaIds.length === 0) return;
      const deletable = selectedCdesaIds.filter(
        (id) => (persilStatsByCdesa[id]?.count ?? 0) === 0
      );
      const blockedCount = selectedCdesaIds.length - deletable.length;
      if (deletable.length === 0) {
        onNotify('C-Desa yang masih memiliki persil tidak dapat dihapus.');
        return;
      }
      const delSet = new Set(deletable);
      setCdesaList((prev) => prev.filter((c) => !delSet.has(c.id)));
      setSelectedCdesaIds([]);
      recordSidebarUpdate('pertanahan', 'c-desa');
      if (blockedCount > 0) {
        onNotify(
          `${deletable.length} C-Desa dihapus; ${blockedCount} dilewati karena masih memiliki persil.`
        );
      } else {
        onNotify(`${deletable.length} data C-Desa berhasil dihapus.`);
      }
    };

    const cdesaAktifCount = cdesaList.filter((c) => c.status === 'Aktif').length;
    const cdesaWargaCount = cdesaList.filter((c) => c.jenisPemilik === 'Warga Desa').length;
    const cdesaLuarCount = cdesaList.length - cdesaWargaCount;
    const totalBidangTercatat = persilList.length;

    return (
      <div className="space-y-4">
        <ModuleSummaryCards
          items={[
            {
              label: 'Total C-Desa',
              value: cdesaList.length,
              subtitle: `${filteredCdesa.length} ditampilkan sesuai filter`,
              accent: 'green',
            },
            {
              label: 'C-Desa Aktif',
              value: cdesaAktifCount,
              subtitle: `dari ${cdesaList.length} buku tanah`,
              accent: 'blue',
              highlight: true,
            },
            {
              label: 'Pemilik Warga Desa',
              value: cdesaWargaCount,
              subtitle: `${cdesaLuarCount} pemilik luar desa`,
              accent: 'purple',
            },
            {
              label: 'Total Bidang Persil',
              value: totalBidangTercatat,
              subtitle: 'terkait dengan C-Desa',
              accent: 'amber',
            },
          ]}
        />
        <section className="rounded-sm border border-[#d2d6de] border-t-[3px] border-t-[#00c0ef] bg-white shadow-[0_1px_1px_rgba(0,0,0,0.06)]">
          {/* Action Toolbar */}
          <div className="flex flex-wrap items-center gap-1.5 border-b border-[#f0f0f0] px-4 py-3">
            <button
              type="button"
              onClick={openAddCdesa}
              className="inline-flex items-center gap-1.5 rounded-sm bg-[#00a65a] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#008d4c]"
            >
              <Plus className="h-3.5 w-3.5 stroke-[2.5]" aria-hidden="true" />
              <span>Tambah</span>
            </button>
            <button
              type="button"
              disabled={selectedCdesaIds.length === 0}
              onClick={deleteSelectedCdesa}
              className="inline-flex items-center gap-1.5 rounded-sm bg-[#dd4b39] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#c23321] disabled:cursor-not-allowed disabled:opacity-65"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Hapus</span>
            </button>
            <div className="relative">
              <button
                type="button"
                onClick={() => setCdesaExportMenuOpen((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-sm bg-[#605ca8] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#555299]"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Cetak/Unduh</span>
                <ChevronDown className="h-3 w-3 opacity-80" aria-hidden="true" />
              </button>
              {cdesaExportMenuOpen && (
                <>
                  <div
                    className="fixed inset-0 z-10"
                    onClick={() => setCdesaExportMenuOpen(false)}
                  />
                  <div className="absolute left-0 top-full z-20 mt-1 w-36 rounded-sm border border-[#d2d6de] bg-white py-1 shadow-md">
                    <button
                      type="button"
                      onClick={() => {
                        setCdesaExportMenuOpen(false);
                        handlePrintCdesa();
                      }}
                      className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs text-slate-700 hover:bg-slate-100"
                    >
                      <Printer className="h-3.5 w-3.5 text-[#3c8dbc]" />
                      <span>Cetak</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCdesaExportMenuOpen(false);
                        handleExportCdesaCsv();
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
          </div>

          {/* Controls + Table */}
          <div className="p-4">
            <div className="mb-3 flex flex-col gap-2 text-xs text-slate-700 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-1.5">
                <span>Tampilkan</span>
                <select
                  value={cdesaPageSize}
                  onChange={(e) => setCdesaPageSize(Number(e.target.value))}
                  aria-label="Jumlah entri per halaman"
                  className="rounded-sm border border-[#d2d6de] bg-white px-2 py-1 text-xs outline-none focus:border-[#3c8dbc]"
                >
                  {[10, 25, 50, 100].map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
                <span>entri</span>
              </div>
              <div className="flex items-center gap-2">
                <label htmlFor="cdesa-search">Cari:</label>
                <input
                  id="cdesa-search"
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="kata kunci pencarian"
                  className="w-52 rounded-sm border border-[#d2d6de] bg-white px-2.5 py-1 text-xs text-slate-800 outline-none focus:border-[#3c8dbc]"
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse border border-[#dcdcdc] text-xs">
                <thead className="bg-[#cfd4da] text-[#333333]">
                  <tr>
                    <th className="w-9 border border-[#c5cbd2] px-2 py-2.5 text-center">
                      <input
                        type="checkbox"
                        checked={allVisibleSelected}
                        onChange={toggleSelectAllCdesa}
                        aria-label="Pilih semua C-Desa"
                        className="h-3.5 w-3.5 accent-[#3c8dbc]"
                      />
                    </th>
                    <th className="w-11 border border-[#c5cbd2] px-2 py-2.5 text-center font-bold">
                      NO
                    </th>
                    <th className="w-24 border border-[#c5cbd2] px-2 py-2.5 text-center font-bold">
                      AKSI
                    </th>
                    <th className="w-52 border border-[#c5cbd2] px-3 py-2.5 text-left font-bold">
                      <button
                        type="button"
                        onClick={() =>
                          setCdesaSortDir((prev) =>
                            prev === 'none' ? 'asc' : prev === 'asc' ? 'desc' : 'none'
                          )
                        }
                        className="flex w-full items-center justify-between gap-1.5 font-bold text-[#333333] hover:text-slate-950"
                      >
                        <span>NO. CDESA</span>
                        {cdesaSortDir === 'asc' ? (
                          <ArrowUp className="h-3 w-3 text-[#3c8dbc]" />
                        ) : cdesaSortDir === 'desc' ? (
                          <ArrowDown className="h-3 w-3 text-[#3c8dbc]" />
                        ) : (
                          <ArrowUpDown className="h-3 w-3 text-slate-600/75" />
                        )}
                      </button>
                    </th>
                    <th className="border border-[#c5cbd2] px-3 py-2.5 text-left font-bold">
                      NAMA DI C-DESA
                    </th>
                    <th className="border border-[#c5cbd2] px-3 py-2.5 text-left font-bold">
                      NAMA PEMILIK
                    </th>
                    <th className="w-44 border border-[#c5cbd2] px-3 py-2.5 text-left font-bold">
                      NIK
                    </th>
                    <th className="w-32 border border-[#c5cbd2] px-3 py-2.5 text-left font-bold">
                      JUMLAH PERSIL
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedCdesa.length === 0 ? (
                    <tr>
                      <td
                        colSpan={8}
                        className="border border-[#e5e5e5] py-5 text-center text-xs text-slate-600"
                      >
                        Tidak ada data yang tersedia pada tabel ini
                      </td>
                    </tr>
                  ) : (
                    paginatedCdesa.map((c, idx) => {
                      const stats = persilStatsByCdesa[c.id] ?? { count: 0, totalLuas: 0 };
                      const checked = selectedCdesaIds.includes(c.id);
                      const rowNum = (safeCdesaPage - 1) * cdesaPageSize + idx + 1;
                      return (
                        <tr
                          key={c.id}
                          className={
                            checked
                              ? 'bg-[#eaf4fb]'
                              : idx % 2 === 1
                                ? 'bg-[#f9f9f9] hover:bg-[#f1f6fa]'
                                : 'bg-white hover:bg-[#f1f6fa]'
                          }
                        >
                          <td className="border border-[#e5e5e5] px-2 py-2 text-center">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleSelectCdesa(c.id)}
                              aria-label={`Pilih C-Desa ${c.noC}`}
                              className="h-3.5 w-3.5 accent-[#3c8dbc]"
                            />
                          </td>
                          <td className="border border-[#e5e5e5] px-2 py-2 text-center font-mono text-slate-700">
                            {rowNum}
                          </td>
                          <td className="border border-[#e5e5e5] px-2 py-2">
                            <div className="flex items-center justify-center gap-1">
                              <button
                                type="button"
                                onClick={() => setDetailCdesa(c)}
                                className="inline-flex h-6 w-6 items-center justify-center rounded-sm bg-[#3c8dbc] text-white hover:bg-[#367fa9]"
                                title="Lihat Rincian Persil"
                              >
                                <Eye className="h-3 w-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => openEditCdesa(c)}
                                className="inline-flex h-6 w-6 items-center justify-center rounded-sm bg-[#f39c12] text-white hover:bg-[#d68910]"
                                title="Ubah C-Desa"
                              >
                                <Pencil className="h-3 w-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  if (stats.count > 0) {
                                    onNotify('C-Desa yang masih memiliki persil tidak dapat dihapus.');
                                    return;
                                  }
                                  setCdesaList((prev) => prev.filter((item) => item.id !== c.id));
                                  setSelectedCdesaIds((prev) => prev.filter((id) => id !== c.id));
                                  recordSidebarUpdate('pertanahan', 'c-desa');
                                  onNotify(`C-Desa No. ${c.noC} dihapus.`);
                                }}
                                className="inline-flex h-6 w-6 items-center justify-center rounded-sm bg-[#dd4b39] text-white hover:bg-[#c23321]"
                                title="Hapus C-Desa"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            </div>
                          </td>
                          <td className="border border-[#e5e5e5] px-3 py-2 font-mono font-semibold text-slate-800">
                            {c.noC}
                          </td>
                          <td className="border border-[#e5e5e5] px-3 py-2 text-slate-800">
                            {c.namaDiCdesa || c.namaPemilik}
                          </td>
                          <td className="border border-[#e5e5e5] px-3 py-2 text-slate-800">
                            {c.namaPemilik}
                          </td>
                          <td className="border border-[#e5e5e5] px-3 py-2 font-mono text-slate-700">
                            {c.nik || '-'}
                          </td>
                          <td className="border border-[#e5e5e5] px-3 py-2">
                            <button
                              type="button"
                              onClick={() => {
                                setCdesaFilter(c.id);
                                onNavigateMode?.('persil');
                              }}
                              title="Lihat daftar persil milik C-Desa ini"
                              className="inline-flex min-w-[26px] items-center justify-center rounded-sm bg-[#3c8dbc]/10 px-2 py-0.5 font-mono font-semibold text-[#3c8dbc] hover:bg-[#3c8dbc]/20"
                            >
                              {stats.count}
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination Footer */}
            <div className="mt-3 flex flex-col gap-2 text-xs text-slate-600 sm:flex-row sm:items-center sm:justify-between">
              <div>
                Menampilkan {startEntry} sampai {endEntry} dari {filteredCdesa.length} entri
              </div>
              <div className="inline-flex items-center">
                <button
                  type="button"
                  disabled={safeCdesaPage <= 1}
                  onClick={() => setCdesaPage((p) => Math.max(1, p - 1))}
                  className="rounded-l-sm border border-[#d2d6de] bg-white px-2.5 py-1 text-xs hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Sebelumnya
                </button>
                <span className="border-y border-[#3c8dbc] bg-[#3c8dbc] px-2.5 py-1 text-xs font-semibold text-white">
                  {safeCdesaPage}
                </span>
                <button
                  type="button"
                  disabled={safeCdesaPage >= cdesaTotalPages}
                  onClick={() => setCdesaPage((p) => Math.min(cdesaTotalPages, p + 1))}
                  className="rounded-r-sm border border-[#d2d6de] bg-white px-2.5 py-1 text-xs hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Selanjutnya
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Modal Rincian Persil Pemegang C-Desa */}
        {detailCdesa && (
          <div
            className="fixed inset-0 z-[300] flex items-center justify-center bg-slate-900/50 p-4"
            onClick={() => setDetailCdesa(null)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg overflow-hidden rounded-sm border border-[#d2d6de] bg-white shadow-xl"
            >
              <div className="flex items-center justify-between bg-[#3c8dbc] px-4 py-2.5 text-white">
                <span className="text-sm font-bold">
                  Rincian Persil — C-Desa No. {detailCdesa.noC} ({detailCdesa.namaPemilik})
                </span>
                <button type="button" onClick={() => setDetailCdesa(null)} aria-label="Tutup modal">
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="p-4 text-xs">
                <table className="w-full border-collapse border border-[#dcdcdc]">
                  <thead className="bg-[#cfd4da] text-[#333333]">
                    <tr>
                      <th className="border border-[#c5cbd2] px-2.5 py-1.5 text-left font-bold">NO. PERSIL</th>
                      <th className="border border-[#c5cbd2] px-2.5 py-1.5 text-center font-bold">KELAS</th>
                      <th className="border border-[#c5cbd2] px-2.5 py-1.5 text-left font-bold">LOKASI</th>
                      <th className="border border-[#c5cbd2] px-2.5 py-1.5 text-right font-bold">LUAS (M²)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {persilList.filter((p) => p.cdesaId === detailCdesa.id).length === 0 ? (
                      <tr>
                        <td colSpan={4} className="border border-[#e5e5e5] py-5 text-center text-slate-500">
                          Belum ada bidang persil yang terdaftar pada C-Desa ini.
                        </td>
                      </tr>
                    ) : (
                      persilList
                        .filter((p) => p.cdesaId === detailCdesa.id)
                        .map((p) => (
                          <tr key={p.id}>
                            <td className="border border-[#e5e5e5] px-2.5 py-1.5 font-mono font-semibold">
                              {p.noPersil} : {p.noUrutBidang || '1'}
                            </td>
                            <td className="border border-[#e5e5e5] px-2.5 py-1.5 text-center">
                              {p.kelasTanah}
                            </td>
                            <td className="border border-[#e5e5e5] px-2.5 py-1.5">{p.lokasi}</td>
                            <td className="border border-[#e5e5e5] px-2.5 py-1.5 text-right font-mono">
                              {p.luas.toLocaleString('id-ID')}
                            </td>
                          </tr>
                        ))
                    )}
                  </tbody>
                </table>
              </div>
              <div className="flex justify-end border-t border-[#e5e5e5] bg-slate-50 px-4 py-2.5">
                <button
                  type="button"
                  onClick={() => setDetailCdesa(null)}
                  className="rounded-sm bg-[#3c8dbc] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#367fa9]"
                >
                  Tutup
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Modal Tambah/Ubah C-Desa */}
        {cdesaModalOpen && (
          <div
            className="fixed inset-0 z-[300] flex items-center justify-center bg-slate-900/50 p-4"
            onClick={() => setCdesaModalOpen(false)}
          >
            <form
              onSubmit={submitCdesa}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md overflow-hidden rounded-sm border border-[#d2d6de] bg-white shadow-xl"
            >
              <div className="flex items-center justify-between bg-[#3c8dbc] px-4 py-2.5 text-white">
                <span className="text-sm font-bold">
                  {editingCdesa ? 'Ubah Data C-Desa' : 'Tambah Data C-Desa'}
                </span>
                <button type="button" onClick={() => setCdesaModalOpen(false)} aria-label="Tutup modal">
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="space-y-3 p-4 text-xs">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block font-bold text-slate-700">No. CDesa *</label>
                    <input
                      type="text"
                      required
                      value={cdesaForm.noC}
                      onChange={(e) => setCdesaForm({ ...cdesaForm, noC: e.target.value })}
                      className="w-full rounded-sm border border-[#d2d6de] px-2.5 py-1.5 font-mono outline-none focus:border-[#3c8dbc]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-bold text-slate-700">Jenis Pemilik</label>
                    <select
                      value={cdesaForm.jenisPemilik}
                      onChange={(e) =>
                        setCdesaForm({
                          ...cdesaForm,
                          jenisPemilik: e.target.value as CDesaItem['jenisPemilik'],
                        })
                      }
                      className="w-full rounded-sm border border-[#d2d6de] bg-white px-2.5 py-1.5 outline-none focus:border-[#3c8dbc]"
                    >
                      <option value="Warga Desa">Warga Desa</option>
                      <option value="Luar Desa">Luar Desa</option>
                      <option value="Kas Desa">Kas Desa</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="mb-1 block font-bold text-slate-700">Nama di C-Desa</label>
                  <input
                    type="text"
                    value={cdesaForm.namaDiCdesa ?? ''}
                    onChange={(e) => setCdesaForm({ ...cdesaForm, namaDiCdesa: e.target.value })}
                    placeholder="Kosongkan jika sama dengan Nama Pemilik"
                    className="w-full rounded-sm border border-[#d2d6de] px-2.5 py-1.5 outline-none focus:border-[#3c8dbc]"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-bold text-slate-700">Nama Pemilik *</label>
                  <input
                    type="text"
                    required
                    value={cdesaForm.namaPemilik}
                    onChange={(e) => setCdesaForm({ ...cdesaForm, namaPemilik: e.target.value })}
                    className="w-full rounded-sm border border-[#d2d6de] px-2.5 py-1.5 outline-none focus:border-[#3c8dbc]"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-bold text-slate-700">NIK</label>
                  <input
                    type="text"
                    value={cdesaForm.nik}
                    onChange={(e) => setCdesaForm({ ...cdesaForm, nik: e.target.value })}
                    className="w-full rounded-sm border border-[#d2d6de] px-2.5 py-1.5 font-mono outline-none focus:border-[#3c8dbc]"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-bold text-slate-700">Alamat</label>
                  <input
                    type="text"
                    value={cdesaForm.alamat}
                    onChange={(e) => setCdesaForm({ ...cdesaForm, alamat: e.target.value })}
                    className="w-full rounded-sm border border-[#d2d6de] px-2.5 py-1.5 outline-none focus:border-[#3c8dbc]"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 border-t border-[#e5e5e5] bg-slate-50 px-4 py-2.5">
                <button
                  type="button"
                  onClick={() => setCdesaModalOpen(false)}
                  className="rounded-sm border border-[#d2d6de] bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rounded-sm bg-[#00a65a] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#008d4c]"
                >
                  Simpan
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    );
  }

  // === MODE: DAFTAR PERSIL (data_persil) ===
  const startEntry = filteredPersil.length === 0 ? 0 : (safePersilPage - 1) * persilPageSize + 1;
  const endEntry = Math.min(safePersilPage * persilPageSize, filteredPersil.length);

  const totalLuasPersil = filteredPersil.reduce((sum, p) => sum + (Number(p.luas) || 0), 0);
  const persilBasahCount = filteredPersil.filter((p) => p.jenisTanah === 'Basah (Sawah)').length;
  const persilKeringCount = filteredPersil.length - persilBasahCount;
  const totalMutasiPersil = filteredPersil.reduce((sum, p) => sum + (Number(p.jmlMutasi) || 0), 0);

  return (
    <div className="space-y-4">
      <ModuleSummaryCards
        items={[
          {
            label: 'Total Bidang Persil',
            value: filteredPersil.length,
            subtitle: `dari ${persilList.length} persil terdaftar`,
            accent: 'green',
          },
          {
            label: 'Total Luas Tanah',
            value: `${totalLuasPersil.toLocaleString('id-ID')} m²`,
            subtitle: `${cdesaList.length} buku C-Desa tercatat`,
            accent: 'blue',
            highlight: true,
          },
          {
            label: 'Tanah Basah / Sawah',
            value: persilBasahCount,
            subtitle: `${persilKeringCount} tanah kering / darat`,
            accent: 'purple',
          },
          {
            label: 'Total Riwayat Mutasi',
            value: totalMutasiPersil,
            subtitle: 'mutasi kepemilikan tanah',
            accent: totalMutasiPersil > 0 ? 'amber' : 'slate',
          },
        ]}
      />
      <section className="rounded-sm border border-[#d2d6de] border-t-[3px] border-t-[#00c0ef] bg-white shadow-[0_1px_1px_rgba(0,0,0,0.06)]">
        {/* Action Toolbar */}
        <div className="flex flex-wrap items-center gap-1.5 border-b border-[#f0f0f0] px-4 py-3">
          <button
            type="button"
            onClick={openAddPersil}
            className="inline-flex items-center gap-1.5 rounded-sm bg-[#00a65a] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#008d4c]"
          >
            <Plus className="h-3.5 w-3.5 stroke-[2.5]" aria-hidden="true" />
            <span>Tambah</span>
          </button>

          <div className="relative">
            <button
              type="button"
              onClick={() => setExportMenuOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-sm bg-[#605ca8] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#555299]"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Cetak/Unduh</span>
              <ChevronDown className="h-3 w-3 opacity-80" aria-hidden="true" />
            </button>
            {exportMenuOpen && (
              <>
                <div
                  className="fixed inset-0 z-10"
                  onClick={() => setExportMenuOpen(false)}
                />
                <div className="absolute left-0 top-full z-20 mt-1 w-36 rounded-sm border border-[#d2d6de] bg-white py-1 shadow-md">
                  <button
                    type="button"
                    onClick={() => {
                      setExportMenuOpen(false);
                      handlePrintPersil();
                    }}
                    className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs text-slate-700 hover:bg-slate-100"
                  >
                    <Printer className="h-3.5 w-3.5 text-[#3c8dbc]" />
                    <span>Cetak</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setExportMenuOpen(false);
                      handleExportPersilCsv();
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

          {cdesaFilter !== 'semua' && (
            <button
              type="button"
              onClick={() => setCdesaFilter('semua')}
              className="ml-auto inline-flex items-center gap-1 rounded-sm border border-[#d2d6de] bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
            >
              <span>Filter C-{cdesaById[cdesaFilter]?.noC}</span>
              <X className="h-3 w-3" />
            </button>
          )}
        </div>

        {/* Filter Row */}
        <div className="flex flex-wrap items-center gap-2 border-b border-[#f0f0f0] px-4 py-3">
          <select
            value={jenisTanahFilter}
            onChange={(e) => setJenisTanahFilter(e.target.value)}
            aria-label="Tipe Tanah"
            className="min-w-[190px] rounded-sm border border-[#d2d6de] bg-white px-3 py-1.5 text-xs text-slate-700 outline-none focus:border-[#3c8dbc]"
          >
            <option value="">Tipe Tanah</option>
            <option value="Basah (Sawah)">Basah (Sawah)</option>
            <option value="Kering (Darat)">Kering (Darat)</option>
          </select>

          <select
            value={kelasTanahFilter}
            onChange={(e) => setKelasTanahFilter(e.target.value)}
            aria-label="Kelas Tanah"
            className="min-w-[190px] rounded-sm border border-[#d2d6de] bg-white px-3 py-1.5 text-xs text-slate-700 outline-none focus:border-[#3c8dbc]"
          >
            <option value="">Kelas Tanah</option>
            {kelasTanahOptions.map((k) => (
              <option key={k} value={k}>
                {k}
              </option>
            ))}
          </select>

          <select
            value={tipeLokasiFilter}
            onChange={(e) => setTipeLokasiFilter(e.target.value)}
            aria-label="Tipe Lokasi"
            className="min-w-[190px] rounded-sm border border-[#d2d6de] bg-white px-3 py-1.5 text-xs text-slate-700 outline-none focus:border-[#3c8dbc]"
          >
            <option value="">Tipe Lokasi</option>
            <option value="Dalam Desa">Dalam Desa</option>
            <option value="Luar Desa">Luar Desa</option>
          </select>
        </div>

        {/* Controls + Table */}
        <div className="p-4">
          <div className="mb-3 flex flex-col gap-2 text-xs text-slate-700 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-1.5">
              <span>Tampilkan</span>
              <select
                value={persilPageSize}
                onChange={(e) => setPersilPageSize(Number(e.target.value))}
                aria-label="Jumlah entri per halaman"
                className="rounded-sm border border-[#d2d6de] bg-white px-2 py-1 text-xs outline-none focus:border-[#3c8dbc]"
              >
                {[10, 25, 50, 100].map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
              <span>entri</span>
            </div>
            <div className="flex items-center gap-2">
              <label htmlFor="persil-search">Cari:</label>
              <input
                id="persil-search"
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="kata kunci pencarian"
                className="w-52 rounded-sm border border-[#d2d6de] bg-white px-2.5 py-1 text-xs text-slate-800 outline-none focus:border-[#3c8dbc]"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse border border-[#dcdcdc] text-xs">
              <thead className="bg-[#cfd4da] text-[#333333]">
                <tr>
                  <th className="w-11 border border-[#c5cbd2] px-2 py-2.5 text-center font-bold">
                    NO
                  </th>
                  <th className="w-24 border border-[#c5cbd2] px-2 py-2.5 text-center font-bold">
                    AKSI
                  </th>
                  <th className="border border-[#c5cbd2] px-3 py-2.5 text-left font-bold">
                    NO. PERSIL : NO. URUT BIDANG
                  </th>
                  <th className="w-36 border border-[#c5cbd2] px-3 py-2.5 text-left font-bold">
                    KELAS TANAH
                  </th>
                  <th className="w-32 border border-[#c5cbd2] px-3 py-2.5 text-left font-bold">
                    LUAS (M2)
                  </th>
                  <th className="border border-[#c5cbd2] px-3 py-2.5 text-left font-bold">
                    LOKASI
                  </th>
                  <th className="border border-[#c5cbd2] px-3 py-2.5 text-left font-bold">
                    C-DESA AWAL
                  </th>
                  <th className="w-28 border border-[#c5cbd2] px-3 py-2.5 text-center font-bold">
                    <button
                      type="button"
                      onClick={() =>
                        setMutasiSortDir((prev) =>
                          prev === 'none' ? 'desc' : prev === 'desc' ? 'asc' : 'none'
                        )
                      }
                      className="inline-flex items-center justify-center gap-1 font-bold text-[#333333] hover:text-slate-950"
                    >
                      <span>JML MUTASI</span>
                      {mutasiSortDir === 'asc' ? (
                        <ArrowUp className="h-3 w-3 text-[#3c8dbc]" />
                      ) : mutasiSortDir === 'desc' ? (
                        <ArrowDown className="h-3 w-3 text-[#3c8dbc]" />
                      ) : (
                        <ArrowUpDown className="h-3 w-3 text-slate-600/75" />
                      )}
                    </button>
                  </th>
                </tr>
              </thead>
              <tbody>
                {paginatedPersil.length === 0 ? (
                  <tr>
                    <td
                      colSpan={8}
                      className="border border-[#e5e5e5] py-5 text-center text-xs text-slate-600"
                    >
                      Tidak ada data yang tersedia pada tabel ini
                    </td>
                  </tr>
                ) : (
                  paginatedPersil.map((p, idx) => {
                    const owner = cdesaById[p.cdesaId];
                    const rowNum = (safePersilPage - 1) * persilPageSize + idx + 1;
                    return (
                      <tr
                        key={p.id}
                        className={
                          idx % 2 === 1
                            ? 'bg-[#f9f9f9] hover:bg-[#f1f6fa]'
                            : 'bg-white hover:bg-[#f1f6fa]'
                        }
                      >
                        <td className="border border-[#e5e5e5] px-2 py-2 text-center font-mono text-slate-700">
                          {rowNum}
                        </td>
                        <td className="border border-[#e5e5e5] px-2 py-2">
                          <div className="flex items-center justify-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditPersil(p)}
                              className="inline-flex h-6 w-6 items-center justify-center rounded-sm bg-[#f39c12] text-white hover:bg-[#d68910]"
                              title="Ubah Persil"
                            >
                              <Pencil className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setPersilList((prev) => prev.filter((item) => item.id !== p.id));
                                recordSidebarUpdate('pertanahan', 'daftar-persil');
                                onNotify(`Persil "${p.noPersil}" dihapus.`);
                              }}
                              className="inline-flex h-6 w-6 items-center justify-center rounded-sm bg-[#dd4b39] text-white hover:bg-[#c23321]"
                              title="Hapus Persil"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        </td>
                        <td className="border border-[#e5e5e5] px-3 py-2 font-mono font-semibold text-slate-800 whitespace-nowrap">
                          {p.noPersil} : {p.noUrutBidang || '1'}
                        </td>
                        <td className="border border-[#e5e5e5] px-3 py-2 text-slate-700">
                          {p.kelasTanah}
                        </td>
                        <td className="border border-[#e5e5e5] px-3 py-2 font-mono text-slate-800">
                          {p.luas.toLocaleString('id-ID')}
                        </td>
                        <td className="border border-[#e5e5e5] px-3 py-2 text-slate-700">
                          <div>{p.lokasi || '-'}</div>
                          {p.keterangan && (
                            <div className="text-[11px] text-slate-500">{p.keterangan}</div>
                          )}
                        </td>
                        <td className="border border-[#e5e5e5] px-3 py-2 text-slate-800">
                          {owner ? (
                            <span>
                              <span className="font-mono font-semibold text-[#3c8dbc]">
                                C-{owner.noC}
                              </span>{' '}
                              ({owner.namaPemilik})
                            </span>
                          ) : (
                            '-'
                          )}
                        </td>
                        <td className="border border-[#e5e5e5] px-3 py-2 text-center font-mono font-semibold text-slate-700">
                          {p.jmlMutasi ?? 0}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination Footer */}
          <div className="mt-3 flex flex-col gap-2 text-xs text-slate-600 sm:flex-row sm:items-center sm:justify-between">
            <div>
              Menampilkan {startEntry} sampai {endEntry} dari {filteredPersil.length} entri
            </div>
            <div className="inline-flex items-center">
              <button
                type="button"
                disabled={safePersilPage <= 1}
                onClick={() => setPersilPage((p) => Math.max(1, p - 1))}
                className="rounded-l-sm border border-[#d2d6de] bg-white px-2.5 py-1 text-xs hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Sebelumnya
              </button>
              <span className="border-y border-[#3c8dbc] bg-[#3c8dbc] px-2.5 py-1 text-xs font-semibold text-white">
                {safePersilPage}
              </span>
              <button
                type="button"
                disabled={safePersilPage >= persilTotalPages}
                onClick={() => setPersilPage((p) => Math.min(persilTotalPages, p + 1))}
                className="rounded-r-sm border border-[#d2d6de] bg-white px-2.5 py-1 text-xs hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Selanjutnya
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Modal Tambah/Ubah Persil */}
      {persilModalOpen && (
        <div
          className="fixed inset-0 z-[300] flex items-center justify-center bg-slate-900/50 p-4"
          onClick={() => setPersilModalOpen(false)}
        >
          <form
            onSubmit={submitPersil}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md overflow-hidden rounded-sm border border-[#d2d6de] bg-white shadow-xl"
          >
            <div className="flex items-center justify-between bg-[#3c8dbc] px-4 py-2.5 text-white">
              <span className="text-sm font-bold">
                {editingPersil ? 'Ubah Data Persil' : 'Tambah Data Persil'}
              </span>
              <button
                type="button"
                onClick={() => setPersilModalOpen(false)}
                aria-label="Tutup modal"
                className="rounded p-0.5 hover:bg-white/15"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3 p-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-bold text-slate-700">Nomor Persil *</label>
                  <input
                    type="text"
                    required
                    value={persilForm.noPersil}
                    onChange={(e) => setPersilForm({ ...persilForm, noPersil: e.target.value })}
                    placeholder="012 / S.I"
                    className="w-full rounded-sm border border-[#d2d6de] px-2.5 py-1.5 font-mono outline-none focus:border-[#3c8dbc]"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-bold text-slate-700">No. Urut Bidang</label>
                  <input
                    type="text"
                    value={persilForm.noUrutBidang ?? '1'}
                    onChange={(e) => setPersilForm({ ...persilForm, noUrutBidang: e.target.value })}
                    placeholder="1"
                    className="w-full rounded-sm border border-[#d2d6de] px-2.5 py-1.5 font-mono outline-none focus:border-[#3c8dbc]"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-bold text-slate-700">Tipe Tanah</label>
                  <select
                    value={persilForm.jenisTanah}
                    onChange={(e) =>
                      setPersilForm({
                        ...persilForm,
                        jenisTanah: e.target.value as PersilItem['jenisTanah'],
                      })
                    }
                    className="w-full rounded-sm border border-[#d2d6de] bg-white px-2.5 py-1.5 outline-none focus:border-[#3c8dbc]"
                  >
                    <option value="Basah (Sawah)">Basah (Sawah)</option>
                    <option value="Kering (Darat)">Kering (Darat)</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-bold text-slate-700">Kelas Tanah</label>
                  <input
                    type="text"
                    value={persilForm.kelasTanah}
                    onChange={(e) => setPersilForm({ ...persilForm, kelasTanah: e.target.value })}
                    placeholder="S.I / D.II"
                    className="w-full rounded-sm border border-[#d2d6de] px-2.5 py-1.5 font-mono outline-none focus:border-[#3c8dbc]"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-bold text-slate-700">Luas (m²)</label>
                  <input
                    type="number"
                    min="0"
                    value={persilForm.luas}
                    onChange={(e) =>
                      setPersilForm({ ...persilForm, luas: Number(e.target.value) || 0 })
                    }
                    className="w-full rounded-sm border border-[#d2d6de] px-2.5 py-1.5 font-mono outline-none focus:border-[#3c8dbc]"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-bold text-slate-700">Tipe Lokasi</label>
                  <select
                    value={persilForm.tipeLokasi ?? 'Dalam Desa'}
                    onChange={(e) =>
                      setPersilForm({
                        ...persilForm,
                        tipeLokasi: e.target.value as 'Dalam Desa' | 'Luar Desa',
                      })
                    }
                    className="w-full rounded-sm border border-[#d2d6de] bg-white px-2.5 py-1.5 outline-none focus:border-[#3c8dbc]"
                  >
                    <option value="Dalam Desa">Dalam Desa</option>
                    <option value="Luar Desa">Luar Desa</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="mb-1 block font-bold text-slate-700">C-Desa Awal</label>
                <select
                  value={persilForm.cdesaId}
                  onChange={(e) => setPersilForm({ ...persilForm, cdesaId: e.target.value })}
                  className="w-full rounded-sm border border-[#d2d6de] bg-white px-2.5 py-1.5 outline-none focus:border-[#3c8dbc]"
                >
                  {cdesaList.map((c) => (
                    <option key={c.id} value={c.id}>
                      C-{c.noC} — {c.namaPemilik}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block font-bold text-slate-700">Lokasi</label>
                <input
                  type="text"
                  value={persilForm.lokasi}
                  onChange={(e) => setPersilForm({ ...persilForm, lokasi: e.target.value })}
                  className="w-full rounded-sm border border-[#d2d6de] px-2.5 py-1.5 outline-none focus:border-[#3c8dbc]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-bold text-slate-700">Jumlah Mutasi</label>
                  <input
                    type="number"
                    min="0"
                    value={persilForm.jmlMutasi ?? 0}
                    onChange={(e) =>
                      setPersilForm({ ...persilForm, jmlMutasi: Number(e.target.value) || 0 })
                    }
                    className="w-full rounded-sm border border-[#d2d6de] px-2.5 py-1.5 font-mono outline-none focus:border-[#3c8dbc]"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-bold text-slate-700">Keterangan</label>
                  <input
                    type="text"
                    value={persilForm.keterangan}
                    onChange={(e) => setPersilForm({ ...persilForm, keterangan: e.target.value })}
                    className="w-full rounded-sm border border-[#d2d6de] px-2.5 py-1.5 outline-none focus:border-[#3c8dbc]"
                  />
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-2 border-t border-[#e5e5e5] bg-slate-50 px-4 py-2.5">
              <button
                type="button"
                onClick={() => setPersilModalOpen(false)}
                className="rounded-sm border border-[#d2d6de] bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                Batal
              </button>
              <button
                type="submit"
                className="rounded-sm bg-[#00a65a] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#008d4c]"
              >
                Simpan
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
