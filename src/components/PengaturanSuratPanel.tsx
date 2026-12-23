import { type FormEvent, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Copy,
  Eye,
  FilePlus2,
  Lock,
  Pencil,
  Plus,
  Printer,
  RotateCcw,
  Star,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { usePortal } from '../context/PortalContext';
import { ModuleSummaryCards } from './ModuleSummaryCards';
import { useAppSettings } from '../utils/appSettings';
import { formatArticleDate } from '../utils/formatters';
import { useLivePopulationData } from '../utils/livePopulationData';
import {
  buildDefaultNomorSurat,
  COMMON_REQUIREMENT_OPTIONS,
  LETTER_CATEGORIES,
  resolveVillageLetterIdentity,
  STANDARD_TEMPLATE_VARIABLES,
  useLetterTemplates,
  type LetterCategory,
  type LetterTemplate,
  type PaperSize,
  type TemplateExtraField,
} from '../utils/letterTemplates';
import { FormalLetterPreview } from './FormalLetterPreview';

type ModalTab = 'dasar' | 'isi' | 'kolom' | 'pratinjau';

function createEmptyTemplate(existingCount: number): LetterTemplate {
  const nextNum = String(existingCount + 1).padStart(2, '0');
  return {
    id: `tpl-${Date.now()}`,
    kodeSurat: `S-${nextNum}`,
    kodeKlasifikasi: '470',
    nama: '',
    kategori: 'Kependudukan',
    masaBerlaku: '1 Bulan',
    jenis: 'TinyMCE',
    status: 'Aktif',
    paperSize: 'A4',
    tampilkanKop: true,
    tampilkanLogo: true,
    includeBiodataTable: true,
    tampilkanTtdGanda: false,
    labelTtdKiri: 'Pemohon / Yang Bersangkutan',
    judulHeader: '',
    paragrafPembuka:
      'Yang bertanda tangan di bawah ini [penandatangan] [sebutan_desa] [nama_desa], Kecamatan [kecamatan], Kabupaten [kabupaten], menerangkan dengan sebenarnya bahwa:',
    paragrafIsi:
      'Bahwa nama tersebut di atas adalah benar warga [sebutan_desa] [nama_desa], Kecamatan [kecamatan], Kabupaten [kabupaten].\n\nSurat keterangan ini dibuat untuk keperluan: [keperluan].',
    paragrafPenutup:
      'Demikian surat keterangan ini dibuat dengan sebenarnya untuk dapat dipergunakan sebagaimana mestinya.',
    tembusan: '',
    extraFields: [],
    isSystem: false,
    favorit: false,
    persyaratan: ['Fotokopi KTP Elektronik', 'Fotokopi Kartu Keluarga (KK)'],
    lampiran: '',
    tampilkanQrCode: true,
  };
}

function slugifyFieldKey(label: string): string {
  return (
    label
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9\s_]/g, '')
      .replace(/\s+/g, '_')
      .slice(0, 32) || `kolom_${Date.now().toString().slice(-4)}`
  );
}

