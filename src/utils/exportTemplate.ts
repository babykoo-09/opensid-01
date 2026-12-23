import ExcelJS from 'exceljs';
import * as XLSX from 'xlsx';
import type { Official, VillageIdentity } from '../data/initialSeed';
import { formatVillageDisplayName, getTimezoneMeta, loadAppSettings } from './appSettings';

export type ExportCell = string | number | boolean | null | undefined;
/** @deprecated Use ExportCell */
export type CsvCell = ExportCell;

export interface ExportMetaInfo {
  label: string;
  value: string;
}

export interface ExcelSheetSpec {
  /** Worksheet tab name (max 31 chars, sanitized automatically). */
  sheetName: string;
  /** Optional title printed at top of the worksheet. */
  title?: string;
  /** Optional subtitle shown under title. */
  subtitle?: string;
  /** Column header labels. */
  headers: string[];
  /** Table body rows. */
  rows: ExportCell[][];
  /** Optional summary / total row appended below the table. */
  summaryRow?: ExportCell[];
}

export interface ExcelHeaderMerge {
  r1: number;
  c1: number;
  r2: number;
  c2: number;
}

export interface ExcelTemplateOptions {
  /** Base filename without extension (auto-appended with date slug and .xlsx). */
  filename: string;
  /** Main worksheet tab name (default: 'Data'). */
  sheetName?: string;
  /** Document title shown in the Excel header metadata block. */
  title: string;
  /** Optional subtitle / active filter / period description. */
  subtitle?: string;
  /** Optional village identity from PortalContext. */
  identity?: Partial<VillageIdentity>;
  /** Optional officials list to auto-resolve Sekretaris Desa signature. */
  officials?: Official[];
  /** Extra key-value metadata rows above the table header. */
  meta?: ExportMetaInfo[];
  /** Column header labels. */
  headers: string[];
  /** Optional multi-row grouped header override (replaces single `headers` row if set). */
  headerRows?: ExportCell[][];
  /** Optional merges for `headerRows` (0-indexed relative to table header start). */
  headerMerges?: ExcelHeaderMerge[];
  /** Table body rows. */
  rows: ExportCell[][];
  /** Optional summary / total row appended below the table. */
  summaryRow?: ExportCell[];
  /** Include Kop / metadata header block at top of worksheet (default: true). */
  includeHeader?: boolean;
  /** Include official signature block at bottom of worksheet (default: true when includeHeader is true). */
  includeSignature?: boolean;
  /** Optional notes box shown below table before signatures. */
  notes?: string;
  /** Optional additional worksheets appended to the same .xlsx workbook. */
  extraSheets?: ExcelSheetSpec[];
}

export interface PrintColumn {
  label: string;
  align?: 'left' | 'center' | 'right';
  width?: string;
  mono?: boolean;
}

export interface PrintHeaderCell {
  label: string;
  colSpan?: number;
  rowSpan?: number;
  align?: 'left' | 'center' | 'right';
}

export interface PrintSummaryItem {
  label: string;
  value: string | number;
}

export interface PrintTemplateOptions {
  /** Document title printed below Kop Desa. */
  title: string;
  /** Optional subtitle / active tab / period. */
  subtitle?: string;
  /** Optional village identity from PortalContext. */
  identity?: Partial<VillageIdentity>;
  /** Optional officials list to auto-resolve Sekretaris Desa signature. */
  officials?: Official[];
  /** Paper orientation (default: 'portrait'). */
  orientation?: 'portrait' | 'landscape';
  /** Extra metadata pairs shown below title. */
  meta?: ExportMetaInfo[];
  /** Optional compact KPI summary cards above the table. */
  summaryCards?: PrintSummaryItem[];
  /** Column definitions. */
  columns: PrintColumn[];
  /** Optional multi-row grouped header override (escaped safely). */
  headerRows?: PrintHeaderCell[][];
  /** Optional compact font mode for very wide official registers. */
  compact?: boolean;
  /** Table body rows (must align with columns). */
  rows: CsvCell[][];
  /** Optional bold footer/total row. */
  footerRow?: CsvCell[];
  /** Optional notes printed below the table. */
  notes?: string;
  /** Include official signature block (default: true). */
  showSignature?: boolean;
  /** Custom right-side signature title (default: 'Kepala Desa'). */
  rightSignerTitle?: string;
  /** Custom left-side signature title (default: 'Mengetahui, Sekretaris Desa'). */
  leftSignerTitle?: string;
}

function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatIndonesianPrintDate(date = new Date()): string {
  try {
    return date.toLocaleDateString('id-ID', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    });
  } catch {
    return getTodayIso();
  }
}

export function formatIndonesianPrintDateTime(date = new Date()): string {
  const app = loadAppSettings();
  const { iana, label } = getTimezoneMeta(app.timezone);
  try {
    return (
      date.toLocaleDateString('id-ID', {
        day: '2-digit',
        month: 'long',
        year: 'numeric',
        timeZone: iana,
      }) +
      ' ' +
      date
        .toLocaleTimeString('id-ID', {
          hour: '2-digit',
          minute: '2-digit',
          timeZone: iana,
        })
        .replace(/\./g, ':') +
      ` ${label}`
    );
  } catch {
    return getTodayIso();
  }
}

function slugifyFilename(input: string): string {
  return (
    input
      .toLowerCase()
      .trim()
      .replace(/\.(csv|xlsx|xls)$/i, '')
      .replace(/[^a-z0-9-_]+/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '') || 'laporan-opensid'
  );
}

function sanitizeSheetName(name: string, fallback: string): string {
  const cleaned = name
    .replace(/[\\/?*[\]:]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 31);
  return cleaned || fallback;
}

