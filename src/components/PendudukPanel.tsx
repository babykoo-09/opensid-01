import { type FormEvent, useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Download,
  Pencil,
  Plus,
  Printer,
  RefreshCw,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import { useDesaAktif, usePortal } from '../context/PortalContext';
import { ModuleSummaryCards } from './ModuleSummaryCards';
import { formatNumberID } from '../utils/formatters';
import { downloadExcelTemplate, printReportTemplate } from '../utils/exportTemplate';
import { emitPopulationDataUpdated } from '../utils/livePopulationData';
import {
  WILAYAH_UPDATED_EVENT,
  useWilayahRepository,
} from '../utils/wilayahRepository';
import {
  DEFAULT_PENDUDUK_RECORDS,
  POPULATION_UPDATED_EVENT,
  REPO_STORAGE_KEYS,
  computePendudukMetrics,
  withLocalPreviewNote,
} from '../utils/populationRepository';
import { WilayahSelectFields } from './WilayahSelectFields';
import {
  APARAT_UPDATED_EVENT,
  propagatePendudukUpdateToAparat,
  removeAparatByPendudukIds,
} from '../utils/pemerintahDesaRepository';

export interface PendudukFullRecord {
  id: string;
  nik: string;
  tagIdCard: string;
  nama: string;
  noKk: string;
  namaAyah: string;
  namaIbu: string;
  noRumahTangga: string;
  jk: 'L' | 'P';
  tanggalLahir: string;
  alamat: string;
  dusun: string;
  rw: string;
  rt: string;
  pendidikanKk: string;
  pekerjaan: string;
  statusKawin: string;
  tglPeristiwa: string;
  tglTerdaftar: string;
  isPemerintahDesa?: boolean;
  jabatanPemerintahDesa?: string;
  statusPemerintahDesa?: 'Aktif' | 'Tidak Aktif';
  nipdPemerintahDesa?: string;
}

type PendudukSortKey = 'nik' | 'nama' | 'noKk' | 'umur' | 'tglPeristiwa' | 'tglTerdaftar';

export const PENDUDUK_STORAGE_KEY = REPO_STORAGE_KEYS.penduduk;

const DEFAULT_PENDUDUK: PendudukFullRecord[] = DEFAULT_PENDUDUK_RECORDS;
// Aligned default records are loaded from populationRepository (DEFAULT_PENDUDUK_RECORDS)
void 0;

function computeAge(isoDate: string): number {
  if (!isoDate) return 0;
  const dob = new Date(isoDate);
  if (Number.isNaN(dob.getTime())) return 0;
  const now = new Date();
  let age = now.getFullYear() - dob.getFullYear();
  const m = now.getMonth() - dob.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < dob.getDate())) {
    age--;
  }
  return Math.max(0, age);
}

function getInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');
}

function loadPendudukList(): PendudukFullRecord[] {
  if (typeof window === 'undefined') return DEFAULT_PENDUDUK;
  try {
    const raw = window.localStorage.getItem(PENDUDUK_STORAGE_KEY);
    if (!raw) return DEFAULT_PENDUDUK;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as PendudukFullRecord[]) : DEFAULT_PENDUDUK;
  } catch {
    return DEFAULT_PENDUDUK;
  }
}

interface PendudukPanelProps {
  onNotify?: (msg: string) => void;
}

