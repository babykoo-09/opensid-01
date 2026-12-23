import { type ChangeEvent, type FormEvent, Fragment, useEffect, useMemo, useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Lock,
  LockOpen,
  Pencil,
  Plus,
  Send,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { recordSidebarUpdate } from '../utils/sidebarNotifications';
import { usePortal } from '../context/PortalContext';
import { ModuleSummaryCards } from './ModuleSummaryCards';
import { downloadExcelTemplate } from '../utils/exportTemplate';

const STORAGE_MANUAL_KEY = 'opensid_keuangan_manual_v1';
const STORAGE_DOCS_KEY = 'opensid_keuangan_apbdes_docs_v1';
const STORAGE_FINAL_KEY = 'opensid_keuangan_apbdes_final_v1';
const STORAGE_TEMPLATE_KEY = 'opensid_keuangan_template_rekening_v1';
const STORAGE_CLEANUP_FLAG = 'opensid_keuangan_cleanup_v2';

export type KeuanganJenis = 'Pendapatan' | 'Belanja' | 'Pembiayaan';
export type KeuanganStatus = 'draft' | 'final';

export interface KeuanganManualItem {
  id: string;
  tahun: number;
  jenis: KeuanganJenis;
  kode: string;
  uraian: string;
  anggaran: number;
  realisasi: number;
  status: KeuanganStatus;
  finalizedAt?: string;
  updatedAt?: string;
}

export interface TemplateRekening {
  id: string;
  jenis: KeuanganJenis;
  kode: string;
  uraian: string;
}

export interface ApbdesDocumentItem {
  id: string;
  judul: string;
  tahun: number;
  semester: 'Semester 1' | 'Semester 2' | 'Tahunan';
  tanggalTerbit: string;
  tanggalUpload?: string;
  tanggalKirim?: string;
  namaFile?: string;
  fileDataUrl?: string;
  status: 'Aktif' | 'Tidak Aktif';
}

export interface ApbdesSummaryTotals {
  pendapatanAnggaran: number;
  pendapatanRealisasi: number;
  belanjaAnggaran: number;
  belanjaRealisasi: number;
  pembiayaanPenerimaanAnggaran: number;
  pembiayaanPenerimaanRealisasi: number;
  pembiayaanPengeluaranAnggaran: number;
  pembiayaanPengeluaranRealisasi: number;
  pembiayaanBersihAnggaran: number;
  pembiayaanBersihRealisasi: number;
  surplusAnggaran: number;
  surplusRealisasi: number;
  silpaAnggaran: number;
  silpaRealisasi: number;
}

export interface ApbdesFinalSnapshot {
  tahun: number;
  finalizedAt: string;
  items: KeuanganManualItem[];
  totals: ApbdesSummaryTotals;
}

type ImportRowStatus =
  | 'baru'
  | 'duplikat_file'
  | 'duplikat_draf'
  | 'terkunci_final'
  | 'invalid';

interface ImportPreviewRow {
  rowNumber: number;
  tahun: number;
  jenis: KeuanganJenis;
  kode: string;
  uraian: string;
  anggaran: number;
  realisasi: number;
  status: ImportRowStatus;
  note: string;
  existingId?: string;
}

type DeleteTarget =
  | { kind: 'manual'; item: KeuanganManualItem }
  | { kind: 'doc'; doc: ApbdesDocumentItem }
  | { kind: 'doc_bulk'; ids: string[] };

const ACTIVE_YEAR = new Date().getFullYear();
const DEFAULT_YEARS = Array.from(
  new Set([ACTIVE_YEAR, ACTIVE_YEAR - 1, ACTIVE_YEAR - 2, ACTIVE_YEAR - 3, 2026, 2025, 2024, 2023])
).sort((a, b) => b - a);

const GROUP_ORDER: { jenis: KeuanganJenis; prefix: string; title: string; badgeClass: string }[] = [
  {
    jenis: 'Pendapatan',
    prefix: '4.x',
    title: '4.x — Pendapatan Desa',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  {
    jenis: 'Belanja',
    prefix: '5.x',
    title: '5.x — Belanja Desa',
    badgeClass: 'bg-sky-50 text-sky-700 border-sky-200',
  },
  {
    jenis: 'Pembiayaan',
    prefix: '6.x',
    title: '6.x — Pembiayaan Desa',
    badgeClass: 'bg-violet-50 text-violet-700 border-violet-200',
  },
];

const DEFAULT_TEMPLATE_REKENING: TemplateRekening[] = [
  { id: 'tpl-4-1-1', jenis: 'Pendapatan', kode: '4.1.1', uraian: 'Hasil Usaha Desa' },
  { id: 'tpl-4-1-2', jenis: 'Pendapatan', kode: '4.1.2', uraian: 'Hasil Aset Desa' },
  { id: 'tpl-4-2-1', jenis: 'Pendapatan', kode: '4.2.1', uraian: 'Dana Desa (DD)' },
  { id: 'tpl-4-2-2', jenis: 'Pendapatan', kode: '4.2.2', uraian: 'Alokasi Dana Desa (ADD)' },
  { id: 'tpl-4-2-3', jenis: 'Pendapatan', kode: '4.2.3', uraian: 'Bagi Hasil Pajak & Retribusi' },
  { id: 'tpl-5-1', jenis: 'Belanja', kode: '5.1', uraian: 'Bidang Penyelenggaraan Pemerintahan Desa' },
  { id: 'tpl-5-2', jenis: 'Belanja', kode: '5.2', uraian: 'Bidang Pelaksanaan Pembangunan Desa' },
  { id: 'tpl-5-3', jenis: 'Belanja', kode: '5.3', uraian: 'Bidang Pembinaan Kemasyarakatan' },
  { id: 'tpl-5-4', jenis: 'Belanja', kode: '5.4', uraian: 'Bidang Pemberdayaan Masyarakat' },
  { id: 'tpl-5-5', jenis: 'Belanja', kode: '5.5', uraian: 'Bidang Penanggulangan Bencana, Darurat dan Mendesak' },
  { id: 'tpl-6-1', jenis: 'Pembiayaan', kode: '6.1', uraian: 'Penerimaan Pembiayaan (SiLPA Tahun Sebelumnya)' },
  { id: 'tpl-6-2', jenis: 'Pembiayaan', kode: '6.2', uraian: 'Pengeluaran Pembiayaan' },
];

const SEED_MANUAL: KeuanganManualItem[] = [
  { id: 'km-1', tahun: 2026, jenis: 'Pendapatan', kode: '4.1.1', uraian: 'Hasil Usaha Desa (BUMDes)', anggaran: 45000000, realisasi: 41200000, status: 'final', finalizedAt: '2026-07-15' },
  { id: 'km-2', tahun: 2026, jenis: 'Pendapatan', kode: '4.1.2', uraian: 'Hasil Aset Desa', anggaran: 40000000, realisasi: 37200000, status: 'final', finalizedAt: '2026-07-15' },
  { id: 'km-3', tahun: 2026, jenis: 'Pendapatan', kode: '4.2.1', uraian: 'Dana Desa (DD)', anggaran: 942000000, realisasi: 865500000, status: 'final', finalizedAt: '2026-07-15' },
  { id: 'km-4', tahun: 2026, jenis: 'Pendapatan', kode: '4.2.2', uraian: 'Alokasi Dana Desa (ADD)', anggaran: 418000000, realisasi: 418000000, status: 'final', finalizedAt: '2026-07-15' },
  { id: 'km-5', tahun: 2026, jenis: 'Pendapatan', kode: '4.2.3', uraian: 'Bagi Hasil Pajak & Retribusi (BHPR)', anggaran: 76000000, realisasi: 64800000, status: 'final', finalizedAt: '2026-07-15' },
  { id: 'km-6', tahun: 2026, jenis: 'Belanja', kode: '5.1', uraian: 'Bidang Penyelenggaraan Pemerintahan Desa', anggaran: 485000000, realisasi: 441000000, status: 'final', finalizedAt: '2026-07-15' },
  { id: 'km-7', tahun: 2026, jenis: 'Belanja', kode: '5.2', uraian: 'Bidang Pelaksanaan Pembangunan Desa', anggaran: 640000000, realisasi: 592300000, status: 'final', finalizedAt: '2026-07-15' },
  { id: 'km-8', tahun: 2026, jenis: 'Belanja', kode: '5.3', uraian: 'Bidang Pembinaan Kemasyarakatan', anggaran: 145000000, realisasi: 118500000, status: 'final', finalizedAt: '2026-07-15' },
  { id: 'km-9', tahun: 2026, jenis: 'Belanja', kode: '5.4', uraian: 'Bidang Pemberdayaan Masyarakat', anggaran: 162000000, realisasi: 132000000, status: 'final', finalizedAt: '2026-07-15' },
  { id: 'km-10', tahun: 2026, jenis: 'Belanja', kode: '5.5', uraian: 'Bidang Penanggulangan Bencana & Darurat', anggaran: 78000000, realisasi: 54000000, status: 'final', finalizedAt: '2026-07-15' },
  { id: 'km-11', tahun: 2026, jenis: 'Pembiayaan', kode: '6.1', uraian: 'Penerimaan Pembiayaan (SiLPA Tahun Sebelumnya)', anggaran: 52000000, realisasi: 52000000, status: 'final', finalizedAt: '2026-07-15' },
  { id: 'km-12', tahun: 2026, jenis: 'Pembiayaan', kode: '6.2', uraian: 'Pengeluaran Pembiayaan (Penyertaan Modal BUMDes)', anggaran: 35000000, realisasi: 35000000, status: 'final', finalizedAt: '2026-07-15' },
  { id: 'km-13', tahun: 2025, jenis: 'Pendapatan', kode: '4.1.1', uraian: 'Hasil Usaha Desa (BUMDes)', anggaran: 38000000, realisasi: 36500000, status: 'final', finalizedAt: '2026-01-20' },
  { id: 'km-14', tahun: 2025, jenis: 'Pendapatan', kode: '4.2.1', uraian: 'Dana Desa (DD)', anggaran: 895000000, realisasi: 895000000, status: 'final', finalizedAt: '2026-01-20' },
  { id: 'km-15', tahun: 2025, jenis: 'Pendapatan', kode: '4.2.2', uraian: 'Alokasi Dana Desa (ADD)', anggaran: 392000000, realisasi: 392000000, status: 'final', finalizedAt: '2026-01-20' },
  { id: 'km-16', tahun: 2025, jenis: 'Belanja', kode: '5.1', uraian: 'Bidang Penyelenggaraan Pemerintahan Desa', anggaran: 440000000, realisasi: 431000000, status: 'final', finalizedAt: '2026-01-20' },
  { id: 'km-17', tahun: 2025, jenis: 'Belanja', kode: '5.2', uraian: 'Bidang Pelaksanaan Pembangunan Desa', anggaran: 560000000, realisasi: 548200000, status: 'final', finalizedAt: '2026-01-20' },
  { id: 'km-18', tahun: 2025, jenis: 'Belanja', kode: '5.3', uraian: 'Bidang Pembinaan Kemasyarakatan', anggaran: 132000000, realisasi: 128000000, status: 'final', finalizedAt: '2026-01-20' },
  { id: 'km-19', tahun: 2025, jenis: 'Belanja', kode: '5.4', uraian: 'Bidang Pemberdayaan Masyarakat', anggaran: 145000000, realisasi: 141800000, status: 'final', finalizedAt: '2026-01-20' },
  { id: 'km-20', tahun: 2025, jenis: 'Pembiayaan', kode: '6.1', uraian: 'Penerimaan Pembiayaan (SiLPA Tahun Sebelumnya)', anggaran: 42000000, realisasi: 42000000, status: 'final', finalizedAt: '2026-01-20' },
  { id: 'km-21', tahun: 2025, jenis: 'Pembiayaan', kode: '6.2', uraian: 'Pengeluaran Pembiayaan (Penyertaan Modal BUMDes)', anggaran: 25000000, realisasi: 25000000, status: 'final', finalizedAt: '2026-01-20' },
];

const SEED_DOCS: ApbdesDocumentItem[] = [
  {
    id: 'doc-1',
    judul: 'Laporan Realisasi Pelaksanaan APBDes Semester I 2026',
    tahun: 2026,
    semester: 'Semester 1',
    tanggalTerbit: '2026-07-15',
    tanggalUpload: '2026-07-15',
    tanggalKirim: '2026-07-18',
    status: 'Aktif',
  },
  {
    id: 'doc-2',
    judul: 'Laporan Akhir Realisasi APBDes Tahun Anggaran 2025',
    tahun: 2025,
    semester: 'Tahunan',
    tanggalTerbit: '2026-01-20',
    tanggalUpload: '2026-01-20',
    status: 'Aktif',
  },
];

function computeSummaryTotals(rows: KeuanganManualItem[]): ApbdesSummaryTotals {
  let pendapatanAnggaran = 0;
  let pendapatanRealisasi = 0;
  let belanjaAnggaran = 0;
  let belanjaRealisasi = 0;
  let pembiayaanPenerimaanAnggaran = 0;
  let pembiayaanPenerimaanRealisasi = 0;
  let pembiayaanPengeluaranAnggaran = 0;
  let pembiayaanPengeluaranRealisasi = 0;

  for (const r of rows) {
    const angg = Number.isFinite(r.anggaran) ? r.anggaran : 0;
    const real = Number.isFinite(r.realisasi) ? r.realisasi : 0;
    if (r.jenis === 'Pendapatan') {
      pendapatanAnggaran += angg;
      pendapatanRealisasi += real;
    } else if (r.jenis === 'Belanja') {
      belanjaAnggaran += angg;
      belanjaRealisasi += real;
    } else if (r.jenis === 'Pembiayaan') {
      if (r.kode.trim().startsWith('6.2')) {
        pembiayaanPengeluaranAnggaran += angg;
        pembiayaanPengeluaranRealisasi += real;
      } else {
        pembiayaanPenerimaanAnggaran += angg;
        pembiayaanPenerimaanRealisasi += real;
      }
    }
  }

  const pembiayaanBersihAnggaran = pembiayaanPenerimaanAnggaran - pembiayaanPengeluaranAnggaran;
  const pembiayaanBersihRealisasi = pembiayaanPenerimaanRealisasi - pembiayaanPengeluaranRealisasi;
  const surplusAnggaran = pendapatanAnggaran - belanjaAnggaran;
  const surplusRealisasi = pendapatanRealisasi - belanjaRealisasi;

  return {
    pendapatanAnggaran,
    pendapatanRealisasi,
    belanjaAnggaran,
    belanjaRealisasi,
    pembiayaanPenerimaanAnggaran,
    pembiayaanPenerimaanRealisasi,
    pembiayaanPengeluaranAnggaran,
    pembiayaanPengeluaranRealisasi,
    pembiayaanBersihAnggaran,
    pembiayaanBersihRealisasi,
    surplusAnggaran,
    surplusRealisasi,
    silpaAnggaran: surplusAnggaran + pembiayaanBersihAnggaran,
    silpaRealisasi: surplusRealisasi + pembiayaanBersihRealisasi,
  };
}

function buildInitialSnapshots(seedItems: KeuanganManualItem[]): Record<string, ApbdesFinalSnapshot> {
  const byYear = new Map<number, KeuanganManualItem[]>();
  for (const item of seedItems) {
    if (item.status !== 'final') continue;
    const list = byYear.get(item.tahun) ?? [];
    list.push(item);
    byYear.set(item.tahun, list);
  }
  const map: Record<string, ApbdesFinalSnapshot> = {};
  byYear.forEach((rows, tahun) => {
    map[String(tahun)] = {
      tahun,
      finalizedAt: rows[0]?.finalizedAt || getTodayIso(),
      items: rows,
      totals: computeSummaryTotals(rows),
    };
  });
  return map;
}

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

function readTemplateRekening(): TemplateRekening[] {
  const raw = readJson<Partial<TemplateRekening>[]>(STORAGE_TEMPLATE_KEY, DEFAULT_TEMPLATE_REKENING);
  if (!Array.isArray(raw) || raw.length === 0) return DEFAULT_TEMPLATE_REKENING;
  const seen = new Set<string>();
  const cleaned: TemplateRekening[] = [];
  raw.forEach((tpl, idx) => {
    const kode = String(tpl.kode ?? '').trim();
    const uraian = String(tpl.uraian ?? '').trim();
    if (!kode || !uraian) return;
    const key = kode.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    cleaned.push({
      id: tpl.id || `tpl-custom-${idx}-${kode}`,
      jenis:
        tpl.jenis === 'Belanja' || tpl.jenis === 'Pembiayaan' || tpl.jenis === 'Pendapatan'
          ? tpl.jenis
          : inferJenisFromKode(kode),
      kode,
      uraian,
    });
  });
  return cleaned.length > 0 ? cleaned : DEFAULT_TEMPLATE_REKENING;
}

function isAnomalousTestAmount(anggaran: number, realisasi: number): boolean {
  // Detect obvious tiny test placeholders such as Rp 20 left over from manual testing
  const tinyAnggaran = anggaran > 0 && anggaran < 1000;
  const tinyRealisasi = realisasi > 0 && realisasi < 1000;
  return tinyAnggaran || tinyRealisasi;
}

function readManualItems(): { items: KeuanganManualItem[]; cleanedAnomalies: boolean } {
  const raw = readJson<Partial<KeuanganManualItem>[]>(STORAGE_MANUAL_KEY, SEED_MANUAL);
  if (!Array.isArray(raw)) return { items: SEED_MANUAL, cleanedAnomalies: false };
  const needsCleanup =
    typeof window !== 'undefined' && !window.localStorage.getItem(STORAGE_CLEANUP_FLAG);

  const normalized: KeuanganManualItem[] = raw.map((item, idx) => ({
    id: item.id || `km-legacy-${idx}`,
    tahun: Number.isFinite(Number(item.tahun)) ? Number(item.tahun) : ACTIVE_YEAR,
    jenis:
      item.jenis === 'Belanja' || item.jenis === 'Pembiayaan' || item.jenis === 'Pendapatan'
        ? item.jenis
        : inferJenisFromKode(String(item.kode ?? '')),
    kode: String(item.kode ?? '').trim(),
    uraian: String(item.uraian ?? '').trim(),
    anggaran: Number.isFinite(Number(item.anggaran)) ? Math.max(0, Number(item.anggaran)) : 0,
    realisasi: Number.isFinite(Number(item.realisasi)) ? Math.max(0, Number(item.realisasi)) : 0,
    // Migrate legacy items safely as draft so unreviewed rows never become final automatically
    status: item.status === 'final' ? 'final' : 'draft',
    finalizedAt: item.finalizedAt,
    updatedAt: item.updatedAt,
  }));

  if (!needsCleanup) {
    return { items: normalized, cleanedAnomalies: false };
  }

  let removedCount = 0;
  const dedupMap = new Map<string, KeuanganManualItem>();
  for (const row of normalized) {
    if (!row.kode || !row.uraian) {
      removedCount += 1;
      continue;
    }
    if (isAnomalousTestAmount(row.anggaran, row.realisasi)) {
      removedCount += 1;
      continue;
    }
    const key = makeAccountKey(row.tahun, row.kode);
    const existing = dedupMap.get(key);
    if (!existing) {
      dedupMap.set(key, row);
    } else {
      removedCount += 1;
      // Keep final over draft, or higher anggaran when both share the same status
      if (
        (row.status === 'final' && existing.status !== 'final') ||
        (row.status === existing.status && row.anggaran > existing.anggaran)
      ) {
        dedupMap.set(key, row);
      }
    }
  }

  const cleanedList = Array.from(dedupMap.values());
  try {
    window.localStorage.setItem(STORAGE_CLEANUP_FLAG, '1');
    if (removedCount > 0) {
      window.localStorage.setItem(STORAGE_MANUAL_KEY, JSON.stringify(cleanedList));
    }
  } catch {
    // ignore quota errors
  }
  return { items: cleanedList, cleanedAnomalies: removedCount > 0 };
}

function readFinalSnapshots(
  manualItems: KeuanganManualItem[],
  forceRebuild = false
): Record<string, ApbdesFinalSnapshot> {
  if (!forceRebuild && typeof window !== 'undefined') {
    const existingRaw = window.localStorage.getItem(STORAGE_FINAL_KEY);
    if (existingRaw) {
      try {
        const parsed = JSON.parse(existingRaw) as Record<string, ApbdesFinalSnapshot>;
        if (parsed && typeof parsed === 'object') return parsed;
      } catch {
        // fallback below
      }
    }
  }
  return buildInitialSnapshots(manualItems);
}

function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function makeAccountKey(tahun: number, kode: string): string {
  return `${tahun}::${kode.trim().toLowerCase()}`;
}

function safePercentValue(realisasi: number, anggaran: number): number | null {
  if (!Number.isFinite(anggaran) || anggaran <= 0 || !Number.isFinite(realisasi)) return null;
  return (realisasi / anggaran) * 100;
}

function formatSafePercent(realisasi: number, anggaran: number): string {
  const pct = safePercentValue(realisasi, anggaran);
  if (pct === null) return '-';
  return `${pct.toFixed(1).replace('.', ',')}%`;
}

function formatRp(val: number): string {
  const abs = Math.abs(Math.round(Number.isFinite(val) ? val : 0)).toLocaleString('id-ID');
  return val < 0 ? `(Rp ${abs})` : `Rp ${abs}`;
}

function formatCompactRp(val: number): string {
  const sign = val < 0 ? '-' : '';
  const abs = Math.abs(Number.isFinite(val) ? val : 0);
  if (abs >= 1_000_000_000) return `${sign}Rp ${(abs / 1_000_000_000).toFixed(2).replace('.', ',')} M`;
  if (abs >= 1_000_000) return `${sign}Rp ${(abs / 1_000_000).toFixed(1).replace('.', ',')} Jt`;
  return `${sign}Rp ${Math.round(abs).toLocaleString('id-ID')}`;
}

function formatDisplayDate(iso?: string): string {
  if (!iso) return '-';
  const parts = iso.slice(0, 10).split('-');
  if (parts.length !== 3) return iso;
  return `${parts[2]}-${parts[1]}-${parts[0]}`;
}

function inferJenisFromKode(kode: string, fallback: KeuanganJenis = 'Pendapatan'): KeuanganJenis {
  const trimmed = kode.trim();
  if (trimmed.startsWith('4')) return 'Pendapatan';
  if (trimmed.startsWith('5')) return 'Belanja';
  if (trimmed.startsWith('6')) return 'Pembiayaan';
  return fallback;
}

function parseNumber(val: unknown): number {
  if (typeof val === 'number') return Number.isFinite(val) ? val : 0;
  const cleaned = String(val ?? '')
    .replace(/rp/gi, '')
    .replace(/\./g, '')
    .replace(/,/g, '.')
    .replace(/[^0-9.-]/g, '');
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : 0;
}

type DocSortKey = 'judul' | 'semester' | 'tahun' | 'tanggalUpload' | 'tanggalKirim';
type ManualSortKey = 'kode' | 'uraian' | 'anggaran' | 'realisasi';
type SortDir = 'asc' | 'desc';

interface SortHeaderProps {
  label: string;
  active: boolean;
  dir: SortDir;
  onClick: () => void;
  align?: 'left' | 'center' | 'right';
}

function SortHeader({ label, active, dir, onClick, align = 'left' }: SortHeaderProps) {
  const justify =
    align === 'center' ? 'justify-center' : align === 'right' ? 'justify-end' : 'justify-between';
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex w-full items-center gap-1.5 font-bold text-[#333333] hover:text-slate-950 ${justify}`}
    >
      <span>{label}</span>
      {active ? (
        dir === 'asc' ? (
          <ArrowUp className="h-3 w-3 shrink-0 text-[#3c8dbc]" aria-hidden="true" />
        ) : (
          <ArrowDown className="h-3 w-3 shrink-0 text-[#3c8dbc]" aria-hidden="true" />
        )
      ) : (
        <ArrowUpDown className="h-3 w-3 shrink-0 text-slate-500/70" aria-hidden="true" />
      )}
    </button>
  );
}

interface KeuanganPanelProps {
  mode: 'manual' | 'apbdes';
  onNotify: (msg: string) => void;
}

export function KeuanganPanel({ mode, onNotify }: KeuanganPanelProps) {
  const { state } = usePortal();
  const [initManual] = useState(() => readManualItems());
  const [items, setItems] = useState<KeuanganManualItem[]>(initManual.items);
  const [templates, setTemplates] = useState<TemplateRekening[]>(() => readTemplateRekening());
  const [finalSnapshots, setFinalSnapshots] = useState<Record<string, ApbdesFinalSnapshot>>(() =>
    readFinalSnapshots(initManual.items, initManual.cleanedAnomalies)
  );
  const [docs, setDocs] = useState<ApbdesDocumentItem[]>(() =>
    readJson(STORAGE_DOCS_KEY, SEED_DOCS).map((d) => ({
      ...d,
      tanggalUpload: d.tanggalUpload || d.tanggalTerbit || getTodayIso(),
    }))
  );

  // === APBDes state (default strictly to active year) ===
  const [docYearFilter, setDocYearFilter] = useState<string>(String(ACTIVE_YEAR));
  const [docSearch, setDocSearch] = useState('');
  const [docPageSize, setDocPageSize] = useState<number>(10);
  const [docPage, setDocPage] = useState<number>(1);
  const [docSortKey, setDocSortKey] = useState<DocSortKey>('tanggalUpload');
  const [docSortDir, setDocSortDir] = useState<SortDir>('desc');
  const [selectedDocIds, setSelectedDocIds] = useState<string[]>([]);
  const [docModalOpen, setDocModalOpen] = useState(false);
  const [editingDoc, setEditingDoc] = useState<ApbdesDocumentItem | null>(null);
  const [docForm, setDocForm] = useState<{
    judul: string;
    tahun: number;
    semester: ApbdesDocumentItem['semester'];
    tanggalUpload: string;
    namaFile: string;
    fileDataUrl: string;
    status: ApbdesDocumentItem['status'];
  }>({
    judul: '',
    tahun: ACTIVE_YEAR,
    semester: 'Semester 1',
    tanggalUpload: getTodayIso(),
    namaFile: '',
    fileDataUrl: '',
    status: 'Aktif',
  });

  // === Manual state (always scoped to a single Tahun Anggaran) ===
  const [manualJenisFilter, setManualJenisFilter] = useState<string>('');
  const [manualStatusFilter, setManualStatusFilter] = useState<'' | KeuanganStatus>('');
  const [manualYear, setManualYear] = useState<number>(ACTIVE_YEAR);
  const [manualSearch, setManualSearch] = useState('');
  const [manualSortKey, setManualSortKey] = useState<ManualSortKey>('kode');
  const [manualSortDir, setManualSortDir] = useState<SortDir>('asc');
  const [manualModalOpen, setManualModalOpen] = useState(false);
  const [manualFormError, setManualFormError] = useState('');
  const [editingItem, setEditingItem] = useState<KeuanganManualItem | null>(null);
  const [manualForm, setManualForm] = useState<Omit<KeuanganManualItem, 'id' | 'status'>>({
    tahun: ACTIVE_YEAR,
    jenis: 'Pendapatan',
    kode: '',
    uraian: '',
    anggaran: 0,
    realisasi: 0,
  });

  // === Master Template Rekening modal (separated from budget amounts) ===
  const [templateModalOpen, setTemplateModalOpen] = useState(false);
  const [templateApplyYear, setTemplateApplyYear] = useState<number>(ACTIVE_YEAR);
  const [templateForm, setTemplateForm] = useState<{
    jenis: KeuanganJenis;
    kode: string;
    uraian: string;
  }>({ jenis: 'Pendapatan', kode: '', uraian: '' });
  const [templateFormError, setTemplateFormError] = useState('');

  // === Publish Final confirmation ===
  const [publishModalOpen, setPublishModalOpen] = useState(false);
  const [publishConfirmedDrafts, setPublishConfirmedDrafts] = useState(false);

  // === Delete confirmation modal (no window.confirm) ===
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);

  // === Impor modal state ===
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [importYear, setImportYear] = useState<number>(ACTIVE_YEAR);
  const [importDuplicatePolicy, setImportDuplicatePolicy] = useState<'skip' | 'update_draft'>('skip');
  const [importRawRows, setImportRawRows] = useState<
    { rowNumber: number; tahun: number; jenis: KeuanganJenis; kode: string; uraian: string; anggaran: number; realisasi: number; rawError?: string }[]
  >([]);
  const [importFileName, setImportFileName] = useState('');
  const [importError, setImportError] = useState('');
  const importInputRef = useRef<HTMLInputElement | null>(null);
  const docFileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_MANUAL_KEY, JSON.stringify(items));
    } catch {
      // Ignore storage quota errors
    }
  }, [items]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_TEMPLATE_KEY, JSON.stringify(templates));
    } catch {
      // Ignore storage quota errors
    }
  }, [templates]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_FINAL_KEY, JSON.stringify(finalSnapshots));
    } catch {
      // Ignore storage quota errors
    }
  }, [finalSnapshots]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_DOCS_KEY, JSON.stringify(docs));
    } catch {
      // Ignore storage quota errors
    }
  }, [docs]);

  useEffect(() => {
    setDocPage(1);
    setSelectedDocIds([]);
  }, [docYearFilter, docSearch, docPageSize]);

  const availableDocYears = useMemo(() => {
    const set = new Set<number>(DEFAULT_YEARS);
    docs.forEach((d) => set.add(d.tahun));
    Object.keys(finalSnapshots).forEach((y) => {
      const n = Number(y);
      if (Number.isFinite(n)) set.add(n);
    });
    return Array.from(set).sort((a, b) => b - a);
  }, [docs, finalSnapshots]);

  const availableManualYears = useMemo(() => {
    const set = new Set<number>(DEFAULT_YEARS);
    items.forEach((i) => set.add(i.tahun));
    set.add(manualYear);
    return Array.from(set).sort((a, b) => b - a);
  }, [items, manualYear]);

  // === Year-scoped APBDes snapshot (never mixes across years) ===
  const activeApbdesSnapshotYear = docYearFilter === 'all' ? ACTIVE_YEAR : Number(docYearFilter) || ACTIVE_YEAR;
  const currentFinalSnapshot = finalSnapshots[String(activeApbdesSnapshotYear)] ?? null;
  const pendingDraftCountForApbdesYear = useMemo(
    () => items.filter((i) => i.tahun === activeApbdesSnapshotYear && i.status === 'draft').length,
    [items, activeApbdesSnapshotYear]
  );

  // === APBDes filtered & sorted docs ===
  const filteredDocs = useMemo(() => {
    const q = docSearch.trim().toLowerCase();
    const list = docs.filter((d) => {
      if (docYearFilter !== 'all' && String(d.tahun) !== docYearFilter) return false;
      if (!q) return true;
      return (
        d.judul.toLowerCase().includes(q) ||
        d.semester.toLowerCase().includes(q) ||
        String(d.tahun).includes(q) ||
        (d.tanggalUpload ?? d.tanggalTerbit ?? '').toLowerCase().includes(q) ||
        (d.tanggalKirim ?? '').toLowerCase().includes(q)
      );
    });
    return [...list].sort((a, b) => {
      const mul = docSortDir === 'asc' ? 1 : -1;
      if (docSortKey === 'tahun') return (a.tahun - b.tahun) * mul;
      const valA =
        docSortKey === 'tanggalUpload'
          ? a.tanggalUpload || a.tanggalTerbit || ''
          : docSortKey === 'tanggalKirim'
            ? a.tanggalKirim || ''
            : String(a[docSortKey] ?? '');
      const valB =
        docSortKey === 'tanggalUpload'
          ? b.tanggalUpload || b.tanggalTerbit || ''
          : docSortKey === 'tanggalKirim'
            ? b.tanggalKirim || ''
            : String(b[docSortKey] ?? '');
      return valA.localeCompare(valB, 'id') * mul;
    });
  }, [docs, docYearFilter, docSearch, docSortKey, docSortDir]);

  const docTotalPages = Math.max(1, Math.ceil(filteredDocs.length / docPageSize));
  const safeDocPage = Math.min(docPage, docTotalPages);
  const paginatedDocs = useMemo(() => {
    const start = (safeDocPage - 1) * docPageSize;
    return filteredDocs.slice(start, start + docPageSize);
  }, [filteredDocs, safeDocPage, docPageSize]);

  const allVisibleDocsSelected =
    paginatedDocs.length > 0 && paginatedDocs.every((d) => selectedDocIds.includes(d.id));

  const toggleDocSort = (key: DocSortKey) => {
    if (docSortKey === key) {
      setDocSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setDocSortKey(key);
      setDocSortDir('asc');
    }
  };

  const toggleSelectAllDocs = () => {
    if (allVisibleDocsSelected) {
      const visibleIds = new Set(paginatedDocs.map((d) => d.id));
      setSelectedDocIds((prev) => prev.filter((id) => !visibleIds.has(id)));
    } else {
      const merged = new Set([...selectedDocIds, ...paginatedDocs.map((d) => d.id)]);
      setSelectedDocIds(Array.from(merged));
    }
  };

  const toggleSelectDoc = (id: string) => {
    setSelectedDocIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const openAddDoc = () => {
    setEditingDoc(null);
    setDocForm({
      judul: '',
      tahun: activeApbdesSnapshotYear,
      semester: 'Semester 1',
      tanggalUpload: getTodayIso(),
      namaFile: '',
      fileDataUrl: '',
      status: 'Aktif',
    });
    setDocModalOpen(true);
  };

  const openEditDoc = (doc: ApbdesDocumentItem) => {
    setEditingDoc(doc);
    setDocForm({
      judul: doc.judul,
      tahun: doc.tahun,
      semester: doc.semester,
      tanggalUpload: doc.tanggalUpload || doc.tanggalTerbit || getTodayIso(),
      namaFile: doc.namaFile || '',
      fileDataUrl: doc.fileDataUrl || '',
      status: doc.status,
    });
    setDocModalOpen(true);
  };

  const handleDocFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 3 * 1024 * 1024) {
      onNotify('Ukuran file maksimal 3 MB agar dapat disimpan secara lokal.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setDocForm((prev) => ({
        ...prev,
        namaFile: file.name,
        fileDataUrl: typeof reader.result === 'string' ? reader.result : '',
      }));
    };
    reader.readAsDataURL(file);
  };

  const submitDoc = (e: FormEvent) => {
    e.preventDefault();
    if (!docForm.judul.trim()) return;
    if (editingDoc) {
      setDocs((prev) =>
        prev.map((d) =>
          d.id === editingDoc.id
            ? {
                ...d,
                judul: docForm.judul.trim(),
                tahun: docForm.tahun,
                semester: docForm.semester,
                tanggalTerbit: docForm.tanggalUpload,
                tanggalUpload: docForm.tanggalUpload,
                namaFile: docForm.namaFile || undefined,
                fileDataUrl: docForm.fileDataUrl || undefined,
                status: docForm.status,
              }
            : d
        )
      );
      onNotify(`Laporan APBDes "${docForm.judul.trim()}" diperbarui.`);
    } else {
      const next: ApbdesDocumentItem = {
        id: `doc-${Date.now()}`,
        judul: docForm.judul.trim(),
        tahun: docForm.tahun,
        semester: docForm.semester,
        tanggalTerbit: docForm.tanggalUpload,
        tanggalUpload: docForm.tanggalUpload,
        namaFile: docForm.namaFile || undefined,
        fileDataUrl: docForm.fileDataUrl || undefined,
        status: docForm.status,
      };
      setDocs((prev) => [next, ...prev]);
      onNotify(`Laporan APBDes "${next.judul}" ditambahkan.`);
    }
    recordSidebarUpdate('keuangan', 'laporan-apbdes');
    setDocModalOpen(false);
  };

  const sendSelectedDocsToOpenDk = () => {
    if (selectedDocIds.length === 0) return;
    const idSet = new Set(selectedDocIds);
    const today = getTodayIso();
    setDocs((prev) =>
      prev.map((d) => (idSet.has(d.id) ? { ...d, tanggalKirim: today } : d))
    );
    recordSidebarUpdate('keuangan', 'laporan-apbdes');
    onNotify(`${selectedDocIds.length} laporan APBDes berhasil dikirim ke OpenDK.`);
    setSelectedDocIds([]);
  };

  const sendSingleDocToOpenDk = (doc: ApbdesDocumentItem) => {
    const today = getTodayIso();
    setDocs((prev) =>
      prev.map((d) => (d.id === doc.id ? { ...d, tanggalKirim: today } : d))
    );
    recordSidebarUpdate('keuangan', 'laporan-apbdes');
    onNotify(`"${doc.judul}" berhasil dikirim ke OpenDK.`);
  };

  const downloadDocFile = (doc: ApbdesDocumentItem) => {
    if (!doc.fileDataUrl) {
      onNotify('Belum ada lampiran berkas pada dokumen ini.');
      return;
    }
    const link = document.createElement('a');
    link.href = doc.fileDataUrl;
    link.download = doc.namaFile || `${doc.judul}.pdf`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleExportFinalSnapshotExcel = (snapshot: ApbdesFinalSnapshot) => {
    const sorted = [...snapshot.items].sort((a, b) =>
      a.kode.localeCompare(b.kode, 'id', { numeric: true })
    );
    downloadExcelTemplate({
      filename: `rekap-final-apbdes-${snapshot.tahun}`,
      sheetName: `APBDes ${snapshot.tahun}`,
      title: `Rekapitulasi Final APBDes Tahun Anggaran ${snapshot.tahun}`,
      subtitle: `Status: FINAL (Diterbitkan ${formatDisplayDate(snapshot.finalizedAt)})`,
      identity: state.identity,
      headers: ['NO', 'KODE REKENING', 'JENIS', 'URAIAN', 'ANGGARAN (RP)', 'REALISASI (RP)', '% REALISASI'],
      rows: sorted.map((r, i) => [
        i + 1,
        r.kode,
        r.jenis,
        r.uraian,
        r.anggaran,
        r.realisasi,
        formatSafePercent(r.realisasi, r.anggaran),
      ]),
      summaryRow: [
        '',
        '',
        'SURPLUS/(DEFISIT)',
        `Pendapatan - Belanja (TA ${snapshot.tahun})`,
        snapshot.totals.surplusAnggaran,
        snapshot.totals.surplusRealisasi,
        formatSafePercent(snapshot.totals.pendapatanRealisasi, snapshot.totals.pendapatanAnggaran),
      ],
    });
    onNotify(`Rekap Final APBDes TA ${snapshot.tahun} (.xlsx) berhasil diunduh.`);
  };

  // === Manual: ALWAYS scoped to single `manualYear` ===
  const yearScopedManualAll = useMemo(
    () => items.filter((item) => item.tahun === manualYear),
    [items, manualYear]
  );

  const yearSummaryTotals = useMemo(
    () => computeSummaryTotals(yearScopedManualAll),
    [yearScopedManualAll]
  );

  const yearDraftCount = useMemo(
    () => yearScopedManualAll.filter((r) => r.status === 'draft').length,
    [yearScopedManualAll]
  );
  const yearFinalCount = useMemo(
    () => yearScopedManualAll.filter((r) => r.status === 'final').length,
    [yearScopedManualAll]
  );

  const filteredManual = useMemo(() => {
    const q = manualSearch.trim().toLowerCase();
    const list = yearScopedManualAll.filter((item) => {
      if (manualJenisFilter && item.jenis !== manualJenisFilter) return false;
      if (manualStatusFilter && item.status !== manualStatusFilter) return false;
      if (!q) return true;
      return (
        item.kode.toLowerCase().includes(q) ||
        item.uraian.toLowerCase().includes(q) ||
        item.jenis.toLowerCase().includes(q)
      );
    });
    return [...list].sort((a, b) => {
      const mul = manualSortDir === 'asc' ? 1 : -1;
      if (manualSortKey === 'anggaran') return (a.anggaran - b.anggaran) * mul;
      if (manualSortKey === 'realisasi') return (a.realisasi - b.realisasi) * mul;
      return a[manualSortKey].localeCompare(b[manualSortKey], 'id', { numeric: true }) * mul;
    });
  }, [yearScopedManualAll, manualJenisFilter, manualStatusFilter, manualSearch, manualSortKey, manualSortDir]);

  const filteredSummaryTotals = useMemo(
    () => computeSummaryTotals(filteredManual),
    [filteredManual]
  );

  const hasActiveManualFilter = Boolean(
    manualJenisFilter || manualStatusFilter || manualSearch.trim()
  );

  const activeFilterSummaryLabel = useMemo(() => {
    const parts: string[] = [];
    if (manualJenisFilter) parts.push(`Kelompok: ${manualJenisFilter}`);
    if (manualStatusFilter)
      parts.push(`Status: ${manualStatusFilter === 'final' ? 'Final (APBDes)' : 'Draf / Manual'}`);
    if (manualSearch.trim()) parts.push(`Cari: "${manualSearch.trim()}"`);
    return parts.join(' · ');
  }, [manualJenisFilter, manualStatusFilter, manualSearch]);

  const filterDiffTotals = useMemo(
    () => ({
      pendapatanRealisasi: filteredSummaryTotals.pendapatanRealisasi - yearSummaryTotals.pendapatanRealisasi,
      belanjaRealisasi: filteredSummaryTotals.belanjaRealisasi - yearSummaryTotals.belanjaRealisasi,
      pembiayaanBersihRealisasi:
        filteredSummaryTotals.pembiayaanBersihRealisasi - yearSummaryTotals.pembiayaanBersihRealisasi,
      surplusRealisasi: filteredSummaryTotals.surplusRealisasi - yearSummaryTotals.surplusRealisasi,
    }),
    [filteredSummaryTotals, yearSummaryTotals]
  );

  const groupedManual = useMemo(() => {
    return GROUP_ORDER.map((grp) => {
      const rows = filteredManual.filter((r) => r.jenis === grp.jenis);
      const subtotalAnggaran = rows.reduce((s, r) => s + r.anggaran, 0);
      const subtotalRealisasi = rows.reduce((s, r) => s + r.realisasi, 0);
      return {
        ...grp,
        rows,
        subtotalAnggaran,
        subtotalRealisasi,
      };
    }).filter((g) => g.rows.length > 0);
  }, [filteredManual]);

  const filteredTotals = useMemo(
    () => ({
      anggaran: filteredManual.reduce((sum, r) => sum + r.anggaran, 0),
      realisasi: filteredManual.reduce((sum, r) => sum + r.realisasi, 0),
    }),
    [filteredManual]
  );

  const toggleManualSort = (key: ManualSortKey) => {
    if (manualSortKey === key) {
      setManualSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setManualSortKey(key);
      setManualSortDir('asc');
    }
  };

  // Export Laporan Manual grouped Excel
  const handleExportManualExcel = () => {
    const excelRows: (string | number)[][] = [];
    let no = 1;
    for (const grp of groupedManual) {
      for (const r of grp.rows) {
        excelRows.push([
          no++,
          r.kode,
          r.jenis,
          r.uraian,
          r.anggaran,
          r.realisasi,
          formatSafePercent(r.realisasi, r.anggaran),
          r.status === 'final' ? 'Final (APBDes)' : 'Draf / Manual',
        ]);
      }
      excelRows.push([
        '',
        grp.prefix,
        `SUBTOTAL ${grp.jenis.toUpperCase()}`,
        `Subtotal ${grp.title}`,
        grp.subtotalAnggaran,
        grp.subtotalRealisasi,
        formatSafePercent(grp.subtotalRealisasi, grp.subtotalAnggaran),
        '',
      ]);
    }
    downloadExcelTemplate({
      filename: `laporan-manual-keuangan-${manualYear}`,
      sheetName: `Manual ${manualYear}`,
      title: `Laporan Keuangan Manual — Tahun Anggaran ${manualYear}`,
      subtitle: `Filter: ${manualJenisFilter || 'Semua Kelompok'} · ${manualStatusFilter === 'final' ? 'Final (APBDes)' : manualStatusFilter === 'draft' ? 'Draf / Manual' : 'Semua Status'}`,
      identity: state.identity,
      headers: ['NO', 'KODE REKENING', 'JENIS', 'URAIAN', 'ANGGARAN (RP)', 'REALISASI (RP)', '% REALISASI', 'STATUS'],
      rows: excelRows,
      summaryRow: manualJenisFilter
        ? [
            '',
            '',
            `TOTAL ${manualJenisFilter.toUpperCase()}`,
            `TA ${manualYear}`,
            filteredTotals.anggaran,
            filteredTotals.realisasi,
            formatSafePercent(filteredTotals.realisasi, filteredTotals.anggaran),
            '',
          ]
        : [
            '',
            '',
            'SURPLUS/(DEFISIT)',
            `Pendapatan - Belanja (TA ${manualYear})`,
            yearSummaryTotals.surplusAnggaran,
            yearSummaryTotals.surplusRealisasi,
            formatSafePercent(yearSummaryTotals.pendapatanRealisasi, yearSummaryTotals.pendapatanAnggaran),
            '',
          ],
    });
    onNotify(`Laporan Keuangan Manual TA ${manualYear} (.xlsx) berhasil diunduh.`);
  };

  const openAddManualModal = () => {
    setEditingItem(null);
    setManualFormError('');
    const jns = (manualJenisFilter as KeuanganJenis) || 'Pendapatan';
    setManualForm({
      tahun: manualYear,
      jenis: jns,
      kode: '',
      uraian: '',
      anggaran: 0,
      realisasi: 0,
    });
    setManualModalOpen(true);
  };

  const openTemplateRekeningModal = () => {
    setTemplateFormError('');
    setTemplateApplyYear(manualYear);
    setTemplateForm({ jenis: 'Pendapatan', kode: '', uraian: '' });
    setTemplateModalOpen(true);
  };

  const openEditManual = (item: KeuanganManualItem) => {
    setEditingItem(item);
    setManualFormError('');
    setManualForm({
      tahun: item.tahun,
      jenis: item.jenis,
      kode: item.kode,
      uraian: item.uraian,
      anggaran: item.anggaran,
      realisasi: item.realisasi,
    });
    setManualModalOpen(true);
  };

  const submitManual = (e: FormEvent) => {
    e.preventDefault();
    setManualFormError('');
    const cleanKode = manualForm.kode.trim();
    const cleanUraian = manualForm.uraian.trim();
    const tahunVal = Math.round(Number(manualForm.tahun));

    if (!cleanKode || !cleanUraian) {
      setManualFormError('Kode Rekening dan Uraian wajib diisi.');
      return;
    }
    if (!Number.isFinite(tahunVal) || tahunVal < 2000 || tahunVal > 2100) {
      setManualFormError('Tahun Anggaran harus di antara 2000 dan 2100.');
      return;
    }
    if (manualForm.anggaran < 0 || manualForm.realisasi < 0) {
      setManualFormError('Nilai Anggaran dan Realisasi tidak boleh negatif.');
      return;
    }

    const dupKey = makeAccountKey(tahunVal, cleanKode);
    const duplicate = items.find(
      (i) => i.id !== editingItem?.id && makeAccountKey(i.tahun, i.kode) === dupKey
    );
    if (duplicate) {
      setManualFormError(
        `Kode rekening "${cleanKode}" sudah ada pada Tahun Anggaran ${tahunVal} (${duplicate.uraian} — ${duplicate.status === 'final' ? 'Final' : 'Draf'}). Gunakan kode berbeda atau ubah data yang sudah ada.`
      );
      return;
    }

    const now = getTodayIso();
    if (editingItem) {
      setItems((prev) =>
        prev.map((i) =>
          i.id === editingItem.id
            ? {
                ...i,
                tahun: tahunVal,
                jenis: manualForm.jenis,
                kode: cleanKode,
                uraian: cleanUraian,
                anggaran: manualForm.anggaran,
                realisasi: manualForm.realisasi,
                // Editing an item returns it to draft if values changed so final APBDes snapshot stays intentional
                status: 'draft',
                updatedAt: now,
              }
            : i
        )
      );
      onNotify(
        editingItem.status === 'final'
          ? `Data "${cleanUraian}" diperbarui dan dikembalikan ke status Draf. Terbitkan ulang agar Laporan APBDes ikut berubah.`
          : `Data "${cleanUraian}" berhasil diperbarui.`
      );
    } else {
      setItems((prev) => [
        ...prev,
        {
          id: `km-${Date.now()}`,
          tahun: tahunVal,
          jenis: manualForm.jenis,
          kode: cleanKode,
          uraian: cleanUraian,
          anggaran: manualForm.anggaran,
          realisasi: manualForm.realisasi,
          status: 'draft',
          updatedAt: now,
        },
      ]);
      setManualYear(tahunVal);
      onNotify(`Pos anggaran "${cleanUraian}" ditambahkan sebagai Draf (TA ${tahunVal}).`);
    }
    recordSidebarUpdate('keuangan', 'laporan-manual');
    setManualModalOpen(false);
  };

  const handleAddTemplateRekening = (e: FormEvent) => {
    e.preventDefault();
    setTemplateFormError('');
    const cleanKode = templateForm.kode.trim();
    const cleanUraian = templateForm.uraian.trim();
    if (!cleanKode || !cleanUraian) {
      setTemplateFormError('Kode Rekening dan Uraian template wajib diisi.');
      return;
    }
    const exists = templates.some((t) => t.kode.trim().toLowerCase() === cleanKode.toLowerCase());
    if (exists) {
      setTemplateFormError(`Kode rekening "${cleanKode}" sudah terdaftar di Master Template Rekening.`);
      return;
    }
    const next: TemplateRekening = {
      id: `tpl-${Date.now()}`,
      jenis: templateForm.jenis,
      kode: cleanKode,
      uraian: cleanUraian,
    };
    setTemplates((prev) =>
      [...prev, next].sort((a, b) => a.kode.localeCompare(b.kode, 'id', { numeric: true }))
    );
    setTemplateForm({ jenis: templateForm.jenis, kode: '', uraian: '' });
    onNotify(`Template rekening "${cleanKode} — ${cleanUraian}" ditambahkan (tanpa nominal).`);
  };

  const handleDeleteTemplateRekening = (tpl: TemplateRekening) => {
    setTemplates((prev) => prev.filter((t) => t.id !== tpl.id));
    onNotify(`Template "${tpl.kode}" dihapus dari daftar master.`);
  };

  const templateDiff = useMemo(() => {
    const existingByKey = new Map(
      items
        .filter((i) => i.tahun === templateApplyYear)
        .map((i) => [makeAccountKey(i.tahun, i.kode), i])
    );
    const additions = templates.filter(
      (t) => !existingByKey.has(makeAccountKey(templateApplyYear, t.kode))
    );
    const skipped = templates.filter((t) =>
      existingByKey.has(makeAccountKey(templateApplyYear, t.kode))
    );
    return { additions, skipped };
  }, [items, templates, templateApplyYear]);

  const handleApplyTemplateToYear = () => {
    if (templateDiff.additions.length === 0) {
      onNotify(
        `Seluruh kode template rekening sudah tersedia di TA ${templateApplyYear} (tidak ada duplikasi dibuat).`
      );
      setManualYear(templateApplyYear);
      setTemplateModalOpen(false);
      return;
    }
    const now = getTodayIso();
    const additions: KeuanganManualItem[] = templateDiff.additions.map((t, idx) => ({
      id: `km-tpl-${templateApplyYear}-${Date.now()}-${idx}`,
      tahun: templateApplyYear,
      jenis: t.jenis,
      kode: t.kode,
      uraian: t.uraian,
      anggaran: 0,
      realisasi: 0,
      status: 'draft',
      updatedAt: now,
    }));
    setItems((prev) => [...prev, ...additions]);
    setManualYear(templateApplyYear);
    recordSidebarUpdate('keuangan', 'laporan-manual');
    onNotify(
      `${additions.length} pos rekening dari template diterapkan ke TA ${templateApplyYear} (status Draf, siap diisi nominal)${templateDiff.skipped.length > 0 ? ` — ${templateDiff.skipped.length} kode sudah ada dilewati` : ''}.`
    );
    setTemplateModalOpen(false);
  };

  const toggleItemStatus = (item: KeuanganManualItem) => {
    const nextStatus: KeuanganStatus = item.status === 'final' ? 'draft' : 'final';
    const now = getTodayIso();
    const updatedItems = items.map((i) =>
      i.id === item.id
        ? {
            ...i,
            status: nextStatus,
            finalizedAt: nextStatus === 'final' ? now : i.finalizedAt,
            updatedAt: now,
          }
        : i
    );
    setItems(updatedItems);
    recordSidebarUpdate('keuangan', 'laporan-manual');
    if (nextStatus === 'final') {
      const yearFinals = updatedItems.filter((i) => i.tahun === item.tahun && i.status === 'final');
      setFinalSnapshots((prev) => ({
        ...prev,
        [String(item.tahun)]: {
          tahun: item.tahun,
          finalizedAt: now,
          items: yearFinals,
          totals: computeSummaryTotals(yearFinals),
        },
      }));
      onNotify(`Pos "${item.kode} — ${item.uraian}" dikunci sebagai Final & disinkronkan ke Laporan APBDes TA ${item.tahun}.`);
    } else {
      onNotify(`Pos "${item.kode} — ${item.uraian}" dibuka ke status Draf (rekap APBDes tersimpan tetap aman hingga diterbitkan ulang).`);
    }
  };

  const handlePublishYearToApbdes = () => {
    const now = getTodayIso();
    const yearRows = items.filter((i) => i.tahun === manualYear);
    if (yearRows.length === 0) {
      onNotify(`Belum ada data rekening pada Tahun Anggaran ${manualYear} untuk diterbitkan.`);
      setPublishModalOpen(false);
      return;
    }
    if (yearDraftCount > 0 && !publishConfirmedDrafts) {
      onNotify('Centang konfirmasi pemeriksaan baris Draf terlebih dahulu sebelum menerbitkan.');
      return;
    }
    const nextItems = items.map((i) =>
      i.tahun === manualYear
        ? { ...i, status: 'final' as const, finalizedAt: now, updatedAt: now }
        : i
    );
    const finalizedRows = nextItems.filter((i) => i.tahun === manualYear);
    setItems(nextItems);
    setFinalSnapshots((prev) => ({
      ...prev,
      [String(manualYear)]: {
        tahun: manualYear,
        finalizedAt: now,
        items: finalizedRows,
        totals: computeSummaryTotals(finalizedRows),
      },
    }));
    recordSidebarUpdate('keuangan', 'laporan-manual');
    recordSidebarUpdate('keuangan', 'laporan-apbdes');
    setPublishConfirmedDrafts(false);
    setPublishModalOpen(false);
    onNotify(
      `Rekap Final TA ${manualYear} (${finalizedRows.length} rekening) berhasil diterbitkan dan disinkronkan ke Laporan APBDes.`
    );
  };

  // === Confirmed Deletion Handler ===
  const executeDelete = () => {
    if (!deleteTarget) return;
    if (deleteTarget.kind === 'manual') {
      const target = deleteTarget.item;
      setItems((prev) => prev.filter((i) => i.id !== target.id));
      recordSidebarUpdate('keuangan', 'laporan-manual');
      onNotify(`Pos "${target.kode} — ${target.uraian}" berhasil dihapus.`);
    } else if (deleteTarget.kind === 'doc') {
      const doc = deleteTarget.doc;
      setDocs((prev) => prev.filter((d) => d.id !== doc.id));
      setSelectedDocIds((prev) => prev.filter((id) => id !== doc.id));
      recordSidebarUpdate('keuangan', 'laporan-apbdes');
      onNotify(`Laporan APBDes "${doc.judul}" dihapus.`);
    } else if (deleteTarget.kind === 'doc_bulk') {
      const idSet = new Set(deleteTarget.ids);
      setDocs((prev) => prev.filter((d) => !idSet.has(d.id)));
      setSelectedDocIds([]);
      recordSidebarUpdate('keuangan', 'laporan-apbdes');
      onNotify(`${deleteTarget.ids.length} laporan APBDes berhasil dihapus.`);
    }
    setDeleteTarget(null);
  };

  // === Import Sample & File Parsing with Duplicate Analysis ===
  const handleDownloadImportSample = () => {
    downloadExcelTemplate({
      filename: `template-laporan-manual-${importYear}`,
      sheetName: 'Template APBDes',
      title: `Template Impor Laporan Keuangan Manual Tahun ${importYear}`,
      identity: state.identity,
      includeHeader: false,
      headers: ['KODE REKENING', 'URAIAN', 'ANGGARAN', 'REALISASI', 'JENIS', 'TAHUN'],
      rows: templates.map((t) => [t.kode, t.uraian, 0, 0, t.jenis, importYear]),
    });
    onNotify('Template Excel untuk impor berhasil diunduh.');
  };

  const handleImportFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportError('');
    setImportFileName(file.name);

    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const data = new Uint8Array(ev.target?.result as ArrayBuffer);
        const wb = XLSX.read(data, { type: 'array' });
        const ws = wb.Sheets[wb.SheetNames[0]];
        const rows = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1 });
        if (rows.length === 0) {
          setImportError('File tidak berisi data.');
          setImportRawRows([]);
          return;
        }
        const firstRowStr = (rows[0] || []).map((c) => String(c ?? '').toLowerCase()).join(' ');
        const startIdx =
          firstRowStr.includes('kode') || firstRowStr.includes('uraian') ? 1 : 0;

        const parsed: {
          rowNumber: number;
          tahun: number;
          jenis: KeuanganJenis;
          kode: string;
          uraian: string;
          anggaran: number;
          realisasi: number;
          rawError?: string;
        }[] = [];

        for (let i = startIdx; i < rows.length; i++) {
          const r = rows[i];
          if (!r || r.every((cell) => String(cell ?? '').trim() === '')) continue;
          const kode = String(r[0] ?? '').trim();
          const uraian = String(r[1] ?? '').trim();
          const anggaran = parseNumber(r[2]);
          const realisasi = parseNumber(r[3]);
          const jenisRaw = String(r[4] ?? '').trim().toLowerCase();
          const jenis: KeuanganJenis = jenisRaw.includes('belanja')
            ? 'Belanja'
            : jenisRaw.includes('pembiayaan')
              ? 'Pembiayaan'
              : jenisRaw.includes('pendapatan')
                ? 'Pendapatan'
                : inferJenisFromKode(kode);
          const yrVal = Math.round(parseNumber(r[5]));
          const tahun = yrVal >= 2000 && yrVal <= 2100 ? yrVal : importYear;

          let rawError: string | undefined;
          if (!kode || !uraian) {
            rawError = 'Kode / uraian kosong';
          } else if (anggaran < 0 || realisasi < 0) {
            rawError = 'Nominal negatif tidak valid';
          }
          parsed.push({ rowNumber: i + 1, kode, uraian, anggaran, realisasi, jenis, tahun, rawError });
        }

        if (parsed.length === 0) {
          setImportError(
            'Tidak ada baris data yang ditemukan. Pastikan kolom minimal: Kode Rekening, Uraian, Anggaran, Realisasi.'
          );
        }
        setImportRawRows(parsed);
      } catch {
        setImportError('Gagal membaca file. Gunakan format .xlsx, .xls, atau .csv.');
        setImportRawRows([]);
      }
    };
    reader.readAsArrayBuffer(file);
  };

  // Compute live validation preview against existing items & file duplicates
  const importPreviewRows: ImportPreviewRow[] = useMemo(() => {
    const existingByKey = new Map(items.map((i) => [makeAccountKey(i.tahun, i.kode), i]));
    const seenInFile = new Set<string>();

    return importRawRows.map((row) => {
      if (row.rawError) {
        return {
          rowNumber: row.rowNumber,
          tahun: row.tahun,
          jenis: row.jenis,
          kode: row.kode || '-',
          uraian: row.uraian || '-',
          anggaran: row.anggaran,
          realisasi: row.realisasi,
          status: 'invalid',
          note: row.rawError,
        };
      }
      const key = makeAccountKey(row.tahun, row.kode);
      if (seenInFile.has(key)) {
        return {
          rowNumber: row.rowNumber,
          tahun: row.tahun,
          jenis: row.jenis,
          kode: row.kode,
          uraian: row.uraian,
          anggaran: row.anggaran,
          realisasi: row.realisasi,
          status: 'duplikat_file',
          note: `Duplikat di dalam file (${row.tahun}, ${row.kode})`,
        };
      }
      seenInFile.add(key);

      const existing = existingByKey.get(key);
      if (existing) {
        if (existing.status === 'final') {
          return {
            rowNumber: row.rowNumber,
            tahun: row.tahun,
            jenis: row.jenis,
            kode: row.kode,
            uraian: row.uraian,
            anggaran: row.anggaran,
            realisasi: row.realisasi,
            status: 'terkunci_final',
            note: 'Terkunci Final APBDes — dilindungi dari timpa impor',
            existingId: existing.id,
          };
        }
        return {
          rowNumber: row.rowNumber,
          tahun: row.tahun,
          jenis: row.jenis,
          kode: row.kode,
          uraian: row.uraian,
          anggaran: row.anggaran,
          realisasi: row.realisasi,
          status: 'duplikat_draf',
          note:
            importDuplicatePolicy === 'update_draft'
              ? 'Akan memperbarui pos Draf yang ada'
              : 'Sudah ada (Draf) — akan dilewati',
          existingId: existing.id,
        };
      }

      return {
        rowNumber: row.rowNumber,
        tahun: row.tahun,
        jenis: row.jenis,
        kode: row.kode,
        uraian: row.uraian,
        anggaran: row.anggaran,
        realisasi: row.realisasi,
        status: 'baru',
        note: 'Baru (disimpan sebagai Draf)',
      };
    });
  }, [importRawRows, items, importDuplicatePolicy]);

  const importStats = useMemo(() => {
    const baru = importPreviewRows.filter((r) => r.status === 'baru').length;
    const dupDraf = importPreviewRows.filter((r) => r.status === 'duplikat_draf').length;
    const lockedFinal = importPreviewRows.filter((r) => r.status === 'terkunci_final').length;
    const dupFile = importPreviewRows.filter((r) => r.status === 'duplikat_file').length;
    const invalid = importPreviewRows.filter((r) => r.status === 'invalid').length;
    const willCommit = baru + (importDuplicatePolicy === 'update_draft' ? dupDraf : 0);
    return { baru, dupDraf, lockedFinal, dupFile, invalid, willCommit };
  }, [importPreviewRows, importDuplicatePolicy]);

  const confirmImport = () => {
    if (importStats.willCommit === 0) return;
    const now = getTodayIso();
    const timestamp = Date.now();
    const additions: KeuanganManualItem[] = [];
    const updatesById = new Map<string, ImportPreviewRow>();

    importPreviewRows.forEach((row, idx) => {
      if (row.status === 'baru') {
        additions.push({
          id: `km-imp-${timestamp}-${idx}`,
          tahun: row.tahun,
          jenis: row.jenis,
          kode: row.kode,
          uraian: row.uraian,
          anggaran: row.anggaran,
          realisasi: row.realisasi,
          status: 'draft',
          updatedAt: now,
        });
      } else if (
        row.status === 'duplikat_draf' &&
        importDuplicatePolicy === 'update_draft' &&
        row.existingId
      ) {
        updatesById.set(row.existingId, row);
      }
    });

    setItems((prev) => {
      const updated = prev.map((item) => {
        // Extra safety guard: NEVER mutate a final item during import
        if (item.status === 'final') return item;
        const patch = updatesById.get(item.id);
        if (!patch) return item;
        return {
          ...item,
          jenis: patch.jenis,
          uraian: patch.uraian,
          anggaran: patch.anggaran,
          realisasi: patch.realisasi,
          status: 'draft' as const,
          updatedAt: now,
        };
      });
      return [...updated, ...additions];
    });

    recordSidebarUpdate('keuangan', 'laporan-manual');
    const parts: string[] = [];
    if (additions.length > 0) parts.push(`${additions.length} pos baru ditambahkan`);
    if (updatesById.size > 0) parts.push(`${updatesById.size} pos Draf diperbarui`);
    if (importStats.lockedFinal > 0)
      parts.push(`${importStats.lockedFinal} pos Final dilindungi`);
    onNotify(`Impor selesai (status Draf): ${parts.join(', ')}.`);
    setImportRawRows([]);
    setImportFileName('');
    setImportModalOpen(false);
    if (importInputRef.current) importInputRef.current.value = '';
  };

  // === Shared Delete Confirmation Modal ===
  const renderDeleteModal = () => {
    if (!deleteTarget) return null;
    const isFinalManual = deleteTarget.kind === 'manual' && deleteTarget.item.status === 'final';
    const title =
      deleteTarget.kind === 'manual'
        ? 'Hapus Pos Anggaran Manual?'
        : deleteTarget.kind === 'doc_bulk'
          ? `Hapus ${deleteTarget.ids.length} Laporan APBDes?`
          : 'Hapus Laporan APBDes?';
    const description =
      deleteTarget.kind === 'manual'
        ? `Apakah Anda yakin ingin menghapus "${deleteTarget.item.kode} — ${deleteTarget.item.uraian}" (TA ${deleteTarget.item.tahun})?`
        : deleteTarget.kind === 'doc_bulk'
          ? `Apakah Anda yakin ingin menghapus ${deleteTarget.ids.length} dokumen Laporan APBDes yang dipilih? Tindakan ini tidak dapat dibatalkan.`
          : `Apakah Anda yakin ingin menghapus dokumen "${deleteTarget.doc.judul}" (TA ${deleteTarget.doc.tahun})?`;

    return (
      <div
        className="fixed inset-0 z-[350] flex items-center justify-center bg-slate-900/50 p-4"
        role="dialog"
        aria-modal="true"
        onClick={() => setDeleteTarget(null)}
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-md overflow-hidden rounded-sm border border-[#d2d6de] bg-white shadow-xl"
        >
          <div className="flex items-center justify-between bg-[#dd4b39] px-4 py-2.5 text-white">
            <span className="inline-flex items-center gap-1.5 text-sm font-bold">
              <AlertTriangle className="h-4 w-4" aria-hidden="true" />
              <span>{title}</span>
            </span>
            <button
              type="button"
              onClick={() => setDeleteTarget(null)}
              aria-label="Tutup konfirmasi"
              className="rounded p-0.5 hover:bg-white/15"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="space-y-3 p-4 text-xs text-slate-700">
            <p>{description}</p>
            {isFinalManual && (
              <div className="rounded-sm border border-amber-300 bg-amber-50 px-3 py-2 text-amber-800">
                <strong>Perhatian:</strong> Pos ini berstatus <strong>Final (APBDes)</strong>. Menghapusnya di Laporan Manual tidak menghapus arsip snapshot Final di Laporan APBDes sampai Anda menerbitkan ulang rekap TA {deleteTarget.item.tahun}.
              </div>
            )}
          </div>
          <div className="flex justify-end gap-2 border-t border-[#e5e5e5] bg-slate-50 px-4 py-2.5">
            <button
              type="button"
              onClick={() => setDeleteTarget(null)}
              className="rounded-sm border border-[#d2d6de] bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={executeDelete}
              className="rounded-sm bg-[#dd4b39] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#c23321]"
            >
              Ya, Hapus
            </button>
          </div>
        </div>
      </div>
    );
  };

  // =========================================================
  // MODE: LAPORAN APBDES
  // =========================================================
  if (mode === 'apbdes') {
    const startEntry = filteredDocs.length === 0 ? 0 : (safeDocPage - 1) * docPageSize + 1;
    const endEntry = Math.min(safeDocPage * docPageSize, filteredDocs.length);

    const sem1Count = filteredDocs.filter((d) => d.semester === 'Semester 1').length;
    const sem2Count = filteredDocs.filter((d) => d.semester === 'Semester 2').length;
    const sentOpenDkCount = filteredDocs.filter((d) => Boolean(d.tanggalKirim)).length;

    return (
      <div className="space-y-4">
        <ModuleSummaryCards
          items={[
            {
              label: 'Total Dokumen APBDes',
              value: filteredDocs.length,
              subtitle: docYearFilter === 'all' ? 'seluruh tahun arsip' : `TA ${docYearFilter}`,
              accent: 'green',
            },
            {
              label: 'Semester 1',
              value: sem1Count,
              subtitle: docYearFilter === 'all' ? 'seluruh tahun arsip' : `TA ${docYearFilter}`,
              accent: 'blue',
              highlight: true,
            },
            {
              label: 'Semester 2',
              value: sem2Count,
              subtitle: docYearFilter === 'all' ? 'seluruh tahun arsip' : `TA ${docYearFilter}`,
              accent: 'purple',
            },
            {
              label: 'Terkirim ke OpenDK',
              value: sentOpenDkCount,
              subtitle: `${filteredDocs.length - sentOpenDkCount} belum terkirim`,
              accent: sentOpenDkCount > 0 ? 'amber' : 'slate',
            },
          ]}
        />

        {/* Locked Final Rekap Card synced strictly from Final snapshot (never overwritten by draft imports) */}
        <section className="rounded-sm border border-[#CBD5E1] border-t-[3px] border-t-[#00a65a] bg-white shadow-[0_1px_2px_rgba(0,0,0,0.05)]">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e5e7eb] bg-[#E8F1F8]/60 px-4 py-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[#00a65a]" aria-hidden="true" />
              <h3 className="text-[13px] font-bold text-[#0F172A]">
                Rekapitulasi Final APBDes — TA {activeApbdesSnapshotYear}
              </h3>
              {currentFinalSnapshot ? (
                <span className="inline-flex items-center gap-1 rounded-sm border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                  <Lock className="h-3 w-3" aria-hidden="true" />
                  Final ({formatDisplayDate(currentFinalSnapshot.finalizedAt)})
                </span>
              ) : (
                <span className="rounded-sm border border-slate-200 bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                  Belum diterbitkan
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {pendingDraftCountForApbdesYear > 0 && (
                <span className="inline-flex items-center gap-1 rounded-sm border border-amber-200 bg-amber-50 px-2 py-1 text-[11px] font-medium text-amber-800">
                  <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                  {pendingDraftCountForApbdesYear} pos draf/revisi belum diterbitkan
                </span>
              )}
              {currentFinalSnapshot && (
                <button
                  type="button"
                  onClick={() => handleExportFinalSnapshotExcel(currentFinalSnapshot)}
                  className="inline-flex items-center gap-1.5 rounded-sm bg-[#00a65a] px-2.5 py-1 text-[11.5px] font-semibold text-white hover:bg-[#008d4c]"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Unduh Rekap Excel</span>
                </button>
              )}
            </div>
          </div>

          {currentFinalSnapshot ? (
            <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4 text-xs">
              <div className="rounded-sm border border-emerald-200 bg-emerald-50/60 p-3">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-emerald-700">
                  4.x Pendapatan
                </p>
                <p className="mt-1 font-mono text-base font-bold text-slate-900">
                  {formatCompactRp(currentFinalSnapshot.totals.pendapatanRealisasi)}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-600">
                  Pagu: {formatRp(currentFinalSnapshot.totals.pendapatanAnggaran)} ·{' '}
                  <strong>
                    {formatSafePercent(
                      currentFinalSnapshot.totals.pendapatanRealisasi,
                      currentFinalSnapshot.totals.pendapatanAnggaran
                    )}
                  </strong>
                </p>
              </div>
              <div className="rounded-sm border border-sky-200 bg-sky-50/60 p-3">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-sky-700">
                  5.x Belanja
                </p>
                <p className="mt-1 font-mono text-base font-bold text-slate-900">
                  {formatCompactRp(currentFinalSnapshot.totals.belanjaRealisasi)}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-600">
                  Pagu: {formatRp(currentFinalSnapshot.totals.belanjaAnggaran)} ·{' '}
                  <strong>
                    {formatSafePercent(
                      currentFinalSnapshot.totals.belanjaRealisasi,
                      currentFinalSnapshot.totals.belanjaAnggaran
                    )}
                  </strong>
                </p>
              </div>
              <div className="rounded-sm border border-violet-200 bg-violet-50/60 p-3">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-violet-700">
                  6.x Pembiayaan Bersih
                </p>
                <p className="mt-1 font-mono text-base font-bold text-slate-900">
                  {formatCompactRp(currentFinalSnapshot.totals.pembiayaanBersihRealisasi)}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-600">
                  Penerimaan − Pengeluaran (Pagu:{' '}
                  {formatRp(currentFinalSnapshot.totals.pembiayaanBersihAnggaran)})
                </p>
              </div>
              <div className="rounded-sm border border-slate-200 bg-slate-50 p-3">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-600">
                  Surplus / (Defisit)
                </p>
                <p
                  className={`mt-1 font-mono text-base font-bold ${
                    currentFinalSnapshot.totals.surplusRealisasi >= 0
                      ? 'text-emerald-700'
                      : 'text-red-700'
                  }`}
                >
                  {formatRp(currentFinalSnapshot.totals.surplusRealisasi)}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-600">
                  SiLPA Realisasi: {formatRp(currentFinalSnapshot.totals.silpaRealisasi)}
                </p>
              </div>
            </div>
          ) : (
            <div className="px-4 py-4 text-xs text-slate-600">
              Belum ada rekap Final yang diterbitkan untuk Tahun Anggaran{' '}
              <strong>{activeApbdesSnapshotYear}</strong>. Buka menu{' '}
              <strong>Keuangan &gt; Laporan Manual</strong> lalu klik{' '}
              <strong>Terbitkan ke APBDes</strong> setelah data siap.
            </div>
          )}
        </section>

        <section className="rounded-sm border border-[#d2d6de] border-t-[3px] border-t-[#00c0ef] bg-white shadow-[0_1px_1px_rgba(0,0,0,0.06)]">
          {/* Action Toolbar */}
          <div className="flex flex-wrap items-center gap-1.5 border-b border-[#f0f0f0] px-4 py-3">
            <button
              type="button"
              onClick={openAddDoc}
              className="inline-flex items-center gap-1.5 rounded-sm bg-[#00a65a] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#008d4c]"
            >
              <Plus className="h-3.5 w-3.5 stroke-[2.5]" aria-hidden="true" />
              <span>Tambah</span>
            </button>
            <button
              type="button"
              disabled={selectedDocIds.length === 0}
              onClick={() => setDeleteTarget({ kind: 'doc_bulk', ids: [...selectedDocIds] })}
              className="inline-flex items-center gap-1.5 rounded-sm bg-[#dd4b39] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#c23321] disabled:cursor-not-allowed disabled:opacity-65"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Hapus</span>
            </button>
            <button
              type="button"
              disabled={selectedDocIds.length === 0}
              onClick={sendSelectedDocsToOpenDk}
              className="inline-flex items-center gap-1.5 rounded-sm bg-[#5b9bd5] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#4285c4] disabled:cursor-not-allowed disabled:opacity-70"
            >
              <Send className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Kirim Ke OpenDK</span>
            </button>
          </div>

          {/* Filter Row */}
          <div className="flex flex-wrap items-center gap-2 border-b border-[#f0f0f0] px-4 py-3">
            <select
              value={docYearFilter}
              onChange={(e) => setDocYearFilter(e.target.value)}
              aria-label="Pilih Tahun Anggaran"
              className="min-w-[200px] rounded-sm border border-[#d2d6de] bg-white px-3 py-1.5 text-xs text-slate-700 outline-none focus:border-[#3c8dbc]"
            >
              {availableDocYears.map((y) => (
                <option key={y} value={String(y)}>
                  TA {y} {y === ACTIVE_YEAR ? '(Tahun Aktif)' : ''}
                </option>
              ))}
              <option value="all">Semua Tahun (Arsip Dokumen)</option>
            </select>
            {docYearFilter === 'all' && (
              <span className="text-[11px] text-slate-500">
                Kartu rekap final tetap dikunci ke TA {ACTIVE_YEAR} agar tidak mencampur lintas tahun.
              </span>
            )}
          </div>

          {/* Controls + Table */}
          <div className="p-4">
            <div className="mb-3 flex flex-col gap-2 text-xs text-slate-700 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-1.5">
                <span>Tampilkan</span>
                <select
                  value={docPageSize}
                  onChange={(e) => setDocPageSize(Number(e.target.value))}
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
                <label htmlFor="apbdes-search">Cari:</label>
                <input
                  id="apbdes-search"
                  type="text"
                  value={docSearch}
                  onChange={(e) => setDocSearch(e.target.value)}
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
                        checked={allVisibleDocsSelected}
                        onChange={toggleSelectAllDocs}
                        aria-label="Pilih semua baris"
                        className="h-3.5 w-3.5 accent-[#3c8dbc]"
                      />
                    </th>
                    <th className="w-11 border border-[#c5cbd2] px-2 py-2.5 text-center font-bold">
                      NO
                    </th>
                    <th className="w-32 border border-[#c5cbd2] px-2.5 py-2.5 text-center font-bold">
                      AKSI
                    </th>
                    <th className="border border-[#c5cbd2] px-3 py-2.5 text-left">
                      <SortHeader
                        label="JUDUL"
                        active={docSortKey === 'judul'}
                        dir={docSortDir}
                        onClick={() => toggleDocSort('judul')}
                      />
                    </th>
                    <th className="w-32 border border-[#c5cbd2] px-3 py-2.5 text-center">
                      <SortHeader
                        label="SEMESTER"
                        active={docSortKey === 'semester'}
                        dir={docSortDir}
                        onClick={() => toggleDocSort('semester')}
                        align="center"
                      />
                    </th>
                    <th className="w-24 border border-[#c5cbd2] px-3 py-2.5 text-center">
                      <SortHeader
                        label="TAHUN"
                        active={docSortKey === 'tahun'}
                        dir={docSortDir}
                        onClick={() => toggleDocSort('tahun')}
                        align="center"
                      />
                    </th>
                    <th className="w-36 border border-[#c5cbd2] px-3 py-2.5 text-center">
                      <SortHeader
                        label="TANGGAL UPLOAD"
                        active={docSortKey === 'tanggalUpload'}
                        dir={docSortDir}
                        onClick={() => toggleDocSort('tanggalUpload')}
                        align="center"
                      />
                    </th>
                    <th className="w-36 border border-[#c5cbd2] px-3 py-2.5 text-center">
                      <SortHeader
                        label="TANGGAL KIRIM"
                        active={docSortKey === 'tanggalKirim'}
                        dir={docSortDir}
                        onClick={() => toggleDocSort('tanggalKirim')}
                        align="center"
                      />
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedDocs.length === 0 ? (
                    <tr>
                      <td
                        colSpan={8}
                        className="border border-[#e5e5e5] py-5 text-center text-xs text-slate-600"
                      >
                        Tidak ada data yang tersedia pada tabel ini
                      </td>
                    </tr>
                  ) : (
                    paginatedDocs.map((doc, idx) => {
                      const checked = selectedDocIds.includes(doc.id);
                      const rowNum = (safeDocPage - 1) * docPageSize + idx + 1;
                      return (
                        <tr
                          key={doc.id}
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
                              onChange={() => toggleSelectDoc(doc.id)}
                              aria-label={`Pilih ${doc.judul}`}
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
                                onClick={() => openEditDoc(doc)}
                                title="Ubah"
                                className="inline-flex h-6 w-6 items-center justify-center rounded-sm bg-[#f39c12] text-white hover:bg-[#d68910]"
                              >
                                <Pencil className="h-3 w-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => downloadDocFile(doc)}
                                title={doc.namaFile ? `Unduh ${doc.namaFile}` : 'Belum ada lampiran'}
                                className={`inline-flex h-6 w-6 items-center justify-center rounded-sm text-white ${
                                  doc.fileDataUrl
                                    ? 'bg-[#0073b7] hover:bg-[#005b92]'
                                    : 'bg-slate-300 text-slate-500 cursor-not-allowed'
                                }`}
                              >
                                <Download className="h-3 w-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => sendSingleDocToOpenDk(doc)}
                                title="Kirim ke OpenDK"
                                className="inline-flex h-6 w-6 items-center justify-center rounded-sm bg-[#00c0ef] text-white hover:bg-[#00a7d0]"
                              >
                                <Send className="h-3 w-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteTarget({ kind: 'doc', doc })}
                                title="Hapus"
                                className="inline-flex h-6 w-6 items-center justify-center rounded-sm bg-[#dd4b39] text-white hover:bg-[#c23321]"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            </div>
                          </td>
                          <td className="border border-[#e5e5e5] px-3 py-2 text-slate-800">
                            <div className="font-medium">{doc.judul}</div>
                            {doc.namaFile && (
                              <div className="mt-0.5 text-[11px] text-slate-500">
                                Lampiran: {doc.namaFile}
                              </div>
                            )}
                          </td>
                          <td className="border border-[#e5e5e5] px-3 py-2 text-center text-slate-700">
                            {doc.semester}
                          </td>
                          <td className="border border-[#e5e5e5] px-3 py-2 text-center font-mono text-slate-700">
                            {doc.tahun}
                          </td>
                          <td className="border border-[#e5e5e5] px-3 py-2 text-center font-mono text-slate-700 whitespace-nowrap">
                            {formatDisplayDate(doc.tanggalUpload || doc.tanggalTerbit)}
                          </td>
                          <td className="border border-[#e5e5e5] px-3 py-2 text-center font-mono whitespace-nowrap">
                            {doc.tanggalKirim ? (
                              <span className="text-emerald-700 font-semibold">
                                {formatDisplayDate(doc.tanggalKirim)}
                              </span>
                            ) : (
                              <span className="text-slate-400">Belum dikirim</span>
                            )}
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
                Menampilkan {startEntry} sampai {endEntry} dari {filteredDocs.length} entri
              </div>
              <div className="inline-flex items-center">
                <button
                  type="button"
                  disabled={safeDocPage <= 1}
                  onClick={() => setDocPage((p) => Math.max(1, p - 1))}
                  className="rounded-l-sm border border-[#d2d6de] bg-white px-2.5 py-1 text-xs hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Sebelumnya
                </button>
                <span className="border-y border-[#3c8dbc] bg-[#3c8dbc] px-2.5 py-1 text-xs font-semibold text-white">
                  {safeDocPage}
                </span>
                <button
                  type="button"
                  disabled={safeDocPage >= docTotalPages}
                  onClick={() => setDocPage((p) => Math.min(docTotalPages, p + 1))}
                  className="rounded-r-sm border border-[#d2d6de] bg-white px-2.5 py-1 text-xs hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Selanjutnya
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Modal Tambah / Ubah Laporan APBDes */}
        {docModalOpen && (
          <div
            className="fixed inset-0 z-[300] flex items-center justify-center bg-slate-900/50 p-4"
            onClick={() => setDocModalOpen(false)}
          >
            <form
              onSubmit={submitDoc}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md overflow-hidden rounded-sm border border-[#d2d6de] bg-white shadow-xl"
            >
              <div className="flex items-center justify-between bg-[#3c8dbc] px-4 py-2.5 text-white">
                <span className="text-sm font-bold">
                  {editingDoc ? 'Ubah Laporan APBDes' : 'Tambah Laporan APBDes'}
                </span>
                <button
                  type="button"
                  onClick={() => setDocModalOpen(false)}
                  aria-label="Tutup modal"
                  className="rounded p-0.5 hover:bg-white/15"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="space-y-3 p-4 text-xs">
                <div>
                  <label className="mb-1 block font-bold text-slate-700">Judul *</label>
                  <input
                    type="text"
                    required
                    value={docForm.judul}
                    onChange={(e) => setDocForm((p) => ({ ...p, judul: e.target.value }))}
                    placeholder={`Contoh: Laporan Realisasi APBDes Semester I ${ACTIVE_YEAR}`}
                    className="w-full rounded-sm border border-[#d2d6de] px-2.5 py-1.5 outline-none focus:border-[#3c8dbc]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block font-bold text-slate-700">Semester</label>
                    <select
                      value={docForm.semester}
                      onChange={(e) =>
                        setDocForm((p) => ({
                          ...p,
                          semester: e.target.value as ApbdesDocumentItem['semester'],
                        }))
                      }
                      className="w-full rounded-sm border border-[#d2d6de] bg-white px-2.5 py-1.5 outline-none focus:border-[#3c8dbc]"
                    >
                      <option value="Semester 1">Semester 1</option>
                      <option value="Semester 2">Semester 2</option>
                      <option value="Tahunan">Tahunan</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block font-bold text-slate-700">Tahun</label>
                    <input
                      type="number"
                      min="2000"
                      max="2100"
                      required
                      value={docForm.tahun}
                      onChange={(e) =>
                        setDocForm((p) => ({ ...p, tahun: Number(e.target.value) || ACTIVE_YEAR }))
                      }
                      className="w-full rounded-sm border border-[#d2d6de] px-2.5 py-1.5 font-mono outline-none focus:border-[#3c8dbc]"
                    />
                  </div>
                </div>
                <div>
                  <label className="mb-1 block font-bold text-slate-700">Tanggal Upload</label>
                  <input
                    type="date"
                    value={docForm.tanggalUpload}
                    onChange={(e) =>
                      setDocForm((p) => ({ ...p, tanggalUpload: e.target.value }))
                    }
                    className="w-full rounded-sm border border-[#d2d6de] px-2.5 py-1.5 font-mono outline-none focus:border-[#3c8dbc]"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-bold text-slate-700">
                    File Laporan (opsional, PDF/Excel, maks. 3 MB)
                  </label>
                  <input
                    ref={docFileInputRef}
                    type="file"
                    accept=".pdf,.xlsx,.xls,.doc,.docx"
                    onChange={handleDocFileChange}
                    className="w-full rounded-sm border border-[#d2d6de] bg-slate-50 px-2 py-1.5 text-[11px]"
                  />
                  {docForm.namaFile && (
                    <p className="mt-1 text-[11px] text-emerald-700">
                      Berkas dipilih: {docForm.namaFile}
                    </p>
                  )}
                </div>
              </div>
              <div className="flex justify-end gap-2 border-t border-[#e5e5e5] bg-slate-50 px-4 py-2.5">
                <button
                  type="button"
                  onClick={() => setDocModalOpen(false)}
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

        {renderDeleteModal()}
      </div>
    );
  }

  // =========================================================
  // MODE: LAPORAN MANUAL
  // =========================================================
  const pendapatanPctStr = formatSafePercent(
    yearSummaryTotals.pendapatanRealisasi,
    yearSummaryTotals.pendapatanAnggaran
  );
  const belanjaPctStr = formatSafePercent(
    yearSummaryTotals.belanjaRealisasi,
    yearSummaryTotals.belanjaAnggaran
  );
  const filteredPctStr = formatSafePercent(filteredTotals.realisasi, filteredTotals.anggaran);

  return (
    <div className="space-y-4">
      <ModuleSummaryCards
        items={[
          {
            label: `4.x Pendapatan (TA ${manualYear})`,
            value: formatCompactRp(yearSummaryTotals.pendapatanRealisasi),
            subtitle: hasActiveManualFilter
              ? `Pagu ${formatCompactRp(yearSummaryTotals.pendapatanAnggaran)} (${pendapatanPctStr}) · Tabel: ${formatCompactRp(filteredSummaryTotals.pendapatanRealisasi)}`
              : `Pagu ${formatCompactRp(yearSummaryTotals.pendapatanAnggaran)} · ${pendapatanPctStr}`,
            accent: 'green',
          },
          {
            label: `5.x Belanja (TA ${manualYear})`,
            value: formatCompactRp(yearSummaryTotals.belanjaRealisasi),
            subtitle: hasActiveManualFilter
              ? `Pagu ${formatCompactRp(yearSummaryTotals.belanjaAnggaran)} (${belanjaPctStr}) · Tabel: ${formatCompactRp(filteredSummaryTotals.belanjaRealisasi)}`
              : `Pagu ${formatCompactRp(yearSummaryTotals.belanjaAnggaran)} · ${belanjaPctStr}`,
            accent: 'blue',
            highlight: true,
          },
          {
            label: `6.x Pembiayaan Bersih (${manualYear})`,
            value: formatCompactRp(yearSummaryTotals.pembiayaanBersihRealisasi),
            subtitle: hasActiveManualFilter
              ? `6.1 − 6.2 · Tabel: ${formatCompactRp(filteredSummaryTotals.pembiayaanBersihRealisasi)}`
              : `Pagu ${formatCompactRp(yearSummaryTotals.pembiayaanBersihAnggaran)} (6.1 − 6.2)`,
            accent: 'purple',
          },
          {
            label: `Surplus / (Defisit) ${manualYear}`,
            value: formatCompactRp(yearSummaryTotals.surplusRealisasi),
            subtitle: hasActiveManualFilter
              ? `Tabel: ${formatCompactRp(filteredSummaryTotals.surplusRealisasi)} · ${yearFinalCount} Final / ${yearDraftCount} Draf`
              : `${yearFinalCount} Final · ${yearDraftCount} Draf`,
            accent: yearDraftCount > 0 ? 'amber' : 'green',
          },
        ]}
      />

      <section className="rounded-sm border border-[#d2d6de] border-t-[3px] border-t-[#00c0ef] bg-white shadow-[0_1px_1px_rgba(0,0,0,0.06)]">
        {/* Action Toolbar — clearly separated Template Rekening vs Input Anggaran TA */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#f0f0f0] px-4 py-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={openAddManualModal}
              title={`Input satu pos anggaran baru lengkap dengan nilai anggaran & realisasi untuk TA ${manualYear}`}
              className="inline-flex items-center gap-1.5 rounded-sm bg-[#00a65a] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#008d4c]"
            >
              <Plus className="h-3.5 w-3.5 stroke-[2.5]" aria-hidden="true" />
              <span>Input Anggaran TA</span>
            </button>
            <button
              type="button"
              onClick={openTemplateRekeningModal}
              title="Kelola daftar master Template Rekening (hanya kode & uraian, tanpa nominal) dan terapkan ke tahun anggaran"
              className="inline-flex items-center gap-1.5 rounded-sm border border-[#0077B6] bg-[#E8F1F8] px-3 py-1.5 text-xs font-semibold text-[#0077B6] transition hover:bg-[#d8e8f5]"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Template Rekening ({templates.length})</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setImportError('');
                setImportRawRows([]);
                setImportFileName('');
                setImportDuplicatePolicy('skip');
                setImportYear(manualYear);
                if (importInputRef.current) importInputRef.current.value = '';
                setImportModalOpen(true);
              }}
              title="Impor file Excel/CSV anggaran (selalu masuk sebagai Draf, tidak menimpa data Final APBDes)"
              className="inline-flex items-center gap-1.5 rounded-sm bg-[#0073b7] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#005b92]"
            >
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Impor</span>
            </button>
            <button
              type="button"
              disabled={filteredManual.length === 0}
              onClick={handleExportManualExcel}
              title="Unduh tabel Laporan Keuangan Manual dalam format Excel (.xlsx)"
              className="inline-flex items-center gap-1.5 rounded-sm border border-[#00a65a] bg-white px-3 py-1.5 text-xs font-semibold text-[#00a65a] transition hover:bg-emerald-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Unduh Excel</span>
            </button>
          </div>
          <button
            type="button"
            disabled={yearScopedManualAll.length === 0}
            onClick={() => {
              setPublishConfirmedDrafts(false);
              setPublishModalOpen(true);
            }}
            title={
              yearDraftCount > 0
                ? `Terdapat ${yearDraftCount} pos Draf yang perlu dikonfirmasi sebelum dikunci ke Laporan APBDes`
                : `Kunci seluruh pos TA ${manualYear} dan sinkronkan ke Laporan APBDes`
            }
            className="inline-flex items-center gap-1.5 rounded-sm bg-[#001f3f] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#00152b] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              Terbitkan ke APBDes (TA {manualYear})
              {yearDraftCount > 0 ? ` · ${yearDraftCount} Draf` : ''}
            </span>
          </button>
        </div>

        {/* Status Legend Banner (explains Draf vs Final clearly) */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e5e7eb] bg-[#E8F1F8]/60 px-4 py-2 text-[11.5px] text-slate-700">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span>
              Terkunci <strong>TA {manualYear}</strong> (tanpa campur lintas tahun).
            </span>
            <span className="inline-flex items-center gap-1 text-amber-800">
              <LockOpen className="h-3 w-3 shrink-0" aria-hidden="true" />
              <strong>Draf ({yearDraftCount}):</strong> belum masuk APBDes, aman diedit/impor ulang.
            </span>
            <span className="inline-flex items-center gap-1 text-emerald-700">
              <Lock className="h-3 w-3 shrink-0" aria-hidden="true" />
              <strong>Final ({yearFinalCount}):</strong> terkunci &amp; tampil di APBDes (dilindungi dari impor).
            </span>
          </div>
        </div>

        {/* Active Filter Difference Banner */}
        {hasActiveManualFilter && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-200 bg-amber-50 px-4 py-2 text-[11.5px] text-amber-900">
            <div className="space-y-0.5">
              <p className="inline-flex items-center gap-1.5 font-semibold">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600" aria-hidden="true" />
                <span>Filter aktif: {activeFilterSummaryLabel}</span>
              </p>
              <p className="text-[11px] text-amber-800">
                Kartu ringkasan atas menampilkan keseluruhan TA {manualYear}, sedangkan tabel di bawah menampilkan sebagian data ({filteredManual.length} dari {yearScopedManualAll.length} rekening). Selisih realisasi terhadap TA {manualYear}: Pendapatan{' '}
                <strong className="font-mono">{formatRp(filterDiffTotals.pendapatanRealisasi)}</strong> · Belanja{' '}
                <strong className="font-mono">{formatRp(filterDiffTotals.belanjaRealisasi)}</strong> · Pembiayaan Bersih{' '}
                <strong className="font-mono">{formatRp(filterDiffTotals.pembiayaanBersihRealisasi)}</strong> · Surplus/(Defisit){' '}
                <strong className="font-mono">{formatRp(filterDiffTotals.surplusRealisasi)}</strong>.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setManualJenisFilter('');
                setManualStatusFilter('');
                setManualSearch('');
              }}
              className="shrink-0 rounded-sm border border-amber-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-amber-900 hover:bg-amber-100"
            >
              Tampilkan Semua TA {manualYear}
            </button>
          </div>
        )}

        {/* Filter Row */}
        <div className="flex flex-wrap items-center gap-2 border-b border-[#f0f0f0] px-4 py-3">
          <select
            value={String(manualYear)}
            onChange={(e) => setManualYear(Number(e.target.value) || ACTIVE_YEAR)}
            aria-label="Pilih Tahun Anggaran"
            className="min-w-[200px] rounded-sm border border-[#d2d6de] bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 outline-none focus:border-[#3c8dbc]"
          >
            {availableManualYears.map((y) => (
              <option key={y} value={String(y)}>
                TA {y} {y === ACTIVE_YEAR ? '(Tahun Aktif)' : ''}
              </option>
            ))}
          </select>
          <select
            value={manualJenisFilter}
            onChange={(e) => setManualJenisFilter(e.target.value)}
            aria-label="Pilih Kelompok Rekening"
            className="min-w-[200px] rounded-sm border border-[#d2d6de] bg-white px-3 py-1.5 text-xs text-slate-700 outline-none focus:border-[#3c8dbc]"
          >
            <option value="">Semua Kelompok (4.x, 5.x, 6.x)</option>
            <option value="Pendapatan">4.x — Pendapatan</option>
            <option value="Belanja">5.x — Belanja</option>
            <option value="Pembiayaan">6.x — Pembiayaan</option>
          </select>
          <select
            value={manualStatusFilter}
            onChange={(e) => setManualStatusFilter(e.target.value as '' | KeuanganStatus)}
            aria-label="Filter Status Data"
            className="min-w-[170px] rounded-sm border border-[#d2d6de] bg-white px-3 py-1.5 text-xs text-slate-700 outline-none focus:border-[#3c8dbc]"
          >
            <option value="">Semua Status</option>
            <option value="draft">Draf / Manual</option>
            <option value="final">Final (APBDes)</option>
          </select>
        </div>

        {/* Search + Grouped Table */}
        <div className="p-4">
          <div className="mb-3 flex justify-end text-xs text-slate-700">
            <div className="flex items-center gap-2">
              <label htmlFor="manual-search">Cari:</label>
              <input
                id="manual-search"
                type="text"
                value={manualSearch}
                onChange={(e) => setManualSearch(e.target.value)}
                placeholder="kode atau uraian"
                className="w-52 rounded-sm border border-[#d2d6de] bg-white px-2.5 py-1 text-xs text-slate-800 outline-none focus:border-[#3c8dbc]"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse border border-[#dcdcdc] text-xs">
              <thead className="bg-[#cfd4da] text-[#333333]">
                <tr>
                  <th className="w-10 border border-[#c5cbd2] px-2 py-2.5 text-center font-bold">
                    NO
                  </th>
                  <th className="w-[215px] border border-[#c5cbd2] px-2 py-2.5 text-center font-bold">
                    AKSI
                  </th>
                  <th className="w-32 border border-[#c5cbd2] px-3 py-2.5 text-left">
                    <SortHeader
                      label="KODE REKENING"
                      active={manualSortKey === 'kode'}
                      dir={manualSortDir}
                      onClick={() => toggleManualSort('kode')}
                    />
                  </th>
                  <th className="border border-[#c5cbd2] px-3 py-2.5 text-left">
                    <SortHeader
                      label="URAIAN"
                      active={manualSortKey === 'uraian'}
                      dir={manualSortDir}
                      onClick={() => toggleManualSort('uraian')}
                    />
                  </th>
                  <th className="w-44 border border-[#c5cbd2] px-3 py-2.5 text-right">
                    <SortHeader
                      label="ANGGARAN"
                      active={manualSortKey === 'anggaran'}
                      dir={manualSortDir}
                      onClick={() => toggleManualSort('anggaran')}
                      align="right"
                    />
                  </th>
                  <th className="w-44 border border-[#c5cbd2] px-3 py-2.5 text-right">
                    <SortHeader
                      label="REALISASI"
                      active={manualSortKey === 'realisasi'}
                      dir={manualSortDir}
                      onClick={() => toggleManualSort('realisasi')}
                      align="right"
                    />
                  </th>
                  <th className="w-24 border border-[#c5cbd2] px-2.5 py-2.5 text-right font-bold">
                    % REAL
                  </th>
                  <th className="w-28 border border-[#c5cbd2] px-2.5 py-2.5 text-center font-bold">
                    STATUS
                  </th>
                </tr>
              </thead>
              <tbody>
                {groupedManual.length === 0 ? (
                  <tr>
                    <td
                      colSpan={8}
                      className="border border-[#e5e5e5] py-6 text-center text-xs text-slate-600"
                    >
                      Tidak ada data rekening untuk TA {manualYear} pada filter yang dipilih.
                    </td>
                  </tr>
                ) : (
                  groupedManual.map((grp) => {
                    const grpPctVal = safePercentValue(grp.subtotalRealisasi, grp.subtotalAnggaran);
                    const grpPctLabel = formatSafePercent(grp.subtotalRealisasi, grp.subtotalAnggaran);
                    return (
                      <Fragment key={`grp-${grp.jenis}`}>
                        {/* Group header row */}
                        <tr className="bg-[#E8F1F8] text-[#0F172A]">
                          <td
                            colSpan={8}
                            className="border border-[#CBD5E1] px-3 py-2 font-bold"
                          >
                            <span className="inline-flex items-center gap-2">
                              <span>{grp.title}</span>
                              <span
                                className={`rounded-sm border px-1.5 py-0.5 text-[10.5px] font-semibold ${grp.badgeClass}`}
                              >
                                {grp.rows.length} rekening
                              </span>
                            </span>
                          </td>
                        </tr>

                        {/* Account rows */}
                        {grp.rows.map((row, idx) => {
                          const pctVal = safePercentValue(row.realisasi, row.anggaran);
                          const pctLabel = formatSafePercent(row.realisasi, row.anggaran);
                          const isFinal = row.status === 'final';
                          return (
                            <tr
                              key={row.id}
                              className={
                                idx % 2 === 1
                                  ? 'bg-[#f9f9f9] hover:bg-[#f1f6fa]'
                                  : 'bg-white hover:bg-[#f1f6fa]'
                              }
                            >
                              <td className="border border-[#e5e5e5] px-2 py-2 text-center font-mono text-slate-700">
                                {idx + 1}
                              </td>
                              <td className="border border-[#e5e5e5] px-2 py-2 whitespace-nowrap">
                                <div className="flex items-center justify-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => openEditManual(row)}
                                    title={
                                      isFinal
                                        ? 'Ubah pos Final — menyimpan perubahan akan mengembalikannya ke status Draf'
                                        : 'Ubah rincian anggaran & realisasi pos Draf ini'
                                    }
                                    aria-label={`Edit ${row.kode}`}
                                    className="inline-flex items-center gap-1 rounded-sm bg-[#f39c12] px-1.5 py-1 text-[10.5px] font-semibold text-white hover:bg-[#d68910]"
                                  >
                                    <Pencil className="h-3 w-3" aria-hidden="true" />
                                    <span>Edit</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => toggleItemStatus(row)}
                                    title={
                                      isFinal
                                        ? 'Buka kunci pos ini ke status Draf agar dapat diedit atau ditimpa saat impor'
                                        : 'Kunci pos ini sebagai Final dan sinkronkan ke Laporan APBDes'
                                    }
                                    aria-label={isFinal ? `Buka Draf ${row.kode}` : `Finalkan ${row.kode}`}
                                    className={`inline-flex items-center gap-1 rounded-sm px-1.5 py-1 text-[10.5px] font-semibold text-white ${
                                      isFinal
                                        ? 'bg-[#00a65a] hover:bg-[#008d4c]'
                                        : 'bg-[#475569] hover:bg-[#334155]'
                                    }`}
                                  >
                                    {isFinal ? (
                                      <>
                                        <LockOpen className="h-3 w-3" aria-hidden="true" />
                                        <span>Buka</span>
                                      </>
                                    ) : (
                                      <>
                                        <Lock className="h-3 w-3" aria-hidden="true" />
                                        <span>Finalkan</span>
                                      </>
                                    )}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setDeleteTarget({ kind: 'manual', item: row })}
                                    title={
                                      isFinal
                                        ? 'Hapus pos Final (arsip APBDes tetap tersimpan hingga diterbitkan ulang)'
                                        : 'Hapus pos Draf ini secara permanen'
                                    }
                                    aria-label={`Hapus ${row.kode}`}
                                    className="inline-flex items-center gap-1 rounded-sm bg-[#dd4b39] px-1.5 py-1 text-[10.5px] font-semibold text-white hover:bg-[#c23321]"
                                  >
                                    <Trash2 className="h-3 w-3" aria-hidden="true" />
                                    <span>Hapus</span>
                                  </button>
                                </div>
                              </td>
                              <td className="border border-[#e5e5e5] px-3 py-2 font-mono font-semibold text-slate-800 whitespace-nowrap">
                                {row.kode}
                              </td>
                              <td className="border border-[#e5e5e5] px-3 py-2 text-slate-800">
                                {row.uraian}
                              </td>
                              <td className="border border-[#e5e5e5] px-3 py-2 text-right font-mono text-slate-800 whitespace-nowrap">
                                {formatRp(row.anggaran)}
                              </td>
                              <td className="border border-[#e5e5e5] px-3 py-2 text-right font-mono text-slate-800 whitespace-nowrap">
                                {formatRp(row.realisasi)}
                              </td>
                              <td className="border border-[#e5e5e5] px-2.5 py-2 text-right font-mono whitespace-nowrap">
                                <span
                                  className={
                                    pctVal === null
                                      ? 'text-slate-400'
                                      : pctVal > 100
                                        ? 'font-bold text-red-600'
                                        : pctVal >= 80
                                          ? 'font-semibold text-emerald-700'
                                          : 'text-slate-700'
                                  }
                                  title={
                                    pctVal === null
                                      ? 'Pagu anggaran nol — persentase tidak dihitung'
                                      : pctVal > 100
                                        ? 'Realisasi melebihi pagu anggaran'
                                        : undefined
                                  }
                                >
                                  {pctLabel}
                                </span>
                              </td>
                              <td className="border border-[#e5e5e5] px-2.5 py-2 text-center whitespace-nowrap">
                                {isFinal ? (
                                  <span className="inline-flex items-center gap-1 rounded-sm border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10.5px] font-semibold text-emerald-700">
                                    <Lock className="h-2.5 w-2.5" aria-hidden="true" />
                                    Final
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 rounded-sm border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10.5px] font-semibold text-amber-800">
                                    Draf
                                  </span>
                                )}
                              </td>
                            </tr>
                          );
                        })}

                        {/* Group subtotal row (exact match to visible rows; Pembiayaan shows Net 6.1 - 6.2 to match top card) */}
                        <tr className="bg-[#f1f5f9] font-bold text-slate-900">
                          <td
                            colSpan={4}
                            className="border border-[#CBD5E1] px-3 py-2 text-right"
                          >
                            {grp.jenis === 'Pembiayaan'
                              ? `Pembiayaan Bersih 6.x (6.1 − 6.2) TA ${manualYear}`
                              : `Subtotal ${grp.prefix} ${grp.jenis} (TA ${manualYear})`}
                          </td>
                          <td className="border border-[#CBD5E1] px-3 py-2 text-right font-mono whitespace-nowrap">
                            {formatRp(
                              grp.jenis === 'Pembiayaan'
                                ? filteredSummaryTotals.pembiayaanBersihAnggaran
                                : grp.subtotalAnggaran
                            )}
                          </td>
                          <td className="border border-[#CBD5E1] px-3 py-2 text-right font-mono whitespace-nowrap">
                            {formatRp(
                              grp.jenis === 'Pembiayaan'
                                ? filteredSummaryTotals.pembiayaanBersihRealisasi
                                : grp.subtotalRealisasi
                            )}
                          </td>
                          <td
                            className={`border border-[#CBD5E1] px-2.5 py-2 text-right font-mono whitespace-nowrap ${
                              grp.jenis === 'Pembiayaan'
                                ? 'text-slate-500'
                                : grpPctVal === null
                                  ? 'text-slate-400'
                                  : grpPctVal > 100
                                    ? 'text-red-700'
                                    : 'text-[#0077B6]'
                            }`}
                          >
                            {grp.jenis === 'Pembiayaan' ? '-' : grpPctLabel}
                          </td>
                          <td className="border border-[#CBD5E1] px-2.5 py-2" />
                        </tr>
                      </Fragment>
                    );
                  })
                )}
              </tbody>

              {filteredManual.length > 0 && (
                <tfoot>
                  {manualJenisFilter ? (
                    <tr className="bg-[#e2e8f0] font-bold text-slate-950">
                      <td colSpan={4} className="border border-[#94a3b8] px-3 py-2.5 text-right">
                        {manualJenisFilter === 'Pembiayaan'
                          ? `Total Pembiayaan Bersih (6.1 − 6.2) — TA ${manualYear}`
                          : `Total ${manualJenisFilter} — TA ${manualYear}`}
                        {hasActiveManualFilter ? ' (terfilter)' : ''}
                      </td>
                      <td className="border border-[#94a3b8] px-3 py-2.5 text-right font-mono whitespace-nowrap">
                        {formatRp(
                          manualJenisFilter === 'Pembiayaan'
                            ? filteredSummaryTotals.pembiayaanBersihAnggaran
                            : filteredTotals.anggaran
                        )}
                      </td>
                      <td className="border border-[#94a3b8] px-3 py-2.5 text-right font-mono whitespace-nowrap">
                        {formatRp(
                          manualJenisFilter === 'Pembiayaan'
                            ? filteredSummaryTotals.pembiayaanBersihRealisasi
                            : filteredTotals.realisasi
                        )}
                      </td>
                      <td className="border border-[#94a3b8] px-2.5 py-2.5 text-right font-mono whitespace-nowrap">
                        {manualJenisFilter === 'Pembiayaan' ? '-' : filteredPctStr}
                      </td>
                      <td className="border border-[#94a3b8] px-2.5 py-2.5" />
                    </tr>
                  ) : (
                    <>
                      <tr className="bg-[#e2e8f0] font-bold text-slate-950">
                        <td colSpan={4} className="border border-[#94a3b8] px-3 py-2 text-right">
                          Surplus / (Defisit) TA {manualYear} (4.x − 5.x)
                          {hasActiveManualFilter ? ' (sesuai filter)' : ''}
                        </td>
                        <td
                          className={`border border-[#94a3b8] px-3 py-2 text-right font-mono whitespace-nowrap ${
                            filteredSummaryTotals.surplusAnggaran < 0 ? 'text-red-700' : 'text-emerald-800'
                          }`}
                        >
                          {formatRp(filteredSummaryTotals.surplusAnggaran)}
                        </td>
                        <td
                          className={`border border-[#94a3b8] px-3 py-2 text-right font-mono whitespace-nowrap ${
                            filteredSummaryTotals.surplusRealisasi < 0 ? 'text-red-700' : 'text-emerald-800'
                          }`}
                        >
                          {formatRp(filteredSummaryTotals.surplusRealisasi)}
                        </td>
                        <td className="border border-[#94a3b8] px-2.5 py-2 text-right font-mono whitespace-nowrap text-slate-600">
                          -
                        </td>
                        <td className="border border-[#94a3b8] px-2.5 py-2" />
                      </tr>
                      <tr className="bg-[#dbeafe]/70 font-bold text-slate-950">
                        <td colSpan={4} className="border border-[#94a3b8] px-3 py-2 text-right">
                          SiLPA / (SiKPA) TA {manualYear} (Surplus + Pembiayaan Bersih)
                          {hasActiveManualFilter ? ' (sesuai filter)' : ''}
                        </td>
                        <td className="border border-[#94a3b8] px-3 py-2 text-right font-mono whitespace-nowrap">
                          {formatRp(filteredSummaryTotals.silpaAnggaran)}
                        </td>
                        <td className="border border-[#94a3b8] px-3 py-2 text-right font-mono whitespace-nowrap">
                          {formatRp(filteredSummaryTotals.silpaRealisasi)}
                        </td>
                        <td className="border border-[#94a3b8] px-2.5 py-2 text-right font-mono whitespace-nowrap text-slate-600">
                          -
                        </td>
                        <td className="border border-[#94a3b8] px-2.5 py-2" />
                      </tr>
                    </>
                  )}
                </tfoot>
              )}
            </table>
          </div>
        </div>
      </section>

      {/* Modal Master Template Rekening (kode & uraian saja, terpisah dari nominal) */}
      {templateModalOpen && (
        <div
          className="fixed inset-0 z-[310] flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setTemplateModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl overflow-hidden rounded-sm border border-[#d2d6de] bg-white shadow-xl"
          >
            <div className="flex items-center justify-between bg-[#0077B6] px-4 py-2.5 text-white">
              <span className="inline-flex items-center gap-1.5 text-sm font-bold">
                <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
                <span>Master Template Rekening (Kode &amp; Uraian)</span>
              </span>
              <button
                type="button"
                onClick={() => setTemplateModalOpen(false)}
                aria-label="Tutup modal template"
                className="rounded p-0.5 hover:bg-white/15"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="max-h-[75vh] space-y-4 overflow-y-auto p-4 text-xs">
              <p className="rounded-sm border border-sky-200 bg-sky-50 px-3 py-2 text-[11.5px] text-sky-900">
                Master Template hanya menyimpan daftar <strong>kode &amp; uraian rekening</strong> (tanpa angka anggaran/realisasi). Untuk mengisi nilai rupiah, gunakan tombol <strong>Input Anggaran TA</strong> atau terapkan template ini ke Tahun Anggaran tertentu.
              </p>

              {/* Form tambah kode template baru */}
              <form
                onSubmit={handleAddTemplateRekening}
                className="space-y-2.5 rounded-sm border border-[#CBD5E1] bg-slate-50 p-3"
              >
                <p className="font-bold text-slate-800">Tambah Kode Template Baru</p>
                {templateFormError && (
                  <div className="rounded-sm border border-red-200 bg-red-50 px-2.5 py-1.5 text-[11px] text-red-700">
                    {templateFormError}
                  </div>
                )}
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-[135px_120px_1fr_auto]">
                  <select
                    value={templateForm.jenis}
                    onChange={(e) =>
                      setTemplateForm((p) => ({ ...p, jenis: e.target.value as KeuanganJenis }))
                    }
                    className="rounded-sm border border-[#d2d6de] bg-white px-2 py-1.5 outline-none focus:border-[#0077B6]"
                  >
                    <option value="Pendapatan">4.x Pendapatan</option>
                    <option value="Belanja">5.x Belanja</option>
                    <option value="Pembiayaan">6.x Pembiayaan</option>
                  </select>
                  <input
                    type="text"
                    value={templateForm.kode}
                    onChange={(e) => {
                      setTemplateFormError('');
                      setTemplateForm((p) => ({
                        ...p,
                        kode: e.target.value,
                        jenis: inferJenisFromKode(e.target.value, p.jenis),
                      }));
                    }}
                    placeholder="Kode (mis. 4.1.3)"
                    className="rounded-sm border border-[#d2d6de] bg-white px-2.5 py-1.5 font-mono outline-none focus:border-[#0077B6]"
                  />
                  <input
                    type="text"
                    value={templateForm.uraian}
                    onChange={(e) =>
                      setTemplateForm((p) => ({ ...p, uraian: e.target.value }))
                    }
                    placeholder="Uraian rekening"
                    className="rounded-sm border border-[#d2d6de] bg-white px-2.5 py-1.5 outline-none focus:border-[#0077B6]"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center justify-center gap-1 rounded-sm bg-[#0077B6] px-3 py-1.5 font-semibold text-white hover:bg-[#005f92]"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Simpan</span>
                  </button>
                </div>
              </form>

              {/* Tabel master template */}
              <div className="max-h-52 overflow-auto rounded-sm border border-[#CBD5E1]">
                <table className="w-full border-collapse text-[11.5px]">
                  <thead className="sticky top-0 bg-[#E8F1F8] text-[#0F172A]">
                    <tr>
                      <th className="w-24 border-b border-[#CBD5E1] px-2.5 py-1.5 text-left">Kode</th>
                      <th className="w-28 border-b border-[#CBD5E1] px-2.5 py-1.5 text-left">Kelompok</th>
                      <th className="border-b border-[#CBD5E1] px-2.5 py-1.5 text-left">Uraian Rekening</th>
                      <th className="w-16 border-b border-[#CBD5E1] px-2 py-1.5 text-center">Hapus</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#e5e7eb]">
                    {templates.map((t) => (
                      <tr key={t.id} className="bg-white hover:bg-slate-50">
                        <td className="px-2.5 py-1.5 font-mono font-semibold text-slate-800">{t.kode}</td>
                        <td className="px-2.5 py-1.5 text-slate-600">{t.jenis}</td>
                        <td className="px-2.5 py-1.5 text-slate-800">{t.uraian}</td>
                        <td className="px-2 py-1.5 text-center">
                          <button
                            type="button"
                            onClick={() => handleDeleteTemplateRekening(t)}
                            title={`Hapus template ${t.kode}`}
                            className="inline-flex h-6 w-6 items-center justify-center rounded-sm bg-red-50 text-red-600 hover:bg-red-100"
                          >
                            <Trash2 className="h-3 w-3" aria-hidden="true" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Terapkan template ke Tahun Anggaran tertentu */}
              <div className="rounded-sm border border-emerald-200 bg-emerald-50/70 p-3 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-bold text-emerald-900">
                      Terapkan ke Input Anggaran TA
                    </p>
                    <p className="text-[11px] text-emerald-800">
                      {templateDiff.additions.length} kode baru akan ditambahkan sebagai Draf (Rp 0) ·{' '}
                      {templateDiff.skipped.length} kode sudah ada akan dilewati.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min="2000"
                      max="2100"
                      value={templateApplyYear}
                      onChange={(e) => setTemplateApplyYear(Number(e.target.value) || ACTIVE_YEAR)}
                      aria-label="Tahun anggaran tujuan penerapan template"
                      className="w-24 rounded-sm border border-emerald-300 bg-white px-2 py-1 font-mono text-xs outline-none focus:border-emerald-600"
                    />
                    <button
                      type="button"
                      disabled={templateDiff.additions.length === 0}
                      onClick={handleApplyTemplateToYear}
                      className="rounded-sm bg-[#00a65a] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#008d4c] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      Terapkan ({templateDiff.additions.length})
                    </button>
                  </div>
                </div>
              </div>
            </div>
            <div className="flex justify-end border-t border-[#e5e5e5] bg-slate-50 px-4 py-2.5">
              <button
                type="button"
                onClick={() => setTemplateModalOpen(false)}
                className="rounded-sm border border-[#d2d6de] bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Input Anggaran TA / Ubah Pos */}
      {manualModalOpen && (
        <div
          className="fixed inset-0 z-[300] flex items-center justify-center bg-slate-900/50 p-4"
          onClick={() => setManualModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md overflow-hidden rounded-sm border border-[#d2d6de] bg-white shadow-xl"
          >
            <div className="flex items-center justify-between bg-[#3c8dbc] px-4 py-2.5 text-white">
              <span className="text-sm font-bold">
                {editingItem ? 'Ubah Pos Anggaran TA' : `Input Anggaran TA ${manualForm.tahun}`}
              </span>
              <button
                type="button"
                onClick={() => setManualModalOpen(false)}
                aria-label="Tutup modal"
                className="rounded p-0.5 hover:bg-white/15"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={submitManual}>
              <div className="space-y-3 p-4 text-xs">
                {editingItem?.status === 'final' && (
                  <div className="rounded-sm border border-amber-300 bg-amber-50 px-3 py-2 text-[11.5px] text-amber-800">
                    Pos ini berstatus <strong>Final</strong>. Menyimpan perubahan akan mengembalikannya ke status <strong>Draf</strong>; arsip Laporan APBDes tidak berubah hingga Anda menerbitkan ulang.
                  </div>
                )}
                {manualFormError && (
                  <div className="rounded-sm border border-red-200 bg-red-50 px-3 py-2 text-[11.5px] text-red-700">
                    {manualFormError}
                  </div>
                )}

                {!editingItem && templates.length > 0 && (
                  <div>
                    <label className="mb-1 block font-semibold text-slate-600">
                      Ambil dari Master Template Rekening (opsional)
                    </label>
                    <select
                      defaultValue=""
                      onChange={(e) => {
                        const selected = templates.find((t) => t.id === e.target.value);
                        if (!selected) return;
                        setManualFormError('');
                        setManualForm((p) => ({
                          ...p,
                          jenis: selected.jenis,
                          kode: selected.kode,
                          uraian: selected.uraian,
                        }));
                      }}
                      className="w-full rounded-sm border border-[#CBD5E1] bg-[#E8F1F8]/50 px-2.5 py-1.5 text-slate-700 outline-none focus:border-[#0077B6]"
                    >
                      <option value="">-- Pilih kode dari template atau ketik manual --</option>
                      {templates.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.kode} — {t.uraian} ({t.jenis})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block font-bold text-slate-700">Tahun Anggaran</label>
                    <input
                      type="number"
                      min="2000"
                      max="2100"
                      required
                      value={manualForm.tahun}
                      onChange={(e) => {
                        setManualFormError('');
                        setManualForm((p) => ({
                          ...p,
                          tahun: Number(e.target.value) || ACTIVE_YEAR,
                        }));
                      }}
                      className="w-full rounded-sm border border-[#d2d6de] px-2.5 py-1.5 font-mono outline-none focus:border-[#3c8dbc]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-bold text-slate-700">Kelompok Rekening</label>
                    <select
                      value={manualForm.jenis}
                      onChange={(e) =>
                        setManualForm((p) => ({
                          ...p,
                          jenis: e.target.value as KeuanganJenis,
                        }))
                      }
                      className="w-full rounded-sm border border-[#d2d6de] bg-white px-2.5 py-1.5 outline-none focus:border-[#3c8dbc]"
                    >
                      <option value="Pendapatan">4.x Pendapatan</option>
                      <option value="Belanja">5.x Belanja</option>
                      <option value="Pembiayaan">6.x Pembiayaan</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="mb-1 block font-bold text-slate-700">Kode Rekening *</label>
                  <input
                    type="text"
                    required
                    value={manualForm.kode}
                    onChange={(e) => {
                      setManualFormError('');
                      setManualForm((p) => ({
                        ...p,
                        kode: e.target.value,
                        jenis: inferJenisFromKode(e.target.value, p.jenis),
                      }));
                    }}
                    placeholder="Kosong — ketik kode unik (mis. 4.1.3)"
                    className="w-full rounded-sm border border-[#d2d6de] px-2.5 py-1.5 font-mono outline-none focus:border-[#3c8dbc]"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-bold text-slate-700">Uraian *</label>
                  <input
                    type="text"
                    required
                    value={manualForm.uraian}
                    onChange={(e) =>
                      setManualForm((p) => ({ ...p, uraian: e.target.value }))
                    }
                    placeholder="Ketik uraian pos anggaran"
                    className="w-full rounded-sm border border-[#d2d6de] px-2.5 py-1.5 outline-none focus:border-[#3c8dbc]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block font-bold text-slate-700">Anggaran (Rp)</label>
                    <input
                      type="number"
                      min="0"
                      value={manualForm.anggaran}
                      onChange={(e) =>
                        setManualForm((p) => ({
                          ...p,
                          anggaran: Math.max(0, Number(e.target.value) || 0),
                        }))
                      }
                      className="w-full rounded-sm border border-[#d2d6de] px-2.5 py-1.5 font-mono outline-none focus:border-[#3c8dbc]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-bold text-slate-700">Realisasi (Rp)</label>
                    <input
                      type="number"
                      min="0"
                      value={manualForm.realisasi}
                      onChange={(e) =>
                        setManualForm((p) => ({
                          ...p,
                          realisasi: Math.max(0, Number(e.target.value) || 0),
                        }))
                      }
                      className="w-full rounded-sm border border-[#d2d6de] px-2.5 py-1.5 font-mono outline-none focus:border-[#3c8dbc]"
                    />
                  </div>
                </div>
              </div>
              <div className="flex justify-end gap-2 border-t border-[#e5e5e5] bg-slate-50 px-4 py-2.5">
                <button
                  type="button"
                  onClick={() => setManualModalOpen(false)}
                  className="rounded-sm border border-[#d2d6de] bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rounded-sm bg-[#00a65a] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#008d4c]"
                >
                  Simpan sebagai Draf
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Konfirmasi Terbitkan ke Laporan APBDes */}
      {publishModalOpen && (
        <div
          className="fixed inset-0 z-[320] flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => {
            setPublishConfirmedDrafts(false);
            setPublishModalOpen(false);
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md overflow-hidden rounded-sm border border-[#d2d6de] bg-white shadow-xl"
          >
            <div className="flex items-center justify-between bg-[#001f3f] px-4 py-2.5 text-white">
              <span className="inline-flex items-center gap-1.5 text-sm font-bold">
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                <span>Terbitkan Rekap Final TA {manualYear}</span>
              </span>
              <button
                type="button"
                onClick={() => {
                  setPublishConfirmedDrafts(false);
                  setPublishModalOpen(false);
                }}
                aria-label="Tutup modal terbitkan"
                className="rounded p-0.5 hover:bg-white/15"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3 p-4 text-xs text-slate-700">
              <p>
                Seluruh <strong>{yearScopedManualAll.length} rekening</strong> pada TA{' '}
                <strong>{manualYear}</strong> akan dikunci berstatus <strong>Final</strong> dan disinkronkan sebagai snapshot resmi ke halaman <strong>Laporan APBDes</strong>.
              </p>

              {yearDraftCount > 0 && (
                <div className="space-y-2 rounded-sm border border-amber-300 bg-amber-50 p-3 text-amber-900">
                  <p className="inline-flex items-center gap-1.5 font-bold">
                    <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
                    <span>Masih ada {yearDraftCount} baris berstatus Draf!</span>
                  </p>
                  <p className="text-[11px]">
                    Baris Draf berikut akan ikut dikunci menjadi <strong>Final APBDes</strong>:
                  </p>
                  <ul className="list-disc pl-4 text-[11px] font-mono space-y-0.5">
                    {yearScopedManualAll
                      .filter((r) => r.status === 'draft')
                      .slice(0, 5)
                      .map((r) => (
                        <li key={r.id}>
                          {r.kode} — {r.uraian} ({formatRp(r.realisasi)})
                        </li>
                      ))}
                    {yearDraftCount > 5 && (
                      <li className="font-sans italic">...dan {yearDraftCount - 5} baris Draf lainnya</li>
                    )}
                  </ul>
                  <label className="flex items-start gap-2 pt-1 text-[11.5px] font-medium cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={publishConfirmedDrafts}
                      onChange={(e) => setPublishConfirmedDrafts(e.target.checked)}
                      className="mt-0.5 h-3.5 w-3.5 accent-amber-600"
                    />
                    <span>
                      Saya sudah memeriksa {yearDraftCount} baris berstatus Draf dan setuju menguncinya sebagai data Final APBDes TA {manualYear}.
                    </span>
                  </label>
                </div>
              )}

              <div className="rounded-sm border border-[#CBD5E1] bg-slate-50 p-3 space-y-1 font-mono text-[11.5px]">
                <div className="flex justify-between">
                  <span className="font-sans text-slate-600">Pendapatan Realisasi</span>
                  <span className="font-bold text-emerald-700">
                    {formatRp(yearSummaryTotals.pendapatanRealisasi)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="font-sans text-slate-600">Belanja Realisasi</span>
                  <span className="font-bold text-sky-700">
                    {formatRp(yearSummaryTotals.belanjaRealisasi)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="font-sans text-slate-600">Pembiayaan Bersih (6.1 − 6.2)</span>
                  <span className="font-bold text-violet-700">
                    {formatRp(yearSummaryTotals.pembiayaanBersihRealisasi)}
                  </span>
                </div>
                <div className="flex justify-between border-t border-slate-200 pt-1">
                  <span className="font-sans font-bold text-slate-800">Surplus / (Defisit)</span>
                  <span className="font-bold text-slate-900">
                    {formatRp(yearSummaryTotals.surplusRealisasi)}
                  </span>
                </div>
              </div>
              <p className="text-[11px] text-slate-500">
                Catatan: Setelah berstatus Final, impor ulang file tidak akan pernah menimpa pos Final ini.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#e5e5e5] bg-slate-50 px-4 py-2.5">
              <div>
                {yearDraftCount > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setPublishConfirmedDrafts(false);
                      setPublishModalOpen(false);
                      setManualStatusFilter('draft');
                    }}
                    className="rounded-sm border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100"
                  >
                    Tinjau Baris Draf
                  </button>
                )}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setPublishConfirmedDrafts(false);
                    setPublishModalOpen(false);
                  }}
                  className="rounded-sm border border-[#d2d6de] bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={yearDraftCount > 0 && !publishConfirmedDrafts}
                  onClick={handlePublishYearToApbdes}
                  className="inline-flex items-center gap-1.5 rounded-sm bg-[#00a65a] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#008d4c] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Ya, Terbitkan Final</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Impor Excel / CSV dengan Validasi Duplikasi & Pratinjau */}
      {importModalOpen && (
        <div
          className="fixed inset-0 z-[300] flex items-center justify-center bg-slate-900/50 p-4"
          onClick={() => setImportModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-3xl overflow-hidden rounded-sm border border-[#d2d6de] bg-white shadow-xl"
          >
            <div className="flex items-center justify-between bg-[#001f3f] px-4 py-2.5 text-white">
              <span className="text-sm font-bold">
                Impor Laporan Keuangan Manual (Status Draf)
              </span>
              <button
                type="button"
                onClick={() => setImportModalOpen(false)}
                aria-label="Tutup modal impor"
                className="rounded p-0.5 hover:bg-white/15"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="max-h-[75vh] space-y-3 overflow-y-auto p-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-sm border border-[#d2d6de] bg-slate-50 p-2.5">
                <span className="text-slate-600">
                  Kolom: <strong>Kode Rekening, Uraian, Anggaran, Realisasi, Jenis, Tahun</strong>. Hasil impor selalu berstatus <strong>Draf</strong> dan tidak menimpa data <strong>Final APBDes</strong>.
                </span>
                <button
                  type="button"
                  onClick={handleDownloadImportSample}
                  className="inline-flex items-center gap-1 rounded-sm bg-[#3c8dbc] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#367fa9]"
                >
                  <Download className="h-3 w-3" />
                  Unduh Contoh Excel
                </button>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-bold text-slate-700">
                    Tahun Anggaran Default
                  </label>
                  <input
                    type="number"
                    min="2000"
                    max="2100"
                    value={importYear}
                    onChange={(e) => setImportYear(Number(e.target.value) || ACTIVE_YEAR)}
                    className="w-full rounded-sm border border-[#d2d6de] px-2.5 py-1.5 font-mono outline-none focus:border-[#3c8dbc]"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-bold text-slate-700">
                    Jika (Tahun, Kode) Sudah Ada di Draf
                  </label>
                  <select
                    value={importDuplicatePolicy}
                    onChange={(e) =>
                      setImportDuplicatePolicy(e.target.value as 'skip' | 'update_draft')
                    }
                    className="w-full rounded-sm border border-[#d2d6de] bg-white px-2.5 py-1.5 outline-none focus:border-[#3c8dbc]"
                  >
                    <option value="skip">Lewati duplikat (paling aman)</option>
                    <option value="update_draft">Perbarui pos Draf (Final tetap terkunci)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block font-bold text-slate-700">
                  Pilih File (.xlsx, .xls, .csv)
                </label>
                <input
                  ref={importInputRef}
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  onChange={handleImportFileChange}
                  className="w-full rounded-sm border border-[#d2d6de] bg-white px-2 py-1.5 text-[11px]"
                />
                {importFileName && (
                  <p className="mt-1 text-[11px] text-slate-600">File: {importFileName}</p>
                )}
              </div>

              {importError && (
                <div className="rounded-sm border border-red-200 bg-red-50 px-3 py-2 text-red-700">
                  {importError}
                </div>
              )}

              {importPreviewRows.length > 0 && (
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
                    <span className="rounded-sm border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-emerald-700">
                      Baru: {importStats.baru}
                    </span>
                    <span className="rounded-sm border border-amber-200 bg-amber-50 px-2 py-0.5 text-amber-800">
                      Duplikat Draf: {importStats.dupDraf}
                    </span>
                    <span className="rounded-sm border border-sky-200 bg-sky-50 px-2 py-0.5 text-sky-700">
                      Terkunci Final: {importStats.lockedFinal}
                    </span>
                    {importStats.dupFile > 0 && (
                      <span className="rounded-sm border border-orange-200 bg-orange-50 px-2 py-0.5 text-orange-700">
                        Duplikat File: {importStats.dupFile}
                      </span>
                    )}
                    {importStats.invalid > 0 && (
                      <span className="rounded-sm border border-red-200 bg-red-50 px-2 py-0.5 text-red-700">
                        Tidak Valid: {importStats.invalid}
                      </span>
                    )}
                  </div>

                  <div className="max-h-60 overflow-auto rounded-sm border border-[#CBD5E1]">
                    <table className="w-full border-collapse text-[11px]">
                      <thead className="sticky top-0 bg-[#E8F1F8] text-[#0F172A]">
                        <tr>
                          <th className="border-b border-[#CBD5E1] px-2 py-1.5 text-left">Status</th>
                          <th className="border-b border-[#CBD5E1] px-2 py-1.5 text-center">TA</th>
                          <th className="border-b border-[#CBD5E1] px-2 py-1.5 text-left">Kode</th>
                          <th className="border-b border-[#CBD5E1] px-2 py-1.5 text-left">Uraian</th>
                          <th className="border-b border-[#CBD5E1] px-2 py-1.5 text-right">Anggaran</th>
                          <th className="border-b border-[#CBD5E1] px-2 py-1.5 text-right">Realisasi</th>
                          <th className="border-b border-[#CBD5E1] px-2 py-1.5 text-right">%</th>
                          <th className="border-b border-[#CBD5E1] px-2 py-1.5 text-left">Catatan</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#e5e7eb]">
                        {importPreviewRows.map((row) => (
                          <tr
                            key={`imp-prev-${row.rowNumber}-${row.kode}`}
                            className={
                              row.status === 'invalid' || row.status === 'duplikat_file'
                                ? 'bg-red-50/50'
                                : row.status === 'terkunci_final'
                                  ? 'bg-sky-50/40'
                                  : row.status === 'duplikat_draf'
                                    ? 'bg-amber-50/40'
                                    : 'bg-white'
                            }
                          >
                            <td className="px-2 py-1.5 whitespace-nowrap">
                              {row.status === 'baru' && (
                                <span className="font-semibold text-emerald-700">Baru</span>
                              )}
                              {row.status === 'duplikat_draf' && (
                                <span className="font-semibold text-amber-700">
                                  {importDuplicatePolicy === 'update_draft' ? 'Perbarui' : 'Lewati'}
                                </span>
                              )}
                              {row.status === 'terkunci_final' && (
                                <span className="font-semibold text-sky-700">Final</span>
                              )}
                              {row.status === 'duplikat_file' && (
                                <span className="font-semibold text-orange-700">Duplikat</span>
                              )}
                              {row.status === 'invalid' && (
                                <span className="font-semibold text-red-700">Invalid</span>
                              )}
                            </td>
                            <td className="px-2 py-1.5 text-center font-mono">{row.tahun}</td>
                            <td className="px-2 py-1.5 font-mono font-semibold">{row.kode}</td>
                            <td className="px-2 py-1.5">{row.uraian}</td>
                            <td className="px-2 py-1.5 text-right font-mono whitespace-nowrap">
                              {formatRp(row.anggaran)}
                            </td>
                            <td className="px-2 py-1.5 text-right font-mono whitespace-nowrap">
                              {formatRp(row.realisasi)}
                            </td>
                            <td className="px-2 py-1.5 text-right font-mono whitespace-nowrap">
                              {formatSafePercent(row.realisasi, row.anggaran)}
                            </td>
                            <td className="px-2 py-1.5 text-slate-600">{row.note}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
            <div className="flex items-center justify-between gap-2 border-t border-[#e5e5e5] bg-slate-50 px-4 py-2.5 text-xs">
              <span className="text-slate-600">
                {importPreviewRows.length > 0
                  ? `${importStats.willCommit} baris akan diproses sebagai Draf.`
                  : 'Unggah file untuk melihat pratinjau validasi.'}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setImportModalOpen(false)}
                  className="rounded-sm border border-[#d2d6de] bg-white px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-100"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={importStats.willCommit === 0}
                  onClick={confirmImport}
                  className="rounded-sm bg-[#001f3f] px-3 py-1.5 font-semibold text-white hover:bg-[#00152b] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Proses Impor ({importStats.willCommit})
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {renderDeleteModal()}
    </div>
  );
}
