import { type FormEvent, useEffect, useMemo, useState } from 'react';
import { CalendarDays, Download, Pencil, Plus, Printer, RotateCcw, Trash2, X } from 'lucide-react';
import { formatNumberID } from '../utils/formatters';
import { usePortal } from '../context/PortalContext';
import { ModuleSummaryCards } from './ModuleSummaryCards';
import { downloadExcelTemplate, printReportTemplate } from '../utils/exportTemplate';
import {
  usePendudukSummary,
  withLocalPreviewNote,
} from '../utils/populationRepository';
import { useWilayahRepository } from '../utils/wilayahRepository';

interface AgendaPemilihan {
  id: string;
  judul: string;
  tanggal: string;
}

const AGENDA_STORAGE_KEY = 'opensid_dpt_agenda_v1';

const DEFAULT_AGENDA: AgendaPemilihan[] = [
  { id: 'pem-1', judul: 'Pilkades Serentak', tanggal: '2027-06-15' },
  { id: 'pem-2', judul: 'Pemilu Umum', tanggal: '2029-02-14' },
];

function loadAgenda(): AgendaPemilihan[] {
  if (typeof window === 'undefined') return DEFAULT_AGENDA;
  try {
    const raw = window.localStorage.getItem(AGENDA_STORAGE_KEY);
    if (!raw) return DEFAULT_AGENDA;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? (parsed as AgendaPemilihan[]) : DEFAULT_AGENDA;
  } catch {
    return DEFAULT_AGENDA;
  }
}

type AgeFilterKey = 'all' | '17plus' | '17-21' | '22-59' | '60plus' | 'under17-married' | 'custom';

const AGE_FILTER_OPTIONS: { value: AgeFilterKey; label: string }[] = [
  { value: 'all', label: 'Semua Usia Pemilih' },
  { value: '17plus', label: 'Sudah Bisa Memilih (≥ 17 th)' },
  { value: '17-21', label: 'Pemilih Pemula (17–21 th)' },
  { value: '22-59', label: 'Dewasa (22–59 th)' },
  { value: '60plus', label: 'Lansia (≥ 60 th)' },
  { value: 'under17-married', label: 'Di Bawah 17 th (Sudah/Pernah Kawin)' },
  { value: 'custom', label: 'Rentang Usia Kustom...' },
];

function calcAgeOnDate(birthDate: string, refDate: string): number | null {
  if (!birthDate || !refDate) return null;
  const b = new Date(birthDate);
  const r = new Date(refDate);
  if (Number.isNaN(b.getTime()) || Number.isNaN(r.getTime())) return null;
  let age = r.getFullYear() - b.getFullYear();
  const m = r.getMonth() - b.getMonth();
  if (m < 0 || (m === 0 && r.getDate() < b.getDate())) age -= 1;
  return Math.max(0, age);
}

function isExcludedOccupation(pekerjaan: string): boolean {
  const p = pekerjaan.toLowerCase();
  return p.includes('tni') || p.includes('polri') || p.includes('tentara') || p.includes('polisi');
}

function formatDateID(iso: string): string {
  if (!iso) return '-';
  const d = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('id-ID', { day: '2-digit', month: 'long', year: 'numeric' });
}

interface CalonPemilihPanelProps {
  onNotify?: (msg: string) => void;
}