export function PendudukPanel({ onNotify }: PendudukPanelProps) {
  const { state } = usePortal();
  const { desaAktif } = useDesaAktif();
  const { dusunList } = useWilayahRepository();
  const [list, setList] = useState<PendudukFullRecord[]>(loadPendudukList);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [jkFilter, setJkFilter] = useState('all');
  const [dusunFilter, setDusunFilter] = useState('all');
  const [kawinFilter, setKawinFilter] = useState('all');
  const [pemdesFilter, setPemdesFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [pageSize, setPageSize] = useState(10);
  const [page, setPage] = useState(1);
  const [sortKey, setSortKey] = useState<PendudukSortKey>('nik');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');

  const [modalOpen, setModalOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [formError, setFormError] = useState('');
  const [deleteTargetIds, setDeleteTargetIds] = useState<string[] | null>(null);
  const todayIso = new Date().toISOString().slice(0, 10);
  const [form, setForm] = useState<Omit<PendudukFullRecord, 'id'>>({
    nik: '',
    tagIdCard: '',
    nama: '',
    noKk: '',
    namaAyah: '',
    namaIbu: '',
    noRumahTangga: '',
    jk: 'L',
    tanggalLahir: '',
    alamat: '',
    dusun: dusunList[0]?.nama ?? '',
    rw: dusunList[0]?.rws[0]?.nama ?? '001',
    rt: dusunList[0]?.rws[0]?.rts[0]?.nama ?? '001',
    pendidikanKk: 'SLTA/SEDERAJAT',
    pekerjaan: '',
    statusKawin: 'BELUM KAWIN',
    tglPeristiwa: todayIso,
    tglTerdaftar: todayIso,
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(PENDUDUK_STORAGE_KEY, JSON.stringify(list));
      emitPopulationDataUpdated();
    } catch {
      // ignore
    }
  }, [list]);

  // Reload if Wilayah rename or external update modifies localStorage
  useEffect(() => {
    const syncFromStorage = () => {
      const latest = loadPendudukList();
      setList((prev) => {
        if (JSON.stringify(prev) === JSON.stringify(latest)) return prev;
        return latest;
      });
    };
    const onStorage = (e: StorageEvent) => {
      if (!e.key || e.key === PENDUDUK_STORAGE_KEY) syncFromStorage();
    };
    window.addEventListener(WILAYAH_UPDATED_EVENT, syncFromStorage);
    window.addEventListener(POPULATION_UPDATED_EVENT, syncFromStorage);
    window.addEventListener(APARAT_UPDATED_EVENT, syncFromStorage);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(WILAYAH_UPDATED_EVENT, syncFromStorage);
      window.removeEventListener(POPULATION_UPDATED_EVENT, syncFromStorage);
      window.removeEventListener(APARAT_UPDATED_EVENT, syncFromStorage);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const notify = (msg: string) => {
    onNotify?.(withLocalPreviewNote(msg));
  };

  const dusunOptions = useMemo(() => {
    const s = new Set<string>(dusunList.map((d) => d.nama));
    list.forEach((r) => r.dusun && s.add(r.dusun));
    return Array.from(s).sort((a, b) => a.localeCompare(b, 'id'));
  }, [dusunList, list]);

  const toggleSort = (key: PendudukSortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('asc');
    }
    setPage(1);
  };

  const renderSortIcon = (key: PendudukSortKey) => {
    if (sortKey !== key) {
      return <ArrowUpDown className="h-3 w-3 shrink-0 text-[#6b7280]" aria-hidden="true" />;
    }
    return sortDir === 'asc' ? (
      <ArrowUp className="h-3 w-3 shrink-0 text-[#0f172a]" aria-hidden="true" />
    ) : (
      <ArrowDown className="h-3 w-3 shrink-0 text-[#0f172a]" aria-hidden="true" />
    );
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const base = list.filter((r) => {
      if (jkFilter !== 'all' && r.jk !== jkFilter) return false;
      if (dusunFilter !== 'all' && r.dusun !== dusunFilter) return false;
      if (kawinFilter !== 'all' && r.statusKawin !== kawinFilter) return false;
      if (pemdesFilter === 'aktif' && !r.isPemerintahDesa) return false;
      if (pemdesFilter === 'bukan' && r.isPemerintahDesa) return false;
      if (!q) return true;
      return (
        r.nik.toLowerCase().includes(q) ||
        r.nama.toLowerCase().includes(q) ||
        r.noKk.toLowerCase().includes(q) ||
        r.tagIdCard.toLowerCase().includes(q) ||
        r.namaAyah.toLowerCase().includes(q) ||
        r.namaIbu.toLowerCase().includes(q) ||
        r.noRumahTangga.toLowerCase().includes(q) ||
        r.alamat.toLowerCase().includes(q) ||
        r.dusun.toLowerCase().includes(q) ||
        r.pekerjaan.toLowerCase().includes(q) ||
        (r.jabatanPemerintahDesa || '').toLowerCase().includes(q)
      );
    });
    return [...base].sort((a, b) => {
      let cmp = 0;
      if (sortKey === 'umur') {
        cmp = computeAge(a.tanggalLahir) - computeAge(b.tanggalLahir);
      } else {
        cmp = String(a[sortKey] || '').localeCompare(String(b[sortKey] || ''), 'id');
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });
  }, [list, jkFilter, dusunFilter, kawinFilter, pemdesFilter, search, sortKey, sortDir]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const startIdx = (safePage - 1) * pageSize;
  const paged = filtered.slice(startIdx, startIdx + pageSize);

  const allVisibleSelected = paged.length > 0 && paged.every((r) => selectedIds.includes(r.id));

  const toggleAllVisible = () => {
    if (allVisibleSelected) {
      setSelectedIds((prev) => prev.filter((id) => !paged.some((r) => r.id === id)));
    } else {
      const next = new Set(selectedIds);
      paged.forEach((r) => next.add(r.id));
      setSelectedIds(Array.from(next));
    }
  };

  const openAddModal = () => {
    const firstDusun = dusunList[0];
    const firstRw = firstDusun?.rws[0];
    const firstRt = firstRw?.rts[0];
    setEditId(null);
    setFormError('');
    setForm({
      nik: '',
      tagIdCard: '',
      nama: '',
      noKk: '',
      namaAyah: '',
      namaIbu: '',
      noRumahTangga: '',
      jk: 'L',
      tanggalLahir: '',
      alamat: '',
      dusun: firstDusun?.nama ?? '',
      rw: firstRw?.nama ?? '',
      rt: firstRt?.nama ?? '',
      pendidikanKk: 'SLTA/SEDERAJAT',
      pekerjaan: '',
      statusKawin: 'BELUM KAWIN',
      tglPeristiwa: todayIso,
      tglTerdaftar: todayIso,
    });
    setModalOpen(true);
  };

  const openEditModal = (r: PendudukFullRecord) => {
    setEditId(r.id);
    setFormError('');
    const { id: _id, ...rest } = r;
    setForm(rest);
    setModalOpen(true);
  };

  const handleSave = (e: FormEvent) => {
    e.preventDefault();
    const cleanNik = form.nik.trim();
    const cleanNama = form.nama.trim();
    const cleanNoKk = form.noKk.trim();
    if (!cleanNik || !cleanNama) {
      setFormError('NIK dan Nama Lengkap wajib diisi.');
      return;
    }
    if (!/^\d{16}$/.test(cleanNik)) {
      setFormError('NIK harus terdiri dari tepat 16 digit angka.');
      return;
    }
    if (cleanNoKk && !/^\d{16}$/.test(cleanNoKk)) {
      setFormError('No. KK harus terdiri dari 16 digit angka (atau kosongkan jika belum ada).');
      return;
    }
    if (!form.dusun.trim()) {
      setFormError('Pilih Dusun dari daftar master Wilayah Administratif.');
      return;
    }
    const duplicate = list.some((r) => r.nik.trim() === cleanNik && r.id !== editId);
    if (duplicate) {
      setFormError(`NIK "${cleanNik}" sudah terdaftar pada penduduk lain.`);
      return;
    }

    const sanitized: Omit<PendudukFullRecord, 'id'> = {
      ...form,
      nik: cleanNik,
      nama: cleanNama,
      noKk: cleanNoKk,
      tagIdCard: form.tagIdCard.trim(),
      noRumahTangga: form.noRumahTangga.trim(),
      alamat: form.alamat.trim(),
      dusun: form.dusun.trim(),
      rw: form.rw.trim(),
      rt: form.rt.trim(),
      pekerjaan: form.pekerjaan.trim().toUpperCase(),
      pendidikanKk: form.pendidikanKk.trim().toUpperCase(),
    };

    if (editId) {
      const updatedRecord: PendudukFullRecord = { id: editId, ...sanitized };
      setList((prev) => prev.map((r) => (r.id === editId ? updatedRecord : r)));
      propagatePendudukUpdateToAparat(updatedRecord);
      notify(`Data penduduk "${cleanNama}" berhasil diperbarui.`);
    } else {
      setList((prev) => [{ id: `pdk-${Date.now()}`, ...sanitized }, ...prev]);
      notify(`Data penduduk "${cleanNama}" berhasil ditambahkan.`);
    }
    setFormError('');
    setModalOpen(false);
  };

  const handleConfirmDelete = () => {
    if (!deleteTargetIds || deleteTargetIds.length === 0) return;
    const count = deleteTargetIds.length;
    const removedNiks = list
      .filter((r) => deleteTargetIds.includes(r.id))
      .map((r) => r.nik);
    setList((prev) => prev.filter((r) => !deleteTargetIds.includes(r.id)));
    setSelectedIds((prev) => prev.filter((id) => !deleteTargetIds.includes(id)));
    const removedAparat = removeAparatByPendudukIds(deleteTargetIds, removedNiks);
    setDeleteTargetIds(null);
    if (removedAparat > 0) {
      notify(`${count} data penduduk dan ${removedAparat} keterkaitan Pemerintah Desa berhasil dihapus.`);
    } else {
      notify(`${count} data penduduk berhasil dihapus.`);
    }
  };

  const handleDeleteSelected = () => {
    if (selectedIds.length === 0) return;
    setDeleteTargetIds([...selectedIds]);
  };

  const activeFilterMeta = [
    {
      label: 'Cakupan Data',
      value:
        selectedIds.length > 0
          ? `${selectedIds.length} baris terpilih`
          : `Sesuai filter (${filtered.length} entri)`,
    },
    {
      label: 'Jenis Kelamin',
      value: jkFilter === 'all' ? 'Semua' : jkFilter === 'L' ? 'Laki-laki' : 'Perempuan',
    },
    { label: 'Dusun', value: dusunFilter === 'all' ? 'Semua Dusun' : dusunFilter },
    { label: 'Status Kawin', value: kawinFilter === 'all' ? 'Semua Status' : kawinFilter },
    {
      label: 'Pemerintah Desa',
      value:
        pemdesFilter === 'all'
          ? 'Semua Warga'
          : pemdesFilter === 'aktif'
            ? 'Pemerintah Desa Aktif'
            : 'Bukan Pemerintah Desa',
    },
    ...(search.trim() ? [{ label: 'Kata Kunci', value: search.trim() }] : []),
  ];

  const handleExportExcel = () => {
    const source = selectedIds.length > 0 ? list.filter((r) => selectedIds.includes(r.id)) : filtered;
    downloadExcelTemplate({
      filename: 'data-penduduk',
      sheetName: 'Data Penduduk',
      title: 'Data Penduduk Desa',
      subtitle: `Cakupan: ${selectedIds.length > 0 ? `${source.length} terpilih` : `Terfilter (${source.length} jiwa)`}`,
      identity: state.identity,
      meta: activeFilterMeta,
      headers: [
        'NO',
        'NIK',
        'TAG ID CARD',
        'NAMA',
        'NO. KK',
        'NAMA AYAH',
        'NAMA IBU',
        'NO. RUMAH TANGGA',
        'JENIS KELAMIN',
        'ALAMAT',
        'DUSUN',
        'RW',
        'RT',
        'PENDIDIKAN DALAM KK',
        'UMUR',
        'PEKERJAAN',
        'KAWIN',
        'TGL PERISTIWA',
        'TGL TERDAFTAR',
        'STATUS PEMERINTAH DESA',
      ],
      rows: source.map((r, i) => [
        i + 1,
        r.nik,
        r.tagIdCard || '-',
        r.nama,
        r.noKk || '-',
        r.namaAyah || '-',
        r.namaIbu || '-',
        r.noRumahTangga || '-',
        r.jk === 'L' ? 'LAKI-LAKI' : 'PEREMPUAN',
        r.alamat || '-',
        r.dusun || '-',
        r.rw || '-',
        r.rt || '-',
        r.pendidikanKk || '-',
        computeAge(r.tanggalLahir),
        r.pekerjaan || '-',
        r.statusKawin || '-',
        r.tglPeristiwa || '-',
        r.tglTerdaftar || '-',
        r.isPemerintahDesa && r.jabatanPemerintahDesa
          ? `Pemerintah Desa (${r.jabatanPemerintahDesa})`
          : r.jabatanPemerintahDesa
            ? `Nonaktif (${r.jabatanPemerintahDesa})`
            : 'Warga',
      ]),
    });
    notify('Berkas Excel (.xlsx) Data Penduduk berhasil diunduh.');
  };

  const handlePrint = () => {
    const source = selectedIds.length > 0 ? list.filter((r) => selectedIds.includes(r.id)) : filtered;
    printReportTemplate({
      title: 'Data Penduduk Desa',
      subtitle: `Total: ${source.length} jiwa (${selectedIds.length > 0 ? 'baris terpilih' : 'sesuai filter aktif'})`,
      identity: state.identity,
      officials: state.officials,
      meta: activeFilterMeta,
      orientation: 'landscape',
      compact: true,
      columns: [
        { label: 'No', align: 'center', mono: true },
        { label: 'NIK', mono: true },
        { label: 'Nama' },
        { label: 'No. KK', mono: true },
        { label: 'Ayah' },
        { label: 'Ibu' },
        { label: 'No. RT' },
        { label: 'JK', align: 'center' },
        { label: 'Alamat / Dusun' },
        { label: 'RW/RT', align: 'center', mono: true },
        { label: 'Pendidikan' },
        { label: 'Umur', align: 'center', mono: true },
        { label: 'Pekerjaan' },
        { label: 'Kawin' },
      ],
      rows: source.map((r, i) => [
        i + 1,
        r.nik,
        r.nama,
        r.noKk || '-',
        r.namaAyah || '-',
        r.namaIbu || '-',
        r.noRumahTangga || '-',
        r.jk,
        `${r.alamat || '-'}, ${r.dusun || '-'}`,
        `${r.rw}/${r.rt}`,
        r.pendidikanKk || '-',
        computeAge(r.tanggalLahir),
        r.pekerjaan || '-',
        r.statusKawin || '-',
      ]),
    });
  };

  const resetFilters = () => {
    setJkFilter('all');
    setDusunFilter('all');
    setKawinFilter('all');
    setPemdesFilter('all');
    setSearch('');
    setPage(1);
    setSelectedIds([]);
  };

  const handleSyncDummyServer = () => {
    const rawCode = (desaAktif.kode_desa || '').replace(/\D/g, '');
    const prefix = (rawCode.slice(0, 6) || '000000').padEnd(6, '0');
    const kk1 = `${prefix}0101240001`;
    const kk2 = `${prefix}0101240002`;
    const labelDesa = desaAktif.hasNamedDesa ? desaAktif.nama_desa : 'Desa';
    const sampleBatch: PendudukFullRecord[] = [
      {
        id: `srv-${prefix}-1`,
        nik: `${prefix}1504850001`,
        tagIdCard: 'SRV-001',
        nama: 'Budi Santoso',
        noKk: kk1,
        namaAyah: 'H. Sutrisno',
        namaIbu: 'Siti Rahmah',
        noRumahTangga: 'RTM-001',
        jk: 'L',
        tanggalLahir: '1985-04-15',
        alamat: `Jl. Utama ${labelDesa} No. 1`,
        dusun: 'Dusun I',
        rw: '001',
        rt: '001',
        pendidikanKk: 'SLTA/SEDERAJAT',
        pekerjaan: 'WIRASWASTA',
        statusKawin: 'KAWIN TERCATAT',
        tglPeristiwa: todayIso,
        tglTerdaftar: todayIso,
      },
      {
        id: `srv-${prefix}-2`,
        nik: `${prefix}5204880002`,
        tagIdCard: 'SRV-002',
        nama: 'Sri Wahyuni',
        noKk: kk1,
        namaAyah: 'Ahmad Supriadi',
        namaIbu: 'Nining Kurniasih',
        noRumahTangga: 'RTM-001',
        jk: 'P',
        tanggalLahir: '1988-04-12',
        alamat: `Jl. Utama ${labelDesa} No. 1`,
        dusun: 'Dusun I',
        rw: '001',
        rt: '001',
        pendidikanKk: 'DIPLOMA IV/STRATA I',
        pekerjaan: 'GURU',
        statusKawin: 'KAWIN TERCATAT',
        tglPeristiwa: todayIso,
        tglTerdaftar: todayIso,
      },
      {
        id: `srv-${prefix}-3`,
        nik: `${prefix}0911740003`,
        tagIdCard: 'SRV-003',
        nama: 'Slamet Riyadi',
        noKk: kk2,
        namaAyah: 'Parto Wikromo',
        namaIbu: 'Sumiyati',
        noRumahTangga: 'RTM-002',
        jk: 'L',
        tanggalLahir: '1974-11-09',
        alamat: `Jl. Tengah ${labelDesa} No. 4`,
        dusun: 'Dusun II',
        rw: '002',
        rt: '001',
        pendidikanKk: 'TAMAT SD/SEDERAJAT',
        pekerjaan: 'PETANI/PEKEBUN',
        statusKawin: 'KAWIN TERCATAT',
        tglPeristiwa: todayIso,
        tglTerdaftar: todayIso,
      },
      {
        id: `srv-${prefix}-4`,
        nik: `${prefix}4506780004`,
        tagIdCard: 'SRV-004',
        nama: 'Siti Aminah',
        noKk: kk2,
        namaAyah: 'Maman Suryaman',
        namaIbu: 'Euis Kartini',
        noRumahTangga: 'RTM-002',
        jk: 'P',
        tanggalLahir: '1978-06-05',
        alamat: `Jl. Tengah ${labelDesa} No. 4`,
        dusun: 'Dusun II',
        rw: '002',
        rt: '001',
        pendidikanKk: 'SLTA/SEDERAJAT',
        pekerjaan: 'MENGURUS RUMAH TANGGA',
        statusKawin: 'KAWIN TERCATAT',
        tglPeristiwa: todayIso,
        tglTerdaftar: todayIso,
      },
    ];
    const existingNiks = new Set(list.map((r) => r.nik.trim()));
    const toAdd = sampleBatch.filter((r) => !existingNiks.has(r.nik));
    if (toAdd.length === 0) {
      notify(`Data penduduk simulasi server untuk ${labelDesa} sudah tersinkron.`);
      return;
    }
    setList((prev) => [...toAdd, ...prev]);
    notify(`${toAdd.length} data penduduk simulasi server (${labelDesa}) berhasil disinkronkan.`);
  };

  const summaryMetrics = useMemo(() => computePendudukMetrics(list), [list]);
  const lakiCount = summaryMetrics.lakiLaki;
  const perempuanCount = summaryMetrics.perempuan;
  const kkCount = summaryMetrics.kepalaKeluarga;

  return (
    <div className="space-y-3">
      {/* Compact Summary Strip */}
      <ModuleSummaryCards
        items={[
          {
            label: 'Total Penduduk',
            value: list.length,
            subtitle: 'seluruh jiwa terdaftar',
            accent: 'green',
          },
          {
            label: 'Laki-laki',
            value: lakiCount,
            subtitle:
              list.length > 0
                ? `${Math.round((lakiCount / list.length) * 100)}% dari total penduduk`
                : 'belum ada data',
            accent: 'blue',
            highlight: true,
          },
          {
            label: 'Perempuan',
            value: perempuanCount,
            subtitle:
              list.length > 0
                ? `${Math.round((perempuanCount / list.length) * 100)}% dari total penduduk`
                : 'belum ada data',
            accent: 'purple',
          },
          {
            label: 'Kepala Keluarga (KK)',
            value: kkCount,
            subtitle: 'tercatat pada kartu keluarga',
            accent: 'amber',
          },
        ]}
      />

      {/* Main OpenSID Data Penduduk Card */}
      <section className="rounded-sm border border-[#d2d6de] border-t-[3px] border-t-[#00c0ef] bg-white shadow-xs">
        {/* Toolbar */}
        <div className="flex flex-wrap items-center gap-1.5 border-b border-[#f4f4f4] px-4 py-3">
          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center gap-1.5 rounded-[2px] bg-[#00a65a] px-3 py-1.5 text-[12px] font-medium text-white hover:bg-[#008d4c]"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Tambah Penduduk</span>
          </button>

          <button
            type="button"
            disabled={selectedIds.length === 0}
            onClick={handleDeleteSelected}
            className={`inline-flex items-center gap-1.5 rounded-[2px] px-3 py-1.5 text-[12px] font-medium text-white ${
              selectedIds.length === 0
                ? 'cursor-not-allowed bg-[#dd4b39]/50'
                : 'bg-[#dd4b39] hover:bg-[#c23321]'
            }`}
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Hapus{selectedIds.length > 0 ? ` (${selectedIds.length})` : ''}</span>
          </button>

          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-1.5 rounded-[2px] bg-[#605ca8] px-3 py-1.5 text-[12px] font-medium text-white hover:bg-[#555299]"
          >
            <Printer className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Cetak</span>
          </button>

          <button
            type="button"
            onClick={handleExportExcel}
            className="inline-flex items-center gap-1.5 rounded-[2px] bg-[#0073b7] px-3 py-1.5 text-[12px] font-medium text-white hover:bg-[#005a8f]"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Unduh</span>
          </button>

          <button
            type="button"
            onClick={resetFilters}
            className="inline-flex items-center gap-1.5 rounded-[2px] bg-[#6c757d] px-3 py-1.5 text-[12px] font-medium text-white hover:bg-[#5a6268]"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Bersihkan</span>
          </button>

          <button
            type="button"
            onClick={handleSyncDummyServer}
            title="Simulasi sinkronisasi data penduduk dari server desa aktif"
            className="inline-flex items-center gap-1.5 rounded-[2px] bg-[#0891B2] px-3 py-1.5 text-[12px] font-medium text-white hover:bg-[#0E7490]"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Sinkron Server (Dummy)</span>
          </button>
        </div>

        {/* Filter Row */}
        <div className="flex flex-wrap items-center gap-2 border-b border-[#f4f4f4] bg-[#fcfcfd] px-4 py-2.5 text-[12px]">
          <select
            value={jkFilter}
            onChange={(e) => {
              setJkFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter Jenis Kelamin"
            className="border border-[#d2d6de] bg-white px-2.5 py-1 text-[12px]"
          >
            <option value="all">Jenis Kelamin</option>
            <option value="L">Laki-laki</option>
            <option value="P">Perempuan</option>
          </select>

          <select
            value={dusunFilter}
            onChange={(e) => {
              setDusunFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter Dusun"
            className="border border-[#d2d6de] bg-white px-2.5 py-1 text-[12px]"
          >
            <option value="all">Pilih Dusun</option>
            {dusunOptions.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>

          <select
            value={kawinFilter}
            onChange={(e) => {
              setKawinFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter Status Kawin"
            className="border border-[#d2d6de] bg-white px-2.5 py-1 text-[12px]"
          >
            <option value="all">Status Perkawinan</option>
            <option value="BELUM KAWIN">BELUM KAWIN</option>
            <option value="KAWIN TERCATAT">KAWIN TERCATAT</option>
            <option value="KAWIN BELUM TERCATAT">KAWIN BELUM TERCATAT</option>
            <option value="CERAI HIDUP">CERAI HIDUP</option>
            <option value="CERAI MATI">CERAI MATI</option>
          </select>

          <select
            value={pemdesFilter}
            onChange={(e) => {
              setPemdesFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter Status Pemerintah Desa"
            className="border border-[#d2d6de] bg-white px-2.5 py-1 text-[12px]"
          >
            <option value="all">Status Pemerintah Desa</option>
            <option value="aktif">Pemerintah Desa Aktif</option>
            <option value="bukan">Bukan Pemerintah Desa</option>
          </select>
        </div>

        {/* Length & Search Row */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-[12px]">
          <div className="flex items-center gap-1.5">
            <span>Tampilkan</span>
            <select
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setPage(1);
              }}
              className="border border-[#d2d6de] bg-white px-2 py-1 text-[12px]"
            >
              <option value={10}>10</option>
              <option value={25}>25</option>
              <option value={50}>50</option>
              <option value={100}>100</option>
            </select>
            <span>entri</span>
          </div>
          <div className="flex items-center gap-1.5">
            <label htmlFor="pdk-search">Cari:</label>
            <input
              id="pdk-search"
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="NIK, nama, No. KK, dusun..."
              className="w-[220px] border border-[#d2d6de] px-2.5 py-1 text-[12px] focus:border-[#3c8dbc] focus:outline-none"
            />
          </div>
        </div>

        {/* Table matching exact 22 columns from left screenshot */}
        <div className="overflow-x-auto px-4">
          <table className="w-full min-w-[1900px] border-collapse border border-[#d2d6de] text-[11.5px]">
            <thead>
              <tr className="bg-[#D5D9E2] text-[10.5px] font-bold uppercase tracking-[0.02em] text-[#0f172a]">
                <th className="w-9 border border-white px-2 py-2.5 text-center">
                  <input
                    type="checkbox"
                    checked={allVisibleSelected}
                    onChange={toggleAllVisible}
                    aria-label="Pilih semua penduduk"
                  />
                </th>
                <th className="w-9 border border-white px-2 py-2.5 text-center">NO</th>
                <th className="w-[74px] border border-white px-2 py-2.5 text-center">AKSI</th>
                <th className="w-12 border border-white px-2 py-2.5 text-center">FOTO</th>
                <th
                  onClick={() => toggleSort('nik')}
                  className="min-w-[138px] cursor-pointer border border-white px-2.5 py-2.5 text-left hover:bg-[#c8cdd8]"
                >
                  <span className="inline-flex items-center gap-1">
                    NIK {renderSortIcon('nik')}
                  </span>
                </th>
                <th className="min-w-[96px] border border-white px-2.5 py-2.5 text-left">
                  TAG ID CARD
                </th>
                <th
                  onClick={() => toggleSort('nama')}
                  className="min-w-[145px] cursor-pointer border border-white px-2.5 py-2.5 text-left hover:bg-[#c8cdd8]"
                >
                  <span className="inline-flex items-center gap-1">
                    NAMA {renderSortIcon('nama')}
                  </span>
                </th>
                <th
                  onClick={() => toggleSort('noKk')}
                  className="min-w-[138px] cursor-pointer border border-white px-2.5 py-2.5 text-left hover:bg-[#c8cdd8]"
                >
                  <span className="inline-flex items-center gap-1">
                    NO. KK {renderSortIcon('noKk')}
                  </span>
                </th>
                <th className="min-w-[125px] border border-white px-2.5 py-2.5 text-left">
                  NAMA AYAH
                </th>
                <th className="min-w-[125px] border border-white px-2.5 py-2.5 text-left">
                  NAMA IBU
                </th>
                <th className="min-w-[115px] border border-white px-2.5 py-2.5 text-left">
                  NO. RUMAH TANGGA
                </th>
                <th className="min-w-[95px] border border-white px-2.5 py-2.5 text-left">
                  JENIS KELAMIN
                </th>
                <th className="min-w-[140px] border border-white px-2.5 py-2.5 text-left">
                  ALAMAT
                </th>
                <th className="min-w-[115px] border border-white px-2.5 py-2.5 text-left">
                  DUSUN
                </th>
                <th className="w-11 border border-white px-2 py-2.5 text-center">RW</th>
                <th className="w-11 border border-white px-2 py-2.5 text-center">RT</th>
                <th className="min-w-[140px] border border-white px-2.5 py-2.5 text-left">
                  PENDIDIKAN DALAM KK
                </th>
                <th
                  onClick={() => toggleSort('umur')}
                  className="w-[70px] cursor-pointer border border-white px-2 py-2.5 text-center hover:bg-[#c8cdd8]"
                >
                  <span className="inline-flex items-center justify-center gap-1">
                    UMUR {renderSortIcon('umur')}
                  </span>
                </th>
                <th className="min-w-[125px] border border-white px-2.5 py-2.5 text-left">
                  PEKERJAAN
                </th>
                <th className="min-w-[115px] border border-white px-2.5 py-2.5 text-left">
                  KAWIN
                </th>
                <th
                  onClick={() => toggleSort('tglPeristiwa')}
                  className="min-w-[108px] cursor-pointer border border-white px-2.5 py-2.5 text-center hover:bg-[#c8cdd8]"
                >
                  <span className="inline-flex items-center justify-center gap-1">
                    TGL PERISTIWA {renderSortIcon('tglPeristiwa')}
                  </span>
                </th>
                <th
                  onClick={() => toggleSort('tglTerdaftar')}
                  className="min-w-[108px] cursor-pointer border border-white px-2.5 py-2.5 text-center hover:bg-[#c8cdd8]"
                >
                  <span className="inline-flex items-center justify-center gap-1">
                    TGL TERDAFTAR {renderSortIcon('tglTerdaftar')}
                  </span>
                </th>
              </tr>
            </thead>
            <tbody>
              {paged.length === 0 ? (
                <tr>
                  <td colSpan={22} className="border border-[#d2d6de] px-3 py-8 text-center text-[#777]">
                    Tidak ada data yang tersedia pada tabel ini
                  </td>
                </tr>
              ) : (
                paged.map((r, idx) => {
                  const isChecked = selectedIds.includes(r.id);
                  return (
                    <tr
                      key={r.id}
                      className={isChecked ? 'bg-[#ebf4fa]' : 'bg-white hover:bg-[#f9fafc]'}
                    >
                      <td className="border border-[#d2d6de] px-2 py-2 text-center">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() =>
                            setSelectedIds((prev) =>
                              prev.includes(r.id) ? prev.filter((id) => id !== r.id) : [...prev, r.id]
                            )
                          }
                          aria-label={`Pilih ${r.nama}`}
                        />
                      </td>
                      <td className="border border-[#d2d6de] px-2 py-2 text-center font-mono tabular-nums">
                        {startIdx + idx + 1}
                      </td>
                      <td className="border border-[#d2d6de] px-2 py-2 text-center">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            title="Ubah Data Penduduk"
                            onClick={() => openEditModal(r)}
                            className="inline-flex h-[24px] w-[24px] items-center justify-center rounded-[2px] bg-[#f39c12] text-white hover:bg-[#e08e0b]"
                          >
                            <Pencil className="h-3 w-3" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            title="Hapus Data Penduduk"
                            onClick={() => setDeleteTargetIds([r.id])}
                            className="inline-flex h-[24px] w-[24px] items-center justify-center rounded-[2px] bg-[#dd4b39] text-white hover:bg-[#c23321]"
                          >
                            <Trash2 className="h-3 w-3" aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                      <td className="border border-[#d2d6de] px-2 py-1.5 text-center">
                        <span
                          className={`inline-flex h-8 w-8 items-center justify-center rounded-sm text-[11px] font-bold text-white ${
                            r.jk === 'L' ? 'bg-[#3c8dbc]' : 'bg-[#d81b60]'
                          }`}
                        >
                          {getInitials(r.nama)}
                        </span>
                      </td>
                      <td className="border border-[#d2d6de] px-2.5 py-2 font-mono tabular-nums">
                        {r.nik}
                      </td>
                      <td className="border border-[#d2d6de] px-2.5 py-2 font-mono text-[#555]">
                        {r.tagIdCard || '-'}
                      </td>
                      <td className="border border-[#d2d6de] px-2.5 py-2 font-medium text-[#111827]">
                        <div>{r.nama}</div>
                        {r.isPemerintahDesa && r.jabatanPemerintahDesa ? (
                          <div className="mt-0.5 text-[10px] font-semibold text-[#0369A1]">
                            Pemerintah Desa · {r.jabatanPemerintahDesa}
                          </div>
                        ) : r.jabatanPemerintahDesa ? (
                          <div className="mt-0.5 text-[10px] font-medium text-[#64748B]">
                            Ex. {r.jabatanPemerintahDesa} (Nonaktif)
                          </div>
                        ) : null}
                      </td>
                      <td className="border border-[#d2d6de] px-2.5 py-2 font-mono tabular-nums">
                        {r.noKk || '-'}
                      </td>
                      <td className="border border-[#d2d6de] px-2.5 py-2">{r.namaAyah || '-'}</td>
                      <td className="border border-[#d2d6de] px-2.5 py-2">{r.namaIbu || '-'}</td>
                      <td className="border border-[#d2d6de] px-2.5 py-2 font-mono">
                        {r.noRumahTangga || '-'}
                      </td>
                      <td className="border border-[#d2d6de] px-2.5 py-2 text-[11px]">
                        {r.jk === 'L' ? 'LAKI-LAKI' : 'PEREMPUAN'}
                      </td>
                      <td className="border border-[#d2d6de] px-2.5 py-2 text-[#555]">
                        {r.alamat || '-'}
                      </td>
                      <td className="border border-[#d2d6de] px-2.5 py-2">{r.dusun || '-'}</td>
                      <td className="border border-[#d2d6de] px-2 py-2 text-center font-mono">
                        {r.rw || '-'}
                      </td>
                      <td className="border border-[#d2d6de] px-2 py-2 text-center font-mono">
                        {r.rt || '-'}
                      </td>
                      <td className="border border-[#d2d6de] px-2.5 py-2">{r.pendidikanKk || '-'}</td>
                      <td className="border border-[#d2d6de] px-2 py-2 text-center font-mono tabular-nums">
                        {computeAge(r.tanggalLahir)}
                      </td>
                      <td className="border border-[#d2d6de] px-2.5 py-2">{r.pekerjaan || '-'}</td>
                      <td className="border border-[#d2d6de] px-2.5 py-2">{r.statusKawin || '-'}</td>
                      <td className="border border-[#d2d6de] px-2 py-2 text-center font-mono whitespace-nowrap">
                        {r.tglPeristiwa || '-'}
                      </td>
                      <td className="border border-[#d2d6de] px-2 py-2 text-center font-mono whitespace-nowrap">
                        {r.tglTerdaftar || '-'}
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
          <div>
            Menampilkan {filtered.length === 0 ? 0 : startIdx + 1} sampai{' '}
            {Math.min(startIdx + pageSize, filtered.length)} dari {filtered.length} entri
          </div>
          <div className="inline-flex items-center">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="border border-[#d2d6de] bg-white px-3 py-1 hover:bg-[#f4f4f4] disabled:opacity-50"
            >
              Sebelumnya
            </button>
            <span className="border-y border-[#3c8dbc] bg-[#3c8dbc] px-3 py-1 font-medium text-white">
              {safePage}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="border border-[#d2d6de] bg-white px-3 py-1 hover:bg-[#f4f4f4] disabled:opacity-50"
            >
              Selanjutnya
            </button>
          </div>
        </div>
      </section>

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="w-full max-w-2xl overflow-hidden rounded-sm border border-[#d2d6de] bg-white shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between bg-[#3c8dbc] px-4 py-3 text-white">
              <h3 className="text-sm font-bold">
                {editId ? 'Ubah Data Penduduk' : 'Tambah Data Penduduk'}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)}>
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <form onSubmit={handleSave} className="max-h-[80vh] space-y-3 overflow-y-auto p-4 text-xs">
              {formError && (
                <div className="rounded-sm border border-[#ebccd1] bg-[#f2dede] px-3 py-2 text-[#a94442]">
                  {formError}
                </div>
              )}
              {editId && form.jabatanPemerintahDesa && (
                <div className="rounded-sm border border-[#BAE6FD] bg-[#F0F9FF] px-3 py-2 text-[#0369A1]">
                  Status Pemerintah Desa:{' '}
                  <strong>
                    {form.isPemerintahDesa ? 'Aktif' : 'Tidak Aktif'} — {form.jabatanPemerintahDesa}
                  </strong>
                  . Perubahan nama, jenis kelamin, tanggal lahir, atau pendidikan di sini akan ikut
                  memperbarui Buku Pemerintah Desa.
                </div>
              )}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-bold">NIK * (16 digit)</label>
                  <input
                    type="text"
                    required
                    maxLength={16}
                    value={form.nik}
                    onChange={(e) => setForm({ ...form, nik: e.target.value.replace(/\D/g, '') })}
                    className="w-full border border-[#d2d6de] px-2.5 py-1.5 font-mono"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-bold">Tag ID Card</label>
                  <input
                    type="text"
                    value={form.tagIdCard}
                    onChange={(e) => setForm({ ...form, tagIdCard: e.target.value })}
                    className="w-full border border-[#d2d6de] px-2.5 py-1.5 font-mono"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-bold">Nama Lengkap *</label>
                  <input
                    type="text"
                    required
                    value={form.nama}
                    onChange={(e) => setForm({ ...form, nama: e.target.value })}
                    className="w-full border border-[#d2d6de] px-2.5 py-1.5"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-bold">No. KK</label>
                  <input
                    type="text"
                    value={form.noKk}
                    onChange={(e) => setForm({ ...form, noKk: e.target.value })}
                    className="w-full border border-[#d2d6de] px-2.5 py-1.5 font-mono"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-bold">Nama Ayah</label>
                  <input
                    type="text"
                    value={form.namaAyah}
                    onChange={(e) => setForm({ ...form, namaAyah: e.target.value })}
                    className="w-full border border-[#d2d6de] px-2.5 py-1.5"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-bold">Nama Ibu</label>
                  <input
                    type="text"
                    value={form.namaIbu}
                    onChange={(e) => setForm({ ...form, namaIbu: e.target.value })}
                    className="w-full border border-[#d2d6de] px-2.5 py-1.5"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-bold">No. Rumah Tangga</label>
                  <input
                    type="text"
                    value={form.noRumahTangga}
                    onChange={(e) => setForm({ ...form, noRumahTangga: e.target.value })}
                    className="w-full border border-[#d2d6de] px-2.5 py-1.5 font-mono"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-bold">Jenis Kelamin</label>
                  <select
                    value={form.jk}
                    onChange={(e) => setForm({ ...form, jk: e.target.value as 'L' | 'P' })}
                    className="w-full border border-[#d2d6de] bg-white px-2.5 py-1.5"
                  >
                    <option value="L">Laki-laki</option>
                    <option value="P">Perempuan</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-bold">Tanggal Lahir (untuk Umur)</label>
                  <input
                    type="date"
                    value={form.tanggalLahir}
                    onChange={(e) => setForm({ ...form, tanggalLahir: e.target.value })}
                    className="w-full border border-[#d2d6de] px-2.5 py-1.5"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-bold">Status Perkawinan</label>
                  <select
                    value={form.statusKawin}
                    onChange={(e) => setForm({ ...form, statusKawin: e.target.value })}
                    className="w-full border border-[#d2d6de] bg-white px-2.5 py-1.5"
                  >
                    <option value="BELUM KAWIN">BELUM KAWIN</option>
                    <option value="KAWIN TERCATAT">KAWIN TERCATAT</option>
                    <option value="KAWIN BELUM TERCATAT">KAWIN BELUM TERCATAT</option>
                    <option value="CERAI HIDUP">CERAI HIDUP</option>
                    <option value="CERAI MATI">CERAI MATI</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block font-bold">Alamat</label>
                  <input
                    type="text"
                    value={form.alamat}
                    onChange={(e) => setForm({ ...form, alamat: e.target.value })}
                    className="w-full border border-[#d2d6de] px-2.5 py-1.5"
                  />
                </div>
                <WilayahSelectFields
                  dusun={form.dusun}
                  rw={form.rw}
                  rt={form.rt}
                  onChange={(next) => setForm({ ...form, ...next })}
                />
                <div>
                  <label className="mb-1 block font-bold">Pendidikan dalam KK</label>
                  <input
                    type="text"
                    value={form.pendidikanKk}
                    onChange={(e) => setForm({ ...form, pendidikanKk: e.target.value })}
                    className="w-full border border-[#d2d6de] px-2.5 py-1.5"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-bold">Pekerjaan</label>
                  <input
                    type="text"
                    value={form.pekerjaan}
                    onChange={(e) => setForm({ ...form, pekerjaan: e.target.value })}
                    className="w-full border border-[#d2d6de] px-2.5 py-1.5"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-bold">Tgl Peristiwa</label>
                  <input
                    type="date"
                    value={form.tglPeristiwa}
                    onChange={(e) => setForm({ ...form, tglPeristiwa: e.target.value })}
                    className="w-full border border-[#d2d6de] px-2.5 py-1.5"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-bold">Tgl Terdaftar</label>
                  <input
                    type="date"
                    value={form.tglTerdaftar}
                    onChange={(e) => setForm({ ...form, tglTerdaftar: e.target.value })}
                    className="w-full border border-[#d2d6de] px-2.5 py-1.5"
                  />
                </div>
              </div>
              <div className="flex items-center justify-between border-t border-[#f4f4f4] pt-3">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-[2px] bg-[#dd4b39] px-3 py-1.5 font-semibold text-white hover:bg-[#c23321]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rounded-[2px] bg-[#00a65a] px-4 py-1.5 font-semibold text-white hover:bg-[#008d4c]"
                >
                  Simpan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTargetIds && deleteTargetIds.length > 0 && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setDeleteTargetIds(null)}
        >
          <div
            className="w-full max-w-md overflow-hidden rounded-sm border border-[#d2d6de] bg-white shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between bg-[#dd4b39] px-4 py-3 text-white">
              <h3 className="text-sm font-bold">Konfirmasi Hapus Data Penduduk</h3>
              <button type="button" onClick={() => setDeleteTargetIds(null)}>
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <div className="space-y-3 p-4 text-xs text-slate-700">
              <p>
                Apakah Anda yakin ingin menghapus{' '}
                <strong>{deleteTargetIds.length}</strong> data penduduk terpilih?
                Angka ringkasan di Beranda dan Wilayah Administratif akan diperbarui otomatis.
                {list.some((r) => deleteTargetIds.includes(r.id) && r.jabatanPemerintahDesa) && (
                  <span className="mt-1.5 block font-medium text-[#b91c1c]">
                    Perhatian: warga terpilih tercatat sebagai Pemerintah Desa dan keterkaitannya
                    pada Buku Pemerintah Desa juga akan ikut dihapus.
                  </span>
                )}
              </p>
              <div className="flex items-center justify-end gap-2 border-t border-slate-200 pt-3">
                <button
                  type="button"
                  onClick={() => setDeleteTargetIds(null)}
                  className="rounded-[2px] border border-[#d2d6de] bg-white px-3 py-1.5 font-semibold text-[#333] hover:bg-[#f4f4f4]"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDelete}
                  className="rounded-[2px] bg-[#dd4b39] px-4 py-1.5 font-semibold text-white hover:bg-[#c23321]"
                >
                  Ya, Hapus
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
