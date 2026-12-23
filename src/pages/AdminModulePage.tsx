import { type FormEvent, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Database,
  Download,
  Plus,
  Printer,
  RotateCcw,
  Search,
  Trash2,
} from 'lucide-react';
import { AdminLayout } from '../components/AdminLayout';
import {
  AdminDataTable,
  type DataTableRecord,
} from '../components/AdminDataTable';
import {
  buildTableSummaryCards,
  ModuleSummaryCards,
} from '../components/ModuleSummaryCards';
import { MediaSosialPanel } from '../components/MediaSosialPanel';
import {
  type AppearanceTab,
  WebAppearanceEditor,
} from '../components/WebAppearanceEditor';
import {
  CetakSuratPanel,
  DataKepuasanPanel,
  PanduanSuratPanel,
  PengaturanFormPanel,
  PengaturanModulPanel,
  PersetujuanIzinPanel,
  QrCodePanel,
  SinkronisasiOpenDkPanel,
  TokenSatuDataPanel,
} from '../components/AdminSpecialPanels';
import { KeluargaPanel } from '../components/KeluargaPanel';
import { PendudukPanel } from '../components/PendudukPanel';
import { RumahTanggaPanel } from '../components/RumahTanggaPanel';
import { InventarisPanel } from '../components/InventarisPanel';
import { PengaturanSuratPanel } from '../components/PengaturanSuratPanel';

import { CalonPemilihPanel } from '../components/CalonPemilihPanel';
import { StatistikKependudukanPanel } from '../components/StatistikKependudukanPanel';
import { LaporanBulananPanel } from '../components/LaporanBulananPanel';
import { LaporanRentanPanel } from '../components/LaporanRentanPanel';
import { LapakAdminPanel } from '../components/LapakAdminPanel';
import { KeuanganPanel } from '../components/KeuanganPanel';
import { KesehatanPanel } from '../components/KesehatanPanel';
import { PertanahanPanel } from '../components/PertanahanPanel';
import { usePortal } from '../context/PortalContext';
import { ADMIN_SIDEBAR_MENU } from '../data/adminMenu';
import { MODULE_TABLE_SCHEMAS } from '../data/adminModuleConfigs';
import type { LetterRequest, SocialLinks } from '../data/initialSeed';
import { downloadExcelTemplate } from '../utils/exportTemplate';
import { formatArticleDate, formatNumberID } from '../utils/formatters';
import { recordSidebarUpdate } from '../utils/sidebarNotifications';
import { useAppSettings } from '../utils/appSettings';
import { emitDataUpdated, withLocalPreviewNote } from '../utils/populationRepository';

const RECORDS_STORAGE_KEY = 'opensid_admin_module_records_v1';

const DEFAULT_MEDIA_SOSIAL: DataTableRecord[] = [
  { id: 'sos-fb', nama: 'Facebook', url: 'https://facebook.com', status: 'Tidak Aktif' },
  { id: 'sos-ig', nama: 'Instagram', url: 'https://instagram.com', status: 'Tidak Aktif' },
  { id: 'sos-tw', nama: 'X / Twitter', url: 'https://x.com', status: 'Tidak Aktif' },
  { id: 'sos-wa', nama: 'WhatsApp', url: 'https://wa.me/', status: 'Tidak Aktif' },
  { id: 'sos-yt', nama: 'YouTube', url: 'https://youtube.com', status: 'Tidak Aktif' },
];

function readAllRecords(): Record<string, DataTableRecord[]> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(RECORDS_STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, DataTableRecord[]>;
  } catch {
    return {};
  }
}