function normalizeExcelCell(value: ExportCell): string | number | boolean {
  if (value === null || value === undefined) return '';
  if (typeof value === 'number') return Number.isFinite(value) ? value : '';
  if (typeof value === 'boolean') return value ? 'Ya' : 'Tidak';
  let str = String(value).replace(/\r?\n/g, ' ').trim();
  // Neutralize spreadsheet formula injection for untrusted strings starting with =, @, \t, \r
  if (/^[=@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return str;
}

function escapeHtml(value: CsvCell): string {
  if (value === null || value === undefined || value === '') return '-';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function readStoredPortalSnapshot(): { identity?: Partial<VillageIdentity>; officials?: Official[] } {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem('opensid_portal_state_v1');
    if (!raw) return {};
    const parsed = JSON.parse(raw) as { identity?: Partial<VillageIdentity>; officials?: Official[] };
    return {
      identity: parsed?.identity,
      officials: Array.isArray(parsed?.officials) ? parsed.officials : undefined,
    };
  } catch {
    return {};
  }
}

function resolveIdentity(identity?: Partial<VillageIdentity>) {
  const stored = !identity ? readStoredPortalSnapshot().identity : undefined;
  const src = identity ?? stored;
  const namaDesa = src?.namaDesa?.trim() || '[Nama Desa]';
  const kecamatan = src?.kecamatan?.trim() || '[Kecamatan]';
  const kabupaten = src?.kabupaten?.trim() || '[Kabupaten]';
  const provinsi = src?.provinsi?.trim() || '';
  const alamatKantor = src?.alamatKantor?.trim() || 'Alamat kantor desa belum diatur';
  const kodePos = src?.kodePos?.trim() || '';
  const telepon = src?.telepon?.trim() || '';
  const email = src?.email?.trim() || '';
  const website = src?.website?.trim() || '';
  const namaKepalaDesa = src?.namaKepalaDesa?.trim() || '[Nama Kepala Desa]';
  const nipKepalaDesa = src?.nipKepalaDesa?.trim() || '';

  return {
    namaDesa,
    kecamatan,
    kabupaten,
    provinsi,
    alamatKantor,
    kodePos,
    telepon,
    email,
    website,
    namaKepalaDesa,
    nipKepalaDesa,
  };
}

function resolveSekretarisName(officials?: Official[]): { nama: string; niap?: string } {
  const list = Array.isArray(officials) && officials.length > 0
    ? officials
    : readStoredPortalSnapshot().officials;
  if (!Array.isArray(list)) {
    return { nama: '[Nama Sekretaris Desa]' };
  }
  const sekdes = list.find((o) =>
    o.jabatan.toLowerCase().includes('sekretaris')
  );
  if (!sekdes) return { nama: '[Nama Sekretaris Desa]' };
  return { nama: sekdes.nama, niap: sekdes.niap };
}

const EXCEL_THEME = {
  primary: 'FF0077B6',
  primaryDark: 'FF005582',
  textDark: 'FF0F172A',
  textMuted: 'FF475569',
  textSubtle: 'FF64748B',
  white: 'FFFFFFFF',
  kopSubBg: 'FFF0F7FF',
  metaLabelBg: 'FFF1F5F9',
  zebraBg: 'FFF8FAFC',
  summaryBg: 'FFE0EFFF',
  borderThin: 'FFCBD5E1',
  borderSoft: 'FFE2E8F0',
  noteBg: 'FFFFFBEB',
  noteBorder: 'FFFDE68A',
} as const;

const THIN_BORDER: Partial<ExcelJS.Borders> = {
  top: { style: 'thin', color: { argb: EXCEL_THEME.borderThin } },
  left: { style: 'thin', color: { argb: EXCEL_THEME.borderThin } },
  bottom: { style: 'thin', color: { argb: EXCEL_THEME.borderThin } },
  right: { style: 'thin', color: { argb: EXCEL_THEME.borderThin } },
};

const HEADER_BORDER: Partial<ExcelJS.Borders> = {
  top: { style: 'thin', color: { argb: EXCEL_THEME.primaryDark } },
  left: { style: 'thin', color: { argb: EXCEL_THEME.primaryDark } },
  bottom: { style: 'medium', color: { argb: EXCEL_THEME.primaryDark } },
  right: { style: 'thin', color: { argb: EXCEL_THEME.primaryDark } },
};

const SUMMARY_BORDER: Partial<ExcelJS.Borders> = {
  top: { style: 'medium', color: { argb: EXCEL_THEME.primary } },
  left: { style: 'thin', color: { argb: EXCEL_THEME.borderThin } },
  bottom: { style: 'double', color: { argb: EXCEL_THEME.primary } },
  right: { style: 'thin', color: { argb: EXCEL_THEME.borderThin } },
};

function isCenterHeaderLabel(label: string): boolean {
  const s = label.toLowerCase().trim();
  return (
    s === 'no' ||
    s === 'no.' ||
    s === 'l/p' ||
    s === 'jk' ||
    s === 'l' ||
    s === 'p' ||
    s === 'rw' ||
    s === 'rt' ||
    s === 'kk' ||
    s === 'l+p' ||
    s === 'status' ||
    s === 'umur' ||
    s === 'tahun' ||
    s.startsWith('tgl') ||
    s.startsWith('tanggal') ||
    s.includes('jumlah') ||
    s.includes('total') ||
    s.includes('persen')
  );
}

function isLongCodeText(val: string | number | boolean): boolean {
  if (typeof val !== 'string') return false;
  const trimmed = val.trim();
  return /^0\d{2,}$/.test(trimmed) || /^\d{10,}$/.test(trimmed);
}

function estimateRowHeight(values: (string | number | boolean)[], colWidths: number[], baseHeight = 20): number {
  let maxLines = 1;
  values.forEach((v, idx) => {
    const str = String(v ?? '');
    if (!str) return;
    const width = Math.max(8, (colWidths[idx] ?? 14) - 2);
    const lines = Math.ceil(str.length / width);
    if (lines > maxLines) maxLines = lines;
  });
  return Math.min(72, Math.max(baseHeight, maxLines * 14 + 6));
}

function styleExcelSheet(
  wb: ExcelJS.Workbook,
  params: {
    sheetName: string;
    title: string;
    subtitle?: string;
    identity?: Partial<VillageIdentity>;
    officials?: Official[];
    meta?: ExportMetaInfo[];
    headers: string[];
    headerRows?: ExportCell[][];
    headerMerges?: ExcelHeaderMerge[];
    rows: ExportCell[][];
    summaryRow?: ExportCell[];
    includeHeader: boolean;
    includeSignature: boolean;
    notes?: string;
  }
) {
  const {
    sheetName,
    title,
    subtitle,
    identity,
    officials,
    meta = [],
    headers,
    headerRows,
    headerMerges = [],
    rows,
    summaryRow,
    includeHeader,
    includeSignature,
    notes,
  } = params;

  const app = loadAppSettings();
  const id = resolveIdentity(identity);
  const fullVillageLabel = formatVillageDisplayName(id.namaDesa, app.sebutanDesa);
  const sekdes = resolveSekretarisName(officials);
  const printedAt = formatIndonesianPrintDateTime();
  const printedDate = formatIndonesianPrintDate();

  const colCount = Math.max(
    1,
    headers.length,
    headerRows && headerRows.length > 0 ? Math.max(...headerRows.map((hr) => hr.length)) : 1
  );
  const lastCol = colCount;

  const ws = wb.addWorksheet(sanitizeSheetName(sheetName, 'Data'), {
    views: [{ showGridLines: false }],
    pageSetup: {
      paperSize: 9, // A4
      orientation: colCount >= 7 ? 'landscape' : 'portrait',
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      horizontalCentered: true,
      margins: {
        left: 0.4,
        right: 0.4,
        top: 0.45,
        bottom: 0.45,
        header: 0.2,
        footer: 0.2,
      },
    },
  });

  // Helper to apply style across a merged horizontal band
  const addMergedBanner = (
    text: string,
    opts: {
      height: number;
      font: Partial<ExcelJS.Font>;
      fill?: ExcelJS.Fill;
      border?: Partial<ExcelJS.Borders>;
      align?: ExcelJS.Alignment['horizontal'];
    }
  ): ExcelJS.Row => {
    const row = ws.addRow([text]);
    row.height = opts.height;
    if (lastCol > 1) {
      ws.mergeCells(row.number, 1, row.number, lastCol);
    }
    for (let c = 1; c <= lastCol; c++) {
      const cell = row.getCell(c);
      cell.font = { name: 'Calibri', ...opts.font };
      cell.alignment = {
        horizontal: opts.align ?? 'center',
        vertical: 'middle',
        wrapText: true,
      };
      if (opts.fill) cell.fill = opts.fill;
      if (opts.border) cell.border = opts.border;
    }
    return row;
  };

  if (includeHeader) {
    const govBanner = `PEMERINTAH KABUPATEN ${id.kabupaten.toUpperCase()}${
      id.provinsi ? ` • PROVINSI ${id.provinsi.toUpperCase()}` : ''
    } • KECAMATAN ${id.kecamatan.toUpperCase()}`;

    addMergedBanner(govBanner, {
      height: 22,
      font: { size: 9.5, bold: true, color: { argb: EXCEL_THEME.white } },
      fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: EXCEL_THEME.primary } },
    });

    addMergedBanner(`KANTOR ${fullVillageLabel.toUpperCase()}`, {
      height: 28,
      font: { size: 15, bold: true, color: { argb: EXCEL_THEME.white } },
      fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: EXCEL_THEME.primary } },
    });

    const contactParts = [
      id.alamatKantor,
      id.kodePos ? `Kode Pos ${id.kodePos}` : '',
      id.telepon ? `Telp. ${id.telepon}` : '',
      id.email ? `Email: ${id.email}` : '',
      id.website ? `Web: ${id.website}` : '',
    ].filter(Boolean);

    addMergedBanner(contactParts.join('  |  '), {
      height: 19,
      font: { size: 8.5, italic: true, color: { argb: EXCEL_THEME.textMuted } },
      fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: EXCEL_THEME.kopSubBg } },
      border: { bottom: { style: 'double', color: { argb: EXCEL_THEME.primary } } },
    });

    const spacer1 = ws.addRow([]);
    spacer1.height = 8;

    addMergedBanner(title.toUpperCase(), {
      height: 24,
      font: { size: 12.5, bold: true, underline: true, color: { argb: EXCEL_THEME.textDark } },
    });

    if (subtitle) {
      addMergedBanner(subtitle, {
        height: 18,
        font: { size: 9.5, italic: true, color: { argb: EXCEL_THEME.textMuted } },
      });
    }

    const spacer2 = ws.addRow([]);
    spacer2.height = 6;

    // Metadata Info Box
    const allMeta: ExportMetaInfo[] = [
      { label: 'Tanggal Unduh', value: printedAt },
      { label: 'Jumlah Data', value: `${rows.length} baris` },
      ...meta,
    ];

    if (lastCol >= 4) {
      const splitMid = Math.max(2, Math.floor(lastCol / 2));
      for (let i = 0; i < allMeta.length; i += 2) {
        const left = allMeta[i];
        const right = allMeta[i + 1];
        const r = ws.addRow([]);
        r.height = 18;

        r.getCell(1).value = left.label;
        r.getCell(2).value = left.value;
        if (splitMid > 2) {
          ws.mergeCells(r.number, 2, r.number, splitMid);
        }
        r.getCell(1).font = { name: 'Calibri', size: 8.5, bold: true, color: { argb: EXCEL_THEME.textMuted } };
        r.getCell(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: EXCEL_THEME.metaLabelBg } };
        r.getCell(1).alignment = { horizontal: 'left', vertical: 'middle', indent: 1 };
        r.getCell(1).border = THIN_BORDER;

        for (let c = 2; c <= splitMid; c++) {
          const cell = r.getCell(c);
          cell.font = { name: 'Calibri', size: 8.5, bold: true, color: { argb: EXCEL_THEME.textDark } };
          cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: EXCEL_THEME.white } };
          cell.alignment = { horizontal: 'left', vertical: 'middle', indent: 1, wrapText: true };
          cell.border = THIN_BORDER;
        }

        const rightLabelCol = splitMid + 1;
        const rightValStart = Math.min(lastCol, rightLabelCol + 1);
        if (right && rightLabelCol < lastCol) {
          r.getCell(rightLabelCol).value = right.label;
          r.getCell(rightLabelCol).font = { name: 'Calibri', size: 8.5, bold: true, color: { argb: EXCEL_THEME.textMuted } };
          r.getCell(rightLabelCol).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: EXCEL_THEME.metaLabelBg } };
          r.getCell(rightLabelCol).alignment = { horizontal: 'left', vertical: 'middle', indent: 1 };
          r.getCell(rightLabelCol).border = THIN_BORDER;

          r.getCell(rightValStart).value = right.value;
          if (lastCol > rightValStart) {
            ws.mergeCells(r.number, rightValStart, r.number, lastCol);
          }
          for (let c = rightValStart; c <= lastCol; c++) {
            const cell = r.getCell(c);
            cell.font = { name: 'Calibri', size: 8.5, bold: true, color: { argb: EXCEL_THEME.textDark } };
            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: EXCEL_THEME.white } };
            cell.alignment = { horizontal: 'left', vertical: 'middle', indent: 1, wrapText: true };
            cell.border = THIN_BORDER;
          }
        } else if (rightLabelCol <= lastCol) {
          ws.mergeCells(r.number, rightLabelCol, r.number, lastCol);
          for (let c = rightLabelCol; c <= lastCol; c++) {
            const cell = r.getCell(c);
            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: EXCEL_THEME.white } };
            cell.border = THIN_BORDER;
          }
        }
      }
    } else {
      for (const item of allMeta) {
        const r = ws.addRow([item.label, item.value]);
        r.height = 18;
        r.getCell(1).font = { name: 'Calibri', size: 8.5, bold: true, color: { argb: EXCEL_THEME.textMuted } };
        r.getCell(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: EXCEL_THEME.metaLabelBg } };
        r.getCell(1).border = THIN_BORDER;
        r.getCell(1).alignment = { horizontal: 'left', vertical: 'middle', indent: 1 };
        if (lastCol > 2) ws.mergeCells(r.number, 2, r.number, lastCol);
        for (let c = 2; c <= lastCol; c++) {
          const cell = r.getCell(c);
          cell.font = { name: 'Calibri', size: 8.5, bold: true, color: { argb: EXCEL_THEME.textDark } };
          cell.border = THIN_BORDER;
          cell.alignment = { horizontal: 'left', vertical: 'middle', indent: 1, wrapText: true };
        }
      }
    }

    const spacer3 = ws.addRow([]);
    spacer3.height = 8;
  }

  // Table header row(s)
  const headerStartRow = ws.rowCount + 1;
  const activeHeaderRows: (string | number | boolean)[][] =
    headerRows && headerRows.length > 0
      ? headerRows.map((hr) => hr.map((h) => normalizeExcelCell(h)))
      : [headers.map((h) => normalizeExcelCell(h))];

  activeHeaderRows.forEach((hr) => {
    const padded = Array.from({ length: lastCol }, (_, idx) => hr[idx] ?? '');
    const row = ws.addRow(padded);
    row.height = activeHeaderRows.length > 1 ? 22 : 26;
    for (let c = 1; c <= lastCol; c++) {
      const cell = row.getCell(c);
      cell.font = { name: 'Calibri', size: 9, bold: true, color: { argb: EXCEL_THEME.white } };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: EXCEL_THEME.primary } };
      cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
      cell.border = HEADER_BORDER;
    }
  });

  if (headerRows && headerRows.length > 0 && headerMerges.length > 0) {
    for (const m of headerMerges) {
      try {
        ws.mergeCells(
          headerStartRow + m.r1,
          m.c1 + 1,
          headerStartRow + m.r2,
          m.c2 + 1
        );
      } catch {
        // Ignore overlapping merges
      }
    }
  }

  const headerEndRow = ws.rowCount;

  // Estimate column widths from headers & body values
  const colWidths: number[] = Array(lastCol).fill(10);
  headers.forEach((h, c) => {
    const labelLen = String(h ?? '').length;
    colWidths[c] = Math.max(colWidths[c], Math.min(28, labelLen + 5));
  });
  for (const r of rows) {
    for (let c = 0; c < lastCol; c++) {
      const val = normalizeExcelCell(r[c]);
      const len = String(val ?? '').length;
      if (len > 0) {
        colWidths[c] = Math.max(colWidths[c], Math.min(44, len + 4));
      }
    }
  }
  if (colWidths[0] && headers[0]?.toLowerCase().trim() === 'no') {
    colWidths[0] = Math.max(6, Math.min(8, colWidths[0]));
  }
  ws.columns = colWidths.map((width) => ({ width }));

  // Data body rows
  if (rows.length === 0) {
    const emptyRow = ws.addRow(['Tidak ada data yang tersedia untuk filter / periode ini.']);
    emptyRow.height = 28;
    if (lastCol > 1) ws.mergeCells(emptyRow.number, 1, emptyRow.number, lastCol);
    for (let c = 1; c <= lastCol; c++) {
      const cell = emptyRow.getCell(c);
      cell.font = { name: 'Calibri', size: 9.5, italic: true, color: { argb: EXCEL_THEME.textSubtle } };
      cell.alignment = { horizontal: 'center', vertical: 'middle' };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: EXCEL_THEME.white } };
      cell.border = THIN_BORDER;
    }
  } else {
    rows.forEach((rawRow, rIdx) => {
      const normRow = Array.from({ length: lastCol }, (_, c) => normalizeExcelCell(rawRow[c]));
      const row = ws.addRow(normRow);
      row.height = estimateRowHeight(normRow, colWidths, 20);
      const isZebra = rIdx % 2 === 1;

      for (let c = 1; c <= lastCol; c++) {
        const cell = row.getCell(c);
        const val = normRow[c - 1];
        const colLabel = headers[c - 1] ?? '';

        let hAlign: ExcelJS.Alignment['horizontal'] = 'left';
        if (typeof val === 'number') {
          hAlign = colLabel.toLowerCase().trim() === 'no' ? 'center' : 'right';
          cell.numFmt = Number.isInteger(val) ? '#,##0' : '#,##0.##';
        } else if (isLongCodeText(val)) {
          cell.numFmt = '@';
          hAlign = 'center';
        } else if (isCenterHeaderLabel(colLabel) || (typeof val === 'string' && val.length <= 3)) {
          hAlign = 'center';
        }

        cell.font = {
          name: isLongCodeText(val) ? 'Consolas' : 'Calibri',
          size: isLongCodeText(val) ? 9 : 9.5,
          color: { argb: EXCEL_THEME.textDark },
        };
        cell.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: isZebra ? EXCEL_THEME.zebraBg : EXCEL_THEME.white },
        };
        cell.alignment = { horizontal: hAlign, vertical: 'middle', wrapText: true };
        cell.border = THIN_BORDER;
      }
    });
  }

  // Optional Summary / Total row
  if (summaryRow && summaryRow.length > 0) {
    const normSummary = Array.from({ length: lastCol }, (_, c) => normalizeExcelCell(summaryRow[c]));
    const row = ws.addRow(normSummary);
    row.height = 24;
    for (let c = 1; c <= lastCol; c++) {
      const cell = row.getCell(c);
      const val = normSummary[c - 1];
      const colLabel = headers[c - 1] ?? '';
      let hAlign: ExcelJS.Alignment['horizontal'] = 'left';
      if (typeof val === 'number') {
        hAlign = 'right';
        cell.numFmt = Number.isInteger(val) ? '#,##0' : '#,##0.##';
      } else if (isCenterHeaderLabel(colLabel) || String(val).toUpperCase().includes('TOTAL')) {
        hAlign = 'center';
      }
      cell.font = { name: 'Calibri', size: 9.5, bold: true, color: { argb: EXCEL_THEME.textDark } };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: EXCEL_THEME.summaryBg } };
      cell.alignment = { horizontal: hAlign, vertical: 'middle', wrapText: true };
      cell.border = SUMMARY_BORDER;
    }
  }

  // Optional notes box
  if (notes) {
    const ns = ws.addRow([]);
    ns.height = 8;
    const noteRow = ws.addRow([`Catatan: ${notes}`]);
    noteRow.height = Math.max(20, Math.ceil(notes.length / (colWidths.reduce((a, b) => a + b, 0) * 0.9 || 60)) * 15 + 8);
    if (lastCol > 1) ws.mergeCells(noteRow.number, 1, noteRow.number, lastCol);
    for (let c = 1; c <= lastCol; c++) {
      const cell = noteRow.getCell(c);
      cell.font = { name: 'Calibri', size: 8.5, italic: true, color: { argb: EXCEL_THEME.textMuted } };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: EXCEL_THEME.noteBg } };
      cell.alignment = { horizontal: 'left', vertical: 'middle', wrapText: true, indent: 1 };
      cell.border = {
        top: { style: 'thin', color: { argb: EXCEL_THEME.noteBorder } },
        bottom: { style: 'thin', color: { argb: EXCEL_THEME.noteBorder } },
        left: { style: 'thin', color: { argb: EXCEL_THEME.noteBorder } },
        right: { style: 'thin', color: { argb: EXCEL_THEME.noteBorder } },
      };
    }
  }

  // Official Signature Block
  if (includeHeader && includeSignature && lastCol >= 3) {
    const sp = ws.addRow([]);
    sp.height = 14;

    const leftEnd = Math.max(2, Math.floor(lastCol / 2));
    const rightStart = Math.min(lastCol, leftEnd + 1);

    const placeSigRow = (leftText: string, rightText: string, style: { bold?: boolean; underline?: boolean; height?: number }) => {
      const r = ws.addRow([]);
      r.height = style.height ?? 16;

      r.getCell(1).value = leftText;
      if (leftEnd > 1) ws.mergeCells(r.number, 1, r.number, leftEnd);
      r.getCell(1).font = {
        name: 'Calibri',
        size: 9.5,
        bold: style.bold ?? false,
        underline: style.underline ?? false,
        color: { argb: EXCEL_THEME.textDark },
      };
      r.getCell(1).alignment = { horizontal: 'center', vertical: 'middle' };

      r.getCell(rightStart).value = rightText;
      if (lastCol > rightStart) ws.mergeCells(r.number, rightStart, r.number, lastCol);
      r.getCell(rightStart).font = {
        name: 'Calibri',
        size: 9.5,
        bold: style.bold ?? false,
        underline: style.underline ?? false,
        color: { argb: EXCEL_THEME.textDark },
      };
      r.getCell(rightStart).alignment = { horizontal: 'center', vertical: 'middle' };
    };

    placeSigRow('Mengetahui,', `${fullVillageLabel}, ${printedDate}`, { height: 16 });
    placeSigRow(`Sekretaris ${app.sebutanDesa}`, `Kepala ${app.sebutanDesa} ${id.namaDesa}`, { bold: true, height: 16 });
    const sigGap = ws.addRow([]);
    sigGap.height = 42;
    placeSigRow(sekdes.nama, id.namaKepalaDesa, { bold: true, underline: true, height: 18 });
    const leftNip = sekdes.niap ? `NIAP. ${sekdes.niap}` : '';
    const rightNip = id.nipKepalaDesa ? `NIP. ${id.nipKepalaDesa}` : '';
    if (leftNip || rightNip) {
      placeSigRow(leftNip, rightNip, { height: 15 });
    }
  }

  // Footer attribution strip
  if (includeHeader) {
    const fGap = ws.addRow([]);
    fGap.height = 8;
    addMergedBanner(`Dokumen dibuat otomatis melalui ${app.title} • Dicetak pada ${printedAt}`, {
      height: 15,
      font: { size: 7.5, italic: true, color: { argb: EXCEL_THEME.textSubtle } },
      align: 'right',
      border: { top: { style: 'thin', color: { argb: EXCEL_THEME.borderSoft } } },
    });
  }

  // Freeze panes below table header & repeat header on printed pages
  ws.views = [
    {
      showGridLines: false,
      state: 'frozen',
      ySplit: headerEndRow,
    },
  ];
  ws.pageSetup.printTitlesRow = `${headerStartRow}:${headerEndRow}`;
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Generates and downloads a professionally styled Excel (.xlsx) workbook using
 * ExcelJS — complete with Kop Desa banner, metadata grid, colored bordered table
 * headers, zebra striping, number/NIK formatting, bold summary row, signature
 * block, frozen headers, and A4 print setup.
 */
