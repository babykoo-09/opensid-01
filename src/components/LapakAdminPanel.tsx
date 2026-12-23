import { type FormEvent, useEffect, useMemo, useState } from 'react';
import {
  Lock,
  MessageCircle,
  Pencil,
  Plus,
  Search,
  Settings,
  Store,
  Tag,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import { ModuleSummaryCards } from './ModuleSummaryCards';
import { recordSidebarUpdate } from '../utils/sidebarNotifications';

const STORAGE_PELAPAK_KEY = 'opensid_lapak_pelapak_v1';
const STORAGE_PRODUK_KEY = 'opensid_lapak_produk_v1';
const STORAGE_KATEGORI_KEY = 'opensid_lapak_kategori_v1';
const STORAGE_SETTINGS_KEY = 'opensid_lapak_pengaturan_v1';

type LapakTab = 'pelapak' | 'produk' | 'kategori';

export interface PelapakItem {
  id: string;
  nama: string;
  namaUsaha: string;
  nik: string;
  telepon: string;
  alamat: string;
  status: 'Aktif' | 'Tidak Aktif';
}

export interface KategoriLapakItem {
  id: string;
  nama: string;
  slug: string;
  status: 'Aktif' | 'Tidak Aktif';
}

export interface ProdukLapakItem {
  id: string;
  nama: string;
  pelapakId: string;
  kategoriId: string;
  harga: number;
  satuan: string;
  stok: number;
  deskripsi: string;
  status: 'Aktif' | 'Tidak Aktif';
}

interface LapakSettings {
  tampilWa: boolean;
  produkPerHalaman: number;
  pesanDefault: string;
}

const SEED_PELAPAK: PelapakItem[] = [
  {
    id: 'pl-1',
    nama: 'Rina Marlina',
    namaUsaha: 'UMKM Bambu Jaya',
    nik: '3213054405920004',
    telepon: '081234567788',
    alamat: 'Dusun Krajan RT 02 / RW 01',
    status: 'Aktif',
  },
  {
    id: 'pl-2',
    nama: 'Slamet Riyadi',
    namaUsaha: 'Tani Makmur',
    nik: '3213051203810002',
    telepon: '081322119900',
    alamat: 'Dusun Sawah Kidul RT 01 / RW 02',
    status: 'Aktif',
  },
  {
    id: 'pl-3',
    nama: 'Siti Rohmah',
    namaUsaha: 'Dapur Bu Rohmah',
    nik: '3213055509880005',
    telepon: '085611223344',
    alamat: 'Dusun Wetan RT 03 / RW 01',
    status: 'Tidak Aktif',
  },
];

const SEED_KATEGORI: KategoriLapakItem[] = [
  { id: 'kl-1', nama: 'Kerajinan', slug: 'kerajinan', status: 'Aktif' },
  { id: 'kl-2', nama: 'Makanan & Minuman', slug: 'makanan-minuman', status: 'Aktif' },
  { id: 'kl-3', nama: 'Pertanian', slug: 'pertanian', status: 'Aktif' },
  { id: 'kl-4', nama: 'Fashion', slug: 'fashion', status: 'Aktif' },
];

const SEED_PRODUK: ProdukLapakItem[] = [
  {
    id: 'pr-1',
    nama: 'Keranjang Anyaman Bambu Serbaguna',
    pelapakId: 'pl-1',
    kategoriId: 'kl-1',
    harga: 45000,
    satuan: 'Pcs',
    stok: 18,
    deskripsi: 'Anyaman bambu pilihan buatan pengrajin lokal.',
    status: 'Aktif',
  },
  {
    id: 'pr-2',
    nama: 'Tampah Bambu Tradisional',
    pelapakId: 'pl-1',
    kategoriId: 'kl-1',
    harga: 30000,
    satuan: 'Pcs',
    stok: 25,
    deskripsi: 'Tampah ukuran sedang halus dan kuat.',
    status: 'Aktif',
  },
  {
    id: 'pr-3',
    nama: 'Beras Pulen Organik 5 Kg',
    pelapakId: 'pl-2',
    kategoriId: 'kl-3',
    harga: 72000,
    satuan: 'Pack',
    stok: 40,
    deskripsi: 'Panen segar petani desa tanpa pestisida kimia.',
    status: 'Aktif',
  },
  {
    id: 'pr-4',
    nama: 'Kopi Robusta Sangrai 250g',
    pelapakId: 'pl-2',
    kategoriId: 'kl-2',
    harga: 35000,
    satuan: 'Pouch',
    stok: 15,
    deskripsi: 'Bubuk kopi robusta sangrai aroma khas.',
    status: 'Aktif',
  },
];

const DEFAULT_SETTINGS: LapakSettings = {
  tampilWa: true,
  produkPerHalaman: 12,
  pesanDefault: 'Halo, saya tertarik memesan produk di Lapak Desa:',
};

function readStored<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function toSlug(val: string): string {
  return val
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
}

function formatRupiah(amount: number): string {
  return `Rp ${amount.toLocaleString('id-ID')}`;
}

function toWhatsAppUrl(phone: string, text: string): string {
  const digits = phone.replace(/[^0-9]/g, '');
  const normalized = digits.startsWith('0') ? `62${digits.slice(1)}` : digits;
  return `https://wa.me/${normalized}?text=${encodeURIComponent(text)}`;
}

interface LapakAdminPanelProps {
  initialTab?: LapakTab;
  onNotify: (msg: string) => void;
}

export function LapakAdminPanel({
  initialTab = 'pelapak',
  onNotify,
}: LapakAdminPanelProps) {
  const [activeTab, setActiveTab] = useState<LapakTab>(initialTab);
  const [pelapakList, setPelapakList] = useState<PelapakItem[]>(() =>
    readStored(STORAGE_PELAPAK_KEY, SEED_PELAPAK)
  );
  const [kategoriList, setKategoriList] = useState<KategoriLapakItem[]>(() =>
    readStored(STORAGE_KATEGORI_KEY, SEED_KATEGORI)
  );
  const [produkList, setProdukList] = useState<ProdukLapakItem[]>(() =>
    readStored(STORAGE_PRODUK_KEY, SEED_PRODUK)
  );
  const [settings, setSettings] = useState<LapakSettings>(() =>
    readStored(STORAGE_SETTINGS_KEY, DEFAULT_SETTINGS)
  );

  // Filters
  const [statusFilter, setStatusFilter] = useState<'Semua' | 'Aktif' | 'Tidak Aktif'>('Semua');
  const [search, setSearch] = useState('');
  const [filterPelapakId, setFilterPelapakId] = useState<string>('semua');
  const [filterKategoriId, setFilterKategoriId] = useState<string>('semua');
  const [pageSize, setPageSize] = useState<number>(10);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // Modals
  const [pelapakModalOpen, setPelapakModalOpen] = useState(false);
  const [editingPelapak, setEditingPelapak] = useState<PelapakItem | null>(null);
  const [pelapakForm, setPelapakForm] = useState<Omit<PelapakItem, 'id'>>({
    nama: '',
    namaUsaha: '',
    nik: '',
    telepon: '',
    alamat: '',
    status: 'Aktif',
  });

  const [produkModalOpen, setProdukModalOpen] = useState(false);
  const [editingProduk, setEditingProduk] = useState<ProdukLapakItem | null>(null);
  const [produkForm, setProdukForm] = useState<Omit<ProdukLapakItem, 'id'>>({
    nama: '',
    pelapakId: '',
    kategoriId: '',
    harga: 0,
    satuan: 'Pcs',
    stok: 1,
    deskripsi: '',
    status: 'Aktif',
  });

  const [kategoriModalOpen, setKategoriModalOpen] = useState(false);
  const [editingKategori, setEditingKategori] = useState<KategoriLapakItem | null>(null);
  const [kategoriForm, setKategoriForm] = useState<Omit<KategoriLapakItem, 'id'>>({
    nama: '',
    slug: '',
    status: 'Aktif',
  });

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<{
    type: LapakTab;
    ids: string[];
    label: string;
  } | null>(null);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_PELAPAK_KEY, JSON.stringify(pelapakList));
    } catch {
      // Ignore quota errors
    }
  }, [pelapakList]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KATEGORI_KEY, JSON.stringify(kategoriList));
    } catch {
      // Ignore quota errors
    }
  }, [kategoriList]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_PRODUK_KEY, JSON.stringify(produkList));
    } catch {
      // Ignore quota errors
    }
  }, [produkList]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      // Ignore quota errors
    }
  }, [settings]);

  const switchTab = (tab: LapakTab) => {
    setActiveTab(tab);
    setSelectedIds([]);
    setSearch('');
    setStatusFilter('Semua');
  };

  const productCountByPelapak = useMemo(() => {
    const map: Record<string, number> = {};
    for (const pr of produkList) {
      map[pr.pelapakId] = (map[pr.pelapakId] ?? 0) + 1;
    }
    return map;
  }, [produkList]);

  const productCountByKategori = useMemo(() => {
    const map: Record<string, number> = {};
    for (const pr of produkList) {
      map[pr.kategoriId] = (map[pr.kategoriId] ?? 0) + 1;
    }
    return map;
  }, [produkList]);

  const pelapakById = useMemo(
    () => Object.fromEntries(pelapakList.map((p) => [p.id, p])),
    [pelapakList]
  );

  const kategoriById = useMemo(
    () => Object.fromEntries(kategoriList.map((k) => [k.id, k])),
    [kategoriList]
  );

  // Filtered datasets
  const filteredPelapak = useMemo(() => {
    const q = search.trim().toLowerCase();
    return pelapakList.filter((item) => {
      if (statusFilter !== 'Semua' && item.status !== statusFilter) return false;
      if (!q) return true;
      return (
        item.nama.toLowerCase().includes(q) ||
        item.namaUsaha.toLowerCase().includes(q) ||
        item.telepon.toLowerCase().includes(q) ||
        item.alamat.toLowerCase().includes(q)
      );
    });
  }, [pelapakList, search, statusFilter]);

  const filteredProduk = useMemo(() => {
    const q = search.trim().toLowerCase();
    return produkList.filter((item) => {
      if (statusFilter !== 'Semua' && item.status !== statusFilter) return false;
      if (filterPelapakId !== 'semua' && item.pelapakId !== filterPelapakId) return false;
      if (filterKategoriId !== 'semua' && item.kategoriId !== filterKategoriId) return false;
      if (!q) return true;
      const pelapakName = pelapakById[item.pelapakId]?.namaUsaha ?? '';
      const katName = kategoriById[item.kategoriId]?.nama ?? '';
      return (
        item.nama.toLowerCase().includes(q) ||
        pelapakName.toLowerCase().includes(q) ||
        katName.toLowerCase().includes(q)
      );
    });
  }, [produkList, search, statusFilter, filterPelapakId, filterKategoriId, pelapakById, kategoriById]);

  const filteredKategori = useMemo(() => {
    const q = search.trim().toLowerCase();
    return kategoriList.filter((item) => {
      if (statusFilter !== 'Semua' && item.status !== statusFilter) return false;
      if (!q) return true;
      return item.nama.toLowerCase().includes(q) || item.slug.toLowerCase().includes(q);
    });
  }, [kategoriList, search, statusFilter]);

  // Selection helpers
  const visibleIds =
    activeTab === 'pelapak'
      ? filteredPelapak.slice(0, pageSize).map((p) => p.id)
      : activeTab === 'produk'
        ? filteredProduk.slice(0, pageSize).map((p) => p.id)
        : filteredKategori.slice(0, pageSize).map((k) => k.id);

  const allChecked = visibleIds.length > 0 && visibleIds.every((id) => selectedIds.includes(id));

  const toggleAll = () => {
    if (allChecked) {
      setSelectedIds([]);
    } else {
      setSelectedIds(visibleIds);
    }
  };

  const toggleOne = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  // Handlers: Pelapak
  const openAddPelapak = () => {
    setEditingPelapak(null);
    setPelapakForm({
      nama: '',
      namaUsaha: '',
      nik: '',
      telepon: '',
      alamat: '',
      status: 'Aktif',
    });
    setPelapakModalOpen(true);
  };

  const openEditPelapak = (item: PelapakItem) => {
    setEditingPelapak(item);
    setPelapakForm({
      nama: item.nama,
      namaUsaha: item.namaUsaha,
      nik: item.nik,
      telepon: item.telepon,
      alamat: item.alamat,
      status: item.status,
    });
    setPelapakModalOpen(true);
  };

  const submitPelapak = (e: FormEvent) => {
    e.preventDefault();
    if (!pelapakForm.nama.trim()) return;
    if (editingPelapak) {
      setPelapakList((prev) =>
        prev.map((p) => (p.id === editingPelapak.id ? { ...p, ...pelapakForm } : p))
      );
      onNotify(`Data pelapak "${pelapakForm.nama}" diperbarui.`);
    } else {
      setPelapakList((prev) => [
        { ...pelapakForm, id: `pl-${Date.now()}` },
        ...prev,
      ]);
      onNotify(`Pelapak "${pelapakForm.nama}" berhasil ditambahkan.`);
    }
    recordSidebarUpdate('lapak', 'pelapak');
    setPelapakModalOpen(false);
  };

  // Handlers: Produk
  const openAddProduk = () => {
    setEditingProduk(null);
    setProdukForm({
      nama: '',
      pelapakId:
        filterPelapakId !== 'semua'
          ? filterPelapakId
          : pelapakList.find((p) => p.status === 'Aktif')?.id ?? pelapakList[0]?.id ?? '',
      kategoriId:
        filterKategoriId !== 'semua'
          ? filterKategoriId
          : kategoriList.find((k) => k.status === 'Aktif')?.id ?? kategoriList[0]?.id ?? '',
      harga: 0,
      satuan: 'Pcs',
      stok: 10,
      deskripsi: '',
      status: 'Aktif',
    });
    setProdukModalOpen(true);
  };

  const openEditProduk = (item: ProdukLapakItem) => {
    setEditingProduk(item);
    setProdukForm({
      nama: item.nama,
      pelapakId: item.pelapakId,
      kategoriId: item.kategoriId,
      harga: item.harga,
      satuan: item.satuan,
      stok: item.stok,
      deskripsi: item.deskripsi,
      status: item.status,
    });
    setProdukModalOpen(true);
  };

  const submitProduk = (e: FormEvent) => {
    e.preventDefault();
    if (!produkForm.nama.trim() || !produkForm.pelapakId || !produkForm.kategoriId) return;
    if (editingProduk) {
      setProdukList((prev) =>
        prev.map((p) => (p.id === editingProduk.id ? { ...p, ...produkForm } : p))
      );
      onNotify(`Produk "${produkForm.nama}" diperbarui.`);
    } else {
      setProdukList((prev) => [
        { ...produkForm, id: `pr-${Date.now()}` },
        ...prev,
      ]);
      onNotify(`Produk "${produkForm.nama}" berhasil ditambahkan.`);
    }
    recordSidebarUpdate('lapak', 'produk');
    setProdukModalOpen(false);
  };

  // Handlers: Kategori
  const openAddKategori = () => {
    setEditingKategori(null);
    setKategoriForm({ nama: '', slug: '', status: 'Aktif' });
    setKategoriModalOpen(true);
  };

  const openEditKategori = (item: KategoriLapakItem) => {
    setEditingKategori(item);
    setKategoriForm({ nama: item.nama, slug: item.slug, status: item.status });
    setKategoriModalOpen(true);
  };

  const submitKategori = (e: FormEvent) => {
    e.preventDefault();
    if (!kategoriForm.nama.trim()) return;
    const finalSlug = kategoriForm.slug.trim() || toSlug(kategoriForm.nama);
    if (editingKategori) {
      setKategoriList((prev) =>
        prev.map((k) =>
          k.id === editingKategori.id ? { ...k, ...kategoriForm, slug: finalSlug } : k
        )
      );
      onNotify(`Kategori "${kategoriForm.nama}" diperbarui.`);
    } else {
      setKategoriList((prev) => [
        ...prev,
        { ...kategoriForm, slug: finalSlug, id: `kl-${Date.now()}` },
      ]);
      onNotify(`Kategori "${kategoriForm.nama}" berhasil ditambahkan.`);
    }
    recordSidebarUpdate('lapak', 'kategori');
    setKategoriModalOpen(false);
  };

  const confirmDelete = () => {
    if (!deleteTarget) return;
    const { type, ids } = deleteTarget;
    if (type === 'pelapak') {
      const blocked = ids.some((id) => (productCountByPelapak[id] ?? 0) > 0);
      if (blocked) {
        onNotify('Pelapak yang masih memiliki produk aktif tidak dapat dihapus. Hapus produknya terlebih dahulu.');
        setDeleteTarget(null);
        return;
      }
      setPelapakList((prev) => prev.filter((p) => !ids.includes(p.id)));
      onNotify(`${ids.length} pelapak berhasil dihapus.`);
    } else if (type === 'produk') {
      setProdukList((prev) => prev.filter((p) => !ids.includes(p.id)));
      onNotify(`${ids.length} produk berhasil dihapus.`);
    } else {
      const blocked = ids.some((id) => (productCountByKategori[id] ?? 0) > 0);
      if (blocked) {
        onNotify('Kategori yang masih digunakan oleh produk tidak dapat dihapus.');
        setDeleteTarget(null);
        return;
      }
      setKategoriList((prev) => prev.filter((k) => !ids.includes(k.id)));
      onNotify(`${ids.length} kategori berhasil dihapus.`);
    }
    setSelectedIds([]);
    setDeleteTarget(null);
  };

  const activePelapakCount = pelapakList.filter((p) => p.status === 'Aktif').length;
  const activeProdukCount = produkList.filter((p) => p.status === 'Aktif').length;

  const tabs: { id: LapakTab; label: string; count: number; icon: typeof Store }[] = [
    { id: 'pelapak', label: 'Pelapak', count: pelapakList.length, icon: Store },
    { id: 'produk', label: 'Produk', count: produkList.length, icon: Tag },
    { id: 'kategori', label: 'Kategori', count: kategoriList.length, icon: Tag },
  ];

  return (
    <div className="space-y-3">
      <ModuleSummaryCards
        items={[
          {
            label: 'Total Pelapak',
            value: pelapakList.length,
            subtitle: `${activePelapakCount} aktif berjualan`,
            accent: 'green',
          },
          {
            label: 'Pelapak Aktif',
            value: activePelapakCount,
            subtitle:
              pelapakList.length > 0
                ? `${Math.round((activePelapakCount / pelapakList.length) * 100)}% dari terdaftar`
                : 'belum ada pelapak',
            accent: 'blue',
            highlight: true,
          },
          {
            label: 'Total Produk',
            value: produkList.length,
            subtitle: `dalam ${kategoriList.length} kategori lapak`,
            accent: 'purple',
          },
          {
            label: 'Produk Tayang',
            value: activeProdukCount,
            subtitle: `${produkList.length - activeProdukCount} tidak aktif / arsip`,
            accent: 'amber',
          },
        ]}
      />

      {/* Main OpenSID Tabbed Container matching demosid.opendesa.id/lapak_admin/pelapak */}
      <div className="rounded-sm border border-[#d2d6de] border-t-[3px] border-t-[#3c8dbc] bg-white overflow-hidden">
        {/* Top Navigation Tabs + Pengaturan Button */}
        <div className="flex flex-wrap items-center justify-between border-b border-[#d2d6de] bg-[#f9fafc]">
          <div className="flex flex-wrap items-center">
            {tabs.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => switchTab(tab.id)}
                  className={`inline-flex h-[42px] items-center gap-2 border-r border-[#e5e7eb] px-4 text-[12.5px] transition-colors ${
                    isActive
                      ? 'bg-white font-bold text-[#3c8dbc] border-b-2 border-b-[#3c8dbc] -mb-px'
                      : 'font-medium text-[#555] hover:bg-white/70 hover:text-[#222]'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`inline-flex min-w-[20px] items-center justify-center rounded-sm px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                      isActive
                        ? 'bg-[#3c8dbc] text-white'
                        : 'bg-slate-200 text-slate-700'
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className="mr-3 my-1.5 inline-flex items-center gap-1.5 rounded-sm border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
          >
            <Settings className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Pengaturan</span>
          </button>
        </div>

        {/* Action Toolbar */}
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 px-4 py-3">
          <button
            type="button"
            onClick={() => {
              if (activeTab === 'pelapak') openAddPelapak();
              else if (activeTab === 'produk') openAddProduk();
              else openAddKategori();
            }}
            className="inline-flex items-center gap-1.5 rounded-sm bg-[#00a65a] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#008d4c]"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              Tambah {activeTab === 'pelapak' ? 'Pelapak' : activeTab === 'produk' ? 'Produk' : 'Kategori'}
            </span>
          </button>

          <button
            type="button"
            disabled={selectedIds.length === 0}
            onClick={() =>
              setDeleteTarget({
                type: activeTab,
                ids: selectedIds,
                label: `${selectedIds.length} data ${activeTab} terpilih`,
              })
            }
            className="inline-flex items-center gap-1.5 rounded-sm bg-[#dd4b39] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#c23321] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Hapus Data Terpilih</span>
          </button>
        </div>

        {/* Filter & Search Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
              className="rounded-sm border border-slate-300 bg-white px-2.5 py-1.5 text-xs focus:border-[#3c8dbc] focus:outline-none"
            >
              <option value="Semua">Semua Status</option>
              <option value="Aktif">Aktif</option>
              <option value="Tidak Aktif">Tidak Aktif</option>
            </select>

            {activeTab === 'produk' && (
              <>
                <select
                  value={filterPelapakId}
                  onChange={(e) => setFilterPelapakId(e.target.value)}
                  className="rounded-sm border border-slate-300 bg-white px-2.5 py-1.5 text-xs focus:border-[#3c8dbc] focus:outline-none"
                >
                  <option value="semua">Semua Pelapak</option>
                  {pelapakList.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.namaUsaha || p.nama}
                    </option>
                  ))}
                </select>

                <select
                  value={filterKategoriId}
                  onChange={(e) => setFilterKategoriId(e.target.value)}
                  className="rounded-sm border border-slate-300 bg-white px-2.5 py-1.5 text-xs focus:border-[#3c8dbc] focus:outline-none"
                >
                  <option value="semua">Semua Kategori</option>
                  {kategoriList.map((k) => (
                    <option key={k.id} value={k.id}>
                      {k.nama}
                    </option>
                  ))}
                </select>
              </>
            )}

            <label className="ml-1 inline-flex items-center gap-1.5 text-slate-600">
              <span>Tampilkan</span>
              <select
                value={pageSize}
                onChange={(e) => setPageSize(Number(e.target.value))}
                className="rounded-sm border border-slate-300 bg-white px-2 py-1 text-xs"
              >
                <option value={10}>10</option>
                <option value={25}>25</option>
                <option value={50}>50</option>
              </select>
              <span>entri</span>
            </label>
          </div>

          <div className="relative w-full sm:w-60">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari..."
              className="w-full rounded-sm border border-slate-300 py-1.5 pl-3 pr-8 text-xs focus:border-[#3c8dbc] focus:outline-none"
            />
            <Search
              className="absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
          </div>
        </div>

        {/* Data Tables */}
        <div className="overflow-x-auto px-4 pb-4">
          {activeTab === 'pelapak' && (
            <table className="w-full border-collapse border border-slate-200 text-xs">
              <thead className="bg-[#cfd4da] text-slate-800">
                <tr>
                  <th className="w-8 border border-slate-200 px-2 py-2 text-center">
                    <input
                      type="checkbox"
                      checked={allChecked}
                      onChange={toggleAll}
                      aria-label="Pilih semua pelapak"
                    />
                  </th>
                  <th className="w-10 border border-slate-200 px-2 py-2 text-center font-bold">NO</th>
                  <th className="w-28 border border-slate-200 px-2 py-2 text-center font-bold">AKSI</th>
                  <th className="border border-slate-200 px-3 py-2 text-left font-bold">PELAPAK</th>
                  <th className="border border-slate-200 px-3 py-2 text-left font-bold">TELEPON / WA</th>
                  <th className="border border-slate-200 px-3 py-2 text-center font-bold">JUMLAH PRODUK</th>
                  <th className="border border-slate-200 px-3 py-2 text-center font-bold">STATUS</th>
                </tr>
              </thead>
              <tbody>
                {filteredPelapak.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="border border-slate-200 py-8 text-center text-slate-500">
                      Data pelapak tidak ditemukan.
                    </td>
                  </tr>
                ) : (
                  filteredPelapak.slice(0, pageSize).map((p, idx) => {
                    const count = productCountByPelapak[p.id] ?? 0;
                    return (
                      <tr key={p.id} className={idx % 2 === 1 ? 'bg-slate-50' : 'bg-white'}>
                        <td className="border border-slate-200 px-2 py-2 text-center">
                          <input
                            type="checkbox"
                            checked={selectedIds.includes(p.id)}
                            onChange={() => toggleOne(p.id)}
                            aria-label={`Pilih ${p.nama}`}
                          />
                        </td>
                        <td className="border border-slate-200 px-2 py-2 text-center font-mono">
                          {idx + 1}
                        </td>
                        <td className="border border-slate-200 px-2 py-2">
                          <div className="flex items-center justify-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditPelapak(p)}
                              title="Ubah Pelapak"
                              className="inline-flex h-6 w-6 items-center justify-center rounded-sm bg-[#f39c12] text-white hover:bg-[#d68910]"
                            >
                              <Pencil className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const nextStatus = p.status === 'Aktif' ? 'Tidak Aktif' : 'Aktif';
                                setPelapakList((prev) =>
                                  prev.map((item) =>
                                    item.id === p.id ? { ...item, status: nextStatus } : item
                                  )
                                );
                                recordSidebarUpdate('lapak', 'pelapak');
                                onNotify(`Status "${p.namaUsaha || p.nama}" diubah menjadi ${nextStatus}.`);
                              }}
                              title={p.status === 'Aktif' ? 'Nonaktifkan Pelapak' : 'Aktifkan Pelapak'}
                              className="inline-flex h-6 w-6 items-center justify-center rounded-sm bg-[#605ca8] text-white hover:bg-[#555299]"
                            >
                              {p.status === 'Aktif' ? (
                                <Unlock className="h-3 w-3" />
                              ) : (
                                <Lock className="h-3 w-3" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setDeleteTarget({
                                  type: 'pelapak',
                                  ids: [p.id],
                                  label: p.namaUsaha || p.nama,
                                })
                              }
                              title="Hapus Pelapak"
                              className="inline-flex h-6 w-6 items-center justify-center rounded-sm bg-[#dd4b39] text-white hover:bg-[#c23321]"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        </td>
                        <td className="border border-slate-200 px-3 py-2">
                          <div className="font-semibold text-slate-900">{p.namaUsaha || p.nama}</div>
                          <div className="text-[11px] text-slate-500">
                            {p.nama}
                            {p.alamat ? ` · ${p.alamat}` : ''}
                          </div>
                        </td>
                        <td className="border border-slate-200 px-3 py-2 font-mono">
                          <a
                            href={toWhatsAppUrl(p.telepon, settings.pesanDefault)}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-[#00a65a] hover:underline"
                          >
                            <MessageCircle className="h-3 w-3" aria-hidden="true" />
                            <span>{p.telepon || '-'}</span>
                          </a>
                        </td>
                        <td className="border border-slate-200 px-3 py-2 text-center">
                          <button
                            type="button"
                            onClick={() => {
                              setFilterPelapakId(p.id);
                              switchTab('produk');
                            }}
                            className="inline-flex min-w-[28px] items-center justify-center rounded-sm bg-[#3c8dbc]/10 px-2 py-0.5 font-mono font-semibold text-[#3c8dbc] hover:bg-[#3c8dbc]/20"
                            title="Lihat daftar produk pelapak ini"
                          >
                            {count}
                          </button>
                        </td>
                        <td className="border border-slate-200 px-3 py-2 text-center">
                          <button
                            type="button"
                            onClick={() => {
                              const nextStatus = p.status === 'Aktif' ? 'Tidak Aktif' : 'Aktif';
                              setPelapakList((prev) =>
                                prev.map((item) =>
                                  item.id === p.id ? { ...item, status: nextStatus } : item
                                )
                              );
                              recordSidebarUpdate('lapak', 'pelapak');
                              onNotify(`Status "${p.namaUsaha || p.nama}" diubah menjadi ${nextStatus}.`);
                            }}
                            title="Klik untuk ubah status"
                            className={`inline-block cursor-pointer rounded-sm px-2 py-0.5 text-[10.5px] font-semibold text-white transition-opacity hover:opacity-85 ${
                              p.status === 'Aktif' ? 'bg-[#00a65a]' : 'bg-[#dd4b39]'
                            }`}
                          >
                            {p.status}
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          )}

          {activeTab === 'produk' && (
            <table className="w-full border-collapse border border-slate-200 text-xs">
              <thead className="bg-[#cfd4da] text-slate-800">
                <tr>
                  <th className="w-8 border border-slate-200 px-2 py-2 text-center">
                    <input
                      type="checkbox"
                      checked={allChecked}
                      onChange={toggleAll}
                      aria-label="Pilih semua produk"
                    />
                  </th>
                  <th className="w-10 border border-slate-200 px-2 py-2 text-center font-bold">NO</th>
                  <th className="w-28 border border-slate-200 px-2 py-2 text-center font-bold">AKSI</th>
                  <th className="border border-slate-200 px-3 py-2 text-left font-bold">PRODUK</th>
                  <th className="border border-slate-200 px-3 py-2 text-left font-bold">KATEGORI</th>
                  <th className="border border-slate-200 px-3 py-2 text-left font-bold">PELAPAK</th>
                  <th className="border border-slate-200 px-3 py-2 text-right font-bold">HARGA</th>
                  <th className="border border-slate-200 px-3 py-2 text-center font-bold">STOK</th>
                  <th className="border border-slate-200 px-3 py-2 text-center font-bold">STATUS</th>
                </tr>
              </thead>
              <tbody>
                {filteredProduk.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="border border-slate-200 py-8 text-center text-slate-500">
                      Data produk tidak ditemukan.
                    </td>
                  </tr>
                ) : (
                  filteredProduk.slice(0, pageSize).map((pr, idx) => {
                    const pelapak = pelapakById[pr.pelapakId];
                    const kat = kategoriById[pr.kategoriId];
                    return (
                      <tr key={pr.id} className={idx % 2 === 1 ? 'bg-slate-50' : 'bg-white'}>
                        <td className="border border-slate-200 px-2 py-2 text-center">
                          <input
                            type="checkbox"
                            checked={selectedIds.includes(pr.id)}
                            onChange={() => toggleOne(pr.id)}
                            aria-label={`Pilih ${pr.nama}`}
                          />
                        </td>
                        <td className="border border-slate-200 px-2 py-2 text-center font-mono">
                          {idx + 1}
                        </td>
                        <td className="border border-slate-200 px-2 py-2">
                          <div className="flex items-center justify-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditProduk(pr)}
                              title="Ubah Produk"
                              className="inline-flex h-6 w-6 items-center justify-center rounded-sm bg-[#f39c12] text-white hover:bg-[#d68910]"
                            >
                              <Pencil className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const nextStatus = pr.status === 'Aktif' ? 'Tidak Aktif' : 'Aktif';
                                setProdukList((prev) =>
                                  prev.map((item) =>
                                    item.id === pr.id ? { ...item, status: nextStatus } : item
                                  )
                                );
                                recordSidebarUpdate('lapak', 'produk');
                                onNotify(`Status produk "${pr.nama}" diubah menjadi ${nextStatus}.`);
                              }}
                              title={pr.status === 'Aktif' ? 'Sembunyikan Produk' : 'Tayangkan Produk'}
                              className="inline-flex h-6 w-6 items-center justify-center rounded-sm bg-[#605ca8] text-white hover:bg-[#555299]"
                            >
                              {pr.status === 'Aktif' ? (
                                <Unlock className="h-3 w-3" />
                              ) : (
                                <Lock className="h-3 w-3" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setDeleteTarget({
                                  type: 'produk',
                                  ids: [pr.id],
                                  label: pr.nama,
                                })
                              }
                              title="Hapus Produk"
                              className="inline-flex h-6 w-6 items-center justify-center rounded-sm bg-[#dd4b39] text-white hover:bg-[#c23321]"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        </td>
                        <td className="border border-slate-200 px-3 py-2">
                          <div className="font-semibold text-slate-900">{pr.nama}</div>
                          {pr.deskripsi && (
                            <div className="text-[11px] text-slate-500 line-clamp-1">
                              {pr.deskripsi}
                            </div>
                          )}
                        </td>
                        <td className="border border-slate-200 px-3 py-2">{kat?.nama ?? '-'}</td>
                        <td className="border border-slate-200 px-3 py-2">
                          {pelapak?.namaUsaha || pelapak?.nama || '-'}
                        </td>
                        <td className="border border-slate-200 px-3 py-2 text-right font-mono font-semibold whitespace-nowrap">
                          {formatRupiah(pr.harga)} / {pr.satuan}
                        </td>
                        <td className="border border-slate-200 px-3 py-2 text-center font-mono">
                          {pr.stok}
                        </td>
                        <td className="border border-slate-200 px-3 py-2 text-center">
                          <button
                            type="button"
                            onClick={() => {
                              const nextStatus = pr.status === 'Aktif' ? 'Tidak Aktif' : 'Aktif';
                              setProdukList((prev) =>
                                prev.map((item) =>
                                  item.id === pr.id ? { ...item, status: nextStatus } : item
                                )
                              );
                              recordSidebarUpdate('lapak', 'produk');
                              onNotify(`Status produk "${pr.nama}" diubah menjadi ${nextStatus}.`);
                            }}
                            title="Klik untuk ubah status"
                            className={`inline-block cursor-pointer rounded-sm px-2 py-0.5 text-[10.5px] font-semibold text-white transition-opacity hover:opacity-85 ${
                              pr.status === 'Aktif' ? 'bg-[#00a65a]' : 'bg-[#dd4b39]'
                            }`}
                          >
                            {pr.status}
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          )}

          {activeTab === 'kategori' && (
            <table className="w-full border-collapse border border-slate-200 text-xs">
              <thead className="bg-[#cfd4da] text-slate-800">
                <tr>
                  <th className="w-8 border border-slate-200 px-2 py-2 text-center">
                    <input
                      type="checkbox"
                      checked={allChecked}
                      onChange={toggleAll}
                      aria-label="Pilih semua kategori"
                    />
                  </th>
                  <th className="w-10 border border-slate-200 px-2 py-2 text-center font-bold">NO</th>
                  <th className="w-28 border border-slate-200 px-2 py-2 text-center font-bold">AKSI</th>
                  <th className="border border-slate-200 px-3 py-2 text-left font-bold">NAMA KATEGORI</th>
                  <th className="border border-slate-200 px-3 py-2 text-left font-bold">SLUG</th>
                  <th className="border border-slate-200 px-3 py-2 text-center font-bold">PRODUK</th>
                  <th className="border border-slate-200 px-3 py-2 text-center font-bold">STATUS</th>
                </tr>
              </thead>
              <tbody>
                {filteredKategori.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="border border-slate-200 py-8 text-center text-slate-500">
                      Data kategori tidak ditemukan.
                    </td>
                  </tr>
                ) : (
                  filteredKategori.slice(0, pageSize).map((kat, idx) => (
                    <tr key={kat.id} className={idx % 2 === 1 ? 'bg-slate-50' : 'bg-white'}>
                      <td className="border border-slate-200 px-2 py-2 text-center">
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(kat.id)}
                          onChange={() => toggleOne(kat.id)}
                          aria-label={`Pilih ${kat.nama}`}
                        />
                      </td>
                      <td className="border border-slate-200 px-2 py-2 text-center font-mono">
                        {idx + 1}
                      </td>
                      <td className="border border-slate-200 px-2 py-2">
                        <div className="flex items-center justify-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditKategori(kat)}
                            title="Ubah Kategori"
                            className="inline-flex h-6 w-6 items-center justify-center rounded-sm bg-[#f39c12] text-white hover:bg-[#d68910]"
                          >
                            <Pencil className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const nextStatus = kat.status === 'Aktif' ? 'Tidak Aktif' : 'Aktif';
                              setKategoriList((prev) =>
                                prev.map((item) =>
                                  item.id === kat.id ? { ...item, status: nextStatus } : item
                                )
                              );
                              recordSidebarUpdate('lapak', 'kategori');
                              onNotify(`Status kategori "${kat.nama}" diubah menjadi ${nextStatus}.`);
                            }}
                            className="inline-flex h-6 w-6 items-center justify-center rounded-sm bg-[#605ca8] text-white hover:bg-[#555299]"
                          >
                            {kat.status === 'Aktif' ? (
                              <Unlock className="h-3 w-3" />
                            ) : (
                              <Lock className="h-3 w-3" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setDeleteTarget({
                                type: 'kategori',
                                ids: [kat.id],
                                label: kat.nama,
                              })
                            }
                            title="Hapus Kategori"
                            className="inline-flex h-6 w-6 items-center justify-center rounded-sm bg-[#dd4b39] text-white hover:bg-[#c23321]"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      </td>
                      <td className="border border-slate-200 px-3 py-2 font-semibold text-slate-900">
                        {kat.nama}
                      </td>
                      <td className="border border-slate-200 px-3 py-2 font-mono text-slate-600">
                        {kat.slug}
                      </td>
                      <td className="border border-slate-200 px-3 py-2 text-center font-mono">
                        {productCountByKategori[kat.id] ?? 0}
                      </td>
                      <td className="border border-slate-200 px-3 py-2 text-center">
                        <button
                          type="button"
                          onClick={() => {
                            const nextStatus = kat.status === 'Aktif' ? 'Tidak Aktif' : 'Aktif';
                            setKategoriList((prev) =>
                              prev.map((item) =>
                                item.id === kat.id ? { ...item, status: nextStatus } : item
                              )
                            );
                            recordSidebarUpdate('lapak', 'kategori');
                            onNotify(`Status kategori "${kat.nama}" diubah menjadi ${nextStatus}.`);
                          }}
                          title="Klik untuk ubah status"
                          className={`inline-block cursor-pointer rounded-sm px-2 py-0.5 text-[10.5px] font-semibold text-white transition-opacity hover:opacity-85 ${
                            kat.status === 'Aktif' ? 'bg-[#00a65a]' : 'bg-[#dd4b39]'
                          }`}
                        >
                          {kat.status}
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}

          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-slate-500">
            <span>
              Menampilkan{' '}
              {activeTab === 'pelapak'
                ? Math.min(pageSize, filteredPelapak.length)
                : activeTab === 'produk'
                  ? Math.min(pageSize, filteredProduk.length)
                  : Math.min(pageSize, filteredKategori.length)}{' '}
              dari{' '}
              {activeTab === 'pelapak'
                ? filteredPelapak.length
                : activeTab === 'produk'
                  ? filteredProduk.length
                  : filteredKategori.length}{' '}
              entri
            </span>
            {activeTab === 'produk' && filterPelapakId !== 'semua' && (
              <button
                type="button"
                onClick={() => setFilterPelapakId('semua')}
                className="font-semibold text-[#3c8dbc] hover:underline"
              >
                Tampilkan semua pelapak
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Modal: Tambah/Ubah Pelapak */}
      {pelapakModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4"
          onClick={() => setPelapakModalOpen(false)}
        >
          <form
            onSubmit={submitPelapak}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-sm bg-white border border-slate-200 shadow-xl overflow-hidden"
          >
            <div className="flex items-center justify-between bg-[#3c8dbc] px-4 py-2.5 text-white">
              <span className="text-sm font-bold">
                {editingPelapak ? 'Ubah Data Pelapak' : 'Tambah Pelapak Baru'}
              </span>
              <button type="button" onClick={() => setPelapakModalOpen(false)}>
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-4 space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Nama Pemilik *</label>
                <input
                  type="text"
                  required
                  value={pelapakForm.nama}
                  onChange={(e) => setPelapakForm({ ...pelapakForm, nama: e.target.value })}
                  className="w-full rounded-sm border border-slate-300 px-2.5 py-1.5"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Nama Usaha / Toko</label>
                <input
                  type="text"
                  value={pelapakForm.namaUsaha}
                  onChange={(e) => setPelapakForm({ ...pelapakForm, namaUsaha: e.target.value })}
                  className="w-full rounded-sm border border-slate-300 px-2.5 py-1.5"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">NIK</label>
                  <input
                    type="text"
                    value={pelapakForm.nik}
                    onChange={(e) => setPelapakForm({ ...pelapakForm, nik: e.target.value })}
                    className="w-full rounded-sm border border-slate-300 px-2.5 py-1.5 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">No. Telepon / WA</label>
                  <input
                    type="text"
                    value={pelapakForm.telepon}
                    onChange={(e) => setPelapakForm({ ...pelapakForm, telepon: e.target.value })}
                    placeholder="0812xxxxxxxx"
                    className="w-full rounded-sm border border-slate-300 px-2.5 py-1.5 font-mono"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Alamat / Dusun</label>
                <input
                  type="text"
                  value={pelapakForm.alamat}
                  onChange={(e) => setPelapakForm({ ...pelapakForm, alamat: e.target.value })}
                  className="w-full rounded-sm border border-slate-300 px-2.5 py-1.5"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Status</label>
                <select
                  value={pelapakForm.status}
                  onChange={(e) =>
                    setPelapakForm({
                      ...pelapakForm,
                      status: e.target.value as 'Aktif' | 'Tidak Aktif',
                    })
                  }
                  className="w-full rounded-sm border border-slate-300 px-2.5 py-1.5"
                >
                  <option value="Aktif">Aktif</option>
                  <option value="Tidak Aktif">Tidak Aktif</option>
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2 border-t border-slate-200 bg-slate-50 px-4 py-2.5">
              <button
                type="button"
                onClick={() => setPelapakModalOpen(false)}
                className="rounded-sm border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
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

      {/* Modal: Tambah/Ubah Produk */}
      {produkModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4"
          onClick={() => setProdukModalOpen(false)}
        >
          <form
            onSubmit={submitProduk}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-sm bg-white border border-slate-200 shadow-xl overflow-hidden"
          >
            <div className="flex items-center justify-between bg-[#3c8dbc] px-4 py-2.5 text-white">
              <span className="text-sm font-bold">
                {editingProduk ? 'Ubah Produk' : 'Tambah Produk Baru'}
              </span>
              <button type="button" onClick={() => setProdukModalOpen(false)}>
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-4 space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Nama Produk *</label>
                <input
                  type="text"
                  required
                  value={produkForm.nama}
                  onChange={(e) => setProdukForm({ ...produkForm, nama: e.target.value })}
                  className="w-full rounded-sm border border-slate-300 px-2.5 py-1.5"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Pelapak *</label>
                  <select
                    required
                    value={produkForm.pelapakId}
                    onChange={(e) => setProdukForm({ ...produkForm, pelapakId: e.target.value })}
                    className="w-full rounded-sm border border-slate-300 px-2.5 py-1.5"
                  >
                    {pelapakList.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.namaUsaha || p.nama}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Kategori *</label>
                  <select
                    required
                    value={produkForm.kategoriId}
                    onChange={(e) => setProdukForm({ ...produkForm, kategoriId: e.target.value })}
                    className="w-full rounded-sm border border-slate-300 px-2.5 py-1.5"
                  >
                    {kategoriList.map((k) => (
                      <option key={k.id} value={k.id}>
                        {k.nama}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Harga (Rp)</label>
                  <input
                    type="number"
                    min="0"
                    value={produkForm.harga}
                    onChange={(e) =>
                      setProdukForm({ ...produkForm, harga: Number(e.target.value) || 0 })
                    }
                    className="w-full rounded-sm border border-slate-300 px-2.5 py-1.5 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Satuan</label>
                  <input
                    type="text"
                    value={produkForm.satuan}
                    onChange={(e) => setProdukForm({ ...produkForm, satuan: e.target.value })}
                    className="w-full rounded-sm border border-slate-300 px-2.5 py-1.5"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Stok</label>
                  <input
                    type="number"
                    min="0"
                    value={produkForm.stok}
                    onChange={(e) =>
                      setProdukForm({ ...produkForm, stok: Number(e.target.value) || 0 })
                    }
                    className="w-full rounded-sm border border-slate-300 px-2.5 py-1.5 font-mono"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Deskripsi</label>
                <textarea
                  rows={2}
                  value={produkForm.deskripsi}
                  onChange={(e) => setProdukForm({ ...produkForm, deskripsi: e.target.value })}
                  className="w-full rounded-sm border border-slate-300 px-2.5 py-1.5"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Status</label>
                <select
                  value={produkForm.status}
                  onChange={(e) =>
                    setProdukForm({
                      ...produkForm,
                      status: e.target.value as 'Aktif' | 'Tidak Aktif',
                    })
                  }
                  className="w-full rounded-sm border border-slate-300 px-2.5 py-1.5"
                >
                  <option value="Aktif">Aktif</option>
                  <option value="Tidak Aktif">Tidak Aktif</option>
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2 border-t border-slate-200 bg-slate-50 px-4 py-2.5">
              <button
                type="button"
                onClick={() => setProdukModalOpen(false)}
                className="rounded-sm border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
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

      {/* Modal: Tambah/Ubah Kategori */}
      {kategoriModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4"
          onClick={() => setKategoriModalOpen(false)}
        >
          <form
            onSubmit={submitKategori}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-sm bg-white border border-slate-200 shadow-xl overflow-hidden"
          >
            <div className="flex items-center justify-between bg-[#3c8dbc] px-4 py-2.5 text-white">
              <span className="text-sm font-bold">
                {editingKategori ? 'Ubah Kategori' : 'Tambah Kategori'}
              </span>
              <button type="button" onClick={() => setKategoriModalOpen(false)}>
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-4 space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Nama Kategori *</label>
                <input
                  type="text"
                  required
                  value={kategoriForm.nama}
                  onChange={(e) =>
                    setKategoriForm({
                      ...kategoriForm,
                      nama: e.target.value,
                      slug: toSlug(e.target.value),
                    })
                  }
                  className="w-full rounded-sm border border-slate-300 px-2.5 py-1.5"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Slug URL</label>
                <input
                  type="text"
                  value={kategoriForm.slug}
                  onChange={(e) => setKategoriForm({ ...kategoriForm, slug: e.target.value })}
                  className="w-full rounded-sm border border-slate-300 px-2.5 py-1.5 font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Status</label>
                <select
                  value={kategoriForm.status}
                  onChange={(e) =>
                    setKategoriForm({
                      ...kategoriForm,
                      status: e.target.value as 'Aktif' | 'Tidak Aktif',
                    })
                  }
                  className="w-full rounded-sm border border-slate-300 px-2.5 py-1.5"
                >
                  <option value="Aktif">Aktif</option>
                  <option value="Tidak Aktif">Tidak Aktif</option>
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2 border-t border-slate-200 bg-slate-50 px-4 py-2.5">
              <button
                type="button"
                onClick={() => setKategoriModalOpen(false)}
                className="rounded-sm border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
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

      {/* Modal: Pengaturan Lapak */}
      {settingsOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4"
          onClick={() => setSettingsOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-sm bg-white border border-slate-200 shadow-xl overflow-hidden"
          >
            <div className="flex items-center justify-between bg-[#605ca8] px-4 py-2.5 text-white">
              <span className="text-sm font-bold">Pengaturan Lapak</span>
              <button type="button" onClick={() => setSettingsOpen(false)}>
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-4 space-y-3 text-xs">
              <label className="flex items-center gap-2 font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={settings.tampilWa}
                  onChange={(e) => setSettings({ ...settings, tampilWa: e.target.checked })}
                />
                <span>Tampilkan tautan WhatsApp pelapak</span>
              </label>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Produk per halaman
                </label>
                <input
                  type="number"
                  min={4}
                  max={50}
                  value={settings.produkPerHalaman}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      produkPerHalaman: Math.max(4, Number(e.target.value) || 12),
                    })
                  }
                  className="w-full rounded-sm border border-slate-300 px-2.5 py-1.5 font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Pesan WhatsApp Default
                </label>
                <textarea
                  rows={2}
                  value={settings.pesanDefault}
                  onChange={(e) => setSettings({ ...settings, pesanDefault: e.target.value })}
                  className="w-full rounded-sm border border-slate-300 px-2.5 py-1.5"
                />
              </div>
            </div>
            <div className="flex justify-end border-t border-slate-200 bg-slate-50 px-4 py-2.5">
              <button
                type="button"
                onClick={() => {
                  setSettingsOpen(false);
                  onNotify('Pengaturan lapak berhasil disimpan.');
                }}
                className="rounded-sm bg-[#00a65a] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#008d4c]"
              >
                Simpan Pengaturan
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Konfirmasi Hapus */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4"
          onClick={() => setDeleteTarget(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-sm bg-white border border-slate-200 shadow-xl overflow-hidden"
          >
            <div className="bg-[#dd4b39] px-4 py-2.5 text-sm font-bold text-white">
              Konfirmasi Hapus
            </div>
            <div className="p-4 text-xs text-slate-700">
              Apakah Anda yakin ingin menghapus <strong>{deleteTarget.label}</strong>? Tindakan ini tidak dapat dibatalkan.
            </div>
            <div className="flex justify-end gap-2 border-t border-slate-200 bg-slate-50 px-4 py-2.5">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="rounded-sm border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                className="rounded-sm bg-[#dd4b39] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#c23321]"
              >
                Hapus
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
