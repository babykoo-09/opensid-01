import { type FormEvent, useEffect, useMemo, useState } from 'react';
import { Download, Pencil, Printer, RotateCcw, X } from 'lucide-react';
import { usePortal } from '../context/PortalContext';
import { ModuleSummaryCards } from './ModuleSummaryCards';
import { downloadExcelTemplate, printReportTemplate } from '../utils/exportTemplate';
import {
  extractMonth,
  extractYear,
  formatCleanVillageLabel,
  useLivePopulationData,
} from '../utils/livePopulationData';

interface MutasiRow {
  wniL: number;
  wniP: number;
  wnaL: number;
  wnaP: number;
}

interface MonthlyReportData {
  awal: MutasiRow;
  lahir: MutasiRow;
  mati: MutasiRow;
  datang: MutasiRow;
  pindah: MutasiRow;
  hilang: MutasiRow;
}

const STORAGE_KEY = 'opensid_laporan_bulanan_v1';

const MONTHS = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

function emptyRow(): MutasiRow {
  return { wniL: 0, wniP: 0, wnaL: 0, wnaP: 0 };
}

function addToRow(row: MutasiRow, isWna: boolean, jk: 'L' | 'P') {
  if (isWna) {
    if (jk === 'P') row.wnaP += 1;
    else row.wnaL += 1;
  } else {
    if (jk === 'P') row.wniP += 1;
    else row.wniL += 1;
  }
}

function loadAllMonthly(): Record<string, MonthlyReportData> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, MonthlyReportData>) : {};
  } catch {
    return {};
  }
}

interface LaporanBulananPanelProps {
  onNotify?: (msg: string) => void;
}