export function downloadExcelTemplate(options: ExcelTemplateOptions): void {
  const {
    filename,
    sheetName = 'Data',
    title,
    subtitle,
    identity,
    officials,
    meta = [],
    headers,
    headerRows,
    headerMerges = [],
    rows,
    summaryRow,
    includeHeader = true,
    includeSignature = true,
    notes,
    extraSheets = [],
  } = options;

  const safeBase = slugifyFilename(filename);
  const dateSuffix = getTodayIso();
  const outName = safeBase.endsWith(dateSuffix)
    ? `${safeBase}.xlsx`
    : `${safeBase}-${dateSuffix}.xlsx`;

  void (async () => {
    try {
      const app = loadAppSettings();
      const wb = new ExcelJS.Workbook();
      wb.creator = app.title;
      wb.created = new Date();
      wb.modified = new Date();
      wb.properties.date1904 = false;

      styleExcelSheet(wb, {
        sheetName,
        title,
        subtitle,
        identity,
        officials,
        meta,
        headers,
        headerRows,
        headerMerges,
        rows,
        summaryRow,
        includeHeader,
        includeSignature,
        notes,
      });

      extraSheets.forEach((extra, idx) => {
        styleExcelSheet(wb, {
          sheetName: extra.sheetName || `Lampiran ${idx + 1}`,
          title: extra.title || extra.sheetName || `Lampiran ${idx + 1}`,
          subtitle: extra.subtitle ?? subtitle,
          identity,
          officials,
          meta: [],
          headers: extra.headers,
          rows: extra.rows,
          summaryRow: extra.summaryRow,
          includeHeader: true,
          includeSignature: false,
        });
      });

      const buffer = await wb.xlsx.writeBuffer();
      const blob = new Blob([buffer], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      });
      triggerBlobDownload(blob, outName);
    } catch {
      // Safe fallback to SheetJS if ExcelJS fails in a restricted runtime
      const wb = XLSX.utils.book_new();
      const aoa: (string | number | boolean)[][] = [
        [title.toUpperCase()],
        ...(subtitle ? [[subtitle]] : []),
        ['Tanggal Unduh', formatIndonesianPrintDateTime()],
        ['Jumlah Data', rows.length],
        [],
        headers.map((h) => normalizeExcelCell(h)),
        ...rows.map((r) => r.map((c) => normalizeExcelCell(c))),
        ...(summaryRow ? [summaryRow.map((c) => normalizeExcelCell(c))] : []),
      ];
      const ws = XLSX.utils.aoa_to_sheet(aoa);
      XLSX.utils.book_append_sheet(wb, ws, sanitizeSheetName(sheetName, 'Data'));
      XLSX.writeFile(wb, outName);
    }
  })();
}

