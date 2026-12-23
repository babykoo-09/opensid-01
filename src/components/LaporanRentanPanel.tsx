import { type FormEvent, useEffect, useMemo, useState } from 'react';
import { Download, Plus, Printer, Trash2, X } from 'lucide-react';
import { usePortal } from '../context/PortalContext';
import { ModuleSummaryCards } from './ModuleSummaryCards';
import { downloadExcelTemplate, printReportTemplate } from '../utils/exportTemplate';
import {
  computeAgeOnYear,
  extractYear,
  formatCleanVillageLabel,
  useLivePopulationData,
} from '../utils/livePopulationData';

interface RentanWilayahRow {
  key: string;
  dusun: string;
  rw: string;
  rt: string;
  kkSet: Set<string>;
  l: number;
  p: number;
  bawah1: number;
  u1_5: number;
  u6_12: number;
  u13_15: number;
  u16_18: number;
  diatas60: number;
  cacatFisik: number;
  cacatNetra: number;
  cacatRungu: number;
  cacatMental: number;
  cacatLain: number;
  sakitMenahun: number;
  ibuHamil: number;
}

interface RentanWargaItem {
  id: string;
  nik: string;
  nama: string;
  jk: 'L' | 'P';
  umur: number;
  dusun: string;
  rw?: string;
  rt?: string;
  tahun?: string;
  kategori: 'Balita (0-5 th)' | 'Lansia (>60 th)' | 'Disabilitas' | 'Sakit Menahun' | 'Ibu Hamil';
  keterangan: string;
  isAuto?: boolean;
}

const STORAGE_KEY_WARGA = 'opensid_laporan_rentan_warga_v1';

const DEFAULT_WARGA_RENTAN: RentanWargaItem[] = [
  { id: 'wr-1', nik: '3213051703580001', nama: 'Maman Suryaman', jk: 'L', umur: 68, dusun: 'Dusun Krajan', rw: '001', rt: '001', tahun: '2026', kategori: 'Lansia (>60 th)', keterangan: 'Tinggal bersama anak' },
  { id: 'wr-2', nik: '3213054502610002', nama: 'Eni Rohaeni', jk: 'P', umur: 65, dusun: 'Dusun Krajan', rw: '001', rt: '001', tahun: '2026', kategori: 'Sakit Menahun', keterangan: 'Hipertensi / kontrol rutin Puskesmas' },
  { id: 'wr-3', nik: '3213055809940003', nama: 'Nisa Kurnia', jk: 'P', umur: 32, dusun: 'Dusun Krajan', rw: '001', rt: '002', tahun: '2026', kategori: 'Ibu Hamil', keterangan: 'Trimester 2 — Posyandu Melati' },
  { id: 'wr-4', nik: '3213051107880004', nama: 'Dadan Hamdani', jk: 'L', umur: 38, dusun: 'Dusun Wetan', rw: '002', rt: '003', tahun: '2026', kategori: 'Disabilitas', keterangan: 'Cacat Fisik' },
];

function loadWargaRentan(): RentanWargaItem[] {
  if (typeof window === 'undefined') return DEFAULT_WARGA_RENTAN;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY_WARGA);
    return raw ? (JSON.parse(raw) as RentanWargaItem[]) : DEFAULT_WARGA_RENTAN;
  } catch {
    return DEFAULT_WARGA_RENTAN;
  }
}

interface LaporanRentanPanelProps {
  onNotify?: (msg: string) => void;
}