export function PengaturanSuratPanel({ onNotify }: { onNotify: (msg: string) => void }) {
  const navigate = useNavigate();
  const { state } = usePortal();
  const { app } = useAppSettings();
  const { residents } = useLivePopulationData();
  const { templates, setTemplates, restoreDefaults } = useLetterTemplates();

  const [categoryFilter, setCategoryFilter] = useState<'all' | LetterCategory>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'Aktif' | 'Tidak Aktif'>('all');
  const [favOnly, setFavOnly] = useState(false);
  const [search, setSearch] = useState('');
  const [pageSize, setPageSize] = useState(10);
  const [page, setPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [modalTab, setModalTab] = useState<ModalTab>('dasar');
  const [draft, setDraft] = useState<LetterTemplate>(() => createEmptyTemplate(templates.length));
  const [newFieldLabel, setNewFieldLabel] = useState('');
  const [newFieldType, setNewFieldType] = useState<TemplateExtraField['type']>('text');
  const [newFieldPlaceholder, setNewFieldPlaceholder] = useState('');
  const [newFieldRequired, setNewFieldRequired] = useState(false);
  const [newReqText, setNewReqText] = useState('');
  const [activeTextField, setActiveTextField] = useState<'paragrafPembuka' | 'paragrafIsi' | 'paragrafPenutup'>('paragrafIsi');
  const [deleteTarget, setDeleteTarget] = useState<{ ids: string[]; label: string } | null>(null);

  const isiRef = useRef<HTMLTextAreaElement | null>(null);
  const pembukaRef = useRef<HTMLTextAreaElement | null>(null);
  const penutupRef = useRef<HTMLTextAreaElement | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return templates
      .filter((t) => {
        if (favOnly && !t.favorit) return false;
        if (categoryFilter !== 'all' && t.kategori !== categoryFilter) return false;
        if (statusFilter !== 'all' && t.status !== statusFilter) return false;
        if (q) {
          const hay = `${t.kodeSurat} ${t.kodeKlasifikasi} ${t.nama} ${t.kategori} ${t.masaBerlaku}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => Number(Boolean(b.favorit)) - Number(Boolean(a.favorit)));
  }, [templates, favOnly, categoryFilter, statusFilter, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const visibleRows = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  const allVisibleSelected =
    visibleRows.length > 0 && visibleRows.every((r) => selectedIds.includes(r.id));

  const toggleSelectAll = () => {
    if (allVisibleSelected) {
      setSelectedIds((prev) => prev.filter((id) => !visibleRows.some((r) => r.id === id)));
    } else {
      const merged = new Set([...selectedIds, ...visibleRows.map((r) => r.id)]);
      setSelectedIds(Array.from(merged));
    }
  };

  const toggleSelectOne = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const openAddModal = () => {
    setEditingId(null);
    setDraft(createEmptyTemplate(templates.length));
    setModalTab('dasar');
    setModalOpen(true);
  };

  const openEditModal = (tpl: LetterTemplate, startTab: ModalTab = 'dasar') => {
    setEditingId(tpl.id);
    setDraft({
      ...tpl,
      extraFields: tpl.extraFields.map((f) => ({ ...f })),
    });
    setModalTab(startTab);
    setModalOpen(true);
  };

  const handleDuplicate = (tpl: LetterTemplate) => {
    const copy: LetterTemplate = {
      ...tpl,
      id: `tpl-${Date.now()}`,
      kodeSurat: `${tpl.kodeSurat}-DS`,
      nama: `${tpl.nama} (Salinan Desa)`,
      isSystem: false,
      favorit: false,
      persyaratan: [...(tpl.persyaratan ?? [])],
      extraFields: tpl.extraFields.map((f) => ({ ...f })),
      updatedAt: new Date().toISOString(),
    };
    setTemplates([copy, ...templates]);
    onNotify(`Salinan surat desa "${copy.nama}" berhasil dibuat dan siap diubah.`);
  };

  const handleToggleFavorite = (tpl: LetterTemplate) => {
    const nextFav = !tpl.favorit;
    setTemplates(
      templates.map((t) => (t.id === tpl.id ? { ...t, favorit: nextFav } : t))
    );
    onNotify(
      nextFav
        ? `"${tpl.nama}" disematkan sebagai Favorit di Cetak Surat.`
        : `"${tpl.nama}" dilepas dari daftar Favorit.`
    );
  };

  const handleToggleStatus = (tpl: LetterTemplate) => {
    const nextStatus = tpl.status === 'Aktif' ? 'Tidak Aktif' : 'Aktif';
    setTemplates(
      templates.map((t) => (t.id === tpl.id ? { ...t, status: nextStatus } : t))
    );
    onNotify(`Status template "${tpl.nama}" diubah menjadi ${nextStatus}.`);
  };

  const toggleDraftRequirement = (req: string) => {
    setDraft((prev) => {
      const current = prev.persyaratan ?? [];
      return {
        ...prev,
        persyaratan: current.includes(req)
          ? current.filter((r) => r !== req)
          : [...current, req],
      };
    });
  };

  const handleAddCustomRequirement = () => {
    const val = newReqText.trim();
    if (!val) return;
    setDraft((prev) => {
      const current = prev.persyaratan ?? [];
      if (current.includes(val)) return prev;
      return { ...prev, persyaratan: [...current, val] };
    });
    setNewReqText('');
  };

  const handleSave = (e: FormEvent) => {
    e.preventDefault();
    if (!draft.kodeSurat.trim() || !draft.nama.trim()) {
      onNotify('Kode Surat dan Nama Layanan Surat wajib diisi.');
      return;
    }
    const cleanTemplate: LetterTemplate = {
      ...draft,
      kodeSurat: draft.kodeSurat.trim().toUpperCase(),
      kodeKlasifikasi: draft.kodeKlasifikasi.trim() || '470',
      nama: draft.nama.trim(),
      judulHeader: draft.judulHeader.trim() || draft.nama.trim().toUpperCase(),
      masaBerlaku: draft.masaBerlaku.trim() || '1 Bulan',
      updatedAt: new Date().toISOString(),
    };

    if (editingId) {
      setTemplates(templates.map((t) => (t.id === editingId ? cleanTemplate : t)));
      onNotify(`Template "${cleanTemplate.nama}" berhasil diperbarui.`);
    } else {
      setTemplates([cleanTemplate, ...templates]);
      onNotify(`Template baru "${cleanTemplate.nama}" berhasil ditambahkan.`);
    }
    setModalOpen(false);
  };

  const handleAddExtraField = () => {
    const label = newFieldLabel.trim();
    if (!label) return;
    let key = slugifyFieldKey(label);
    if (draft.extraFields.some((f) => f.key === key)) {
      key = `${key}_${draft.extraFields.length + 1}`;
    }
    setDraft((prev) => ({
      ...prev,
      extraFields: [
        ...prev.extraFields,
        {
          key,
          label,
          type: newFieldType,
          placeholder: newFieldPlaceholder.trim() || undefined,
          required: newFieldRequired,
        },
      ],
    }));
    setNewFieldLabel('');
    setNewFieldPlaceholder('');
    setNewFieldRequired(false);
  };

  const handleRemoveExtraField = (key: string) => {
    setDraft((prev) => ({
      ...prev,
      extraFields: prev.extraFields.filter((f) => f.key !== key),
    }));
  };

  const insertVariableToken = (token: string) => {
    const ref =
      activeTextField === 'paragrafPembuka'
        ? pembukaRef.current
        : activeTextField === 'paragrafPenutup'
          ? penutupRef.current
          : isiRef.current;

    const currentVal = draft[activeTextField];
    if (ref && typeof ref.selectionStart === 'number') {
      const start = ref.selectionStart;
      const end = ref.selectionEnd;
      const nextVal = `${currentVal.slice(0, start)}${token}${currentVal.slice(end)}`;
      setDraft((prev) => ({ ...prev, [activeTextField]: nextVal }));
      window.setTimeout(() => {
        ref.focus();
        ref.setSelectionRange(start + token.length, start + token.length);
      }, 0);
    } else {
      setDraft((prev) => ({
        ...prev,
        [activeTextField]: `${currentVal}${currentVal.endsWith(' ') || !currentVal ? '' : ' '}${token}`,
      }));
    }
  };

  const executeDelete = () => {
    if (!deleteTarget) return;
    const removeSet = new Set(deleteTarget.ids);
    setTemplates(templates.filter((t) => !removeSet.has(t.id)));
    setSelectedIds((prev) => prev.filter((id) => !removeSet.has(id)));
    onNotify(`${deleteTarget.label} berhasil dihapus.`);
    setDeleteTarget(null);
  };

  const handleRestoreDefaults = () => {
    const added = restoreDefaults();
    if (added > 0) {
      onNotify(`${added} template surat standar desa berhasil dipulihkan.`);
    } else {
      onNotify('Seluruh 12 template surat standar desa sudah tersedia.');
    }
  };

  // Sample values for live preview inside modal
  const sampleDateIso = new Date().toISOString().slice(0, 10);
  const sampleDateFormatted = formatArticleDate(sampleDateIso);
  const sampleNomor = buildDefaultNomorSurat(draft.kodeKlasifikasi || '470', sampleDateIso);
  const vid = resolveVillageLetterIdentity(state.identity, state.officials, app.sebutanDesa);
  const previewResident = residents[0];
  const previewNama = previewResident?.nama ? previewResident.nama.toUpperCase() : '[NAMA PEMOHON]';
  const previewNik = previewResident?.nik || '[NIK Pemohon]';
  const previewTtl = previewResident?.tanggalLahir
    ? formatArticleDate(previewResident.tanggalLahir)
    : '[Tempat, Tanggal Lahir]';
  const previewJk =
    previewResident?.jk === 'P' ? 'Perempuan' : previewResident?.jk === 'L' ? 'Laki-laki' : '[Jenis Kelamin]';
  const previewAgama = previewResident?.agama || '[Agama]';
  const previewStatusKawin = previewResident?.statusKawin || '[Status Perkawinan]';
  const previewPekerjaan = previewResident?.pekerjaan || '[Pekerjaan]';
  const previewAlamat = previewResident
    ? [previewResident.alamat, previewResident.dusun].filter(Boolean).join(', ')
    : `[Alamat Lengkap, ${vid.sebutanDesa} ${vid.namaDesaDisplay}]`;

  const sampleVars: Record<string, string> = {
    nama: previewNama,
    nik: previewNik,
    ttl: previewTtl,
    jk: previewJk,
    agama: previewAgama,
    status_kawin: previewStatusKawin,
    pekerjaan: previewPekerjaan,
    alamat: previewAlamat,
    sebutan_desa: vid.sebutanDesa,
    nama_desa: vid.namaDesaDisplay,
    kecamatan: vid.kecamatan || '[Kecamatan]',
    kabupaten: vid.kabupaten || '[Kabupaten]',
    provinsi: vid.provinsi || '[Provinsi]',
    penandatangan: `Kepala ${vid.sebutanDesa}`,
    nomor_surat: sampleNomor,
    tanggal_surat: sampleDateFormatted,
    keperluan: 'Persyaratan administrasi resmi',
    masa_berlaku: draft.masaBerlaku || '1 Bulan',
  };
  draft.extraFields.forEach((f) => {
    sampleVars[f.key.toLowerCase()] = f.placeholder?.replace(/^Contoh:\s*/i, '') || `[${f.label}]`;
  });

  const aktifTplCount = templates.filter((t) => t.status === 'Aktif').length;
  const favTplCount = templates.filter((t) => Boolean(t.favorit)).length;
  const kategoriTplCount = new Set(templates.map((t) => t.kategori).filter(Boolean)).size;

  return (
    <div className="space-y-3">
      <ModuleSummaryCards
        items={[
          {
            label: 'Total Template Surat',
            value: templates.length,
            subtitle: `${filtered.length} ditampilkan sesuai filter`,
            accent: 'green',
          },
          {
            label: 'Template Aktif',
            value: aktifTplCount,
            subtitle:
              templates.length > 0
                ? `${Math.round((aktifTplCount / templates.length) * 100)}% siap dicetak`
                : 'belum ada template',
            accent: 'blue',
            highlight: true,
          },
          {
            label: 'Template Favorit',
            value: favTplCount,
            subtitle: 'pin akses cepat layanan',
            accent: 'amber',
          },
          {
            label: 'Kategori Surat',
            value: kategoriTplCount,
            subtitle: `${templates.length - aktifTplCount} template nonaktif`,
            accent: 'purple',
          },
        ]}
      />
      <section className="rounded-sm border border-[#d2d6de] border-t-[3px] border-t-[#00c0ef] bg-white shadow-xs">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e5e7eb] px-4 py-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center gap-1.5 rounded-[3px] bg-[#00a65a] px-3 py-1.5 text-[12px] font-semibold text-white hover:bg-[#008d4c]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Tambah Template</span>
          </button>
          <button
            type="button"
            disabled={selectedIds.length === 0}
            onClick={() =>
              setDeleteTarget({
                ids: selectedIds,
                label: `${selectedIds.length} template terpilih`,
              })
            }
            className="inline-flex items-center gap-1.5 rounded-[3px] bg-[#dd4b39] px-3 py-1.5 text-[12px] font-semibold text-white hover:bg-[#c23321] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Hapus{selectedIds.length > 0 ? ` (${selectedIds.length})` : ''}</span>
          </button>
          <button
            type="button"
            onClick={handleRestoreDefaults}
            className="inline-flex items-center gap-1.5 rounded-[3px] border border-[#d2d6de] bg-white px-3 py-1.5 text-[12px] font-medium text-[#374151] hover:bg-[#f4f6f9]"
            title="Tambahkan kembali template standar desa yang hilang tanpa menghapus template buatan Anda"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Pulihkan Bawaan</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[12px]">
          <button
            type="button"
            onClick={() => {
              setFavOnly((v) => !v);
              setPage(1);
            }}
            className={`inline-flex items-center gap-1 rounded-[2px] border px-2.5 py-1.5 text-[12px] font-medium transition-colors ${
              favOnly
                ? 'border-amber-400 bg-amber-50 text-amber-800'
                : 'border-[#d2d6de] bg-white text-[#444] hover:bg-[#f4f6f9]'
            }`}
          >
            <Star className={`h-3.5 w-3.5 ${favOnly ? 'fill-amber-400 text-amber-500' : 'text-slate-400'}`} />
            <span>Favorit</span>
          </button>
          <select
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value as 'all' | LetterCategory);
              setPage(1);
            }}
            aria-label="Filter Kategori Surat"
            className="rounded-[2px] border border-[#d2d6de] bg-white px-2 py-1.5 text-[12px]"
          >
            <option value="all">Semua Kategori</option>
            {LETTER_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>{cat}</option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as 'all' | 'Aktif' | 'Tidak Aktif');
              setPage(1);
            }}
            aria-label="Filter Status"
            className="rounded-[2px] border border-[#d2d6de] bg-white px-2 py-1.5 text-[12px]"
          >
            <option value="all">Semua Status</option>
            <option value="Aktif">Aktif</option>
            <option value="Tidak Aktif">Tidak Aktif</option>
          </select>
        </div>
      </div>

      {/* Controls row */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-[12px] text-[#444]">
        <div className="flex items-center gap-1.5">
          <span>Tampilkan</span>
          <select
            value={pageSize}
            onChange={(e) => {
              setPageSize(Number(e.target.value));
              setPage(1);
            }}
            className="rounded-[2px] border border-[#d2d6de] bg-white px-1.5 py-1 text-[12px]"
          >
            <option value={10}>10</option>
            <option value={25}>25</option>
            <option value={50}>50</option>
          </select>
          <span>entri</span>
        </div>
        <div className="flex items-center gap-1.5">
          <label htmlFor="tpl-search">Cari:</label>
          <input
            id="tpl-search"
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="kata kunci pencarian"
            className="w-48 rounded-[2px] border border-[#d2d6de] px-2.5 py-1 text-[12px] focus:border-[#3c8dbc] focus:outline-none"
          />
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto px-4">
        <table className="w-full border-collapse border border-[#d2d6de] text-[12px]">
          <thead className="bg-[#cfd4da] text-[#222d32]">
            <tr>
              <th className="w-8 border border-[#bfc5cc] px-2 py-2 text-center">
                <input
                  type="checkbox"
                  checked={allVisibleSelected}
                  onChange={toggleSelectAll}
                  aria-label="Pilih semua template"
                />
              </th>
              <th className="w-10 border border-[#bfc5cc] px-2 py-2 text-center font-bold">NO</th>
              <th className="w-[168px] border border-[#bfc5cc] px-2 py-2 text-center font-bold">AKSI</th>
              <th className="w-28 border border-[#bfc5cc] px-2.5 py-2 text-left font-bold">KODE</th>
              <th className="border border-[#bfc5cc] px-2.5 py-2 text-left font-bold">NAMA LAYANAN SURAT</th>
              <th className="w-28 border border-[#bfc5cc] px-2.5 py-2 text-center font-bold">MASA BERLAKU</th>
              <th className="w-28 border border-[#bfc5cc] px-2.5 py-2 text-center font-bold">JENIS</th>
              <th className="w-24 border border-[#bfc5cc] px-2.5 py-2 text-center font-bold">STATUS</th>
            </tr>
          </thead>
          <tbody>
            {visibleRows.length === 0 ? (
              <tr>
                <td colSpan={8} className="border border-[#d2d6de] px-4 py-8 text-center text-[#6b7280]">
                  Tidak ada template surat yang sesuai filter.
                </td>
              </tr>
            ) : (
              visibleRows.map((tpl, idx) => {
                const rowNo = (safePage - 1) * pageSize + idx + 1;
                const isCustomDesa = tpl.isSystem === false;
                return (
                  <tr
                    key={tpl.id}
                    className={
                      isCustomDesa
                        ? 'bg-[#fdf2f4] hover:bg-[#fae6ea]'
                        : idx % 2 === 1
                          ? 'bg-[#f4f6f9] hover:bg-[#e8f1f8]'
                          : 'bg-white hover:bg-[#e8f1f8]'
                    }
                  >
                    <td className="border border-[#d2d6de] px-2 py-2 text-center">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(tpl.id)}
                        onChange={() => toggleSelectOne(tpl.id)}
                        aria-label={`Pilih ${tpl.nama}`}
                      />
                    </td>
                    <td className="border border-[#d2d6de] px-2 py-2 text-center text-[#444]">{rowNo}</td>
                    <td className="border border-[#d2d6de] px-2 py-1.5 text-center whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleToggleFavorite(tpl)}
                          title={tpl.favorit ? 'Lepas dari Favorit' : 'Jadikan Favorit di Cetak Surat'}
                          className={`rounded-[2px] p-1.5 transition-colors ${
                            tpl.favorit
                              ? 'bg-amber-400 text-slate-900 hover:bg-amber-500'
                              : 'bg-slate-200 text-slate-600 hover:bg-slate-300'
                          }`}
                        >
                          <Star className={`h-3.5 w-3.5 ${tpl.favorit ? 'fill-slate-900' : ''}`} />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(tpl, 'dasar')}
                          title="Edit Template & Format Surat"
                          className="rounded-[2px] bg-[#f39c12] p-1.5 text-white hover:bg-[#e08e0b]"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(tpl, 'pratinjau')}
                          title="Pratinjau Format Surat"
                          className="rounded-[2px] bg-[#00c0ef] p-1.5 text-white hover:bg-[#00acd6]"
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => navigate(`/siteman/modul/layanan-surat/cetak-permohonan?template=${encodeURIComponent(tpl.id)}`)}
                          title="Gunakan & Cetak Surat Ini"
                          className="rounded-[2px] bg-[#605ca8] p-1.5 text-white hover:bg-[#555299]"
                        >
                          <Printer className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDuplicate(tpl)}
                          title="Salin menjadi Surat Desa Kustom"
                          className="rounded-[2px] bg-[#3c8dbc] p-1.5 text-white hover:bg-[#367fa9]"
                        >
                          <Copy className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleStatus(tpl)}
                          title={tpl.status === 'Aktif' ? 'Nonaktifkan Template' : 'Aktifkan Template'}
                          className="rounded-[2px] bg-[#1e5f8a] p-1.5 text-white hover:bg-[#164a6c]"
                        >
                          {tpl.status === 'Aktif' ? (
                            <Lock className="h-3.5 w-3.5" />
                          ) : (
                            <Unlock className="h-3.5 w-3.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setDeleteTarget({ ids: [tpl.id], label: `template "${tpl.nama}"` })
                          }
                          title="Hapus Template"
                          className="rounded-[2px] bg-[#dd4b39] p-1.5 text-white hover:bg-[#c23321]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                    <td className="border border-[#d2d6de] px-2.5 py-2 font-mono font-semibold text-[#1e293b]">
                      <div>{tpl.kodeSurat}</div>
                      <div className="text-[10px] font-normal text-[#64748b]">
                        Klas. {tpl.kodeKlasifikasi}
                      </div>
                    </td>
                    <td className="border border-[#d2d6de] px-2.5 py-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-semibold text-[#1e293b]">{tpl.nama}</span>
                        <span
                          className={`rounded-[2px] px-1.5 py-0.5 text-[10px] font-semibold ${
                            isCustomDesa
                              ? 'bg-rose-100 text-rose-700'
                              : 'bg-sky-100 text-sky-700'
                          }`}
                        >
                          {isCustomDesa ? 'Surat Desa' : 'Sistem'}
                        </span>
                      </div>
                      <div className="text-[11px] text-[#64748b]">
                        {tpl.kategori} · {tpl.paperSize}
                        {tpl.persyaratan && tpl.persyaratan.length > 0 ? ` · ${tpl.persyaratan.length} syarat` : ''}
                        {tpl.extraFields.length > 0 ? ` · ${tpl.extraFields.length} kolom khusus` : ''}
                        {tpl.tampilkanQrCode !== false ? ' · QR' : ''}
                      </div>
                    </td>
                    <td className="border border-[#d2d6de] px-2.5 py-2 text-center text-[#374151]">
                      {tpl.masaBerlaku}
                    </td>
                    <td className="border border-[#d2d6de] px-2.5 py-2 text-center text-[#374151]">
                      {tpl.jenis}
                    </td>
                    <td className="border border-[#d2d6de] px-2.5 py-2 text-center">
                      <span
                        className={`inline-block rounded-[2px] px-2 py-0.5 text-[11px] font-semibold ${
                          tpl.status === 'Aktif'
                            ? 'bg-[#e6f6ee] text-[#008d4c]'
                            : 'bg-[#fdecec] text-[#b91c1c]'
                        }`}
                      >
                        {tpl.status}
                      </span>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-[12px] text-[#555]">
        <span>
          Menampilkan {filtered.length === 0 ? 0 : (safePage - 1) * pageSize + 1} sampai{' '}
          {Math.min(safePage * pageSize, filtered.length)} dari {filtered.length} entri
        </span>
        <div className="inline-flex overflow-hidden rounded-[2px] border border-[#d2d6de]">
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="bg-white px-3 py-1 hover:bg-[#f4f6f9] disabled:cursor-not-allowed disabled:opacity-50"
          >
            Sebelumnya
          </button>
          <button
            type="button"
            disabled={safePage >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="border-l border-[#d2d6de] bg-white px-3 py-1 hover:bg-[#f4f6f9] disabled:cursor-not-allowed disabled:opacity-50"
          >
            Selanjutnya
          </button>
        </div>
      </div>

      {/* Add / Edit Template Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-5"
          role="dialog"
          aria-modal="true"
          aria-labelledby="tpl-modal-title"
        >
          <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-md bg-white shadow-xl">
            {/* Modal Header */}
            <div className="flex items-center justify-between bg-[#0077b6] px-5 py-3 text-white">
              <div className="flex items-center gap-2">
                <FilePlus2 className="h-4 w-4" />
                <h3 id="tpl-modal-title" className="text-[14px] font-bold">
                  {editingId ? `Edit Template — ${draft.nama || draft.kodeSurat}` : 'Tambah Template Surat'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded p-1 hover:bg-white/20"
                aria-label="Tutup modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Modal Tabs */}
            <div className="flex flex-wrap border-b border-[#e5e7eb] bg-[#f8fafc] px-4">
              {([
                ['dasar', 'Informasi & Kop'],
                ['isi', 'Isi & Format Surat'],
                ['kolom', `Kolom & Syarat (${draft.extraFields.length + (draft.persyaratan?.length ?? 0)})`],
                ['pratinjau', 'Pratinjau Surat'],
              ] as [ModalTab, string][]).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setModalTab(id)}
                  className={`px-3.5 py-2.5 text-[12px] font-semibold transition-colors ${
                    modalTab === id
                      ? 'border-b-2 border-[#0077b6] bg-white text-[#0077b6]'
                      : 'text-[#475569] hover:text-[#0f172a]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {/* Modal Form Body */}
            <form onSubmit={handleSave} className="flex min-h-0 flex-1 flex-col">
              <div className="flex-1 overflow-y-auto px-5 py-4 text-[12px]">
                {modalTab === 'dasar' && (
                  <div className="space-y-3">
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block font-semibold text-slate-700">
                          Kode Surat <span className="text-red-600">*</span>
                        </label>
                        <input
                          type="text"
                          required
                          value={draft.kodeSurat}
                          onChange={(e) => setDraft({ ...draft, kodeSurat: e.target.value })}
                          placeholder="S-01"
                          className="w-full rounded border border-slate-300 px-3 py-2 font-mono focus:border-[#0077b6] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block font-semibold text-slate-700">
                          Kode Klasifikasi (Tata Naskah)
                        </label>
                        <input
                          type="text"
                          value={draft.kodeKlasifikasi}
                          onChange={(e) => setDraft({ ...draft, kodeKlasifikasi: e.target.value })}
                          placeholder="470 / 503 / 300 / 401"
                          className="w-full rounded border border-slate-300 px-3 py-2 font-mono focus:border-[#0077b6] focus:outline-none"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="mb-1 block font-semibold text-slate-700">
                        Nama Layanan Surat <span className="text-red-600">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        value={draft.nama}
                        onChange={(e) => {
                          const nextNama = e.target.value;
                          setDraft((prev) => ({
                            ...prev,
                            nama: nextNama,
                            judulHeader:
                              !prev.judulHeader || prev.judulHeader === prev.nama.toUpperCase()
                                ? nextNama.toUpperCase()
                                : prev.judulHeader,
                          }));
                        }}
                        placeholder="Contoh: Surat Keterangan Domisili"
                        className="w-full rounded border border-slate-300 px-3 py-2 focus:border-[#0077b6] focus:outline-none"
                      />
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block font-semibold text-slate-700">Kategori</label>
                        <select
                          value={draft.kategori}
                          onChange={(e) =>
                            setDraft({ ...draft, kategori: e.target.value as LetterCategory })
                          }
                          className="w-full rounded border border-slate-300 bg-white px-3 py-2 focus:border-[#0077b6] focus:outline-none"
                        >
                          {LETTER_CATEGORIES.map((cat) => (
                            <option key={cat} value={cat}>{cat}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="mb-1 block font-semibold text-slate-700">Masa Berlaku</label>
                        <input
                          type="text"
                          value={draft.masaBerlaku}
                          onChange={(e) => setDraft({ ...draft, masaBerlaku: e.target.value })}
                          placeholder="1 Bulan"
                          className="w-full rounded border border-slate-300 px-3 py-2 focus:border-[#0077b6] focus:outline-none"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <div>
                        <label className="mb-1 block font-semibold text-slate-700">Jenis</label>
                        <select
                          value={draft.jenis}
                          onChange={(e) =>
                            setDraft({ ...draft, jenis: e.target.value as LetterTemplate['jenis'] })
                          }
                          className="w-full rounded border border-slate-300 bg-white px-3 py-2 focus:border-[#0077b6] focus:outline-none"
                        >
                          <option value="TinyMCE">TinyMCE</option>
                          <option value="RTF / Sistem">RTF / Sistem</option>
                        </select>
                      </div>
                      <div>
                        <label className="mb-1 block font-semibold text-slate-700">Ukuran Kertas</label>
                        <select
                          value={draft.paperSize}
                          onChange={(e) =>
                            setDraft({ ...draft, paperSize: e.target.value as PaperSize })
                          }
                          className="w-full rounded border border-slate-300 bg-white px-3 py-2 focus:border-[#0077b6] focus:outline-none"
                        >
                          <option value="A4">A4 (210 × 297 mm)</option>
                          <option value="F4">F4 / Folio (215 × 330 mm)</option>
                        </select>
                      </div>
                      <div>
                        <label className="mb-1 block font-semibold text-slate-700">Status</label>
                        <select
                          value={draft.status}
                          onChange={(e) =>
                            setDraft({ ...draft, status: e.target.value as LetterTemplate['status'] })
                          }
                          className="w-full rounded border border-slate-300 bg-white px-3 py-2 focus:border-[#0077b6] focus:outline-none"
                        >
                          <option value="Aktif">Aktif</option>
                          <option value="Tidak Aktif">Tidak Aktif</option>
                        </select>
                      </div>
                    </div>

                    <div className="rounded border border-slate-200 bg-slate-50 p-3 space-y-2">
                      <p className="font-bold text-slate-700">Pengaturan Format Resmi Desa</p>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={draft.tampilkanKop}
                            onChange={(e) => setDraft({ ...draft, tampilkanKop: e.target.checked })}
                          />
                          <span>Tampilkan Kop Surat Resmi Desa</span>
                        </label>
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={draft.tampilkanLogo}
                            disabled={!draft.tampilkanKop}
                            onChange={(e) => setDraft({ ...draft, tampilkanLogo: e.target.checked })}
                          />
                          <span>Tampilkan Logo Desa di Kop</span>
                        </label>
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={draft.includeBiodataTable}
                            onChange={(e) =>
                              setDraft({ ...draft, includeBiodataTable: e.target.checked })
                            }
                          />
                          <span>Sertakan Tabel Biodata Pemohon</span>
                        </label>
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={draft.tampilkanTtdGanda}
                            onChange={(e) =>
                              setDraft({ ...draft, tampilkanTtdGanda: e.target.checked })
                            }
                          />
                          <span>Tanda Tangan Ganda (Pemohon + Pejabat)</span>
                        </label>
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={draft.tampilkanQrCode !== false}
                            onChange={(e) =>
                              setDraft({ ...draft, tampilkanQrCode: e.target.checked })
                            }
                          />
                          <span>Tampilkan QR Code Validasi Surat</span>
                        </label>
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={Boolean(draft.favorit)}
                            onChange={(e) =>
                              setDraft({ ...draft, favorit: e.target.checked })
                            }
                          />
                          <span>Sematkan sebagai Favorit di Cetak Surat</span>
                        </label>
                      </div>
                      <div className="grid grid-cols-1 gap-2 pt-1 sm:grid-cols-2">
                        <div>
                          <label className="mb-1 block font-semibold text-slate-600">
                            Lampiran Default (Opsional)
                          </label>
                          <input
                            type="text"
                            value={draft.lampiran ?? ''}
                            onChange={(e) => setDraft({ ...draft, lampiran: e.target.value })}
                            placeholder="Contoh: 1 (satu) berkas / Form F-2.01"
                            className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5"
                          />
                        </div>
                        {draft.tampilkanTtdGanda && (
                          <div>
                            <label className="mb-1 block font-semibold text-slate-600">
                              Label Penandatangan Kiri
                            </label>
                            <input
                              type="text"
                              value={draft.labelTtdKiri ?? ''}
                              onChange={(e) => setDraft({ ...draft, labelTtdKiri: e.target.value })}
                              placeholder="Pemohon / Yang Bersangkutan"
                              className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5"
                            />
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {modalTab === 'isi' && (
                  <div className="space-y-3">
                    <div>
                      <label className="mb-1 block font-semibold text-slate-700">
                        Judul Tercetak di Atas Surat
                      </label>
                      <input
                        type="text"
                        value={draft.judulHeader}
                        onChange={(e) => setDraft({ ...draft, judulHeader: e.target.value })}
                        placeholder="SURAT KETERANGAN DOMISILI"
                        className="w-full rounded border border-slate-300 px-3 py-2 font-semibold uppercase focus:border-[#0077b6] focus:outline-none"
                      />
                    </div>

                    {/* Variable chips */}
                    <div className="rounded border border-sky-200 bg-sky-50/70 p-2.5 space-y-1.5">
                      <p className="text-[11px] font-semibold text-sky-900">
                        Klik variabel di bawah untuk menyisipkan ke kolom{' '}
                        <span className="underline">
                          {activeTextField === 'paragrafPembuka'
                            ? 'Paragraf Pembuka'
                            : activeTextField === 'paragrafPenutup'
                              ? 'Paragraf Penutup'
                              : 'Isi Surat'}
                        </span>
                        :
                      </p>
                      <div className="flex flex-wrap gap-1">
                        {STANDARD_TEMPLATE_VARIABLES.map((v) => (
                          <button
                            key={v.token}
                            type="button"
                            onClick={() => insertVariableToken(v.token)}
                            title={v.label}
                            className="rounded border border-sky-300 bg-white px-1.5 py-0.5 font-mono text-[10.5px] text-sky-800 hover:bg-sky-100"
                          >
                            {v.token}
                          </button>
                        ))}
                        {draft.extraFields.map((f) => (
                          <button
                            key={f.key}
                            type="button"
                            onClick={() => insertVariableToken(`[${f.key}]`)}
                            title={`Kolom Khusus: ${f.label}`}
                            className="rounded border border-emerald-300 bg-emerald-50 px-1.5 py-0.5 font-mono text-[10.5px] text-emerald-800 hover:bg-emerald-100"
                          >
                            [{f.key}]
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label className="mb-1 block font-semibold text-slate-700">
                        Paragraf Pembuka
                      </label>
                      <textarea
                        ref={pembukaRef}
                        rows={2}
                        value={draft.paragrafPembuka}
                        onFocus={() => setActiveTextField('paragrafPembuka')}
                        onChange={(e) => setDraft({ ...draft, paragrafPembuka: e.target.value })}
                        className="w-full rounded border border-slate-300 px-3 py-2 leading-relaxed focus:border-[#0077b6] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block font-semibold text-slate-700">
                        Isi Surat (pisahkan paragraf dengan baris kosong; gunakan format{' '}
                        <span className="font-mono text-[11px]">Label : Nilai</span> untuk daftar rapi)
                      </label>
                      <textarea
                        ref={isiRef}
                        rows={6}
                        value={draft.paragrafIsi}
                        onFocus={() => setActiveTextField('paragrafIsi')}
                        onChange={(e) => setDraft({ ...draft, paragrafIsi: e.target.value })}
                        className="w-full rounded border border-slate-300 px-3 py-2 leading-relaxed focus:border-[#0077b6] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block font-semibold text-slate-700">
                        Paragraf Penutup
                      </label>
                      <textarea
                        ref={penutupRef}
                        rows={2}
                        value={draft.paragrafPenutup}
                        onFocus={() => setActiveTextField('paragrafPenutup')}
                        onChange={(e) => setDraft({ ...draft, paragrafPenutup: e.target.value })}
                        className="w-full rounded border border-slate-300 px-3 py-2 leading-relaxed focus:border-[#0077b6] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block font-semibold text-slate-700">
                        Tembusan / Catatan Kaki (opsional, satu baris per item)
                      </label>
                      <textarea
                        rows={2}
                        value={draft.tembusan ?? ''}
                        onChange={(e) => setDraft({ ...draft, tembusan: e.target.value })}
                        placeholder="1. Arsip Pemerintah Desa&#10;2. BPD / Ketua RT-RW setempat"
                        className="w-full rounded border border-slate-300 px-3 py-2 leading-relaxed focus:border-[#0077b6] focus:outline-none"
                      />
                    </div>
                  </div>
                )}

                {modalTab === 'kolom' && (
                  <div className="space-y-4">
                    <p className="text-slate-600 leading-relaxed">
                      Tambahkan kolom isian khusus yang otomatis muncul di formulir{' '}
                      <strong>Cetak Surat</strong> saat template ini dipilih. Setiap kolom otomatis
                      menjadi variabel <span className="font-mono">[nama_kolom]</span> yang bisa
                      dipasang di tab <strong>Isi &amp; Format Surat</strong>.
                    </p>

                    <div className="grid grid-cols-1 gap-2 rounded border border-slate-200 bg-slate-50 p-3 sm:grid-cols-12 sm:items-end">
                      <div className="sm:col-span-4">
                        <label className="mb-1 block font-semibold text-slate-700">Label Kolom</label>
                        <input
                          type="text"
                          value={newFieldLabel}
                          onChange={(e) => setNewFieldLabel(e.target.value)}
                          placeholder="Contoh: Nama Usaha"
                          className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="mb-1 block font-semibold text-slate-700">Tipe</label>
                        <select
                          value={newFieldType}
                          onChange={(e) => setNewFieldType(e.target.value as TemplateExtraField['type'])}
                          className="w-full rounded border border-slate-300 bg-white px-2 py-1.5"
                        >
                          <option value="text">Teks</option>
                          <option value="textarea">Area Teks</option>
                          <option value="date">Tanggal</option>
                        </select>
                      </div>
                      <div className="sm:col-span-4">
                        <label className="mb-1 block font-semibold text-slate-700">Contoh / Placeholder</label>
                        <input
                          type="text"
                          value={newFieldPlaceholder}
                          onChange={(e) => setNewFieldPlaceholder(e.target.value)}
                          placeholder="Opsional"
                          className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5"
                        />
                      </div>
                      <div className="sm:col-span-2 flex items-center justify-between gap-2">
                        <label className="inline-flex items-center gap-1 text-[11px]">
                          <input
                            type="checkbox"
                            checked={newFieldRequired}
                            onChange={(e) => setNewFieldRequired(e.target.checked)}
                          />
                          <span>Wajib</span>
                        </label>
                        <button
                          type="button"
                          onClick={handleAddExtraField}
                          className="inline-flex items-center gap-1 rounded bg-[#00a65a] px-2.5 py-1.5 font-semibold text-white hover:bg-[#008d4c]"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          <span>Tambah</span>
                        </button>
                      </div>
                    </div>

                    {draft.extraFields.length === 0 ? (
                      <p className="rounded border border-dashed border-slate-300 py-6 text-center text-slate-500">
                        Belum ada kolom khusus. Template akan menggunakan data biodata penduduk dan keperluan standar.
                      </p>
                    ) : (
                      <table className="w-full border-collapse border border-slate-200 text-[12px]">
                        <thead className="bg-[#cfd4da] text-[#222d32]">
                          <tr>
                            <th className="border border-slate-300 px-2.5 py-2 text-left">VARIABEL</th>
                            <th className="border border-slate-300 px-2.5 py-2 text-left">LABEL</th>
                            <th className="border border-slate-300 px-2.5 py-2 text-center">TIPE</th>
                            <th className="border border-slate-300 px-2.5 py-2 text-center">WAJIB</th>
                            <th className="w-16 border border-slate-300 px-2 py-2 text-center">HAPUS</th>
                          </tr>
                        </thead>
                        <tbody>
                          {draft.extraFields.map((f) => (
                            <tr key={f.key} className="bg-white">
                              <td className="border border-slate-200 px-2.5 py-1.5 font-mono text-emerald-700">
                                [{f.key}]
                              </td>
                              <td className="border border-slate-200 px-2.5 py-1.5 font-medium">
                                {f.label}
                              </td>
                              <td className="border border-slate-200 px-2.5 py-1.5 text-center capitalize">
                                {f.type}
                              </td>
                              <td className="border border-slate-200 px-2.5 py-1.5 text-center">
                                {f.required ? 'Ya' : 'Tidak'}
                              </td>
                              <td className="border border-slate-200 px-2 py-1.5 text-center">
                                <button
                                  type="button"
                                  onClick={() => handleRemoveExtraField(f.key)}
                                  className="rounded bg-[#dd4b39] p-1 text-white hover:bg-[#c23321]"
                                  aria-label={`Hapus kolom ${f.label}`}
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}

                    {/* Persyaratan Dokumen Checklist (OpenSID Daftar Persyaratan) */}
                    <div className="border-t border-slate-200 pt-4 space-y-2.5">
                      <p className="font-bold text-slate-800">
                        Daftar Persyaratan Dokumen ({draft.persyaratan?.length ?? 0})
                      </p>
                      <p className="text-[11px] text-slate-600">
                        Centang persyaratan yang wajib dibawa warga. Daftar ini tampil sebagai
                        checklist verifikasi di halaman <strong>Cetak Permohonan Surat</strong>.
                      </p>
                      <div className="grid grid-cols-1 gap-1.5 rounded border border-slate-200 bg-slate-50 p-3 sm:grid-cols-2">
                        {COMMON_REQUIREMENT_OPTIONS.map((req) => (
                          <label key={req} className="flex items-center gap-2 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={(draft.persyaratan ?? []).includes(req)}
                              onChange={() => toggleDraftRequirement(req)}
                            />
                            <span>{req}</span>
                          </label>
                        ))}
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <input
                          type="text"
                          value={newReqText}
                          onChange={(e) => setNewReqText(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleAddCustomRequirement();
                            }
                          }}
                          placeholder="Tambah syarat lainnya..."
                          className="flex-1 min-w-[200px] rounded border border-slate-300 px-2.5 py-1.5"
                        />
                        <button
                          type="button"
                          onClick={handleAddCustomRequirement}
                          className="inline-flex items-center gap-1 rounded bg-[#3c8dbc] px-3 py-1.5 font-semibold text-white hover:bg-[#367fa9]"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          <span>Tambah Syarat</span>
                        </button>
                      </div>
                      {(draft.persyaratan ?? []).filter((r) => !COMMON_REQUIREMENT_OPTIONS.includes(r)).length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {(draft.persyaratan ?? [])
                            .filter((r) => !COMMON_REQUIREMENT_OPTIONS.includes(r))
                            .map((r) => (
                              <span
                                key={r}
                                className="inline-flex items-center gap-1 rounded bg-sky-50 border border-sky-200 px-2 py-0.5 text-[11px] text-sky-900"
                              >
                                <span>{r}</span>
                                <button
                                  type="button"
                                  onClick={() => toggleDraftRequirement(r)}
                                  className="text-sky-700 hover:text-red-600"
                                  aria-label={`Hapus syarat ${r}`}
                                >
                                  <X className="h-3 w-3" />
                                </button>
                              </span>
                            ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {modalTab === 'pratinjau' && (
                  <div className="space-y-3">
                    {!vid.isComplete && (
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-amber-300 bg-amber-50 px-3 py-2 text-[11.5px] text-amber-900">
                        <div className="flex items-center gap-2">
                          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
                          <span>
                            Identitas {vid.sebutanDesa} belum lengkap ({vid.missingFields.join(', ')}). Kop surat otomatis mengikuti <strong>Info Desa → Identitas Desa</strong>.
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setModalOpen(false);
                            navigate('/siteman/identitas-desa/form');
                          }}
                          className="rounded bg-amber-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-amber-700"
                        >
                          Lengkapi Info Desa
                        </button>
                      </div>
                    )}
                    <div className="overflow-x-auto rounded border border-slate-200 bg-slate-100 p-4">
                      <FormalLetterPreview
                        template={draft}
                        nomorSurat={sampleNomor}
                        tanggalSuratFormatted={sampleDateFormatted}
                        identity={state.identity}
                        officials={state.officials}
                        penandatanganJabatan="Kepala Desa"
                        showKop={draft.tampilkanKop}
                        showLogo={draft.tampilkanLogo}
                        showDualSignature={draft.tampilkanTtdGanda}
                        paperSize={draft.paperSize}
                        biodata={{
                          namaPemohon: previewNama,
                          nik: previewNik,
                          tempatTanggalLahir: previewTtl,
                          jenisKelamin: previewJk,
                          agama: previewAgama,
                          statusKawin: previewStatusKawin,
                          pekerjaan: previewPekerjaan,
                          alamatLengkap: previewAlamat,
                        }}
                        variables={sampleVars}
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Modal Footer */}
              <div className="flex items-center justify-end gap-2 border-t border-slate-200 bg-[#f8fafc] px-5 py-3">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded border border-slate-300 bg-white px-4 py-1.5 text-[12px] font-semibold text-slate-700 hover:bg-slate-100"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rounded bg-[#00a65a] px-4 py-1.5 text-[12px] font-semibold text-white hover:bg-[#008d4c]"
                >
                  Simpan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm rounded-md bg-white p-5 shadow-xl">
            <h4 className="text-[14px] font-bold text-slate-900">Hapus Template Surat?</h4>
            <p className="mt-2 text-[12px] text-slate-600">
              Anda yakin ingin menghapus {deleteTarget.label}? Template yang dihapus tidak dapat
              dipilih di menu Cetak Surat.
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="rounded border border-slate-300 bg-white px-3.5 py-1.5 text-[12px] font-semibold text-slate-700 hover:bg-slate-100"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={executeDelete}
                className="rounded bg-[#dd4b39] px-3.5 py-1.5 text-[12px] font-semibold text-white hover:bg-[#c23321]"
              >
                Ya, Hapus
              </button>
            </div>
          </div>
        </div>
      )}
      </section>
    </div>
  );
}