/**
 * Generates an automatic official A4 print document (Kop Desa, title,
 * metadata strip, styled table, optional summary cards & footer total row,
 * and signature block) and invokes browser print via an isolated hidden iframe
 * without using window.open.
 */
export function printReportTemplate(options: PrintTemplateOptions): void {
  const app = loadAppSettings();
  const {
    title,
    subtitle,
    identity,
    officials,
    orientation = 'portrait',
    meta = [],
    summaryCards = [],
    columns,
    headerRows,
    compact = false,
    rows,
    footerRow,
    notes,
    showSignature = true,
    rightSignerTitle = `Kepala ${app.sebutanDesa}`,
    leftSignerTitle = `Mengetahui, Sekretaris ${app.sebutanDesa}`,
  } = options;

  const id = resolveIdentity(identity);
  const fullVillageLabel = formatVillageDisplayName(id.namaDesa, app.sebutanDesa);
  const sekdes = resolveSekretarisName(officials);
  const printedAt = formatIndonesianPrintDateTime();
  const printedDate = formatIndonesianPrintDate();

  const contactLine = [
    id.alamatKantor,
    id.kodePos ? `Kode Pos ${id.kodePos}` : '',
    id.telepon ? `Telp. ${id.telepon}` : '',
    id.email ? `Email: ${id.email}` : '',
    id.website ? `Web: ${id.website}` : '',
  ]
    .filter(Boolean)
    .map((part) => escapeHtml(part))
    .join(' &nbsp;&bull;&nbsp; ');

  const allMeta: ExportMetaInfo[] = [
    { label: 'Tanggal Cetak', value: printedAt },
    { label: 'Total Data', value: `${rows.length} baris` },
    ...meta,
  ];

  const metaHtml = allMeta
    .map(
      (item) => `
      <div class="meta-item">
        <span class="meta-label">${escapeHtml(item.label)}:</span>
        <span class="meta-value">${escapeHtml(item.value)}</span>
      </div>`
    )
    .join('');

  const summaryHtml =
    summaryCards.length > 0
      ? `<div class="summary-grid">${summaryCards
          .map(
            (card) => `
        <div class="summary-card">
          <div class="summary-label">${escapeHtml(card.label)}</div>
          <div class="summary-value">${escapeHtml(card.value)}</div>
        </div>`
          )
          .join('')}</div>`
      : '';

  const theadHtml =
    headerRows && headerRows.length > 0
      ? headerRows
          .map(
            (hr) =>
              `<tr>${hr
                .map((cell) => {
                  const align = cell.align ?? 'center';
                  const cs = cell.colSpan && cell.colSpan > 1 ? ` colspan="${cell.colSpan}"` : '';
                  const rs = cell.rowSpan && cell.rowSpan > 1 ? ` rowspan="${cell.rowSpan}"` : '';
                  return `<th${cs}${rs} style="text-align:${align};">${escapeHtml(cell.label)}</th>`;
                })
                .join('')}</tr>`
          )
          .join('')
      : `<tr>${columns
          .map((col) => {
            const align = col.align ?? 'left';
            const widthStyle = col.width ? `width:${col.width};` : '';
            return `<th style="text-align:${align};${widthStyle}">${escapeHtml(col.label)}</th>`;
          })
          .join('')}</tr>`;

  const tbodyHtml =
    rows.length === 0
      ? `<tr><td colspan="${columns.length}" class="empty-row">Tidak ada data untuk dicetak.</td></tr>`
      : rows
          .map(
            (row, idx) => `
        <tr class="${idx % 2 === 1 ? 'zebra' : ''}">
          ${columns
            .map((col, ci) => {
              const align = col.align ?? 'left';
              const monoClass = col.mono ? 'mono' : '';
              return `<td class="${monoClass}" style="text-align:${align};">${escapeHtml(
                row[ci]
              )}</td>`;
            })
            .join('')}
        </tr>`
          )
          .join('');

  const tfootHtml =
    footerRow && footerRow.length > 0
      ? `<tfoot><tr>${columns
          .map((col, ci) => {
            const align = col.align ?? 'left';
            const monoClass = col.mono ? 'mono' : '';
            return `<td class="${monoClass}" style="text-align:${align};">${escapeHtml(
              footerRow[ci]
            )}</td>`;
          })
          .join('')}</tr></tfoot>`
      : '';

  const notesHtml = notes
    ? `<div class="notes-box"><strong>Catatan:</strong> ${escapeHtml(notes)}</div>`
    : '';

  const signatureHtml = showSignature
    ? `
    <div class="signature-section">
      <div class="sig-col">
        <p class="sig-role">${escapeHtml(leftSignerTitle)}</p>
        <div class="sig-space"></div>
        <p class="sig-name">${escapeHtml(sekdes.nama)}</p>
        ${sekdes.niap ? `<p class="sig-nip">NIAP. ${escapeHtml(sekdes.niap)}</p>` : ''}
      </div>
      <div class="sig-col">
        <p class="sig-date">${escapeHtml(fullVillageLabel)}, ${escapeHtml(printedDate)}</p>
        <p class="sig-role">${escapeHtml(rightSignerTitle)} ${escapeHtml(id.namaDesa)}</p>
        <div class="sig-space"></div>
        <p class="sig-name">${escapeHtml(id.namaKepalaDesa)}</p>
        ${
          id.nipKepalaDesa
            ? `<p class="sig-nip">NIP. ${escapeHtml(id.nipKepalaDesa)}</p>`
            : ''
        }
      </div>
    </div>`
    : '';

  const html = `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(title)} — ${escapeHtml(fullVillageLabel)}</title>
  <style>
    @page {
      size: A4 ${orientation};
      margin: 12mm 12mm 14mm 12mm;
    }
    * {
      box-sizing: border-box;
    }
    body {
      margin: 0;
      padding: 0;
      font-family: "Open Sans", "Segoe UI", Arial, sans-serif;
      font-size: 9.5pt;
      line-height: 1.4;
      color: #0f172a;
      background: #ffffff;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .kop {
      text-align: center;
      border-bottom: 3px double #0f172a;
      padding-bottom: 8px;
      margin-bottom: 14px;
    }
    .kop-kab {
      margin: 0;
      font-size: 11pt;
      font-weight: 700;
      letter-spacing: 0.04em;
      text-transform: uppercase;
      color: #0f172a;
    }
    .kop-kec {
      margin: 1px 0 0;
      font-size: 10.5pt;
      font-weight: 600;
      letter-spacing: 0.03em;
      text-transform: uppercase;
      color: #1e293b;
    }
    .kop-desa {
      margin: 2px 0 0;
      font-size: 15pt;
      font-weight: 800;
      letter-spacing: 0.06em;
      text-transform: uppercase;
      color: #0077b6;
    }
    .kop-address {
      margin: 4px 0 0;
      font-size: 8pt;
      color: #475569;
    }
    .doc-header {
      text-align: center;
      margin-bottom: 10px;
    }
    .doc-title {
      margin: 0;
      font-size: 12pt;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.03em;
      color: #0f172a;
      text-decoration: underline;
      text-underline-offset: 3px;
    }
    .doc-subtitle {
      margin: 3px 0 0;
      font-size: 9pt;
      color: #475569;
    }
    .meta-bar {
      display: flex;
      flex-wrap: wrap;
      gap: 6px 18px;
      background: #f0f7ff;
      border: 1px solid #cbd5e1;
      border-left: 3px solid #0077b6;
      border-radius: 4px;
      padding: 6px 10px;
      margin-bottom: 10px;
      font-size: 8.2pt;
    }
    .meta-item {
      display: inline-flex;
      gap: 4px;
    }
    .meta-label {
      font-weight: 600;
      color: #475569;
    }
    .meta-value {
      font-weight: 700;
      color: #0f172a;
    }
    .summary-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
      gap: 8px;
      margin-bottom: 10px;
    }
    .summary-card {
      border: 1px solid #cbd5e1;
      border-top: 2px solid #0077b6;
      border-radius: 4px;
      padding: 6px 8px;
      background: #fafcff;
    }
    .summary-label {
      font-size: 7.5pt;
      text-transform: uppercase;
      letter-spacing: 0.03em;
      color: #475569;
    }
    .summary-value {
      margin-top: 2px;
      font-size: 11pt;
      font-weight: 700;
      color: #0f172a;
      font-variant-numeric: tabular-nums;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      font-size: ${compact ? '6.2pt' : '8.2pt'};
      margin-bottom: 12px;
    }
    thead {
      display: table-header-group;
    }
    tr {
      break-inside: avoid;
      page-break-inside: avoid;
    }
    th {
      background: #0077b6;
      color: #ffffff;
      font-weight: 700;
      padding: ${compact ? '3px 2px' : '6px 6px'};
      border: 1px solid #005f92;
      font-size: ${compact ? '5.8pt' : '7.8pt'};
      letter-spacing: 0.01em;
      text-transform: uppercase;
      vertical-align: middle;
    }
    td {
      padding: ${compact ? '3px 2px' : '5px 6px'};
      border: 1px solid #cbd5e1;
      vertical-align: top;
      color: #0f172a;
      word-break: break-word;
    }
    tr.zebra td {
      background: #f8fafc;
    }
    tfoot td {
      background: #e0efff;
      font-weight: 700;
      border-top: 2px solid #0077b6;
      color: #0f172a;
    }
    .mono {
      font-family: "IBM Plex Mono", Consolas, monospace;
      font-variant-numeric: tabular-nums;
      font-size: 7.8pt;
    }
    .empty-row {
      text-align: center;
      color: #64748b;
      padding: 16px;
      font-style: italic;
    }
    .notes-box {
      font-size: 8pt;
      color: #475569;
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 4px;
      padding: 6px 9px;
      margin-bottom: 12px;
    }
    .signature-section {
      display: flex;
      justify-content: space-between;
      margin-top: 18px;
      break-inside: avoid;
      page-break-inside: avoid;
      font-size: 8.8pt;
    }
    .sig-col {
      width: 42%;
      text-align: center;
    }
    .sig-date {
      margin: 0 0 2px;
      color: #334155;
    }
    .sig-role {
      margin: 0;
      font-weight: 600;
      color: #0f172a;
    }
    .sig-space {
      height: 56px;
    }
    .sig-name {
      margin: 0;
      font-weight: 700;
      text-decoration: underline;
      text-underline-offset: 2px;
      color: #0f172a;
    }
    .sig-nip {
      margin: 2px 0 0;
      font-size: 7.8pt;
      color: #475569;
      font-family: "IBM Plex Mono", Consolas, monospace;
    }
    .doc-footer {
      margin-top: 16px;
      padding-top: 6px;
      border-top: 1px solid #e2e8f0;
      font-size: 7.2pt;
      color: #64748b;
      display: flex;
      justify-content: space-between;
    }
  </style>
</head>
<body>
  <header class="kop">
    <p class="kop-kab">Pemerintah Kabupaten ${escapeHtml(id.kabupaten)}${
      id.provinsi ? ` &bull; Provinsi ${escapeHtml(id.provinsi)}` : ''
    }</p>
    <p class="kop-kec">Kecamatan ${escapeHtml(id.kecamatan)}</p>
    <p class="kop-desa">Kantor ${escapeHtml(fullVillageLabel)}</p>
    <p class="kop-address">${contactLine}</p>
  </header>

  <section class="doc-header">
    <h1 class="doc-title">${escapeHtml(title)}</h1>
    ${subtitle ? `<p class="doc-subtitle">${escapeHtml(subtitle)}</p>` : ''}
  </section>

  <section class="meta-bar">${metaHtml}</section>
  ${summaryHtml}

  <table>
    <thead>${theadHtml}</thead>
    <tbody>${tbodyHtml}</tbody>
    ${tfootHtml}
  </table>

  ${notesHtml}
  ${signatureHtml}

  <footer class="doc-footer">
    <span>Dicetak otomatis melalui ${escapeHtml(app.title)}</span>
    <span>${escapeHtml(printedAt)}</span>
  </footer>
</body>
</html>`;

  const iframe = document.createElement('iframe');
  iframe.setAttribute('aria-hidden', 'true');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.style.visibility = 'hidden';

  document.body.appendChild(iframe);

  const cleanup = () => {
    window.setTimeout(() => {
      if (iframe.parentNode) {
        iframe.parentNode.removeChild(iframe);
      }
    }, 1000);
  };

  const doc = iframe.contentWindow?.document;
  if (!doc) {
    cleanup();
    window.print();
    return;
  }

  doc.open();
  doc.write(html);
  doc.close();

  window.setTimeout(() => {
    try {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    } catch {
      window.print();
    } finally {
      cleanup();
    }
  }, 180);
}
