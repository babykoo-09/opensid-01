import type { VillageIdentity, Official } from '../data/initialSeed';
import type {
  ExcelSheetSpec,
  ExcelTemplateOptions,
  PrintTemplateOptions,
} from './exportTemplate';

export interface LapIndukRow {
  id: string;
  nama: string;
  jk: string;
  statusKawin: string;
  tempatLahir: string;
  tanggalLahir: string;
  golDarah?: string;
  agama: string;
  pendidikan: string;
  pekerjaan: string;
  dapatMembaca?: string;
  kewarganegaraan: string;
  alamat: string;
  tempatDikeluarkan?: string;
  tanggalDikeluarkan?: string;
  kedudukanKeluarga: string;
  namaAyah?: string;
  namaIbu?: string;
  tanggalMulaiDesa?: string;
  nik: string;
  noKk: string;
  ket: string;
}

export interface LapMutasiRow {
  id: string;
  nama: string;
  tempatLahir: string;
  tanggalLahir: string;
  jk: string;
  kewarganegaraan: string;
  jenisMutasi?: string;
  datangDari: string;
  tanggalDatang?: string;
  pindahKe: string;
  tanggalPindah?: string;
  meninggal: string;
  tanggalMeninggal?: string;
  tglDatang?: string;
  tglPindah?: string;
  tglMeninggal?: string;
  ket: string;
}

export interface LapRekapRow {
  dusun: string;
  awalWnaL: number;
  awalWnaP: number;
  awalWniL: number;
  awalWniP: number;
  awalKk: number;
  awalAnggota: number;
  awalJiwa: number;
  lahirWnaL: number;
  lahirWnaP: number;
  lahirWniL: number;
  lahirWniP: number;
  datangWnaL: number;
  datangWnaP: number;
  datangWniL: number;
  datangWniP: number;
  matiWnaL: number;
  matiWnaP: number;
  matiWniL: number;
  matiWniP: number;
  pindahWnaL: number;
  pindahWnaP: number;
  pindahWniL: number;
  pindahWniP: number;
  akhirWnaL: number;
  akhirWnaP: number;
  akhirWniL: number;
  akhirWniP: number;
  akhirKk: number;
  akhirAnggota: number;
  akhirJiwa: number;
  ket?: string;
}

export interface LapSementaraRow {
  id: string;
  nama: string;
  jk: string;
  noIdentitas: string;
  tempatLahir: string;
  tanggalLahir: string;
  pekerjaan: string;
  kewarganegaraan: string;
  datangDari: string;
  maksudTujuan: string;
  namaAlamatDidatangi: string;
  tglDatang: string;
  tglPergi: string;
  ket: string;
}

export interface LapSyncLogRow {
  id: string;
  judul: string;
  bulan: string;
  tahun: string;
  tanggalUpload: string;
  tanggalKirim: string;
  totalInduk?: number;
  totalKk?: number;
  totalMutasi?: number;
  totalSementara?: number;
  catatan?: string;
}

export interface CombinedLaporanInput {
  filename?: string;
  title?: string;
  periodeLabel?: string;
  identity?: Partial<VillageIdentity>;
  officials?: Official[];
  induk?: LapIndukRow[];
  mutasi?: LapMutasiRow[];
  rekap?: LapRekapRow[];
  sementara?: LapSementaraRow[];
  syncLogs?: LapSyncLogRow[];
}

const STORAGE_INDUK = 'opensid_pemdes_induk_v1';
const STORAGE_MUTASI = 'opensid_adm_penduduk_mutasi_v1';
const STORAGE_SEMENTARA = 'opensid_adm_penduduk_sementara_v1';
const STORAGE_SYNCLOG = 'opensid_adm_penduduk_synclog_v1';