export function LaporanBulananPanel({ onNotify }: LaporanBulananPanelProps) {
  const { state } = usePortal();
  const { residents, mutasi, dusunOptions, yearOptions } = useLivePopulationData();
  const [year, setYear] = useState(() => String(new Date().getFullYear()));
  const [month, setMonth] = useState(() => String(new Date().getMonth() + 1));
  const [dusunFilter, setDusunFilter] = useState('all');
  const [store, setStore] = useState<Record<string, MonthlyReportData>>(loadAllMonthly);
  const [editOpen, setEditOpen] = useState(false);

  const periodKey = `${year}-${month.padStart(2, '0')}-${dusunFilter}`;

  // Compute live automatic report from merged residents + mutasi for selected year/month/dusun
  const computedLive = useMemo<MonthlyReportData>(() => {
    const awal = emptyRow();
    const lahir = emptyRow();
    const mati = emptyRow();
    const datang = emptyRow();
    const pindah = emptyRow();
    const hilang = emptyRow();

    const targetYear = Number(year);
    const targetMonth = Number(month);
    const targetPeriodNum = targetYear * 100 + targetMonth;

    // Count residents registered before selected period as "Awal Bulan"
    for (const r of residents) {
      if (dusunFilter !== 'all' && (r.dusun || '').toLowerCase() !== dusunFilter.toLowerCase()) {
        continue;
      }
      const isWna = r.kewarganegaraan.includes('WNA');
      const ry = Number(extractYear(r.tglTerdaftar || r.tglPeristiwa));
      const rm = Number(extractMonth(r.tglTerdaftar || r.tglPeristiwa)) || 1;
      if (!ry || ry * 100 + rm < targetPeriodNum) {
        addToRow(awal, isWna, r.jk);
      } else if (ry === targetYear && rm === targetMonth) {
        // Newly registered during this exact month (counted in Pendatang unless already in mutasi)
        const alreadyInMutasi = mutasi.some(
          (m) =>
            m.nama.toLowerCase() === r.nama.toLowerCase() &&
            Number(extractYear(m.tanggal)) === targetYear &&
            Number(extractMonth(m.tanggal)) === targetMonth
        );
        if (!alreadyInMutasi) {
          addToRow(datang, isWna, r.jk);
        }
      }
    }

    // Add live mutasi records for this exact year/month/dusun
    for (const m of mutasi) {
      if (dusunFilter !== 'all' && (m.dusun || '').toLowerCase() !== dusunFilter.toLowerCase()) {
        continue;
      }
      const my = Number(extractYear(m.tanggal));
      const mm = Number(extractMonth(m.tanggal));
      if (my !== targetYear || mm !== targetMonth) continue;
      const isWna = m.kewarganegaraan.includes('WNA');
      if (m.jenisMutasi === 'Lahir') addToRow(lahir, isWna, m.jk);
      else if (m.jenisMutasi === 'Meninggal') addToRow(mati, isWna, m.jk);
      else if (m.jenisMutasi === 'Datang') addToRow(datang, isWna, m.jk);
      else if (m.jenisMutasi === 'Pindah') addToRow(pindah, isWna, m.jk);
    }

    return { awal, lahir, mati, datang, pindah, hilang };
  }, [residents, mutasi, year, month, dusunFilter]);

  const hasManualOverride = Boolean(store[periodKey]);
  const current = store[periodKey] ?? computedLive;
  const [form, setForm] = useState<MonthlyReportData>(current);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
    } catch { /* ignore */ }
  }, [store]);

  const akhir = useMemo<MutasiRow>(
    () => ({
      wniL: current.awal.wniL + current.lahir.wniL + current.datang.wniL - current.mati.wniL - current.pindah.wniL - current.hilang.wniL,
      wniP: current.awal.wniP + current.lahir.wniP + current.datang.wniP - current.mati.wniP - current.pindah.wniP - current.hilang.wniP,
      wnaL: current.awal.wnaL + current.lahir.wnaL + current.datang.wnaL - current.mati.wnaL - current.pindah.wnaL - current.hilang.wnaL,
      wnaP: current.awal.wnaP + current.lahir.wnaP + current.datang.wnaP - current.mati.wnaP - current.pindah.wnaP - current.hilang.wnaP,
    }),
    [current]
  );

  const rows: { no: number; label: string; data: MutasiRow; bold?: boolean }[] = [
    { no: 1, label: 'Penduduk / Keluarga Awal Bulan Ini', data: current.awal },
    { no: 2, label: 'Kelahiran / Keluarga Baru Bulan Ini', data: current.lahir },
    { no: 3, label: 'Kematian Bulan Ini', data: current.mati },
    { no: 4, label: 'Pendatang Bulan Ini', data: current.datang },
    { no: 5, label: 'Pindah / Keluarga Pergi Bulan Ini', data: current.pindah },
    { no: 6, label: 'Penduduk Hilang Bulan Ini', data: current.hilang },
    { no: 7, label: 'Penduduk / Keluarga Akhir Bulan Ini', data: akhir, bold: true },
  ];

  const monthName = MONTHS[Number(month) - 1] ?? 'Januari';
  const villageLabel = formatCleanVillageLabel(state.identity.namaDesa);
  const dusunLabel = dusunFilter === 'all' ? 'Semua Dusun' : dusunFilter;
  const kecamatan =
    state.identity.kecamatan && state.identity.kecamatan !== '-' ? state.identity.kecamatan : '-';
  const kabupaten =
    state.identity.kabupaten && state.identity.kabupaten !== '-' ? state.identity.kabupaten : '-';
  const kepalaDesa =
    state.identity.namaKepalaDesa && state.identity.namaKepalaDesa !== '-' ? state.identity.namaKepalaDesa : '( ........................ )';

  const handleSave = (e: FormEvent) => {
    e.preventDefault();
    setStore((prev) => ({ ...prev, [periodKey]: form }));
    setEditOpen(false);
    onNotify?.(`Data Laporan Bulanan ${monthName} ${year} (${dusunLabel}) berhasil disimpan.`);
  };

  const handleResetToLive = () => {
    setStore((prev) => {
      const next = { ...prev };
      delete next[periodKey];
      return next;
    });
    onNotify?.('Laporan dikembalikan ke perhitungan otomatis dari data terbaru.');
  };

  const buildMatrixRows = () =>
    rows.map((r) => {
      const wniT = r.data.wniL + r.data.wniP;
      const wnaT = r.data.wnaL + r.data.wnaP;
      const totL = r.data.wniL + r.data.wnaL;
      const totP = r.data.wniP + r.data.wnaP;
      return [r.no, r.label, r.data.wniL, r.data.wniP, wniT, r.data.wnaL, r.data.wnaP, wnaT, totL, totP, totL + totP];
    });

  const handleExportCsv = () => {
    downloadExcelTemplate({
      filename: `laporan-bulanan-${year}-${month.padStart(2, '0')}`,
      sheetName: 'Laporan Bulanan',
      title: 'Laporan Bulanan Perkembangan Penduduk',
      subtitle: `Periode: ${monthName} ${year} | Wilayah: ${dusunLabel}`,
      identity: state.identity,
      meta: [
        { label: 'Periode Laporan', value: `${monthName} ${year}` },
        { label: 'Wilayah / Dusun', value: dusunLabel },
      ],
      headers: ['NO', 'PERINCIAN', 'WNI L', 'WNI P', 'WNI L+P', 'WNA L', 'WNA P', 'WNA L+P', 'JUMLAH L', 'JUMLAH P', 'JUMLAH L+P'],
      rows: buildMatrixRows(),
    });
    onNotify?.('Berkas Excel (.xlsx) Laporan Bulanan berhasil diunduh.');
  };

  const handlePrint = () => {
    const matrix = buildMatrixRows();
    const bodyRows = matrix.slice(0, matrix.length - 1);
    const footerRow = matrix[matrix.length - 1];
    printReportTemplate({
      title: 'Laporan Bulanan Perkembangan Penduduk',
      subtitle: `Bulan: ${monthName} ${year} — Wilayah: ${dusunLabel}`,
      identity: state.identity,
      officials: state.officials,
      orientation: 'landscape',
      meta: [
        { label: 'Periode', value: `${monthName} ${year}` },
        { label: 'Dusun', value: dusunLabel },
      ],
      columns: [
        { label: 'No', align: 'center', width: '5%', mono: true },
        { label: 'Perincian Mutasi Penduduk', width: '35%' },
        { label: 'WNI L', align: 'center', width: '6%', mono: true },
        { label: 'WNI P', align: 'center', width: '6%', mono: true },
        { label: 'WNI L+P', align: 'center', width: '7%', mono: true },
        { label: 'WNA L', align: 'center', width: '6%', mono: true },
        { label: 'WNA P', align: 'center', width: '6%', mono: true },
        { label: 'WNA L+P', align: 'center', width: '7%', mono: true },
        { label: 'Jml L', align: 'center', width: '7%', mono: true },
        { label: 'Jml P', align: 'center', width: '7%', mono: true },
        { label: 'Total L+P', align: 'center', width: '8%', mono: true },
      ],
      rows: bodyRows,
      footerRow,
    });
  };

  const sumMutasi = (m: MutasiRow) => m.wniL + m.wniP + m.wnaL + m.wnaP;
  const totalAwal = sumMutasi(current.awal);
  const totalMasuk = sumMutasi(current.lahir) + sumMutasi(current.datang);
  const totalKeluar = sumMutasi(current.mati) + sumMutasi(current.pindah) + sumMutasi(current.hilang);
  const totalAkhir = sumMutasi(akhir);

  return (
    <div className="space-y-3">
      <ModuleSummaryCards
        className="print:hidden"
        items={[
          {
            label: 'Awal Bulan',
            value: totalAwal,
            subtitle: `${monthName} ${year} · ${dusunLabel}`,
            accent: 'slate',
          },
          {
            label: 'Lahir & Datang (+)',
            value: totalMasuk,
            subtitle: `lahir ${sumMutasi(current.lahir)} · datang ${sumMutasi(current.datang)}`,
            accent: 'green',
          },
          {
            label: 'Mati / Pindah (-)',
            value: totalKeluar,
            subtitle: `mati ${sumMutasi(current.mati)} · pindah ${sumMutasi(current.pindah)}`,
            accent: totalKeluar > 0 ? 'red' : 'amber',
          },
          {
            label: 'Akhir Bulan',
            value: totalAkhir,
            subtitle: `L: ${akhir.wniL + akhir.wnaL} · P: ${akhir.wniP + akhir.wnaP}`,
            accent: 'blue',
            highlight: true,
          },
        ]}
      />
      <section className="rounded-sm border border-[#d2d6de] border-t-[3px] border-t-[#3c8dbc] bg-white shadow-xs">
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
          <button
            type="button"
            onClick={() => {
              setForm(current);
              setEditOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-[2px] bg-[#f39c12] px-3 py-1.5 text-[12px] font-medium text-white hover:bg-[#e08e0b]"
          >
            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Ubah Data Mutasi</span>
          </button>
          {hasManualOverride && (
            <button
              type="button"
              onClick={handleResetToLive}
              className="inline-flex items-center gap-1.5 rounded-[2px] border border-[#d2d6de] bg-white px-2.5 py-1.5 text-[12px] font-medium text-[#444] hover:bg-[#f4f6f9]"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Sinkron Otomatis</span>
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[12px]">
          <select
            value={dusunFilter}
            onChange={(e) => setDusunFilter(e.target.value)}
            aria-label="Pilih Dusun"
            className="border border-[#d2d6de] bg-white px-2.5 py-1"
          >
            <option value="all">Semua Dusun</option>
            {dusunOptions.map((d) => <option key={d} value={d}>{d}</option>)}
          </select>
          <select
            value={year}
            onChange={(e) => setYear(e.target.value)}
            aria-label="Pilih Tahun"
            className="border border-[#d2d6de] bg-white px-2.5 py-1"
          >
            {yearOptions.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
          <select
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            aria-label="Pilih Bulan"
            className="border border-[#d2d6de] bg-white px-2.5 py-1"
          >
            {MONTHS.map((m, i) => <option key={m} value={String(i + 1)}>{m}</option>)}
          </select>
        </div>
      </div>

      {/* Report Header */}
      <div className="p-5 space-y-4">
        <div className="text-center space-y-0.5 text-[#222]">
          <p className="text-xs font-semibold uppercase tracking-wide">PEMERINTAH KABUPATEN {kabupaten.toUpperCase()}</p>
          <p className="text-xs font-semibold uppercase tracking-wide">KECAMATAN {kecamatan.toUpperCase()}</p>
          <p className="text-sm font-bold uppercase tracking-wide">{villageLabel.toUpperCase()}</p>
          <h3 className="pt-2 text-[15px] font-bold uppercase">LAPORAN BULANAN PERKEMBANGAN PENDUDUK</h3>
          <p className="text-xs text-[#555]">
            Bulan: <strong>{monthName} {year}</strong> &bull; Wilayah: <strong>{dusunLabel}</strong>
          </p>
        </div>

        {/* WNI/WNA Matrix Table */}
        <div className="overflow-x-auto">
          <table className="w-full border-collapse border border-[#d2d6de] text-[12px]">
            <thead>
              <tr className="bg-[#c9ced4] text-[11px] font-bold uppercase text-[#333]">
                <th rowSpan={2} className="w-10 border border-[#b8bec6] px-2 py-2 text-center">NO</th>
                <th rowSpan={2} className="min-w-[240px] border border-[#b8bec6] px-3 py-2 text-left">PERINCIAN</th>
                <th colSpan={3} className="border border-[#b8bec6] px-2 py-2 text-center">WNI</th>
                <th colSpan={3} className="border border-[#b8bec6] px-2 py-2 text-center">WNA</th>
                <th colSpan={3} className="border border-[#b8bec6] px-2 py-2 text-center">JUMLAH (WNI + WNA)</th>
              </tr>
              <tr className="bg-[#c9ced4] text-[11px] font-bold uppercase text-[#333]">
                <th className="w-14 border border-[#b8bec6] px-2 py-1.5 text-center">L</th>
                <th className="w-14 border border-[#b8bec6] px-2 py-1.5 text-center">P</th>
                <th className="w-16 border border-[#b8bec6] px-2 py-1.5 text-center">L+P</th>
                <th className="w-14 border border-[#b8bec6] px-2 py-1.5 text-center">L</th>
                <th className="w-14 border border-[#b8bec6] px-2 py-1.5 text-center">P</th>
                <th className="w-16 border border-[#b8bec6] px-2 py-1.5 text-center">L+P</th>
                <th className="w-14 border border-[#b8bec6] px-2 py-1.5 text-center">L</th>
                <th className="w-14 border border-[#b8bec6] px-2 py-1.5 text-center">P</th>
                <th className="w-16 border border-[#b8bec6] px-2 py-1.5 text-center">L+P</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const wniTotal = r.data.wniL + r.data.wniP;
                const wnaTotal = r.data.wnaL + r.data.wnaP;
                const totL = r.data.wniL + r.data.wnaL;
                const totP = r.data.wniP + r.data.wnaP;
                const grand = totL + totP;
                return (
                  <tr key={r.no} className={r.bold ? 'bg-[#f4f6f9] font-bold text-[#222]' : 'bg-white hover:bg-[#f9fafc]'}>
                    <td className="border border-[#d2d6de] px-2 py-2 text-center font-mono text-[11px]">{r.no}</td>
                    <td className="border border-[#d2d6de] px-3 py-2">{r.label}</td>
                    <td className="border border-[#d2d6de] px-2 py-2 text-center font-mono tabular-nums">{r.data.wniL}</td>
                    <td className="border border-[#d2d6de] px-2 py-2 text-center font-mono tabular-nums">{r.data.wniP}</td>
                    <td className="border border-[#d2d6de] px-2 py-2 text-center font-mono tabular-nums font-semibold">{wniTotal}</td>
                    <td className="border border-[#d2d6de] px-2 py-2 text-center font-mono tabular-nums">{r.data.wnaL}</td>
                    <td className="border border-[#d2d6de] px-2 py-2 text-center font-mono tabular-nums">{r.data.wnaP}</td>
                    <td className="border border-[#d2d6de] px-2 py-2 text-center font-mono tabular-nums font-semibold">{wnaTotal}</td>
                    <td className="border border-[#d2d6de] px-2 py-2 text-center font-mono tabular-nums">{totL}</td>
                    <td className="border border-[#d2d6de] px-2 py-2 text-center font-mono tabular-nums">{totP}</td>
                    <td className="border border-[#d2d6de] px-2 py-2 text-center font-mono tabular-nums font-bold text-[#3c8dbc]">{grand}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Signature Block */}
        <div className="flex justify-end pt-6 pr-6 text-xs text-[#333]">
          <div className="text-center">
            <p>{villageLabel}, {monthName} {year}</p>
            <p className="mb-14">Mengetahui, Kepala {villageLabel}</p>
            <p className="font-bold underline">{kepalaDesa}</p>
          </div>
        </div>
      </div>

      {/* Modal Edit Mutasi */}
      {editOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setEditOpen(false)}
        >
          <div
            className="w-full max-w-2xl rounded-sm border border-[#d2d6de] bg-white shadow-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between bg-[#f39c12] px-4 py-3 text-white">
              <h3 className="text-sm font-bold">Ubah Data Mutasi — {monthName} {year} ({dusunLabel})</h3>
              <button type="button" onClick={() => setEditOpen(false)} aria-label="Tutup modal"><X className="h-4 w-4" /></button>
            </div>
            <form onSubmit={handleSave} className="p-4 space-y-3 text-xs">
              <table className="w-full border-collapse border border-[#d2d6de]">
                <thead className="bg-[#f4f6f9]">
                  <tr>
                    <th className="border border-[#d2d6de] px-2 py-1.5 text-left">Perincian</th>
                    <th className="border border-[#d2d6de] px-2 py-1.5 text-center">WNI L</th>
                    <th className="border border-[#d2d6de] px-2 py-1.5 text-center">WNI P</th>
                    <th className="border border-[#d2d6de] px-2 py-1.5 text-center">WNA L</th>
                    <th className="border border-[#d2d6de] px-2 py-1.5 text-center">WNA P</th>
                  </tr>
                </thead>
                <tbody>
                  {([
                    ['awal', 'Penduduk Awal Bulan'],
                    ['lahir', 'Kelahiran Bulan Ini'],
                    ['mati', 'Kematian Bulan Ini'],
                    ['datang', 'Pendatang Bulan Ini'],
                    ['pindah', 'Pindah Keluar Bulan Ini'],
                    ['hilang', 'Penduduk Hilang'],
                  ] as const).map(([key, label]) => (
                    <tr key={key}>
                      <td className="border border-[#d2d6de] px-2 py-1.5 font-medium">{label}</td>
                      {(['wniL', 'wniP', 'wnaL', 'wnaP'] as const).map((field) => (
                        <td key={field} className="border border-[#d2d6de] px-1.5 py-1">
                          <input
                            type="number"
                            min={0}
                            value={form[key][field]}
                            onChange={(e) =>
                              setForm((prev) => ({
                                ...prev,
                                [key]: { ...prev[key], [field]: Math.max(0, Number(e.target.value) || 0) },
                              }))
                            }
                            className="w-full border border-[#d2d6de] px-2 py-1 text-center font-mono"
                          />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="flex justify-between pt-2">
                <button type="button" onClick={() => setEditOpen(false)} className="rounded-[2px] bg-[#dd4b39] px-3 py-1.5 font-semibold text-white">Batal</button>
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