export function AdminModulePage() {
  const { moduleId = '', subId = '' } = useParams<{
    moduleId: string;
    subId?: string;
  }>();
  const navigate = useNavigate();
  const {
    state,
    addArticle,
    deleteArticle,
    updateLetterStatus,
    updatePopulation,
    updateSocialLinks,
    loadDummyData,
    resetToFreshInstall,
  } = usePortal();
  const { app } = useAppSettings();

  const group = ADMIN_SIDEBAR_MENU.find((g) => g.id === moduleId);
  const sub = group?.children?.find((c) => c.id === subId);

  const pageTitle =
    moduleId === 'kependudukan' && subId === 'keluarga'
      ? 'Data Keluarga'
      : moduleId === 'kependudukan' && subId === 'calon-pemilih'
        ? 'Daftar Calon Pemilih'
        : sub?.label ?? group?.label ?? 'Modul Admin';
  const breadcrumb =
    moduleId === 'kependudukan' && subId === 'keluarga'
      ? [group?.label ?? 'Kependudukan', 'Data Keluarga']
      : moduleId === 'kependudukan' && subId === 'calon-pemilih'
        ? [group?.label ?? 'Kependudukan', 'Calon Pemilih']
        : sub && group
          ? [group.label, sub.label]
          : [group?.label ?? moduleId];

  const storageKey = subId ? `${moduleId}/${subId}` : `${moduleId}/index`;
  const [store, setStore] = useState<Record<string, DataTableRecord[]>>(() =>
    readAllRecords()
  );

  const schema = MODULE_TABLE_SCHEMAS[storageKey];
  const currentRecords =
    store[storageKey] ??
    (storageKey === 'admin-web/media-sosial'
      ? DEFAULT_MEDIA_SOSIAL
      : schema?.seedRecords ?? []);

  const persistRecordsForKey = (key: string, nextList: DataTableRecord[]) => {
    setStore((prev) => {
      const updated = { ...prev, [key]: nextList };
      try {
        window.localStorage.setItem(RECORDS_STORAGE_KEY, JSON.stringify(updated));
      } catch {
        // Ignore storage quota errors
      }
      return updated;
    });
    const [grp, sId] = key.split('/');
    if (grp) {
      recordSidebarUpdate(grp, sId && sId !== 'index' ? sId : undefined);
    }
    emitDataUpdated(false);
  };

  const persistRecords = (nextList: DataTableRecord[]) => {
    persistRecordsForKey(storageKey, nextList);
  };

  const [innerTab, setInnerTab] = useState<string>('');
  const [letterSearch, setLetterSearch] = useState('');
  const [letterStatusFilter, setLetterStatusFilter] = useState<'all' | LetterRequest['status']>('all');

  useEffect(() => {
    if (moduleId === 'kehadiran') {
      if (subId === 'hari-libur' || subId === 'alasan-keluar' || subId === 'jam-kerja') {
        setInnerTab(subId);
      } else if (subId === 'jadwal-libur') {
        setInnerTab('jam-kerja');
      } else if (subId === 'persetujuan-izin' || subId === 'izin-persetujuan') {
        setInnerTab(subId === 'persetujuan-izin' ? 'persetujuan-izin' : 'pengajuan-izin');
      } else if (subId === 'pengajuan-izin') {
        setInnerTab('pengajuan-izin');
      } else if (subId === 'pengaduan-kehadiran') {
        setInnerTab('pengaduan-kehadiran');
      } else {
        setInnerTab('rekapitulasi');
      }
    } else if (moduleId === 'layanan-surat') {
      if (subId === 'permohonan-surat') {
        setInnerTab('permohonan-surat');
      } else if (subId === 'cetak-surat' || subId === 'cetak-permohonan' || !subId) {
        setInnerTab('cetak-surat');
      } else if (subId === 'daftar-persyaratan' || subId === 'panduan' || subId === 'pengaturan-surat') {
        setInnerTab(subId);
      } else {
        setInnerTab('arsip-layanan');
      }
    } else if (moduleId === 'buku-tamu') {
      if (subId === 'data-kepuasan' || subId === 'pertanyaan' || subId === 'keperluan') {
        setInnerTab(subId);
      } else {
        setInnerTab('data-tamu');
      }
    } else if (moduleId === 'admin-web') {
      if (subId === 'tampilan' || subId === 'galeri') setInnerTab('galeri');
      else if (subId === 'slider' || subId === 'teks-berjalan' || subId === 'tema') setInnerTab(subId);
      else if (subId === 'navigasi' || subId === 'menu') setInnerTab('menu');
      else if (subId === 'widget' || subId === 'sinergi-program' || subId === 'media-sosial') setInnerTab(subId);
      else if (subId === 'kategori') setInnerTab('kategori');
      else setInnerTab('artikel');
    } else if (moduleId === 'pengaturan' && (subId === 'pengguna' || subId === 'grup')) {
      setInnerTab(subId === 'grup' ? 'grup' : 'pengguna');
    } else {
      setInnerTab('');
    }
  }, [moduleId, subId]);

  const renderSchemaTable = (key: string, labelOverride?: string) => {
    const s = MODULE_TABLE_SCHEMAS[key];
    const list = store[key] ?? s?.seedRecords ?? [];
    const subLabel =
      labelOverride ??
      key
        .split('/')[1]
        ?.replace(/-/g, ' ')
        .replace(/\b\w/g, (c) => c.toUpperCase()) ??
      pageTitle;
    return (
      <div className="space-y-3">
        <ModuleSummaryCards
          items={buildTableSummaryCards(list, subLabel, s?.statusLabels)}
        />
        <AdminDataTable
          records={list}
          columns={s?.columns}
          formFields={s?.formFields}
          statusLabels={s?.statusLabels}
          nameLabel="NAMA"
          extraLabel="KETERANGAN"
          addButtonLabel={s?.addButtonLabel ?? 'Tambah'}
          onAdd={(rec) => {
            persistRecordsForKey(key, [...list, { ...rec, id: `${key}-${Date.now()}` }]);
            showNotice(`Data "${rec.nama}" berhasil ditambahkan.`);
          }}
          onUpdate={(id, partial) => {
            persistRecordsForKey(
              key,
              list.map((r) => (r.id === id ? { ...r, ...partial } : r))
            );
            showNotice('Data berhasil diperbarui.');
          }}
          onDeleteMany={(ids) => {
            persistRecordsForKey(
              key,
              list.filter((r) => !ids.includes(r.id))
            );
            showNotice(`${ids.length} data berhasil dihapus.`);
          }}
        />
      </div>
    );
  };

  const renderTabBar = (
    tabs: { id: string; label: string }[],
    active: string
  ) => (
    <div className="flex flex-wrap items-center gap-1 border-b border-[#CBD5E1] bg-[#E8F1F8] px-2 pt-1.5">
      {tabs.map((t) => {
        const isActive = active === t.id;
        return (
          <button
            key={t.id}
            type="button"
            onClick={() => setInnerTab(t.id)}
            className={`relative h-[38px] rounded-t-lg px-4 text-[13px] whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0077B6] ${
              isActive
                ? 'bg-white font-bold text-[#0077B6] border border-[#CBD5E1] border-b-white -mb-px shadow-[0_1px_0_#fff]'
                : 'font-medium text-[#334155] hover:text-[#0F172A] hover:bg-white/65'
            }`}
          >
            {t.label}
          </button>
        );
      })}
    </div>
  );

  const syncSocialLinksFromRecords = (list: DataTableRecord[]) => {
    const next: SocialLinks = {
      facebook: '',
      instagram: '',
      twitter: '',
      whatsapp: '',
      youtube: '',
    };
    for (const rec of list) {
      if (rec.status !== 'Aktif') continue;
      const key = (rec.nama ?? '').toLowerCase();
      const url = (rec.url ?? '').trim();
      if (key.includes('face') || key === 'fb') next.facebook = url || 'https://facebook.com';
      else if (key.includes('insta') || key === 'ig') next.instagram = url || 'https://instagram.com';
      else if (key.includes('twit') || key === 'x' || key.startsWith('x ') || key.includes('x/')) next.twitter = url || 'https://x.com';
      else if (key.includes('whats') || key === 'wa') next.whatsapp = url || 'https://wa.me/6281234567890';
      else if (key.includes('you') || key === 'yt') next.youtube = url || 'https://youtube.com';
    }
    updateSocialLinks(next);
  };

  // Article form
  const [artTitle, setArtTitle] = useState('');
  const [artCategory, setArtCategory] = useState('Berita Desa');
  const [artAuthor, setArtAuthor] = useState('Admin Desa');
  const [artBody, setArtBody] = useState('');
  const [notice, setNotice] = useState('');

  // Population form
  const [popTotal, setPopTotal] = useState(String(state.population.total));
  const [popLaki, setPopLaki] = useState(String(state.population.lakiLaki));
  const [popPerempuan, setPopPerempuan] = useState(String(state.population.perempuan));
  const [popKK, setPopKK] = useState(String(state.population.kepalaKeluarga));

  useEffect(() => {
    setPopTotal(String(state.population.total));
    setPopLaki(String(state.population.lakiLaki));
    setPopPerempuan(String(state.population.perempuan));
    setPopKK(String(state.population.kepalaKeluarga));
  }, [
    state.population.total,
    state.population.lakiLaki,
    state.population.perempuan,
    state.population.kepalaKeluarga,
  ]);

  const showNotice = (msg: string) => {
    setNotice(withLocalPreviewNote(msg));
    window.setTimeout(() => setNotice(''), 4000);
  };

  const handleCreateArticle = (e: FormEvent) => {
    e.preventDefault();
    if (!artTitle.trim() || !artBody.trim()) return;
    const paragraphs = artBody
      .split(/\n+/)
      .map((p) => p.trim())
      .filter(Boolean);
    addArticle({
      title: artTitle.trim(),
      category: artCategory.trim() || 'Berita Desa',
      author: artAuthor.trim() || 'Admin Desa',
      date: new Date().toISOString().slice(0, 10),
      excerpt: paragraphs[0]?.slice(0, 160) || artTitle.trim(),
      content: paragraphs,
    });
    setArtTitle('');
    setArtBody('');
    showNotice('Artikel berhasil diterbitkan dan tampil di halaman awal.');
  };

  const handleSavePop = (e: FormEvent) => {
    e.preventDefault();
    const laki = Math.max(0, Number(popLaki) || 0);
    const perempuan = Math.max(0, Number(popPerempuan) || 0);
    const kk = Math.max(0, Number(popKK) || 0);
    const total = Math.max(0, Number(popTotal) || laki + perempuan);
    updatePopulation({ total, lakiLaki: laki, perempuan, kepalaKeluarga: kk });
    showNotice('Statistik penduduk berhasil disimpan.');
  };

  const handleExportBackup = () => {
    const blob = new Blob([JSON.stringify({ portal: state, modules: store }, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `backup-opensid-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showNotice('Backup JSON berhasil diunduh.');
  };

  const renderContent = () => {
    // 1–4. Consolidated Admin Web (4 concise tabbed groups instead of 13 menus)
    if (moduleId === 'admin-web') {
      const renderMediaSosial = () => {
        const key = 'admin-web/media-sosial';
        const list = store[key] ?? DEFAULT_MEDIA_SOSIAL;
        return (
          <MediaSosialPanel
            records={list}
            onAdd={(rec) => {
              const nextList = [...list, { ...rec, id: `sos-${Date.now()}` }];
              persistRecordsForKey(key, nextList);
              syncSocialLinksFromRecords(nextList);
              showNotice(`Media sosial "${rec.nama}" berhasil ditambahkan.`);
            }}
            onUpdate={(id, partial) => {
              const nextList = list.map((r) => (r.id === id ? { ...r, ...partial } : r));
              persistRecordsForKey(key, nextList);
              syncSocialLinksFromRecords(nextList);
              showNotice('Data media sosial diperbarui.');
            }}
            onDeleteMany={(ids) => {
              const nextList = list.filter((r) => !ids.includes(r.id));
              persistRecordsForKey(key, nextList);
              syncSocialLinksFromRecords(nextList);
              showNotice(`${ids.length} media sosial berhasil dihapus.`);
            }}
          />
        );
      };

      const renderArtikelView = () => {
        const kategoriSet = new Set(state.articles.map((a) => a.category.trim()).filter(Boolean));
        const authorSet = new Set(state.articles.map((a) => a.author.trim()).filter(Boolean));
        const topKategoriCount = new Map<string, number>();
        state.articles.forEach((a) => {
          const k = a.category.trim();
          if (k) topKategoriCount.set(k, (topKategoriCount.get(k) ?? 0) + 1);
        });
        let topKategori = '-';
        let topMax = 0;
        topKategoriCount.forEach((cnt, name) => {
          if (cnt > topMax) {
            topMax = cnt;
            topKategori = name;
          }
        });
        const latestDate = state.articles[0]?.date ? formatArticleDate(state.articles[0].date) : 'Belum ada';

        return (
          <div className="space-y-3">
            <ModuleSummaryCards
              items={[
                {
                  label: 'Total Artikel',
                  value: state.articles.length,
                  subtitle: 'terbit di portal berita',
                  accent: 'green',
                },
                {
                  label: 'Kategori Berita',
                  value: kategoriSet.size,
                  subtitle: topMax > 0 ? `terbanyak: ${topKategori} (${topMax})` : 'belum ada kategori',
                  accent: 'blue',
                  highlight: true,
                },
                {
                  label: 'Penulis Aktif',
                  value: authorSet.size,
                  subtitle: 'kontributor artikel',
                  accent: 'purple',
                },
                {
                  label: 'Terbit Terakhir',
                  value: state.articles.length > 0 ? state.articles.filter((a) => a.date === state.articles[0].date).length : 0,
                  subtitle: latestDate,
                  accent: 'amber',
                },
              ]}
            />
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,4fr)_minmax(0,6fr)] items-start">
          <section className="rounded-sm border border-slate-200 border-t-[3px] border-t-[#00c0ef] bg-white p-4">
            <h2 className="text-sm font-bold text-slate-900 mb-3 pb-2 border-b border-slate-200">
              Tambah Artikel Baru
            </h2>
            <form onSubmit={handleCreateArticle} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Judul Artikel
                </label>
                <input
                  type="text"
                  required
                  value={artTitle}
                  onChange={(e) => setArtTitle(e.target.value)}
                  className="w-full rounded-sm border border-slate-300 px-3 py-2 text-sm focus:border-[#00c0ef] focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Kategori
                  </label>
                  <input
                    type="text"
                    value={artCategory}
                    onChange={(e) => setArtCategory(e.target.value)}
                    className="w-full rounded-sm border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Penulis
                  </label>
                  <input
                    type="text"
                    value={artAuthor}
                    onChange={(e) => setArtAuthor(e.target.value)}
                    className="w-full rounded-sm border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Isi Artikel
                </label>
                <textarea
                  required
                  rows={5}
                  value={artBody}
                  onChange={(e) => setArtBody(e.target.value)}
                  className="w-full rounded-sm border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <button
                type="submit"
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-sm bg-[#00a65a] px-4 py-2 text-xs font-semibold text-white hover:bg-[#008d4c]"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Terbitkan Artikel</span>
              </button>
            </form>
          </section>

          <section className="rounded-sm border border-slate-200 border-t-[3px] border-t-[#00c0ef] bg-white p-4">
            <h2 className="text-sm font-bold text-slate-900 mb-3 pb-2 border-b border-slate-200">
              Daftar Artikel ({state.articles.length})
            </h2>
            {state.articles.length === 0 ? (
              <p className="py-10 text-center text-xs text-slate-500">
                Belum ada artikel tersimpan.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {state.articles.map((art) => (
                  <li
                    key={art.id}
                    className="flex items-start justify-between gap-3 py-2.5"
                  >
                    <div className="min-w-0">
                      <Link
                        to={`/artikel/${art.slug}`}
                        className="text-sm font-semibold text-slate-900 hover:text-[#605ca8] line-clamp-1"
                      >
                        {art.title}
                      </Link>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {art.category} · {formatArticleDate(art.date)} · {art.author}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        deleteArticle(art.id);
                        showNotice('Artikel berhasil dihapus.');
                      }}
                      className="inline-flex shrink-0 items-center gap-1 rounded-sm bg-[#d81b60] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[#b81651]"
                    >
                      <Trash2 className="h-3 w-3" aria-hidden="true" />
                      <span>Hapus</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
            </div>
          </div>
        );
      };

      // Group: Tampilan (Live Lynk-style Website Customizer: Slider, Teks Berjalan, Tema)
      if (subId === 'galeri') {
        return (
          <section className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-6 text-center space-y-3 shadow-[0_1px_3px_rgba(0,0,0,0.06)]">
            <h2 className="font-display text-base font-bold text-[#0F172A]">
              Galeri Desa Telah Dipindahkan
            </h2>
            <p className="text-sm text-[#475569] max-w-md mx-auto">
              Menu Galeri Desa kini tampil langsung di halaman Beranda utama panel administrator.
            </p>
            <Link
              to="/siteman"
              className="inline-flex min-h-[40px] items-center justify-center rounded-lg bg-[#0077B6] px-5 text-xs font-semibold text-white hover:bg-[#006399] transition-colors"
            >
              Buka Beranda Admin
            </Link>
          </section>
        );
      }

      if (subId === 'tampilan' || subId === 'slider' || subId === 'teks-berjalan' || subId === 'tema') {
        const initTab: AppearanceTab =
          subId === 'teks-berjalan' || subId === 'tema' ? subId : 'slider';
        return <WebAppearanceEditor initialTab={initTab} onNotify={showNotice} />;
      }

      // Group: Navigasi & Widget
      if (subId === 'navigasi' || subId === 'menu' || subId === 'widget' || subId === 'sinergi-program' || subId === 'media-sosial') {
        const tabs = [
          { id: 'menu', label: 'Menu' },
          { id: 'widget', label: 'Widget' },
          { id: 'sinergi-program', label: 'Sinergi Program' },
          { id: 'media-sosial', label: 'Media Sosial' },
        ];
        const current = tabs.some((t) => t.id === innerTab) ? innerTab : 'menu';
        return (
          <div className="space-y-3">
            <div className="rounded-sm border border-[#d2d6de] border-t-[3px] border-t-[#3c8dbc] bg-white overflow-hidden">
              {renderTabBar(tabs, current)}
            </div>
            {current === 'media-sosial' ? renderMediaSosial() : renderSchemaTable(`admin-web/${current}`)}
          </div>
        );
      }

      // Old routes for statistik/pengunjung or pengaturan-web redirect cleanly to Beranda Admin
      if (subId === 'pengaturan-web' || subId === 'pengunjung') {
        return (
          <section className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-6 text-center space-y-3 shadow-[0_1px_3px_rgba(0,0,0,0.06)]">
            <h2 className="font-display text-base font-bold text-[#0F172A]">
              Statistika Pengunjung Telah Dipindahkan
            </h2>
            <p className="text-sm text-[#475569] max-w-md mx-auto">
              Statistika pengunjung website kini tampil langsung di halaman Beranda utama panel administrator. Pengaturan web telah dihapus untuk menyederhanakan menu.
            </p>
            <Link
              to="/siteman"
              className="inline-flex min-h-[40px] items-center justify-center rounded-lg bg-[#0077B6] px-5 text-xs font-semibold text-white hover:bg-[#006399] transition-colors"
            >
              Buka Beranda Admin
            </Link>
          </section>
        );
      }

      // Group: Konten (default)
      const tabs = [
        { id: 'artikel', label: 'Artikel' },
        { id: 'kategori', label: 'Kategori' },
      ];
      const current = tabs.some((t) => t.id === innerTab) ? innerTab : 'artikel';
      return (
        <div className="space-y-3">
          <div className="rounded-sm border border-[#d2d6de] border-t-[3px] border-t-[#3c8dbc] bg-white overflow-hidden">
            {renderTabBar(tabs, current)}
          </div>
          {current === 'artikel'
            ? renderArtikelView()
            : renderSchemaTable('admin-web/kategori')}
        </div>
      );
    }

    // 5. Consolidated Kehadiran (3 concise tabbed groups)
    if (moduleId === 'kehadiran') {
      const isJadwal = subId === 'jadwal-libur' || subId === 'jam-kerja' || subId === 'hari-libur' || subId === 'alasan-keluar';
      const isIzin = subId === 'izin-persetujuan' || subId === 'pengajuan-izin' || subId === 'persetujuan-izin';

      if (isJadwal) {
        const tabs = [
          { id: 'jam-kerja', label: 'Jam Kerja' },
          { id: 'hari-libur', label: 'Hari Libur' },
          { id: 'alasan-keluar', label: 'Alasan Keluar' },
        ];
        const current = tabs.some((t) => t.id === innerTab) ? innerTab : 'jam-kerja';
        return (
          <div className="space-y-3">
            <div className="rounded-sm border border-[#d2d6de] border-t-[3px] border-t-[#3c8dbc] bg-white overflow-hidden">
              {renderTabBar(tabs, current)}
            </div>
            {renderSchemaTable(`kehadiran/${current}`)}
          </div>
        );
      }

      if (isIzin) {
        const tabs = [
          { id: 'pengajuan-izin', label: 'Pengajuan Izin' },
          { id: 'persetujuan-izin', label: 'Persetujuan Izin' },
        ];
        const current = tabs.some((t) => t.id === innerTab) ? innerTab : 'pengajuan-izin';
        const pengajuanKey = 'kehadiran/pengajuan-izin';
        const pengajuanList =
          store[pengajuanKey] ??
          MODULE_TABLE_SCHEMAS[pengajuanKey]?.seedRecords ??
          [];
        return (
          <div className="space-y-3">
            <div className="rounded-sm border border-[#d2d6de] border-t-[3px] border-t-[#3c8dbc] bg-white overflow-hidden">
              {renderTabBar(tabs, current)}
            </div>
            {current === 'persetujuan-izin' ? (
              <PersetujuanIzinPanel
                records={pengajuanList}
                onUpdateStatus={(id, status, note) => {
                  const next = pengajuanList.map((item) =>
                    item.id === id ? { ...item, status } : item
                  );
                  persistRecordsForKey(pengajuanKey, next);
                  showNotice(`Status pengajuan izin diperbarui menjadi: ${note}.`);
                }}
              />
            ) : (
              renderSchemaTable(pengajuanKey)
            )}
          </div>
        );
      }

      const tabs = [
        { id: 'rekapitulasi', label: 'Rekapitulasi' },
        { id: 'pengaduan-kehadiran', label: 'Pengaduan' },
      ];
      const current = tabs.some((t) => t.id === innerTab) ? innerTab : 'rekapitulasi';
      return (
        <div className="space-y-3">
          <div className="rounded-sm border border-[#d2d6de] border-t-[3px] border-t-[#3c8dbc] bg-white overflow-hidden">
            {renderTabBar(tabs, current)}
          </div>
          {renderSchemaTable(`kehadiran/${current}`)}
        </div>
      );
    }

    // 5a. Hubung Warga -> Daftar Kontak Pengurus / Kepala Desa
    if (moduleId === 'hubung-warga') {
      return (
        <div className="space-y-3">
          <div className="rounded-sm border border-[#d2d6de] border-t-[3px] border-t-[#3c8dbc] bg-white px-4 py-3">
            <h2 className="text-sm font-bold text-slate-900">Daftar Kontak Pengurus &amp; Kepala Desa</h2>
            <p className="mt-0.5 text-xs text-slate-600">
              Informasi kontak resmi Kepala Desa, Sekretaris Desa, Ketua BPD, dan perangkat desa untuk koordinasi layanan warga.
            </p>
          </div>
          {renderSchemaTable('hubung-warga/daftar-kontak')}
        </div>
      );
    }

    // 5aa. Lapak -> Tampilan ringkas Pelapak / Produk / Kategori seperti demosid.opendesa.id/lapak_admin/pelapak
    if (moduleId === 'lapak') {
      const initialLapakTab =
        subId === 'produk'
          ? 'produk'
          : subId === 'kategori-lapak'
            ? 'kategori'
            : 'pelapak';
      return <LapakAdminPanel initialTab={initialLapakTab} onNotify={showNotice} />;
    }

    // 5ab. Keuangan -> Laporan Manual (keuangan_manual) & Laporan APBDes (laporan_apbdes)
    if (moduleId === 'keuangan') {
      const mode = subId === 'laporan-apbdes' ? 'apbdes' : 'manual';
      return <KeuanganPanel mode={mode} onNotify={showNotice} />;
    }

    // 5ac. Pertanahan -> Daftar Persil (data_persil) & C-Desa (cdesa)
    if (moduleId === 'pertanahan') {
      const mode = subId === 'c-desa' ? 'cdesa' : 'persil';
      return (
        <PertanahanPanel
          mode={mode}
          onNotify={showNotice}
          onNavigateMode={(target) =>
            navigate(
              target === 'cdesa'
                ? '/siteman/modul/pertanahan/c-desa'
                : '/siteman/modul/pertanahan/daftar-persil'
            )
          }
        />
      );
    }

    // 5ad. Kesehatan -> Posyandu, Vaksin, Pemantauan Kesehatan
    if (moduleId === 'kesehatan') {
      const mode =
        subId === 'vaksin'
          ? 'vaksin'
          : subId === 'pemantauan-kesehatan'
            ? 'pemantauan'
            : 'posyandu';
      return (
        <KesehatanPanel
          mode={mode}
          onNotify={showNotice}
          onNavigateMode={(target) =>
            navigate(
              target === 'vaksin'
                ? '/siteman/modul/kesehatan/vaksin'
                : target === 'pemantauan'
                  ? '/siteman/modul/kesehatan/pemantauan-kesehatan'
                  : '/siteman/modul/kesehatan/posyandu'
            )
          }
        />
      );
    }

    // 5b. Consolidated Layanan Surat (3 concise groups)
    if (moduleId === 'layanan-surat') {
      const renderRequestsTable = (heading: string, isArchive = false) => {
        const keyword = letterSearch.trim().toLowerCase();
        const filteredRequests = state.letterRequests.filter((req) => {
          if (letterStatusFilter !== 'all' && req.status !== letterStatusFilter) return false;
          if (!keyword) return true;
          return (
            req.nomorTiket.toLowerCase().includes(keyword) ||
            req.namaPemohon.toLowerCase().includes(keyword) ||
            req.nik.toLowerCase().includes(keyword) ||
            req.jenisSurat.toLowerCase().includes(keyword) ||
            req.keperluan.toLowerCase().includes(keyword)
          );
        });

        const menungguCount = state.letterRequests.filter((r) => r.status === 'Menunggu Verifikasi').length;
        const diprosesCount = state.letterRequests.filter((r) => r.status === 'Diproses').length;
        const siapCount = state.letterRequests.filter((r) => r.status === 'Siap Diambil').length;

        const handleExportExcel = () => {
          downloadExcelTemplate({
            filename: isArchive ? 'arsip-layanan-surat' : 'permohonan-surat-masuk',
            sheetName: isArchive ? 'Arsip Surat' : 'Permohonan Surat',
            title: heading,
            subtitle:
              letterStatusFilter === 'all'
                ? `Seluruh status (${filteredRequests.length} data)`
                : `Status: ${letterStatusFilter} (${filteredRequests.length} data)`,
            identity: state.identity,
            headers: ['NO', 'NO TIKET', 'NAMA PEMOHON', 'NIK', 'JENIS SURAT', 'KEPERLUAN', 'TANGGAL AJUAN', 'STATUS'],
            rows: filteredRequests.map((req, idx) => [
              idx + 1,
              req.nomorTiket,
              req.namaPemohon,
              req.nik,
              req.jenisSurat,
              req.keperluan,
              formatArticleDate(req.tanggalAjuan),
              req.status,
            ]),
          });
          showNotice(`${heading} berhasil diunduh dalam format Excel.`);
        };

        return (
          <div className="space-y-3">
            <ModuleSummaryCards
              items={[
                {
                  label: isArchive ? 'Total Arsip Surat' : 'Total Permohonan',
                  value: state.letterRequests.length,
                  subtitle: `${filteredRequests.length} ditampilkan sesuai filter`,
                  accent: 'green',
                },
                {
                  label: 'Menunggu Verifikasi',
                  value: menungguCount,
                  subtitle: 'perlu pemeriksaan admin',
                  accent: 'amber',
                  highlight: true,
                },
                {
                  label: 'Sedang Diproses',
                  value: diprosesCount,
                  subtitle: 'dalam penyiapan dokumen',
                  accent: 'blue',
                },
                {
                  label: 'Siap Diambil',
                  value: siapCount,
                  subtitle: 'selesai diterbitkan',
                  accent: 'purple',
                },
              ]}
            />
          <section className="rounded-sm border border-[#d2d6de] border-t-[3px] border-t-[#00c0ef] bg-white p-4">
            <div className="mb-3 flex flex-col gap-2.5 border-b border-slate-200 pb-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  {heading} ({filteredRequests.length}/{state.letterRequests.length})
                </h2>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  Menunggu: <strong className="text-amber-700">{menungguCount}</strong> · Diproses:{' '}
                  <strong className="text-sky-700">{diprosesCount}</strong> · Siap Diambil:{' '}
                  <strong className="text-emerald-700">{siapCount}</strong>
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={letterSearch}
                    onChange={(e) => setLetterSearch(e.target.value)}
                    placeholder="Cari tiket / nama / NIK / surat..."
                    className="w-52 rounded-sm border border-slate-300 bg-white py-1.5 pl-7 pr-2.5 text-xs text-slate-800 outline-none focus:border-[#3c8dbc]"
                  />
                </div>
                <select
                  value={letterStatusFilter}
                  onChange={(e) => setLetterStatusFilter(e.target.value as 'all' | LetterRequest['status'])}
                  aria-label="Filter status permohonan surat"
                  className="rounded-sm border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800 outline-none focus:border-[#3c8dbc]"
                >
                  <option value="all">Semua Status</option>
                  <option value="Menunggu Verifikasi">Menunggu Verifikasi</option>
                  <option value="Diproses">Diproses</option>
                  <option value="Siap Diambil">Siap Diambil</option>
                </select>
                <button
                  type="button"
                  onClick={handleExportExcel}
                  disabled={filteredRequests.length === 0}
                  className="inline-flex items-center gap-1.5 rounded-sm bg-[#00a65a] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#008d4c] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Download className="h-3.5 w-3.5" />
                  Unduh Excel
                </button>
              </div>
            </div>

            {filteredRequests.length === 0 ? (
              <p className="py-10 text-center text-xs text-slate-500">
                {state.letterRequests.length === 0
                  ? 'Belum ada permohonan surat dari portal Layanan Mandiri.'
                  : 'Tidak ada data surat yang sesuai dengan pencarian atau filter status.'}
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse border border-slate-200 text-xs">
                  <thead className="bg-[#cfd4da] text-slate-800">
                    <tr>
                      <th className="w-10 border border-slate-200 px-2.5 py-2 text-center font-bold">NO</th>
                      <th className="border border-slate-200 px-3 py-2 text-center font-bold">AKSI</th>
                      <th className="border border-slate-200 px-3 py-2 text-left font-bold">NO TIKET</th>
                      <th className="border border-slate-200 px-3 py-2 text-left font-bold">PEMOHON</th>
                      <th className="border border-slate-200 px-3 py-2 text-left font-bold">JENIS SURAT</th>
                      <th className="border border-slate-200 px-3 py-2 text-left font-bold">TANGGAL</th>
                      <th className="border border-slate-200 px-3 py-2 text-left font-bold">STATUS</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredRequests.map((req, idx) => (
                      <tr key={req.id} className={idx % 2 === 1 ? 'bg-slate-50' : 'bg-white'}>
                        <td className="border border-slate-200 px-2.5 py-2 text-center text-slate-600">{idx + 1}</td>
                        <td className="border border-slate-200 px-2.5 py-2 text-center whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() =>
                              navigate(
                                `/siteman/modul/layanan-surat/cetak-permohonan?reqId=${encodeURIComponent(req.id)}`
                              )
                            }
                            className={`inline-flex items-center gap-1 rounded-sm px-2.5 py-1 text-[11px] font-semibold text-white transition ${
                              isArchive
                                ? 'bg-[#3c8dbc] hover:bg-[#367fa9]'
                                : 'bg-[#605ca8] hover:bg-[#555299]'
                            }`}
                          >
                            <Printer className="h-3 w-3" />
                            {isArchive ? 'Cetak Ulang' : 'Proses & Cetak'}
                          </button>
                        </td>
                        <td className="border border-slate-200 px-3 py-2 font-mono font-semibold text-slate-800 whitespace-nowrap">
                          {req.nomorTiket}
                        </td>
                        <td className="border border-slate-200 px-3 py-2">
                          <div className="font-semibold text-slate-900">{req.namaPemohon}</div>
                          <div className="font-mono text-[11px] text-slate-500">{req.nik}</div>
                        </td>
                        <td className="border border-slate-200 px-3 py-2">
                          <div className="font-medium text-slate-800">{req.jenisSurat}</div>
                          <div className="text-[11px] text-slate-500">{req.keperluan}</div>
                        </td>
                        <td className="border border-slate-200 px-3 py-2 whitespace-nowrap text-slate-700">
                          {formatArticleDate(req.tanggalAjuan)}
                        </td>
                        <td className="border border-slate-200 px-3 py-2">
                          <select
                            value={req.status}
                            onChange={(e) => {
                              updateLetterStatus(req.id, e.target.value as LetterRequest['status']);
                              showNotice(`Status tiket ${req.nomorTiket} diperbarui.`);
                            }}
                            className={`rounded-sm border px-2 py-1 text-xs font-medium outline-none ${
                              req.status === 'Siap Diambil'
                                ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                                : req.status === 'Diproses'
                                  ? 'border-sky-300 bg-sky-50 text-sky-800'
                                  : 'border-amber-300 bg-amber-50 text-amber-800'
                            }`}
                          >
                            <option value="Menunggu Verifikasi">Menunggu Verifikasi</option>
                            <option value="Diproses">Diproses</option>
                            <option value="Siap Diambil">Siap Diambil</option>
                          </select>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
          </div>
        );
      };

      if (subId === 'arsip-layanan') {
        return renderRequestsTable('Arsip Layanan Surat', true);
      }

      if (subId === 'pengaturan-surat' || subId === 'daftar-persyaratan' || subId === 'panduan') {
        const tabs = [
          { id: 'pengaturan-surat', label: 'Pengaturan Surat' },
          { id: 'daftar-persyaratan', label: 'Daftar Persyaratan' },
          { id: 'panduan', label: 'Panduan' },
        ];
        const current = tabs.some((t) => t.id === innerTab) ? innerTab : 'pengaturan-surat';
        return (
          <div className="space-y-3">
            <div className="rounded-sm border border-[#d2d6de] border-t-[3px] border-t-[#3c8dbc] bg-white overflow-hidden">
              {renderTabBar(tabs, current)}
            </div>
            {current === 'panduan' ? (
              <PanduanSuratPanel />
            ) : current === 'pengaturan-surat' ? (
              <PengaturanSuratPanel onNotify={showNotice} />
            ) : (
              renderSchemaTable(`layanan-surat/${current}`)
            )}
          </div>
        );
      }

      const tabs = [
        { id: 'cetak-surat', label: 'Cetak Surat' },
        { id: 'permohonan-surat', label: 'Permohonan Surat' },
      ];
      const current = tabs.some((t) => t.id === innerTab) ? innerTab : 'cetak-surat';
      return (
        <div className="space-y-3">
          <div className="rounded-sm border border-[#d2d6de] border-t-[3px] border-t-[#3c8dbc] bg-white overflow-hidden">
            {renderTabBar(tabs, current)}
          </div>
          {current === 'cetak-surat' ? (
            <CetakSuratPanel onNotify={showNotice} />
          ) : (
            renderRequestsTable('Permohonan Surat Masuk')
          )}
        </div>
      );
    }

    if (moduleId === 'opendk' && subId === 'sinkronisasi') {
      return <SinkronisasiOpenDkPanel onNotify={showNotice} />;
    }

    if (
      (moduleId === 'pengaturan' && (subId === 'modul' || subId === 'aplikasi')) ||
      (moduleId === 'layanan-mandiri' && subId === 'pengaturan-mandiri')
    ) {
      return <PengaturanModulPanel onNotify={showNotice} />;
    }

    // Consolidated Pengguna (Daftar Pengguna + Grup Pengguna)
    if (moduleId === 'pengaturan' && (subId === 'pengguna' || subId === 'grup')) {
      const tabs = [
        { id: 'pengguna', label: 'Daftar Pengguna' },
        { id: 'grup', label: 'Grup Pengguna' },
      ];
      const current = tabs.some((t) => t.id === innerTab) ? innerTab : 'pengguna';
      return (
        <div className="space-y-3">
          <div className="rounded-lg border border-[#E2E8F0] border-t-[3px] border-t-[#0077B6] bg-[#FFFFFF] overflow-hidden shadow-[0_1px_3px_rgba(0,0,0,0.06),0_1px_2px_rgba(0,0,0,0.04)]">
            {renderTabBar(tabs, current)}
          </div>
          {renderSchemaTable(`pengaturan/${current}`)}
        </div>
      );
    }

    if (moduleId === 'pengaturan' && subId === 'qr-code') {
      return <QrCodePanel onNotify={showNotice} />;
    }

    if (moduleId === 'satu-data' && subId === 'token-api') {
      return <TokenSatuDataPanel onNotify={showNotice} />;
    }

    // Consolidated Buku Tamu (single sidebar item with tabs)
    if (moduleId === 'buku-tamu') {
      const tabs = [
        { id: 'data-tamu', label: 'Data Tamu' },
        { id: 'data-kepuasan', label: 'Data Kepuasan' },
        { id: 'pertanyaan', label: 'Pertanyaan' },
        { id: 'keperluan', label: 'Keperluan' },
      ];
      const current = tabs.some((t) => t.id === innerTab) ? innerTab : 'data-tamu';
      return (
        <div className="space-y-3">
          <div className="rounded-sm border border-[#d2d6de] border-t-[3px] border-t-[#3c8dbc] bg-white overflow-hidden">
            {renderTabBar(tabs, current)}
          </div>
          {current === 'data-kepuasan' ? (
            <DataKepuasanPanel onNotify={showNotice} />
          ) : (
            renderSchemaTable(`buku-tamu/${current}`)
          )}
        </div>
      );
    }

    // Settings Form Submenus
    if (
      (moduleId === 'satu-data' && subId === 'pengaturan-satu-data') ||
      (moduleId === 'analisis' && subId === 'pengaturan-analisis')
    ) {
      const settingsFields: Record<
        string,
        { key: string; label: string; defaultValue: string }[]
      > = {
        'satu-data/pengaturan-satu-data': [
          { key: 'baseUrl', label: 'URL Portal Satu Data', defaultValue: 'https://data.go.id' },
          { key: 'formatDefault', label: 'Format Ekspor Default', defaultValue: 'JSON / CSV' },
        ],
        'analisis/pengaturan-analisis': [
          { key: 'sinkronGform', label: 'Integrasi Google Form', defaultValue: 'Nonaktif' },
          { key: 'periodeAktif', label: 'Tahun Periode Default', defaultValue: '2026' },
        ],
      };
      return (
        <PengaturanFormPanel
          storageKey={storageKey}
          title={`Pengaturan ${pageTitle}`}
          fields={
            settingsFields[storageKey] ?? [
              { key: 'status', label: 'Status Konfigurasi', defaultValue: 'Aktif' },
            ]
          }
          onNotify={showNotice}
        />
      );
    }

    // 6. Kependudukan -> Penduduk
    if (moduleId === 'kependudukan' && subId === 'penduduk') {
      return <PendudukPanel onNotify={showNotice} />;
    }

    // 6a. Kependudukan -> Keluarga
    if (moduleId === 'kependudukan' && subId === 'keluarga') {
      return <KeluargaPanel onNotify={showNotice} />;
    }

    // 6b. Kependudukan -> Rumah Tangga
    if (moduleId === 'kependudukan' && subId === 'rumah-tangga') {
      return <RumahTanggaPanel onNotify={showNotice} />;
    }

    // 6c. Sekretariat -> Inventaris
    if (moduleId === 'sekretariat' && subId === 'inventaris') {
      return <InventarisPanel onNotify={showNotice} />;
    }


    // 6a. Kependudukan -> Calon Pemilih (DPT ringkas)
    if (moduleId === 'kependudukan' && subId === 'calon-pemilih') {
      return <CalonPemilihPanel onNotify={showNotice} />;
    }

    // 6b. Kependudukan (Summary Cards + Authentic Submenu DataTable)
    if (moduleId === 'kependudukan') {
      return (
        <div className="space-y-4">
          <ModuleSummaryCards
            items={[
              {
                label: 'Total Penduduk',
                value: state.population.total,
                subtitle: 'rekap data kependudukan',
                accent: 'green',
              },
              {
                label: 'Laki-laki',
                value: state.population.lakiLaki,
                subtitle:
                  state.population.total > 0
                    ? `${Math.round((state.population.lakiLaki / state.population.total) * 100)}% dari total jiwa`
                    : 'belum ada data',
                accent: 'blue',
                highlight: true,
              },
              {
                label: 'Perempuan',
                value: state.population.perempuan,
                subtitle:
                  state.population.total > 0
                    ? `${Math.round((state.population.perempuan / state.population.total) * 100)}% dari total jiwa`
                    : 'belum ada data',
                accent: 'purple',
              },
              {
                label: 'Kepala Keluarga',
                value: state.population.kepalaKeluarga,
                subtitle: 'terdaftar pada kartu keluarga',
                accent: 'amber',
              },
            ]}
          />

          <AdminDataTable
            records={currentRecords}
            columns={schema?.columns}
            formFields={schema?.formFields}
            addButtonLabel={schema?.addButtonLabel ?? 'Tambah'}
            statusLabels={schema?.statusLabels}
            onAdd={(rec) => {
              persistRecords([
                ...currentRecords,
                { ...rec, id: `${storageKey}-${Date.now()}` },
              ]);
              showNotice(`Data "${rec.nama}" berhasil ditambahkan.`);
            }}
            onUpdate={(id, partial) => {
              persistRecords(
                currentRecords.map((r) => (r.id === id ? { ...r, ...partial } : r))
              );
              showNotice('Data kependudukan diperbarui.');
            }}
            onDeleteMany={(ids) => {
              persistRecords(currentRecords.filter((r) => !ids.includes(r.id)));
              showNotice(`${ids.length} data berhasil dihapus.`);
            }}
          />

          <section className="max-w-2xl rounded-sm border border-[#FDE68A] bg-[#FFFBEB] px-4 py-3 text-xs text-[#92400E]">
            <p className="font-semibold text-[#78350F]">
              Ringkasan Penduduk &amp; KK Dihitung Otomatis
            </p>
            <p className="mt-1">
              Angka Total Penduduk, Laki-laki, Perempuan, dan Kepala Keluarga di atas bersumber langsung dari koleksi{' '}
              <Link to="/siteman/modul/kependudukan/penduduk" className="font-semibold text-[#0077B6] hover:underline">
                Kependudukan &rarr; Penduduk
              </Link>{' '}
              (tanpa angka override terpisah). Perubahan pada halaman ini tersimpan di penyimpanan lokal peramban (mode pratinjau).
            </p>
          </section>
        </div>
      );
    }

    // 7. Statistik
    if (moduleId === 'statistik') {
      if (subId === 'laporan-bulanan') {
        return <LaporanBulananPanel onNotify={showNotice} />;
      }
      if (subId === 'laporan-kelompok-rentan') {
        return <LaporanRentanPanel onNotify={showNotice} />;
      }
      return <StatistikKependudukanPanel onNotify={showNotice} />;
    }

    // 9. Pengaturan -> Info Sistem
    if (moduleId === 'pengaturan' && subId === 'info-sistem') {
      return (
        <section className="rounded-lg border border-[#E2E8F0] border-t-[3px] border-t-[#0077B6] bg-[#FFFFFF] p-5 space-y-4 shadow-[0_1px_3px_rgba(0,0,0,0.06),0_1px_2px_rgba(0,0,0,0.04)]">
          <h2 className="font-display text-sm font-bold text-[#0F172A] pb-2 border-b border-[#E2E8F0]">
            {pageTitle}
          </h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 text-xs">
            <div className="rounded-lg border border-[#E2E8F0] bg-[#F0F7FF] p-3">
              <div className="text-[#475569]">Nama / Versi Aplikasi</div>
              <div className="mt-1 font-mono text-sm font-bold text-[#0F172A]">{app.title}</div>
            </div>
            <div className="rounded-lg border border-[#E2E8F0] bg-[#F0F7FF] p-3">
              <div className="text-[#475569]">Zona Waktu Aktif</div>
              <div className="mt-1 font-mono text-sm font-bold text-[#0F172A]">{app.timezone}</div>
            </div>
            <div className="rounded-lg border border-[#E2E8F0] bg-[#F0F7FF] p-3">
              <div className="text-[#475569]">Sebutan Wilayah</div>
              <div className="mt-1 font-mono text-sm font-bold text-[#0F172A]">{app.sebutanDesa}</div>
            </div>
            <div className="rounded-lg border border-[#E2E8F0] bg-[#F0F7FF] p-3">
              <div className="text-[#475569]">Mode Pemeliharaan</div>
              <div
                className={`mt-1 font-mono text-sm font-bold ${
                  app.maintenance === 'Aktif' ? 'text-[#D97706]' : 'text-[#059669]'
                }`}
              >
                {app.maintenance}
              </div>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={handleExportBackup} className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#0077B6] px-3.5 text-xs font-semibold text-white hover:bg-[#006399] transition-colors">
              <Download className="h-3.5 w-3.5" />
              <span>Unduh Backup JSON</span>
            </button>
            <button type="button" onClick={() => { loadDummyData(); showNotice('Data dummy dimuat.'); }} className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#059669] px-3.5 text-xs font-semibold text-white hover:bg-[#047857] transition-colors">
              <Database className="h-3.5 w-3.5" />
              <span>Muat Data Dummy</span>
            </button>
            <button type="button" onClick={() => { resetToFreshInstall(); showNotice('Direset ke kondisi awal.'); }} className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#DC2626] px-3.5 text-xs font-semibold text-white hover:bg-[#B91C1C] transition-colors">
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset Kondisi Awal</span>
            </button>
          </div>
        </section>
      );
    }

    // 10. ALL other sidebar modules render authentic schema-driven OpenSID DataTables CRUD!
    return (
      <div className="space-y-3">
        <ModuleSummaryCards
          items={buildTableSummaryCards(currentRecords, pageTitle, schema?.statusLabels)}
        />
        <AdminDataTable
          records={currentRecords}
          columns={schema?.columns}
          formFields={schema?.formFields}
          statusLabels={schema?.statusLabels}
          nameLabel="NAMA"
          extraLabel="KETERANGAN"
          showUrlField={moduleId === 'admin-web'}
          addButtonLabel={schema?.addButtonLabel ?? 'Tambah'}
          onAdd={(rec) => {
            persistRecords([
              ...currentRecords,
              { ...rec, id: `${moduleId}-${Date.now()}` },
            ]);
            showNotice(`Data "${rec.nama}" berhasil ditambahkan.`);
          }}
          onUpdate={(id, partial) => {
            persistRecords(
              currentRecords.map((r) => (r.id === id ? { ...r, ...partial } : r))
            );
            showNotice('Data berhasil diperbarui.');
          }}
          onDeleteMany={(ids) => {
            persistRecords(currentRecords.filter((r) => !ids.includes(r.id)));
            showNotice(`${ids.length} data berhasil dihapus.`);
          }}
        />
      </div>
    );
  };

  return (
    <AdminLayout
      title={pageTitle}
      breadcrumb={breadcrumb}
      activeGroupId={moduleId}
    >
      {notice && (
        <div className="rounded-sm border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-medium text-emerald-800">
          {notice}
        </div>
      )}
      {renderContent()}
    </AdminLayout>
  );
}