function readStorageArray<T>(key: string): T[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

function fmtDate(iso?: string): string {
  if (!iso) return '-';
  const parts = iso.split('-');
  if (parts.length === 3) {
    return `${parts[2]}-${parts[1]}-${parts[0]}`;
  }
  return iso;
}

function isMale(jk?: string): boolean {
  const s = (jk || '').toLowerCase();
  return s === 'l' || s.startsWith('laki');
}

function isWna(kw?: string): boolean {
  return (kw || '').toUpperCase().includes('WNA');
}

function deriveRekapFromIndukAndMutasi(
  induk: LapIndukRow[],
  mutasi: LapMutasiRow[]
): LapRekapRow[] {
  const dusunMap = new Map<string, LapRekapRow>();
  const ensure = (name: string) => {
    const key = name.trim() || 'Dusun Utama';
    if (!dusunMap.has(key)) {
      dusunMap.set(key, {
        dusun: key,
        awalWnaL: 0,
        awalWnaP: 0,
        awalWniL: 0,
        awalWniP: 0,
        awalKk: 0,
        awalAnggota: 0,
        awalJiwa: 0,
        lahirWnaL: 0,
        lahirWnaP: 0,
        lahirWniL: 0,
        lahirWniP: 0,
        datangWnaL: 0,
        datangWnaP: 0,
        datangWniL: 0,
        datangWniP: 0,
        matiWnaL: 0,
        matiWnaP: 0,
        matiWniL: 0,
        matiWniP: 0,
        pindahWnaL: 0,
        pindahWnaP: 0,
        pindahWniL: 0,
        pindahWniP: 0,
        akhirWnaL: 0,
        akhirWnaP: 0,
        akhirWniL: 0,
        akhirWniP: 0,
        akhirKk: 0,
        akhirAnggota: 0,
        akhirJiwa: 0,
        ket: '-',
      });
    }
    return dusunMap.get(key)!;
  };

  const kkSets = new Map<string, Set<string>>();
  for (const r of induk) {
    const alamatParts = (r.alamat || '').split(/RT|RW|,/i);
    const dusunName = alamatParts[0]?.trim() || 'Dusun Utama';
    const row = ensure(dusunName);
    const male = isMale(r.jk);
    const wna = isWna(r.kewarganegaraan);
    if (wna) {
      if (male) {
        row.awalWnaL += 1;
        row.akhirWnaL += 1;
      } else {
        row.awalWnaP += 1;
        row.akhirWnaP += 1;
      }
    } else {
      if (male) {
        row.awalWniL += 1;
        row.akhirWniL += 1;
      } else {
        row.awalWniP += 1;
        row.akhirWniP += 1;
      }
    }
    if (!kkSets.has(dusunName)) kkSets.set(dusunName, new Set());
    if (r.noKk && r.noKk !== '-') kkSets.get(dusunName)!.add(r.noKk);
    row.awalJiwa += 1;
    row.akhirJiwa += 1;
  }

  for (const [dusun, set] of kkSets.entries()) {
    const row = ensure(dusun);
    row.awalKk = set.size;
    row.akhirKk = set.size;
    row.awalAnggota = Math.max(0, row.awalJiwa - row.awalKk);
    row.akhirAnggota = Math.max(0, row.akhirJiwa - row.akhirKk);
  }

  // Distribute mutasi totals on first dusun if available
  const firstRow = dusunMap.values().next().value || (mutasi.length > 0 ? ensure('Ringkasan Mutasi') : null);
  if (firstRow) {
    for (const m of mutasi) {
      const male = isMale(m.jk);
      const wna = isWna(m.kewarganegaraan);
      const jns = (m.jenisMutasi || '').toLowerCase();
      if (jns === 'lahir' || (m.ket || '').toLowerCase().includes('lahir')) {
        if (wna) {
          if (male) firstRow.lahirWnaL += 1;
          else firstRow.lahirWnaP += 1;
        } else {
          if (male) firstRow.lahirWniL += 1;
          else firstRow.lahirWniP += 1;
        }
      } else if (jns === 'datang' || (m.datangDari && m.datangDari !== '-')) {
        if (wna) {
          if (male) firstRow.datangWnaL += 1;
          else firstRow.datangWnaP += 1;
        } else {
          if (male) firstRow.datangWniL += 1;
          else firstRow.datangWniP += 1;
        }
      }
      if (jns === 'meninggal' || (m.meninggal && m.meninggal !== '-')) {
        if (wna) {
          if (male) firstRow.matiWnaL += 1;
          else firstRow.matiWnaP += 1;
        } else {
          if (male) firstRow.matiWniL += 1;
          else firstRow.matiWniP += 1;
        }
      }
      if (jns === 'pindah' || (m.pindahKe && m.pindahKe !== '-')) {
        if (wna) {
          if (male) firstRow.pindahWnaL += 1;
          else firstRow.pindahWnaP += 1;
        } else {
          if (male) firstRow.pindahWniL += 1;
          else firstRow.pindahWniP += 1;
        }
      }
    }
  }

  return Array.from(dusunMap.values());
}

function resolveCombinedData(input: CombinedLaporanInput) {
  const induk = input.induk ?? readStorageArray<LapIndukRow>(STORAGE_INDUK);
  const mutasi = input.mutasi ?? readStorageArray<LapMutasiRow>(STORAGE_MUTASI);
  const sementara = input.sementara ?? readStorageArray<LapSementaraRow>(STORAGE_SEMENTARA);
  const syncLogs = input.syncLogs ?? readStorageArray<LapSyncLogRow>(STORAGE_SYNCLOG);
  const rekap =
    input.rekap && input.rekap.length > 0
      ? input.rekap
      : deriveRekapFromIndukAndMutasi(induk, mutasi);

  const totalL = induk.filter((r) => isMale(r.jk)).length;
  const totalP = induk.length - totalL;
  const totalWna = induk.filter((r) => isWna(r.kewarganegaraan)).length;
  const totalWni = induk.length - totalWna;
  const uniqueKk = new Set(induk.map((r) => r.noKk).filter((v) => v && v !== '-')).size;
  const hasNik = induk.filter((r) => r.nik && r.nik !== '-').length;
  const hasKk = induk.filter((r) => r.noKk && r.noKk !== '-').length;

  const totalMutasiLahir = mutasi.filter(
    (m) => (m.jenisMutasi || '').toLowerCase() === 'lahir' || (m.ket || '').toLowerCase().includes('lahir')
  ).length;
  const totalMutasiDatang = mutasi.filter(
    (m) =>
      (m.jenisMutasi || '').toLowerCase() === 'datang' ||
      (!m.jenisMutasi && m.datangDari && m.datangDari !== '-' && !(m.ket || '').toLowerCase().includes('lahir'))
  ).length;
  const totalMutasiPindah = mutasi.filter(
    (m) => (m.jenisMutasi || '').toLowerCase() === 'pindah' || (m.pindahKe && m.pindahKe !== '-')
  ).length;
  const totalMutasiMati = mutasi.filter(
    (m) => (m.jenisMutasi || '').toLowerCase() === 'meninggal' || (m.meninggal && m.meninggal !== '-')
  ).length;

  const sementaraL = sementara.filter((s) => isMale(s.jk)).length;
  const sementaraP = sementara.length - sementaraL;

  const terkirimCount = syncLogs.filter((s) => Boolean(s.tanggalKirim)).length;

  const summaryRows: Array<[number, string, string, number | string, string]> = [
    [1, 'Buku Induk Penduduk', 'Total Penduduk Terdaftar', induk.length, 'Jiwa'],
    [2, 'Buku Induk Penduduk', 'Penduduk Laki-laki (L)', totalL, 'Jiwa'],
    [3, 'Buku Induk Penduduk', 'Penduduk Perempuan (P)', totalP, 'Jiwa'],
    [4, 'Buku Induk Penduduk', 'Warga Negara Indonesia (WNI)', totalWni, 'Jiwa'],
    [5, 'Buku Induk Penduduk', 'Warga Negara Asing (WNA)', totalWna, 'Jiwa'],
    [6, 'Buku Induk Penduduk', 'Jumlah Kepala Keluarga (KK Unik)', uniqueKk, 'KK'],
    [7, 'Buku Mutasi Penduduk', 'Total Catatan Mutasi Penduduk', mutasi.length, 'Peristiwa'],
    [8, 'Buku Mutasi Penduduk', 'Penambahan — Lahir', totalMutasiLahir, 'Jiwa'],
    [9, 'Buku Mutasi Penduduk', 'Penambahan — Datang', totalMutasiDatang, 'Jiwa'],
    [10, 'Buku Mutasi Penduduk', 'Pengurangan — Pindah Keluar', totalMutasiPindah, 'Jiwa'],
    [11, 'Buku Mutasi Penduduk', 'Pengurangan — Meninggal Dunia', totalMutasiMati, 'Jiwa'],
    [12, 'Buku Rekapitulasi', 'Jumlah Dusun / Lingkungan Tercatat', rekap.length, 'Wilayah'],
    [13, 'Buku Rekapitulasi', 'Total Penduduk Akhir Bulan', rekap.reduce((a, b) => a + b.akhirJiwa, 0), 'Jiwa'],
    [14, 'Buku Rekapitulasi', 'Total KK Akhir Bulan', rekap.reduce((a, b) => a + b.akhirKk, 0), 'KK'],
    [15, 'Buku Penduduk Sementara', 'Total Penduduk Sementara', sementara.length, 'Jiwa'],
    [16, 'Buku Penduduk Sementara', 'Penduduk Sementara Laki-laki (L)', sementaraL, 'Jiwa'],
    [17, 'Buku Penduduk Sementara', 'Penduduk Sementara Perempuan (P)', sementaraP, 'Jiwa'],
    [18, 'Buku KTP dan KK', 'Penduduk Memiliki NIK (KTP)', hasNik, 'Jiwa'],
    [19, 'Buku KTP dan KK', 'Penduduk Tercatat dalam No. KK', hasKk, 'Jiwa'],
    [20, 'Sinkronisasi Laporan', 'Total Laporan Penduduk Dibuat', syncLogs.length, 'Laporan'],
    [21, 'Sinkronisasi Laporan', 'Laporan Terkirim ke OpenDK', terkirimCount, 'Laporan'],
  ];

  return {
    induk,
    mutasi,
    rekap,
    sementara,
    syncLogs,
    summaryRows,
    stats: {
      totalInduk: induk.length,
      totalL,
      totalP,
      totalWni,
      totalWna,
      uniqueKk,
      totalMutasi: mutasi.length,
      totalMutasiLahir,
      totalMutasiDatang,
      totalMutasiPindah,
      totalMutasiMati,
      totalSementara: sementara.length,
      hasNik,
      hasKk,
      totalDusun: rekap.length,
      totalSync: syncLogs.length,
      terkirimCount,
    },
  };
}

export function buildCombinedLaporanPendudukExcelOptions(
  input: CombinedLaporanInput
): ExcelTemplateOptions {
  const data = resolveCombinedData(input);
  const periode = input.periodeLabel || 'Semua Periode';

  const extraSheets: ExcelSheetSpec[] = [
    {
      sheetName: 'Buku Induk Penduduk',
      title: 'Buku Induk Penduduk',
      subtitle: `Gabungan Administrasi Penduduk — ${periode}`,
      headers: [
        'NO',
        'NAMA LENGKAP',
        'JENIS KELAMIN',
        'STATUS PERKAWINAN',
        'TEMPAT LAHIR',
        'TGL LAHIR',
        'AGAMA',
        'PENDIDIKAN TERAKHIR',
        'PEKERJAAN',
        'DAPAT MEMBACA',
        'KEWARGANEGARAAN',
        'ALAMAT LENGKAP',
        'KEDUDUKAN KELUARGA',
        'NIK',
        'NO. KK',
        'KET',
      ],
      rows: data.induk.map((r, i) => [
        i + 1,
        r.nama,
        r.jk,
        r.statusKawin,
        r.tempatLahir || '-',
        fmtDate(r.tanggalLahir),
        r.agama,
        r.pendidikan,
        r.pekerjaan,
        r.dapatMembaca || 'Latin',
        r.kewarganegaraan,
        r.alamat || '-',
        r.kedudukanKeluarga,
        r.nik || '-',
        r.noKk || '-',
        r.ket || '-',
      ]),
      summaryRow: ['', `TOTAL: ${data.induk.length} jiwa`, '', '', '', '', '', '', '', '', '', '', '', '', '', ''],
    },
    {
      sheetName: 'Buku Mutasi Penduduk',
      title: 'Buku Mutasi Penduduk',
      subtitle: `Gabungan Administrasi Penduduk — ${periode}`,
      headers: [
        'NO',
        'NAMA LENGKAP / PANGGILAN',
        'TEMPAT LAHIR',
        'TGL LAHIR',
        'JENIS KELAMIN',
        'KEWARGANEGARAAN',
        'DATANG DARI',
        'TGL DATANG',
        'PINDAH KE',
        'TGL PINDAH',
        'MENINGGAL',
        'TGL MENINGGAL',
        'KET',
      ],
      rows: data.mutasi.map((r, i) => [
        i + 1,
        r.nama,
        r.tempatLahir || '-',
        fmtDate(r.tanggalLahir),
        r.jk,
        r.kewarganegaraan,
        r.datangDari || '-',
        fmtDate(r.tanggalDatang || r.tglDatang),
        r.pindahKe || '-',
        fmtDate(r.tanggalPindah || r.tglPindah),
        r.meninggal || '-',
        fmtDate(r.tanggalMeninggal || r.tglMeninggal),
        r.ket || '-',
      ]),
      summaryRow: ['', `TOTAL: ${data.mutasi.length} mutasi`, '', '', '', '', '', '', '', '', '', '', ''],
    },
    {
      sheetName: 'Buku Rekapitulasi',
      title: 'Buku Rekapitulasi Jumlah Penduduk',
      subtitle: `Gabungan Administrasi Penduduk — ${periode}`,
      headers: [
        'NO',
        'NAMA DUSUN / LINGKUNGAN',
        'AWAL WNA L',
        'AWAL WNA P',
        'AWAL WNI L',
        'AWAL WNI P',
        'AWAL KK',
        'AWAL ANGGOTA',
        'AWAL JIWA',
        'LAHIR WNA L',
        'LAHIR WNA P',
        'LAHIR WNI L',
        'LAHIR WNI P',
        'DATANG WNA L',
        'DATANG WNA P',
        'DATANG WNI L',
        'DATANG WNI P',
        'MATI WNA L',
        'MATI WNA P',
        'MATI WNI L',
        'MATI WNI P',
        'PINDAH WNA L',
        'PINDAH WNA P',
        'PINDAH WNI L',
        'PINDAH WNI P',
        'AKHIR WNA L',
        'AKHIR WNA P',
        'AKHIR WNI L',
        'AKHIR WNI P',
        'AKHIR KK',
        'AKHIR ANGGOTA',
        'AKHIR JIWA',
        'KET',
      ],
      rows: data.rekap.map((r, i) => [
        i + 1,
        r.dusun,
        r.awalWnaL,
        r.awalWnaP,
        r.awalWniL,
        r.awalWniP,
        r.awalKk,
        r.awalAnggota,
        r.awalJiwa,
        r.lahirWnaL,
        r.lahirWnaP,
        r.lahirWniL,
        r.lahirWniP,
        r.datangWnaL,
        r.datangWnaP,
        r.datangWniL,
        r.datangWniP,
        r.matiWnaL,
        r.matiWnaP,
        r.matiWniL,
        r.matiWniP,
        r.pindahWnaL,
        r.pindahWnaP,
        r.pindahWniL,
        r.pindahWniP,
        r.akhirWnaL,
        r.akhirWnaP,
        r.akhirWniL,
        r.akhirWniP,
        r.akhirKk,
        r.akhirAnggota,
        r.akhirJiwa,
        r.ket || '-',
      ]),
    },
    {
      sheetName: 'Penduduk Sementara',
      title: 'Buku Penduduk Sementara',
      subtitle: `Gabungan Administrasi Penduduk — ${periode}`,
      headers: [
        'NO',
        'NAMA LENGKAP',
        'JK',
        'NO. IDENTITAS',
        'TEMPAT LAHIR',
        'TGL LAHIR',
        'PEKERJAAN',
        'KEWARGANEGARAAN',
        'DATANG DARI',
        'MAKSUD & TUJUAN',
        'NAMA & ALAMAT YANG DIDATANGI',
        'TGL DATANG',
        'TGL PERGI',
        'KET',
      ],
      rows: data.sementara.map((r, i) => [
        i + 1,
        r.nama,
        r.jk,
        r.noIdentitas || '-',
        r.tempatLahir || '-',
        fmtDate(r.tanggalLahir),
        r.pekerjaan || '-',
        r.kewarganegaraan,
        r.datangDari || '-',
        r.maksudTujuan || '-',
        r.namaAlamatDidatangi || '-',
        fmtDate(r.tglDatang),
        fmtDate(r.tglPergi),
        r.ket || '-',
      ]),
    },
    {
      sheetName: 'Buku KTP dan KK',
      title: 'Buku Kartu Tanda Penduduk (KTP) dan Kartu Keluarga (KK)',
      subtitle: `Gabungan Administrasi Penduduk — ${periode}`,
      headers: [
        'NO',
        'NO. KK',
        'NAMA LENGKAP',
        'NIK',
        'JK',
        'TEMPAT LAHIR',
        'TGL LAHIR',
        'GOL. DARAH',
        'AGAMA',
        'PENDIDIKAN',
        'PEKERJAAN',
        'ALAMAT',
        'STATUS PERKAWINAN',
        'TEMPAT DIKELUARKAN',
        'TGL DIKELUARKAN',
        'STATUS HUB. KELUARGA',
        'KEWARGANEGARAAN',
        'NAMA AYAH',
        'NAMA IBU',
        'TGL MULAI DI DESA',
        'KET',
      ],
      rows: data.induk.map((r, i) => [
        i + 1,
        r.noKk || '-',
        r.nama,
        r.nik || '-',
        r.jk,
        r.tempatLahir || '-',
        fmtDate(r.tanggalLahir),
        r.golDarah || '-',
        r.agama,
        r.pendidikan,
        r.pekerjaan,
        r.alamat || '-',
        r.statusKawin,
        r.tempatDikeluarkan || '-',
        fmtDate(r.tanggalDikeluarkan),
        r.kedudukanKeluarga,
        r.kewarganegaraan,
        r.namaAyah || '-',
        r.namaIbu || '-',
        fmtDate(r.tanggalMulaiDesa),
        r.ket || '-',
      ]),
    },
    {
      sheetName: 'Riwayat Sinkronisasi',
      title: 'Riwayat Sinkronisasi Laporan Penduduk',
      subtitle: `Daftar Laporan Terarsip — ${periode}`,
      headers: ['NO', 'JUDUL', 'BULAN', 'TAHUN', 'TANGGAL UPLOAD', 'TANGGAL KIRIM', 'CATATAN'],
      rows: data.syncLogs.map((r, i) => [
        i + 1,
        r.judul,
        r.bulan,
        r.tahun,
        fmtDate(r.tanggalUpload),
        r.tanggalKirim ? fmtDate(r.tanggalKirim) : '-',
        r.catatan || 'Ringkasan gabungan seluruh buku administrasi penduduk',
      ]),
    },
  ];

  return {
    filename: input.filename || 'laporan-penduduk-gabungan',
    sheetName: 'Ringkasan Laporan',
    title: input.title || 'Laporan Penduduk (Gabungan & Ringkasan Administrasi Penduduk)',
    subtitle: `Periode: ${periode} — Meliputi Buku Induk, Mutasi, Rekapitulasi, Penduduk Sementara, dan KTP/KK`,
    identity: input.identity,
    meta: [
      { label: 'Total Penduduk (Induk)', value: `${data.stats.totalInduk} jiwa (${data.stats.totalL} L / ${data.stats.totalP} P)` },
      { label: 'Jumlah KK Unik', value: `${data.stats.uniqueKk} KK` },
      { label: 'Total Mutasi', value: `${data.stats.totalMutasi} peristiwa` },
      { label: 'Penduduk Sementara', value: `${data.stats.totalSementara} jiwa` },
    ],
    headers: ['NO', 'SUMBER BUKU ADMINISTRASI', 'URAIAN RINGKASAN', 'JUMLAH', 'SATUAN'],
    rows: data.summaryRows,
    extraSheets,
  };
}

export function buildCombinedLaporanPendudukPrintOptions(
  input: CombinedLaporanInput
): PrintTemplateOptions {
  const data = resolveCombinedData(input);
  const periode = input.periodeLabel || 'Semua Periode';

  return {
    title: input.title || 'Laporan Penduduk (Gabungan Administrasi Penduduk)',
    subtitle: `Ringkasan Terpadu Seluruh Buku Administrasi Penduduk — ${periode}`,
    identity: input.identity,
    officials: input.officials,
    orientation: 'portrait',
    summaryCards: [
      { label: 'Penduduk Induk', value: `${data.stats.totalInduk} jiwa` },
      { label: 'Jumlah KK', value: `${data.stats.uniqueKk} KK` },
      { label: 'Total Mutasi', value: `${data.stats.totalMutasi} data` },
      { label: 'Penduduk Sementara', value: `${data.stats.totalSementara} jiwa` },
    ],
    columns: [
      { label: 'No', align: 'center', mono: true, width: '44px' },
      { label: 'Sumber Buku Administrasi', align: 'left' },
      { label: 'Uraian Ringkasan', align: 'left' },
      { label: 'Jumlah', align: 'right', mono: true, width: '80px' },
      { label: 'Satuan', align: 'center', width: '90px' },
    ],
    rows: data.summaryRows,
    notes:
      'Laporan ini merupakan gabungan ringkasan dari Buku Induk Penduduk, Buku Mutasi Penduduk, Buku Rekapitulasi Jumlah Penduduk, Buku Penduduk Sementara, dan Buku KTP & KK.',
  };
}