export function CalonPemilihPanel({ onNotify }: CalonPemilihPanelProps) {
  const { state } = usePortal();
  const [agendaList, setAgendaList] = useState<AgendaPemilihan[]>(loadAgenda);
  const [selectedAgendaId, setSelectedAgendaId] = useState<string>(() => loadAgenda()[0]?.id ?? '');
  const [tanggalPemilihan, setTanggalPemilihan] = useState<string>(
    () => loadAgenda()[0]?.tanggal ?? new Date().toISOString().slice(0, 10)
  );
  const [ageFilter, setAgeFilter] = useState<AgeFilterKey>('17plus');
  const [minAge, setMinAge] = useState('17');
  const [maxAge, setMaxAge] = useState('');
  const [jkFilter, setJkFilter] = useState('all');
  const [dusunFilter, setDusunFilter] = useState('all');
  const [search, setSearch] = useState('');

  // Agenda modal
  const [agendaModalOpen, setAgendaModalOpen] = useState(false);
  const [editAgendaId, setEditAgendaId] = useState<string | null>(null);
  const [agendaForm, setAgendaForm] = useState({ judul: '', tanggal: '' });

  const { records: pendudukList } = usePendudukSummary();
  const { dusunList } = useWilayahRepository();

  useEffect(() => {
    try {
      window.localStorage.setItem(AGENDA_STORAGE_KEY, JSON.stringify(agendaList));
    } catch { /* ignore */ }
  }, [agendaList]);

  const notify = (msg: string) => {
    if (onNotify) onNotify(withLocalPreviewNote(msg));
  };

  const allVoters = useMemo(() => {
    const rows = pendudukList.map((p) => ({
      id: p.id,
      nik: p.nik,
      noKk: p.noKk,
      nama: p.nama,
      jk: p.jk,
      dusun: p.dusun,
      rt: p.rt,
      rw: p.rw,
      pendidikan: p.pendidikanKk || '-',
      pekerjaan: p.pekerjaan || '-',
      statusKawin: p.statusKawin || 'BELUM KAWIN',
      tanggalLahir: p.tanggalLahir,
      umur: calcAgeOnDate(p.tanggalLahir, tanggalPemilihan),
    }));

    // OpenSID DPT rule: not TNI/POLRI, and (age >= 17 on election day OR married/previously married)
    return rows.filter((r) => {
      if (isExcludedOccupation(r.pekerjaan)) return false;
      const pernahKawin = r.statusKawin.toUpperCase() !== 'BELUM KAWIN';
      return (r.umur !== null && r.umur >= 17) || pernahKawin;
    });
  }, [pendudukList, tanggalPemilihan]);

  const dusunOptions = useMemo(() => {
    const s = new Set<string>(dusunList.map((d) => d.nama));
    allVoters.forEach((v) => v.dusun && s.add(v.dusun));
    return Array.from(s).sort((a, b) => a.localeCompare(b, 'id'));
  }, [dusunList, allVoters]);

  const activeAgeFilterLabel = useMemo(() => {
    if (ageFilter === 'custom') {
      const minVal = minAge.trim();
      const maxVal = maxAge.trim();
      if (minVal && maxVal) return `${minVal}–${maxVal} tahun`;
      if (minVal) return `≥ ${minVal} tahun`;
      if (maxVal) return `≤ ${maxVal} tahun`;
      return 'Rentang Usia Kustom (semua)';
    }
    return AGE_FILTER_OPTIONS.find((opt) => opt.value === ageFilter)?.label ?? 'Semua Usia Pemilih';
  }, [ageFilter, minAge, maxAge]);

  const filteredVoters = useMemo(() => {
    const q = search.trim().toLowerCase();
    const parsedMin = minAge.trim() === '' ? null : Number(minAge);
    const parsedMax = maxAge.trim() === '' ? null : Number(maxAge);
    const safeMin = parsedMin !== null && Number.isFinite(parsedMin) ? parsedMin : null;
    const safeMax = parsedMax !== null && Number.isFinite(parsedMax) ? parsedMax : null;

    return allVoters.filter((v) => {
      if (jkFilter !== 'all' && v.jk !== jkFilter) return false;
      if (dusunFilter !== 'all' && v.dusun !== dusunFilter) return false;

      if (ageFilter === '17plus') {
        if (v.umur === null || v.umur < 17) return false;
      } else if (ageFilter === '17-21') {
        if (v.umur === null || v.umur < 17 || v.umur > 21) return false;
      } else if (ageFilter === '22-59') {
        if (v.umur === null || v.umur < 22 || v.umur > 59) return false;
      } else if (ageFilter === '60plus') {
        if (v.umur === null || v.umur < 60) return false;
      } else if (ageFilter === 'under17-married') {
        if (v.umur === null || v.umur >= 17) return false;
      } else if (ageFilter === 'custom') {
        if (safeMin !== null && (v.umur === null || v.umur < safeMin)) return false;
        if (safeMax !== null && (v.umur === null || v.umur > safeMax)) return false;
      }

      if (!q) return true;
      return (
        v.nik.toLowerCase().includes(q) ||
        v.nama.toLowerCase().includes(q) ||
        v.noKk.toLowerCase().includes(q) ||
        v.dusun.toLowerCase().includes(q)
      );
    });
  }, [allVoters, jkFilter, dusunFilter, ageFilter, minAge, maxAge, search]);

  const totalLaki = useMemo(() => filteredVoters.filter((v) => v.jk === 'L').length, [filteredVoters]);
  const totalPerempuan = useMemo(() => filteredVoters.filter((v) => v.jk === 'P').length, [filteredVoters]);

  const handleSelectAgenda = (id: string) => {
    setSelectedAgendaId(id);
    const found = agendaList.find((a) => a.id === id);
    if (found) setTanggalPemilihan(found.tanggal);
  };

  const handleSaveAgenda = (e: FormEvent) => {
    e.preventDefault();
    if (!agendaForm.judul.trim() || !agendaForm.tanggal) return;
    if (editAgendaId) {
      setAgendaList((prev) =>
        prev.map((a) => (a.id === editAgendaId ? { ...a, ...agendaForm } : a))
      );
      if (selectedAgendaId === editAgendaId) {
        setTanggalPemilihan(agendaForm.tanggal);
      }
      notify('Daftar pemilihan berhasil diperbarui.');
    } else {
      const created: AgendaPemilihan = { id: `pem-${Date.now()}`, ...agendaForm };
      setAgendaList((prev) => [...prev, created]);
      setSelectedAgendaId(created.id);
      setTanggalPemilihan(created.tanggal);
      notify('Daftar pemilihan baru berhasil ditambahkan.');
    }
    setAgendaForm({ judul: '', tanggal: '' });
    setEditAgendaId(null);
  };

  const activeAgenda = agendaList.find((a) => a.id === selectedAgendaId);

  const handleExportCsv = () => {
    const activeSearch = search.trim();
    downloadExcelTemplate({
      filename: `daftar-calon-pemilih-${tanggalPemilihan}`,
      sheetName: 'Calon Pemilih',
      title: 'Daftar Calon Pemilih (DPT)',
      subtitle: `${activeAgenda?.judul ?? 'Pemilihan'} — Patokan Tanggal ${formatDateID(tanggalPemilihan)}${activeSearch ? ` | Cari: "${activeSearch}"` : ''}`,
      identity: state.identity,
      meta: [
        { label: 'Filter Usia', value: activeAgeFilterLabel },
        { label: 'Filter Dusun', value: dusunFilter === 'all' ? 'Semua Dusun' : dusunFilter },
        { label: 'Filter Jenis Kelamin', value: jkFilter === 'all' ? 'Semua' : jkFilter === 'L' ? 'Laki-laki' : 'Perempuan' },
        ...(activeSearch ? [{ label: 'Kata Kunci', value: activeSearch }] : []),
        { label: 'Laki-laki', value: String(totalLaki) },
        { label: 'Perempuan', value: String(totalPerempuan) },
      ],
      headers: ['No', 'NIK', 'Nama Lengkap', 'No. KK', 'Dusun', 'RT/RW', 'Pendidikan', 'Umur', 'Pekerjaan', 'Status Kawin', 'L/P'],
      rows: filteredVoters.map((v, i) => [
        i + 1, v.nik, v.nama, v.noKk, v.dusun, `${v.rt}/${v.rw}`, v.pendidikan, v.umur === null ? '-' : v.umur, v.pekerjaan, v.statusKawin, v.jk,
      ]),
      summaryRow: ['', 'TOTAL PEMILIH', `${filteredVoters.length} jiwa`, '', '', '', '', '', '', `L: ${totalLaki} / P: ${totalPerempuan}`, ''],
    });
    notify('Berkas Excel (.xlsx) Daftar Calon Pemilih berhasil diunduh.');
  };

  const handlePrint = () => {
    const activeSearch = search.trim();
    printReportTemplate({
      title: 'Daftar Calon Pemilih (DPT)',
      subtitle: `${activeAgenda?.judul ?? 'Pemilihan'} — Patokan Umur Tanggal ${formatDateID(tanggalPemilihan)}${activeSearch ? ` — Cari: "${activeSearch}"` : ''}`,
      identity: state.identity,
      officials: state.officials,
      orientation: 'landscape',
      meta: [
        { label: 'Filter Usia', value: activeAgeFilterLabel },
        { label: 'Filter Dusun', value: dusunFilter === 'all' ? 'Semua Dusun' : dusunFilter },
        { label: 'Filter Jenis Kelamin', value: jkFilter === 'all' ? 'Semua' : jkFilter === 'L' ? 'Laki-laki' : 'Perempuan' },
        ...(activeSearch ? [{ label: 'Kata Kunci', value: activeSearch }] : []),
      ],
      summaryCards: [
        { label: 'Total Pemilih', value: `${formatNumberID(filteredVoters.length)} jiwa` },
        { label: 'Laki-laki', value: `${formatNumberID(totalLaki)} jiwa` },
        { label: 'Perempuan', value: `${formatNumberID(totalPerempuan)} jiwa` },
      ],
      columns: [
        { label: 'No', align: 'center', width: '4%', mono: true },
        { label: 'NIK', width: '14%', mono: true },
        { label: 'Nama Lengkap', width: '15%' },
        { label: 'No. KK', width: '14%', mono: true },
        { label: 'Dusun / RT-RW', width: '14%' },
        { label: 'Pendidikan', width: '11%' },
        { label: 'Umur', align: 'center', width: '6%', mono: true },
        { label: 'Pekerjaan', width: '11%' },
        { label: 'Status Kawin', width: '7%' },
        { label: 'L/P', align: 'center', width: '4%', mono: true },
      ],
      rows: filteredVoters.map((v, i) => [
        i + 1, v.nik, v.nama, v.noKk, `${v.dusun} (RT ${v.rt}/RW ${v.rw})`, v.pendidikan, v.umur === null ? '-' : `${v.umur} th`, v.pekerjaan, v.statusKawin, v.jk,
      ]),
      notes: 'Penduduk pada data utama Kependudukan yang berusia minimal 17 tahun pada tanggal pemilihan atau sudah/pernah menikah (mengecualikan TNI/POLRI).',
    });
  };

  const dusunCount = new Set(filteredVoters.map((v) => v.dusun).filter(Boolean)).size;

  return (
    <div className="space-y-3">
      <ModuleSummaryCards
        items={[
          {
            label: 'Total Pemilih (DPT)',
            value: filteredVoters.length,
            subtitle: `patokan ${formatDateID(tanggalPemilihan)}`,
            accent: 'green',
          },
          {
            label: 'Pemilih Laki-laki',
            value: totalLaki,
            subtitle:
              filteredVoters.length > 0
                ? `${Math.round((totalLaki / filteredVoters.length) * 100)}% dari total DPT`
                : 'belum ada data',
            accent: 'blue',
            highlight: true,
          },
          {
            label: 'Pemilih Perempuan',
            value: totalPerempuan,
            subtitle:
              filteredVoters.length > 0
                ? `${Math.round((totalPerempuan / filteredVoters.length) * 100)}% dari total DPT`
                : 'belum ada data',
            accent: 'purple',
          },
          {
            label: 'Cakupan Dusun',
            value: dusunCount,
            subtitle: dusunFilter === 'all' ? 'seluruh wilayah dusun' : `filter: ${dusunFilter}`,
            accent: 'amber',
          },
        ]}
      />
      <section className="rounded-sm border border-[#d2d6de] border-t-[3px] border-t-[#3c8dbc] bg-white shadow-xs">
      {/* Compact Header Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#f4f4f4] bg-[#f9fafc] px-4 py-2.5 text-[12px]">
        <div className="flex flex-wrap items-center gap-2">
          <CalendarDays className="h-4 w-4 text-[#3c8dbc]" aria-hidden="true" />
          <span className="font-bold text-[#333]">Daftar Calon Pemilih (DPT)</span>
          <span className="text-[#777]">— Patokan tanggal: <strong>{formatDateID(tanggalPemilihan)}</strong></span>
        </div>
        <div className="text-[#555]">
          Total: <strong className="font-mono">{formatNumberID(filteredVoters.length)}</strong> jiwa
          (L: <strong className="font-mono">{formatNumberID(totalLaki)}</strong>, P:{' '}
          <strong className="font-mono">{formatNumberID(totalPerempuan)}</strong>)
        </div>
      </div>

      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#f4f4f4] px-4 py-3">
        <div className="flex flex-wrap items-center gap-1.5">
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
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-[2px] bg-[#0073b7] px-3 py-1.5 text-[12px] font-medium text-white hover:bg-[#005a8f]"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Unduh Excel</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setEditAgendaId(null);
              setAgendaForm({ judul: '', tanggal: tanggalPemilihan });
              setAgendaModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-[2px] bg-[#00a65a] px-3 py-1.5 text-[12px] font-medium text-white hover:bg-[#008d4c]"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Daftar Pemilihan</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setAgeFilter('17plus');
              setMinAge('17');
              setMaxAge('');
              setJkFilter('all');
              setDusunFilter('all');
              setSearch('');
            }}
            className="inline-flex items-center gap-1.5 rounded-[2px] bg-[#6c757d] px-3 py-1.5 text-[12px] font-medium text-white hover:bg-[#5a6268]"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Bersihkan</span>
          </button>
        </div>

        <div className="flex items-center gap-1.5 text-[12px]">
          <label htmlFor="dpt-search">Cari:</label>
          <input
            id="dpt-search"
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="NIK, nama, dusun..."
            className="w-[190px] border border-[#d2d6de] px-2.5 py-1 text-[12px] focus:border-[#3c8dbc] focus:outline-none"
          />
        </div>
      </div>

      {/* Compact Filters */}
      <div className="flex flex-wrap items-center gap-2 border-b border-[#f4f4f4] bg-[#fcfcfd] px-4 py-2.5 text-[12px]">
        <select
          value={selectedAgendaId}
          onChange={(e) => handleSelectAgenda(e.target.value)}
          aria-label="Pilih Daftar Pemilihan"
          className="border border-[#d2d6de] bg-white px-2.5 py-1"
        >
          {agendaList.map((a) => (
            <option key={a.id} value={a.id}>
              {a.judul} ({a.tanggal})
            </option>
          ))}
        </select>

        <input
          type="date"
          value={tanggalPemilihan}
          onChange={(e) => setTanggalPemilihan(e.target.value)}
          aria-label="Tanggal Pemilihan"
          title="Ubah tanggal patokan hitung umur pemilih"
          className="border border-[#d2d6de] bg-white px-2.5 py-1"
        />

        <select
          value={ageFilter}
          onChange={(e) => setAgeFilter(e.target.value as AgeFilterKey)}
          aria-label="Filter Usia Pemilih"
          className="border border-[#d2d6de] bg-white px-2.5 py-1"
        >
          {AGE_FILTER_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>

        {ageFilter === 'custom' && (
          <div className="inline-flex items-center gap-1.5">
            <input
              type="number"
              min={0}
              max={150}
              value={minAge}
              onChange={(e) => setMinAge(e.target.value)}
              placeholder="Min"
              aria-label="Usia Minimal"
              className="w-[68px] border border-[#d2d6de] bg-white px-2 py-1 text-[12px] font-mono tabular-nums focus:border-[#3c8dbc] focus:outline-none"
            />
            <span className="text-[#777]">s/d</span>
            <input
              type="number"
              min={0}
              max={150}
              value={maxAge}
              onChange={(e) => setMaxAge(e.target.value)}
              placeholder="Maks"
              aria-label="Usia Maksimal"
              className="w-[68px] border border-[#d2d6de] bg-white px-2 py-1 text-[12px] font-mono tabular-nums focus:border-[#3c8dbc] focus:outline-none"
            />
            <span className="text-[#777]">th</span>
          </div>
        )}

        <select
          value={jkFilter}
          onChange={(e) => setJkFilter(e.target.value)}
          aria-label="Filter Jenis Kelamin"
          className="border border-[#d2d6de] bg-white px-2.5 py-1"
        >
          <option value="all">Semua Jenis Kelamin</option>
          <option value="L">Laki-laki</option>
          <option value="P">Perempuan</option>
        </select>

        <select
          value={dusunFilter}
          onChange={(e) => setDusunFilter(e.target.value)}
          aria-label="Filter Dusun"
          className="border border-[#d2d6de] bg-white px-2.5 py-1"
        >
          <option value="all">Semua Dusun</option>
          {dusunOptions.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>
      </div>

      {/* Concise DPT Table */}
      <div className="overflow-x-auto p-4">
        <p className="mb-2.5 text-[11.5px] text-[#666]">
          Filter aktif: <strong>{activeAgeFilterLabel}</strong> — sumber data Kependudukan berusia minimal <strong>17 tahun</strong> pada tanggal pemilihan atau sudah/pernah menikah (otomatis mengecualikan TNI/POLRI).
        </p>
        <table className="w-full border-collapse border border-[#d2d6de] text-[12px]">
          <thead>
            <tr className="bg-[#d2d6de]/80 text-[11px] font-bold uppercase text-[#333]">
              <th className="w-10 border border-[#c5cad3] px-2 py-2.5 text-center">NO</th>
              <th className="min-w-[135px] border border-[#c5cad3] px-2.5 py-2.5 text-left">NIK</th>
              <th className="min-w-[155px] border border-[#c5cad3] px-2.5 py-2.5 text-left">NAMA LENGKAP</th>
              <th className="min-w-[135px] border border-[#c5cad3] px-2.5 py-2.5 text-left">NO. KK</th>
              <th className="min-w-[140px] border border-[#c5cad3] px-2.5 py-2.5 text-left">DUSUN / RT-RW</th>
              <th className="min-w-[125px] border border-[#c5cad3] px-2.5 py-2.5 text-left">PENDIDIKAN</th>
              <th className="w-[75px] border border-[#c5cad3] px-2 py-2.5 text-center">UMUR</th>
              <th className="min-w-[125px] border border-[#c5cad3] px-2.5 py-2.5 text-left">PEKERJAAN</th>
              <th className="min-w-[100px] border border-[#c5cad3] px-2.5 py-2.5 text-left">KAWIN</th>
              <th className="w-12 border border-[#c5cad3] px-2 py-2.5 text-center">L/P</th>
            </tr>
          </thead>
          <tbody>
            {filteredVoters.length === 0 ? (
              <tr>
                <td colSpan={10} className="border border-[#d2d6de] px-3 py-8 text-center text-[#777]">
                  Tidak ada data calon pemilih yang memenuhi kriteria.
                </td>
              </tr>
            ) : (
              filteredVoters.map((v, idx) => (
                <tr key={v.id} className="bg-white hover:bg-[#f9fafc]">
                  <td className="border border-[#d2d6de] px-2 py-2 text-center font-mono text-[11px] tabular-nums">
                    {idx + 1}
                  </td>
                  <td className="border border-[#d2d6de] px-2.5 py-2 font-mono text-[11.5px] tabular-nums text-[#3c8dbc]">
                    {v.nik}
                  </td>
                  <td className="border border-[#d2d6de] px-2.5 py-2 font-medium text-[#222]">
                    {v.nama}
                  </td>
                  <td className="border border-[#d2d6de] px-2.5 py-2 font-mono text-[11.5px] tabular-nums text-[#555]">
                    {v.noKk}
                  </td>
                  <td className="border border-[#d2d6de] px-2.5 py-2">
                    {v.dusun} (RT {v.rt}/RW {v.rw})
                  </td>
                  <td className="border border-[#d2d6de] px-2.5 py-2">{v.pendidikan}</td>
                  <td className="border border-[#d2d6de] px-2 py-2 text-center font-mono tabular-nums font-semibold">
                    {v.umur === null ? '-' : `${v.umur} th`}
                  </td>
                  <td className="border border-[#d2d6de] px-2.5 py-2">{v.pekerjaan}</td>
                  <td className="border border-[#d2d6de] px-2.5 py-2">{v.statusKawin}</td>
                  <td className="border border-[#d2d6de] px-2 py-2 text-center font-mono font-semibold">
                    {v.jk}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Modal Kelola Daftar Pemilihan */}
      {agendaModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setAgendaModalOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-sm border border-[#d2d6de] bg-white shadow-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between bg-[#00a65a] px-4 py-3 text-white">
              <h3 className="text-sm font-bold">Kelola Daftar Pemilihan</h3>
              <button type="button" onClick={() => setAgendaModalOpen(false)}>
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-4 space-y-4 text-xs">
              <form onSubmit={handleSaveAgenda} className="space-y-2.5 rounded-sm border border-[#d2d6de] bg-[#f9fafc] p-3">
                <div>
                  <label className="block font-bold mb-1">Nama Pemilihan</label>
                  <input
                    type="text"
                    required
                    value={agendaForm.judul}
                    onChange={(e) => setAgendaForm({ ...agendaForm, judul: e.target.value })}
                    placeholder="Contoh: Pilkades 2027"
                    className="w-full border border-[#d2d6de] bg-white px-2.5 py-1.5"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">Tanggal Pemungutan Suara</label>
                  <input
                    type="date"
                    required
                    value={agendaForm.tanggal}
                    onChange={(e) => setAgendaForm({ ...agendaForm, tanggal: e.target.value })}
                    className="w-full border border-[#d2d6de] bg-white px-2.5 py-1.5"
                  />
                </div>
                <div className="flex justify-end gap-2">
                  {editAgendaId && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditAgendaId(null);
                        setAgendaForm({ judul: '', tanggal: '' });
                      }}
                      className="rounded-[2px] border border-[#d2d6de] bg-white px-3 py-1"
                    >
                      Batal
                    </button>
                  )}
                  <button
                    type="submit"
                    className="rounded-[2px] bg-[#00a65a] px-3 py-1.5 font-semibold text-white"
                  >
                    {editAgendaId ? 'Perbarui' : 'Tambah Agenda'}
                  </button>
                </div>
              </form>

              <div className="divide-y divide-[#eee] border border-[#d2d6de]">
                {agendaList.map((a) => (
                  <div key={a.id} className="flex items-center justify-between gap-2 px-3 py-2">
                    <div>
                      <div className="font-semibold text-[#222]">{a.judul}</div>
                      <div className="font-mono text-[11px] text-[#777]">{a.tanggal}</div>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setEditAgendaId(a.id);
                          setAgendaForm({ judul: a.judul, tanggal: a.tanggal });
                        }}
                        className="inline-flex h-6 w-6 items-center justify-center rounded-[2px] bg-[#f39c12] text-white"
                      >
                        <Pencil className="h-3 w-3" />
                      </button>
                      {agendaList.length > 1 && (
                        <button
                          type="button"
                          onClick={() => {
                            const next = agendaList.filter((x) => x.id !== a.id);
                            setAgendaList(next);
                            if (selectedAgendaId === a.id && next[0]) {
                              setSelectedAgendaId(next[0].id);
                              setTanggalPemilihan(next[0].tanggal);
                            }
                            notify('Daftar pemilihan berhasil dihapus.');
                          }}
                          className="inline-flex h-6 w-6 items-center justify-center rounded-[2px] bg-[#dd4b39] text-white"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
      </section>
    </div>
  );
}