export function LaporanRentanPanel({ onNotify }: LaporanRentanPanelProps) {
  const { state } = usePortal();
  const { residents, dusunOptions, yearOptions } = useLivePopulationData();
  const [viewMode, setViewMode] = useState<'rekap' | 'daftar'>('rekap');
  const [dusunFilter, setDusunFilter] = useState('all');
  const [yearFilter, setYearFilter] = useState('all');
  const [kategoriFilter, setKategoriFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [wargaList, setWargaList] = useState<RentanWargaItem[]>(loadWargaRentan);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState<Omit<RentanWargaItem, 'id' | 'isAuto'>>({
    nik: '',
    nama: '',
    jk: 'L',
    umur: 60,
    dusun: dusunOptions[0] ?? 'Dusun Krajan',
    rw: '001',
    rt: '001',
    tahun: String(new Date().getFullYear()),
    kategori: 'Lansia (>60 th)',
    keterangan: '',
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY_WARGA, JSON.stringify(wargaList));
    } catch { /* ignore */ }
  }, [wargaList]);

  const villageLabel = formatCleanVillageLabel(state.identity.namaDesa);
  const allDusunOptions = useMemo(() => {
    const s = new Set<string>(dusunOptions);
    wargaList.forEach((w) => w.dusun && s.add(w.dusun));
    return Array.from(s).sort((a, b) => a.localeCompare(b, 'id'));
  }, [dusunOptions, wargaList]);

  const scopedResidents = useMemo(() => {
    return residents.filter((r) => {
      if (dusunFilter !== 'all' && (r.dusun || '').toLowerCase() !== dusunFilter.toLowerCase()) {
        return false;
      }
      if (yearFilter !== 'all') {
        const ry = extractYear(r.tglTerdaftar || r.tglPeristiwa);
        if (ry && Number(ry) > Number(yearFilter)) return false;
      }
      return true;
    });
  }, [residents, dusunFilter, yearFilter]);

  const scopedManualWarga = useMemo(() => {
    return wargaList.filter((w) => {
      if (dusunFilter !== 'all' && (w.dusun || '').toLowerCase() !== dusunFilter.toLowerCase()) {
        return false;
      }
      if (yearFilter !== 'all' && w.tahun && Number(w.tahun) > Number(yearFilter)) {
        return false;
      }
      return true;
    });
  }, [wargaList, dusunFilter, yearFilter]);

  // Dynamically aggregate Rekap Per Wilayah from live residents + manual rentan entries
  const filteredWilayah = useMemo(() => {
    const map = new Map<string, RentanWilayahRow>();

    const ensure = (dusun: string, rw: string, rt: string) => {
      const d = dusun || 'Belum Diisi';
      const rwN = (rw || '001').padStart(3, '0');
      const rtN = (rt || '001').padStart(3, '0');
      const key = `${d}|${rwN}|${rtN}`;
      let row = map.get(key);
      if (!row) {
        row = {
          key,
          dusun: d,
          rw: rwN,
          rt: rtN,
          kkSet: new Set<string>(),
          l: 0, p: 0,
          bawah1: 0, u1_5: 0, u6_12: 0, u13_15: 0, u16_18: 0, diatas60: 0,
          cacatFisik: 0, cacatNetra: 0, cacatRungu: 0, cacatMental: 0, cacatLain: 0,
          sakitMenahun: 0, ibuHamil: 0,
        };
        map.set(key, row);
      }
      return row;
    };

    for (const r of scopedResidents) {
      const row = ensure(r.dusun, r.rw, r.rt);
      if (r.noKk) row.kkSet.add(r.noKk);
      if (r.jk === 'P') row.p += 1;
      else row.l += 1;
      const age = computeAgeOnYear(r.tanggalLahir, yearFilter);
      if (age >= 0) {
        if (age < 1) row.bawah1 += 1;
        else if (age <= 5) row.u1_5 += 1;
        else if (age <= 12) row.u6_12 += 1;
        else if (age <= 15) row.u13_15 += 1;
        else if (age <= 18) row.u16_18 += 1;
        else if (age > 60) row.diatas60 += 1;
      }
    }

    for (const w of scopedManualWarga) {
      const row = ensure(w.dusun, w.rw ?? '001', w.rt ?? '001');
      if (w.kategori === 'Disabilitas') {
        const ket = w.keterangan.toLowerCase();
        if (ket.includes('netra') || ket.includes('buta')) row.cacatNetra += 1;
        else if (ket.includes('rungu') || ket.includes('wicara')) row.cacatRungu += 1;
        else if (ket.includes('mental') || ket.includes('jiwa')) row.cacatMental += 1;
        else if (ket.includes('fisik')) row.cacatFisik += 1;
        else row.cacatLain += 1;
      } else if (w.kategori === 'Sakit Menahun') {
        row.sakitMenahun += 1;
      } else if (w.kategori === 'Ibu Hamil') {
        row.ibuHamil += 1;
      }
    }

    return Array.from(map.values())
      .map((r) => ({ ...r, kk: r.kkSet.size }))
      .sort((a, b) => a.dusun.localeCompare(b.dusun, 'id') || a.rw.localeCompare(b.rw) || a.rt.localeCompare(b.rt));
  }, [scopedResidents, scopedManualWarga, yearFilter]);

  const totals = useMemo(() => {
    const acc = {
      kk: 0, l: 0, p: 0, bawah1: 0, u1_5: 0, u6_12: 0, u13_15: 0, u16_18: 0, diatas60: 0,
      cacatFisik: 0, cacatNetra: 0, cacatRungu: 0, cacatMental: 0, cacatLain: 0,
      sakitMenahun: 0, ibuHamil: 0,
    };
    filteredWilayah.forEach((r) => {
      (Object.keys(acc) as (keyof typeof acc)[]).forEach((k) => {
        acc[k] += r[k];
      });
    });
    return acc;
  }, [filteredWilayah]);

  // Combine manual vulnerable residents + auto-detected Balita (0-5) & Lansia (>60) from live residents
  const combinedWarga = useMemo<RentanWargaItem[]>(() => {
    const manualKeys = new Set(scopedManualWarga.map((w) => w.nik || w.nama.toLowerCase()));
    const autoItems: RentanWargaItem[] = [];
    for (const r of scopedResidents) {
      const age = computeAgeOnYear(r.tanggalLahir, yearFilter);
      if (age < 0) continue;
      if (manualKeys.has(r.nik) || manualKeys.has(r.nama.toLowerCase())) continue;
      if (age <= 5) {
        autoItems.push({
          id: `auto-balita-${r.id}`,
          nik: r.nik,
          nama: r.nama,
          jk: r.jk,
          umur: age,
          dusun: r.dusun || '-',
          rw: r.rw,
          rt: r.rt,
          kategori: 'Balita (0-5 th)',
          keterangan: 'Terdeteksi otomatis dari data penduduk',
          isAuto: true,
        });
      } else if (age > 60) {
        autoItems.push({
          id: `auto-lansia-${r.id}`,
          nik: r.nik,
          nama: r.nama,
          jk: r.jk,
          umur: age,
          dusun: r.dusun || '-',
          rw: r.rw,
          rt: r.rt,
          kategori: 'Lansia (>60 th)',
          keterangan: 'Terdeteksi otomatis dari data penduduk',
          isAuto: true,
        });
      }
    }
    return [...scopedManualWarga, ...autoItems];
  }, [scopedManualWarga, scopedResidents, yearFilter]);

  const filteredWarga = useMemo(() => {
    const q = search.trim().toLowerCase();
    return combinedWarga.filter((w) => {
      if (kategoriFilter !== 'all' && w.kategori !== kategoriFilter) return false;
      if (!q) return true;
      return w.nama.toLowerCase().includes(q) || w.nik.toLowerCase().includes(q) || w.keterangan.toLowerCase().includes(q);
    });
  }, [combinedWarga, kategoriFilter, search]);

  const scopeText = `Dusun: ${dusunFilter === 'all' ? 'Semua Dusun' : dusunFilter} • Tahun: ${yearFilter === 'all' ? 'Semua Tahun' : `s.d. ${yearFilter}`}`;

  const handleExportCsv = () => {
    if (viewMode === 'daftar') {
      downloadExcelTemplate({
        filename: 'daftar-warga-kelompok-rentan',
        sheetName: 'Daftar Rentan',
        title: 'Daftar Warga Kelompok Rentan',
        subtitle: `${scopeText} | Kategori: ${kategoriFilter === 'all' ? 'Semua Kategori' : kategoriFilter}`,
        identity: state.identity,
        headers: ['NO', 'NIK', 'NAMA LENGKAP', 'L/P', 'UMUR', 'DUSUN', 'KATEGORI', 'KETERANGAN'],
        rows: filteredWarga.map((w, i) => [i + 1, w.nik, w.nama, w.jk, w.umur, w.dusun, w.kategori, w.keterangan]),
      });
    } else {
      const totalDisabilitas = totals.cacatFisik + totals.cacatNetra + totals.cacatRungu + totals.cacatMental + totals.cacatLain;
      downloadExcelTemplate({
        filename: 'rekap-kelompok-rentan',
        sheetName: 'Rekap Rentan',
        title: 'Rekapitulasi Pemantauan Kelompok Rentan',
        subtitle: scopeText,
        identity: state.identity,
        headers: ['NO', 'DUSUN', 'RW', 'RT', 'KK', 'L', 'P', '<1 TH', '1-5 TH', '6-12 TH', '13-15 TH', '16-18 TH', '>60 TH', 'DISABILITAS', 'SAKIT MENAHUN', 'IBU HAMIL'],
        rows: filteredWilayah.map((r, i) => [
          i + 1, r.dusun, r.rw, r.rt, r.kk, r.l, r.p, r.bawah1, r.u1_5, r.u6_12, r.u13_15, r.u16_18, r.diatas60,
          r.cacatFisik + r.cacatNetra + r.cacatRungu + r.cacatMental + r.cacatLain,
          r.sakitMenahun, r.ibuHamil,
        ]),
        summaryRow: ['', 'TOTAL', '', '', totals.kk, totals.l, totals.p, totals.bawah1, totals.u1_5, totals.u6_12, totals.u13_15, totals.u16_18, totals.diatas60, totalDisabilitas, totals.sakitMenahun, totals.ibuHamil],
      });
    }
    onNotify?.('Berkas Excel (.xlsx) Laporan Kelompok Rentan berhasil diunduh.');
  };

  const handlePrint = () => {
    if (viewMode === 'daftar') {
      printReportTemplate({
        title: 'Daftar Warga Kelompok Rentan',
        subtitle: `${scopeText} — Kategori: ${kategoriFilter === 'all' ? 'Semua Kategori' : kategoriFilter}`,
        identity: state.identity,
        officials: state.officials,
        orientation: 'landscape',
        columns: [
          { label: 'No', align: 'center', width: '4%', mono: true },
          { label: 'NIK', width: '15%', mono: true },
          { label: 'Nama Lengkap', width: '18%' },
          { label: 'L/P', align: 'center', width: '5%', mono: true },
          { label: 'Umur', align: 'center', width: '7%', mono: true },
          { label: 'Dusun', width: '14%' },
          { label: 'Kategori', width: '14%' },
          { label: 'Keterangan', width: '23%' },
        ],
        rows: filteredWarga.map((w, i) => [i + 1, w.nik, w.nama, w.jk, `${w.umur} th`, w.dusun, w.kategori, w.keterangan]),
      });
    } else {
      const totalDisabilitas = totals.cacatFisik + totals.cacatNetra + totals.cacatRungu + totals.cacatMental + totals.cacatLain;
      printReportTemplate({
        title: 'Rekapitulasi Pemantauan Kelompok Rentan',
        subtitle: scopeText,
        identity: state.identity,
        officials: state.officials,
        orientation: 'landscape',
        summaryCards: [
          { label: 'Total KK', value: totals.kk },
          { label: 'Lansia (>60 th)', value: totals.diatas60 },
          { label: 'Disabilitas', value: totalDisabilitas },
          { label: 'Sakit Menahun', value: totals.sakitMenahun },
          { label: 'Ibu Hamil', value: totals.ibuHamil },
        ],
        columns: [
          { label: 'No', align: 'center', width: '4%', mono: true },
          { label: 'Dusun / RW / RT', width: '19%' },
          { label: 'KK', align: 'center', mono: true },
          { label: 'L', align: 'center', mono: true },
          { label: 'P', align: 'center', mono: true },
          { label: '<1 th', align: 'center', mono: true },
          { label: '1-5', align: 'center', mono: true },
          { label: '6-12', align: 'center', mono: true },
          { label: '13-15', align: 'center', mono: true },
          { label: '16-18', align: 'center', mono: true },
          { label: '>60', align: 'center', mono: true },
          { label: 'Disab.', align: 'center', mono: true },
          { label: 'Sakit', align: 'center', mono: true },
          { label: 'Hamil', align: 'center', mono: true },
        ],
        rows: filteredWilayah.map((r, i) => [
          i + 1, `${r.dusun} (RW ${r.rw}/RT ${r.rt})`, r.kk, r.l, r.p, r.bawah1, r.u1_5, r.u6_12, r.u13_15, r.u16_18, r.diatas60,
          r.cacatFisik + r.cacatNetra + r.cacatRungu + r.cacatMental + r.cacatLain,
          r.sakitMenahun, r.ibuHamil,
        ]),
        footerRow: ['', 'TOTAL', totals.kk, totals.l, totals.p, totals.bawah1, totals.u1_5, totals.u6_12, totals.u13_15, totals.u16_18, totals.diatas60, totalDisabilitas, totals.sakitMenahun, totals.ibuHamil],
      });
    }
  };

  const handleAddWarga = (e: FormEvent) => {
    e.preventDefault();
    if (!form.nama.trim()) return;
    setWargaList((prev) => [{ id: `wr-${Date.now()}`, ...form }, ...prev]);
    setForm({
      nik: '',
      nama: '',
      jk: 'L',
      umur: 60,
      dusun: allDusunOptions[0] ?? 'Dusun Krajan',
      rw: '001',
      rt: '001',
      tahun: String(new Date().getFullYear()),
      kategori: 'Lansia (>60 th)',
      keterangan: '',
    });
    setModalOpen(false);
    onNotify?.('Data warga kelompok rentan berhasil ditambahkan.');
  };

  const totalDisabilitasCard =
    totals.cacatFisik + totals.cacatNetra + totals.cacatRungu + totals.cacatMental + totals.cacatLain;

  return (
    <div className="space-y-3">
      <ModuleSummaryCards
        className="print:hidden"
        items={[
          {
            label: 'Warga Kelompok Rentan',
            value: combinedWarga.length,
            subtitle: dusunFilter === 'all' ? 'seluruh wilayah dusun' : `dusun ${dusunFilter}`,
            accent: 'green',
          },
          {
            label: 'Balita (0–5 Tahun)',
            value: totals.bawah1 + totals.u1_5,
            subtitle: `<1 th: ${totals.bawah1} · 1–5 th: ${totals.u1_5}`,
            accent: 'blue',
            highlight: true,
          },
          {
            label: 'Lansia (>60 Tahun)',
            value: totals.diatas60,
            subtitle: `dari ${totals.l + totals.p} jiwa terpantau`,
            accent: 'purple',
          },
          {
            label: 'Disabilitas & Bumil',
            value: totalDisabilitasCard + totals.ibuHamil,
            subtitle: `disab: ${totalDisabilitasCard} · bumil: ${totals.ibuHamil} · menahun: ${totals.sakitMenahun}`,
            accent: totalDisabilitasCard + totals.ibuHamil > 0 ? 'red' : 'amber',
          },
        ]}
      />
      <section className="rounded-sm border border-[#d2d6de] border-t-[3px] border-t-[#3c8dbc] bg-white shadow-xs">
      {/* Sub-tabs */}
      <div className="flex items-center border-b border-[#d2d6de] bg-[#f9fafc] print:hidden">
        <button
          type="button"
          onClick={() => setViewMode('rekap')}
          className={`h-[40px] border-r border-[#e5e7eb] px-4 text-[12.5px] ${
            viewMode === 'rekap' ? 'bg-white font-bold text-[#3c8dbc] border-b-2 border-b-[#3c8dbc] -mb-px' : 'text-[#555]'
          }`}
        >
          Rekap Per Wilayah
        </button>
        <button
          type="button"
          onClick={() => setViewMode('daftar')}
          className={`h-[40px] border-r border-[#e5e7eb] px-4 text-[12.5px] ${
            viewMode === 'daftar' ? 'bg-white font-bold text-[#3c8dbc] border-b-2 border-b-[#3c8dbc] -mb-px' : 'text-[#555]'
          }`}
        >
          Daftar Warga Rentan ({combinedWarga.length})
        </button>
      </div>

      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#f0f0f0] px-4 py-3 print:hidden">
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
            <span>Unduh</span>
          </button>
          {viewMode === 'daftar' && (
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-[2px] bg-[#00a65a] px-3 py-1.5 text-[12px] font-medium text-white hover:bg-[#008d4c]"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Tambah Warga</span>
            </button>
          )}
          <select
            value={dusunFilter}
            onChange={(e) => setDusunFilter(e.target.value)}
            aria-label="Pilih Dusun"
            className="border border-[#d2d6de] bg-white px-2.5 py-1 text-[12px]"
          >
            <option value="all">Semua Dusun</option>
            {allDusunOptions.map((d) => <option key={d} value={d}>{d}</option>)}
          </select>
          <select
            value={yearFilter}
            onChange={(e) => setYearFilter(e.target.value)}
            aria-label="Pilih Tahun"
            className="border border-[#d2d6de] bg-white px-2.5 py-1 text-[12px]"
          >
            <option value="all">Semua Tahun</option>
            {yearOptions.map((y) => <option key={y} value={y}>s.d. {y}</option>)}
          </select>
          {viewMode === 'daftar' && (
            <select
              value={kategoriFilter}
              onChange={(e) => setKategoriFilter(e.target.value)}
              aria-label="Pilih Kategori Kerentanan"
              className="border border-[#d2d6de] bg-white px-2.5 py-1 text-[12px]"
            >
              <option value="all">Semua Kategori</option>
              <option value="Balita (0-5 th)">Balita (0-5 th)</option>
              <option value="Lansia (>60 th)">Lansia (&gt;60 th)</option>
              <option value="Disabilitas">Disabilitas</option>
              <option value="Sakit Menahun">Sakit Menahun</option>
              <option value="Ibu Hamil">Ibu Hamil</option>
            </select>
          )}
        </div>
        {viewMode === 'daftar' && (
          <div className="flex items-center gap-1.5 text-[12px]">
            <label htmlFor="rentan-search">Cari:</label>
            <input
              id="rentan-search"
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="NIK, nama..."
              className="w-[180px] border border-[#d2d6de] px-2.5 py-1 text-[12px]"
            />
          </div>
        )}
      </div>

      <div className="p-4 space-y-4">
        <div className="text-center space-y-0.5 text-[#222]">
          <p className="text-xs font-semibold uppercase tracking-wide">PEMERINTAH {villageLabel.toUpperCase()}</p>
          <h3 className="text-[15px] font-bold uppercase">PEMANTAUAN KELOMPOK RENTAN</h3>
          <p className="text-xs text-[#555]">
            {scopeText}
          </p>
        </div>

        {viewMode === 'rekap' ? (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse border border-[#d2d6de] text-[11.5px]">
              <thead>
                <tr className="bg-[#c9ced4] text-[10.5px] font-bold uppercase text-[#333]">
                  <th rowSpan={2} className="w-9 border border-[#b8bec6] px-2 py-2 text-center">NO</th>
                  <th rowSpan={2} className="min-w-[140px] border border-[#b8bec6] px-2.5 py-2 text-left">DUSUN / RW / RT</th>
                  <th rowSpan={2} className="w-10 border border-[#b8bec6] px-1.5 py-2 text-center">KK</th>
                  <th colSpan={2} className="border border-[#b8bec6] px-1.5 py-1.5 text-center">KONDISI</th>
                  <th colSpan={6} className="border border-[#b8bec6] px-1.5 py-1.5 text-center">KELOMPOK UMUR (TAHUN)</th>
                  <th colSpan={5} className="border border-[#b8bec6] px-1.5 py-1.5 text-center">PENYANDANG DISABILITAS</th>
                  <th rowSpan={2} className="w-16 border border-[#b8bec6] px-1.5 py-2 text-center">SAKIT MENAHUN</th>
                  <th rowSpan={2} className="w-14 border border-[#b8bec6] px-1.5 py-2 text-center">IBU HAMIL</th>
                </tr>
                <tr className="bg-[#c9ced4] text-[10px] font-bold uppercase text-[#333]">
                  <th className="w-9 border border-[#b8bec6] px-1 py-1.5 text-center">L</th>
                  <th className="w-9 border border-[#b8bec6] px-1 py-1.5 text-center">P</th>
                  <th className="w-11 border border-[#b8bec6] px-1 py-1.5 text-center">&lt;1</th>
                  <th className="w-11 border border-[#b8bec6] px-1 py-1.5 text-center">1-5</th>
                  <th className="w-11 border border-[#b8bec6] px-1 py-1.5 text-center">6-12</th>
                  <th className="w-11 border border-[#b8bec6] px-1 py-1.5 text-center">13-15</th>
                  <th className="w-11 border border-[#b8bec6] px-1 py-1.5 text-center">16-18</th>
                  <th className="w-11 border border-[#b8bec6] px-1 py-1.5 text-center">&gt;60</th>
                  <th className="w-11 border border-[#b8bec6] px-1 py-1.5 text-center">FISIK</th>
                  <th className="w-11 border border-[#b8bec6] px-1 py-1.5 text-center">NETRA</th>
                  <th className="w-12 border border-[#b8bec6] px-1 py-1.5 text-center">RUNGU</th>
                  <th className="w-12 border border-[#b8bec6] px-1 py-1.5 text-center">MENTAL</th>
                  <th className="w-11 border border-[#b8bec6] px-1 py-1.5 text-center">LAIN</th>
                </tr>
              </thead>
              <tbody>
                {filteredWilayah.length === 0 ? (
                  <tr>
                    <td colSpan={18} className="border border-[#d2d6de] px-3 py-6 text-center text-[#777]">
                      Tidak ada data untuk filter yang dipilih.
                    </td>
                  </tr>
                ) : (
                  filteredWilayah.map((r, i) => (
                    <tr key={r.key} className="bg-white hover:bg-[#f9fafc]">
                      <td className="border border-[#d2d6de] px-2 py-2 text-center font-mono">{i + 1}</td>
                      <td className="border border-[#d2d6de] px-2.5 py-2 font-medium">{r.dusun} (RW {r.rw}/RT {r.rt})</td>
                      <td className="border border-[#d2d6de] px-1.5 py-2 text-center font-mono">{r.kk}</td>
                      <td className="border border-[#d2d6de] px-1.5 py-2 text-center font-mono">{r.l}</td>
                      <td className="border border-[#d2d6de] px-1.5 py-2 text-center font-mono">{r.p}</td>
                      <td className="border border-[#d2d6de] px-1.5 py-2 text-center font-mono">{r.bawah1}</td>
                      <td className="border border-[#d2d6de] px-1.5 py-2 text-center font-mono">{r.u1_5}</td>
                      <td className="border border-[#d2d6de] px-1.5 py-2 text-center font-mono">{r.u6_12}</td>
                      <td className="border border-[#d2d6de] px-1.5 py-2 text-center font-mono">{r.u13_15}</td>
                      <td className="border border-[#d2d6de] px-1.5 py-2 text-center font-mono">{r.u16_18}</td>
                      <td className="border border-[#d2d6de] px-1.5 py-2 text-center font-mono">{r.diatas60}</td>
                      <td className="border border-[#d2d6de] px-1.5 py-2 text-center font-mono">{r.cacatFisik}</td>
                      <td className="border border-[#d2d6de] px-1.5 py-2 text-center font-mono">{r.cacatNetra}</td>
                      <td className="border border-[#d2d6de] px-1.5 py-2 text-center font-mono">{r.cacatRungu}</td>
                      <td className="border border-[#d2d6de] px-1.5 py-2 text-center font-mono">{r.cacatMental}</td>
                      <td className="border border-[#d2d6de] px-1.5 py-2 text-center font-mono">{r.cacatLain}</td>
                      <td className="border border-[#d2d6de] px-1.5 py-2 text-center font-mono">{r.sakitMenahun}</td>
                      <td className="border border-[#d2d6de] px-1.5 py-2 text-center font-mono">{r.ibuHamil}</td>
                    </tr>
                  ))
                )}
                <tr className="bg-[#f4f6f9] font-bold text-[#222]">
                  <td colSpan={2} className="border border-[#d2d6de] px-3 py-2 text-right">TOTAL</td>
                  <td className="border border-[#d2d6de] px-1.5 py-2 text-center font-mono">{totals.kk}</td>
                  <td className="border border-[#d2d6de] px-1.5 py-2 text-center font-mono">{totals.l}</td>
                  <td className="border border-[#d2d6de] px-1.5 py-2 text-center font-mono">{totals.p}</td>
                  <td className="border border-[#d2d6de] px-1.5 py-2 text-center font-mono">{totals.bawah1}</td>
                  <td className="border border-[#d2d6de] px-1.5 py-2 text-center font-mono">{totals.u1_5}</td>
                  <td className="border border-[#d2d6de] px-1.5 py-2 text-center font-mono">{totals.u6_12}</td>
                  <td className="border border-[#d2d6de] px-1.5 py-2 text-center font-mono">{totals.u13_15}</td>
                  <td className="border border-[#d2d6de] px-1.5 py-2 text-center font-mono">{totals.u16_18}</td>
                  <td className="border border-[#d2d6de] px-1.5 py-2 text-center font-mono">{totals.diatas60}</td>
                  <td className="border border-[#d2d6de] px-1.5 py-2 text-center font-mono">{totals.cacatFisik}</td>
                  <td className="border border-[#d2d6de] px-1.5 py-2 text-center font-mono">{totals.cacatNetra}</td>
                  <td className="border border-[#d2d6de] px-1.5 py-2 text-center font-mono">{totals.cacatRungu}</td>
                  <td className="border border-[#d2d6de] px-1.5 py-2 text-center font-mono">{totals.cacatMental}</td>
                  <td className="border border-[#d2d6de] px-1.5 py-2 text-center font-mono">{totals.cacatLain}</td>
                  <td className="border border-[#d2d6de] px-1.5 py-2 text-center font-mono">{totals.sakitMenahun}</td>
                  <td className="border border-[#d2d6de] px-1.5 py-2 text-center font-mono">{totals.ibuHamil}</td>
                </tr>
              </tbody>
            </table>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse border border-[#d2d6de] text-[12px]">
              <thead>
                <tr className="bg-[#c9ced4] text-[11px] font-bold uppercase text-[#333]">
                  <th className="w-10 border border-[#b8bec6] px-2 py-2 text-center">NO</th>
                  <th className="w-12 border border-[#b8bec6] px-2 py-2 text-center">AKSI</th>
                  <th className="min-w-[135px] border border-[#b8bec6] px-2.5 py-2 text-left">NIK</th>
                  <th className="min-w-[160px] border border-[#b8bec6] px-2.5 py-2 text-left">NAMA</th>
                  <th className="w-12 border border-[#b8bec6] px-2 py-2 text-center">L/P</th>
                  <th className="w-16 border border-[#b8bec6] px-2 py-2 text-center">UMUR</th>
                  <th className="min-w-[130px] border border-[#b8bec6] px-2.5 py-2 text-left">DUSUN</th>
                  <th className="min-w-[130px] border border-[#b8bec6] px-2.5 py-2 text-left">KATEGORI</th>
                  <th className="min-w-[190px] border border-[#b8bec6] px-2.5 py-2 text-left">KETERANGAN</th>
                </tr>
              </thead>
              <tbody>
                {filteredWarga.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="border border-[#d2d6de] px-3 py-6 text-center text-[#777]">
                      Tidak ada data warga kelompok rentan.
                    </td>
                  </tr>
                ) : (
                  filteredWarga.map((w, i) => (
                    <tr key={w.id} className="bg-white hover:bg-[#f9fafc]">
                      <td className="border border-[#d2d6de] px-2 py-2 text-center font-mono">{i + 1}</td>
                      <td className="border border-[#d2d6de] px-2 py-2 text-center">
                        {w.isAuto ? (
                          <span className="text-[10px] text-[#64748b]" title="Otomatis dari data penduduk">Auto</span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setWargaList((prev) => prev.filter((x) => x.id !== w.id));
                              onNotify?.('Data warga rentan dihapus.');
                            }}
                            title="Hapus"
                            className="inline-flex h-6 w-6 items-center justify-center rounded-[2px] bg-[#dd4b39] text-white"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        )}
                      </td>
                      <td className="border border-[#d2d6de] px-2.5 py-2 font-mono text-[11.5px]">{w.nik || '-'}</td>
                      <td className="border border-[#d2d6de] px-2.5 py-2 font-medium">{w.nama}</td>
                      <td className="border border-[#d2d6de] px-2 py-2 text-center font-mono">{w.jk}</td>
                      <td className="border border-[#d2d6de] px-2 py-2 text-center font-mono">{w.umur} th</td>
                      <td className="border border-[#d2d6de] px-2.5 py-2">{w.dusun}</td>
                      <td className="border border-[#d2d6de] px-2.5 py-2 font-medium text-[#3c8dbc]">{w.kategori}</td>
                      <td className="border border-[#d2d6de] px-2.5 py-2 text-[#555]">{w.keterangan}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal Tambah Warga Rentan */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-sm border border-[#d2d6de] bg-white shadow-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between bg-[#00a65a] px-4 py-3 text-white">
              <h3 className="text-sm font-bold">Tambah Warga Kelompok Rentan</h3>
              <button type="button" onClick={() => setModalOpen(false)} aria-label="Tutup modal"><X className="h-4 w-4" /></button>
            </div>
            <form onSubmit={handleAddWarga} className="p-4 space-y-3 text-xs">
              <div><label className="block font-bold mb-1">NIK</label><input type="text" required value={form.nik} onChange={(e) => setForm({ ...form, nik: e.target.value })} className="w-full border border-[#d2d6de] px-2.5 py-1.5 font-mono" /></div>
              <div><label className="block font-bold mb-1">Nama Lengkap</label><input type="text" required value={form.nama} onChange={(e) => setForm({ ...form, nama: e.target.value })} className="w-full border border-[#d2d6de] px-2.5 py-1.5" /></div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1">Jenis Kelamin</label>
                  <select value={form.jk} onChange={(e) => setForm({ ...form, jk: e.target.value as 'L' | 'P' })} className="w-full border border-[#d2d6de] bg-white px-2 py-1.5">
                    <option value="L">Laki-laki</option>
                    <option value="P">Perempuan</option>
                  </select>
                </div>
                <div><label className="block font-bold mb-1">Umur (th)</label><input type="number" min={0} value={form.umur} onChange={(e) => setForm({ ...form, umur: Math.max(0, Number(e.target.value) || 0) })} className="w-full border border-[#d2d6de] px-2 py-1.5 font-mono" /></div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1">Dusun</label>
                  <select value={form.dusun} onChange={(e) => setForm({ ...form, dusun: e.target.value })} className="w-full border border-[#d2d6de] bg-white px-2 py-1.5">
                    {allDusunOptions.map((d) => <option key={d} value={d}>{d}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1">Tahun Data</label>
                  <select value={form.tahun} onChange={(e) => setForm({ ...form, tahun: e.target.value })} className="w-full border border-[#d2d6de] bg-white px-2 py-1.5">
                    {yearOptions.map((y) => <option key={y} value={y}>{y}</option>)}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div><label className="block font-bold mb-1">RW</label><input type="text" value={form.rw} onChange={(e) => setForm({ ...form, rw: e.target.value })} className="w-full border border-[#d2d6de] px-2 py-1.5 font-mono" /></div>
                <div><label className="block font-bold mb-1">RT</label><input type="text" value={form.rt} onChange={(e) => setForm({ ...form, rt: e.target.value })} className="w-full border border-[#d2d6de] px-2 py-1.5 font-mono" /></div>
              </div>
              <div>
                <label className="block font-bold mb-1">Kategori</label>
                <select value={form.kategori} onChange={(e) => setForm({ ...form, kategori: e.target.value as RentanWargaItem['kategori'] })} className="w-full border border-[#d2d6de] bg-white px-2 py-1.5">
                  <option value="Balita (0-5 th)">Balita (0-5 th)</option>
                  <option value="Lansia (>60 th)">Lansia (&gt;60 th)</option>
                  <option value="Disabilitas">Disabilitas</option>
                  <option value="Sakit Menahun">Sakit Menahun</option>
                  <option value="Ibu Hamil">Ibu Hamil</option>
                </select>
              </div>
              <div><label className="block font-bold mb-1">Keterangan</label><input type="text" value={form.keterangan} onChange={(e) => setForm({ ...form, keterangan: e.target.value })} className="w-full border border-[#d2d6de] px-2.5 py-1.5" /></div>
              <div className="flex justify-between pt-2">
                <button type="button" onClick={() => setModalOpen(false)} className="rounded-[2px] bg-[#dd4b39] px-3 py-1.5 font-semibold text-white">Batal</button>
                <button type="submit" className="rounded-[2px] bg-[#00a65a] px-4 py-1.5 font-semibold text-white">Simpan</button>
              </div>
            </form>
          </div>
        </div>
      )}
      </section>
    </div>
  );
}
