import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type Request, type Response } from 'express';
import { createServer as createViteServer } from 'vite';

type KerjasamaStatus = 'Belum Terdaftar' | 'Menunggu Verifikasi' | 'Terdaftar';

interface StoredKerjasamaRecord {
  status: Exclude<KerjasamaStatus, 'Belum Terdaftar'>;
  nomorRegistrasi: string;
  namaDesa: string;
  kodeDesa: string;
  kecamatan: string;
  kabupaten: string;
  provinsi: string;
  alamatKantor: string;
  namaKepalaDesa: string;
  email: string;
  domain: string;
  telepon: string;
  dokumenNama: string;
  dokumenMime: string;
  dokumenUkuranBytes: number;
  dokumenUkuran: string;
  storedFileName: string;
  tanggalDaftar: string;
  tanggalDiperbarui: string;
  tanggalVerifikasi: string | null;
  terakhirKirimVerifikasi: string | null;
  emailTerverifikasi: boolean;
  setujuSk: boolean;
}

const MAX_FILE_SIZE_BYTES = 2 * 1024 * 1024; // 2 MB
const DATA_DIR = path.resolve(process.cwd(), 'data');
const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');
const DB_FILE = path.join(DATA_DIR, 'kerjasama.json');

const ALLOWED_MIME_EXTENSIONS = new Map<string, string[]>([
  ['application/pdf', ['.pdf']],
  ['image/jpeg', ['.jpg', '.jpeg']],
  ['image/png', ['.png']],
]);

const EXTENSION_TO_MIME = new Map<string, string>([
  ['.pdf', 'application/pdf'],
  ['.jpg', 'image/jpeg'],
  ['.jpeg', 'image/jpeg'],
  ['.png', 'image/png'],
]);

const recentIdempotencyKeys = new Map<string, number>();
let writeInProgress = false;

function ensureDirs(): void {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

function formatBytesID(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.max(1, Math.round(kb))} KB`;
  return `${(kb / 1024).toFixed(2).replace('.', ',')} MB`;
}

function formatDateTimeID(date: Date = new Date()): string {
  return date.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatDateID(date: Date = new Date()): string {
  return date.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
}

function sanitizeDisplayFileName(name: string): string {
  const base = path.basename(name || 'dokumen-kesepakatan.pdf');
  const cleaned = base.replace(/[^\w.\- ()]/g, '_').trim();
  return cleaned.slice(0, 120) || 'dokumen-kesepakatan.pdf';
}

function normalizeDomain(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/\/.*$/, '')
    .replace(/:\d+$/, '');
}

function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value);
}

function isValidDomain(raw: string): boolean {
  const normalized = normalizeDomain(raw);
  if (!normalized || normalized.length > 180) return false;
  if (/\s/.test(normalized)) return false;
  // Allow valid hostnames with at least one dot (e.g. namadesa.desa.id)
  return /^(?!-)[a-z0-9-]{1,63}(?<!-)(\.(?!-)[a-z0-9-]{1,63}(?<!-))+$/i.test(
    normalized
  );
}

function isValidPhone(raw: string): boolean {
  const trimmed = raw.trim();
  if (!/^[+]?[\d\s\-()]+$/.test(trimmed)) return false;
  const digits = trimmed.replace(/\D/g, '');
  return digits.length >= 8 && digits.length <= 15;
}

function detectMimeFromMagicBytes(buf: Buffer): string | null {
  if (buf.length < 4) return null;
  // PDF: %PDF
  if (buf[0] === 0x25 && buf[1] === 0x50 && buf[2] === 0x44 && buf[3] === 0x46) {
    return 'application/pdf';
  }
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return 'image/jpeg';
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf.length >= 8 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return 'image/png';
  }
  return null;
}

function readStoredRecord(): StoredKerjasamaRecord | null {
  try {
    if (!fs.existsSync(DB_FILE)) return null;
    const raw = fs.readFileSync(DB_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as StoredKerjasamaRecord;
    if (!parsed || typeof parsed !== 'object' || !parsed.storedFileName) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function writeStoredRecordAtomic(record: StoredKerjasamaRecord): void {
  ensureDirs();
  const tmpFile = `${DB_FILE}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(record, null, 2), 'utf-8');
  fs.renameSync(tmpFile, DB_FILE);
}

function resolveUploadPath(storedFileName: string): string | null {
  const safeBase = path.basename(storedFileName);
  const fullPath = path.resolve(UPLOADS_DIR, safeBase);
  if (!fullPath.startsWith(path.resolve(UPLOADS_DIR) + path.sep)) {
    return null;
  }
  return fullPath;
}

function removeStoredFile(storedFileName: string | undefined): void {
  if (!storedFileName) return;
  const fullPath = resolveUploadPath(storedFileName);
  if (fullPath && fs.existsSync(fullPath)) {
    try {
      fs.unlinkSync(fullPath);
    } catch {
      // Ignore cleanup errors
    }
  }
}

function toPublicRecord(rec: StoredKerjasamaRecord) {
  const docPath = resolveUploadPath(rec.storedFileName);
  const fileExists = Boolean(docPath && fs.existsSync(docPath));
  return {
    status: rec.status,
    nomorRegistrasi: rec.nomorRegistrasi,
    namaDesa: rec.namaDesa,
    kodeDesa: rec.kodeDesa,
    kecamatan: rec.kecamatan,
    kabupaten: rec.kabupaten,
    provinsi: rec.provinsi,
    alamatKantor: rec.alamatKantor,
    namaKepalaDesa: rec.namaKepalaDesa,
    email: rec.email,
    domain: rec.domain,
    telepon: rec.telepon,
    dokumenNama: rec.dokumenNama,
    dokumenMime: rec.dokumenMime,
    dokumenUkuranBytes: rec.dokumenUkuranBytes,
    dokumenUkuran: rec.dokumenUkuran,
    dokumenTersedia: fileExists,
    dokumenUrl: `/api/kerjasama/document?v=${encodeURIComponent(rec.storedFileName)}`,
    tanggalDaftar: rec.tanggalDaftar,
    tanggalDiperbarui: rec.tanggalDiperbarui,
    tanggalVerifikasi: rec.tanggalVerifikasi,
    terakhirKirimVerifikasi: rec.terakhirKirimVerifikasi,
    emailTerverifikasi: rec.emailTerverifikasi,
    setujuSk: rec.setujuSk,
  };
}

function cleanExpiredIdempotencyKeys(): void {
  const cutoff = Date.now() - 5 * 60 * 1000;
  for (const [key, timestamp] of recentIdempotencyKeys.entries()) {
    if (timestamp < cutoff) {
      recentIdempotencyKeys.delete(key);
    }
  }
}

interface ParsedUpload {
  buffer: Buffer;
  mime: string;
  displayName: string;
  extension: string;
}

function validateAndDecodeUpload(
  dokumenBase64: unknown,
  dokumenNama: unknown,
  dokumenMime: unknown
): { upload?: ParsedUpload; error?: string; status?: number } {
  if (typeof dokumenBase64 !== 'string' || !dokumenBase64.trim()) {
    return {
      error: 'Dokumen Kesepakatan Kerjasama wajib diunggah.',
      status: 400,
    };
  }

  const displayName = sanitizeDisplayFileName(
    typeof dokumenNama === 'string' ? dokumenNama : 'dokumen-kesepakatan.pdf'
  );
  const ext = path.extname(displayName).toLowerCase();
  const mimeFromExt = EXTENSION_TO_MIME.get(ext);
  if (!mimeFromExt) {
    return {
      error: 'Format berkas tidak didukung. Unggah berkas berformat PDF, JPG, atau PNG.',
      status: 415,
    };
  }

  const cleanBase64 = dokumenBase64.includes(',')
    ? dokumenBase64.slice(dokumenBase64.indexOf(',') + 1)
    : dokumenBase64;

  // Quick pre-check before decoding huge payloads
  const approxBytes = Math.floor((cleanBase64.length * 3) / 4);
  if (approxBytes > MAX_FILE_SIZE_BYTES + 1024) {
    return {
      error: 'Ukuran berkas melebihi batas maksimal 2 MB.',
      status: 413,
    };
  }

  let buffer: Buffer;
  try {
    buffer = Buffer.from(cleanBase64, 'base64');
  } catch {
    return {
      error: 'Berkas dokumen tidak dapat dibaca. Silakan pilih ulang berkas.',
      status: 400,
    };
  }

  if (buffer.length === 0) {
    return {
      error: 'Berkas dokumen kosong atau rusak.',
      status: 400,
    };
  }

  if (buffer.length > MAX_FILE_SIZE_BYTES) {
    return {
      error: `Ukuran berkas (${formatBytesID(buffer.length)}) melebihi batas maksimal 2 MB.`,
      status: 413,
    };
  }

  const declaredMime = typeof dokumenMime === 'string' ? dokumenMime.toLowerCase() : '';
  if (declaredMime && !ALLOWED_MIME_EXTENSIONS.has(declaredMime)) {
    return {
      error: 'Tipe berkas tidak diizinkan. Gunakan hanya PDF, JPG, atau PNG.',
      status: 415,
    };
  }

  const detectedMime = detectMimeFromMagicBytes(buffer);
  if (!detectedMime || !ALLOWED_MIME_EXTENSIONS.has(detectedMime)) {
    return {
      error: 'Isi berkas tidak sesuai dengan format PDF, JPG, atau PNG yang valid.',
      status: 415,
    };
  }

  const allowedExts = ALLOWED_MIME_EXTENSIONS.get(detectedMime) ?? [];
  if (!allowedExts.includes(ext)) {
    return {
      error: 'Ekstensi berkas tidak cocok dengan isi dokumen yang diunggah.',
      status: 415,
    };
  }

  return {
    upload: {
      buffer,
      mime: detectedMime,
      displayName,
      extension: allowedExts[0],
    },
  };
}

function handleSaveRegistration(isUpdate: boolean) {
  return (req: Request, res: Response) => {
    cleanExpiredIdempotencyKeys();

    if (writeInProgress) {
      res.status(409).json({
        error: 'Permintaan pendaftaran sebelumnya masih diproses. Mohon tunggu sebentar.',
      });
      return;
    }

    const idempotencyKey =
      typeof req.body?.idempotencyKey === 'string' ? req.body.idempotencyKey.trim() : '';
    if (idempotencyKey && recentIdempotencyKeys.has(idempotencyKey)) {
      const existingNow = readStoredRecord();
      if (existingNow) {
        res.status(200).json({
          status: existingNow.status,
          record: toPublicRecord(existingNow),
          duplicateIgnored: true,
        });
        return;
      }
    }

    const existing = readStoredRecord();
    if (isUpdate && !existing) {
      res.status(404).json({
        error: 'Data pendaftaran kerjasama belum ditemukan. Silakan lakukan pendaftaran baru.',
      });
      return;
    }

    const fieldErrors: Record<string, string> = {};
    const body = req.body ?? {};

    const namaKepalaDesa =
      typeof body.namaKepalaDesa === 'string' ? body.namaKepalaDesa.trim() : '';
    const email = typeof body.email === 'string' ? body.email.trim() : '';
    const rawDomain = typeof body.domain === 'string' ? body.domain.trim() : '';
    const domain = normalizeDomain(rawDomain);
    const telepon = typeof body.telepon === 'string' ? body.telepon.trim() : '';
    const setujuSk = body.setujuSk === true;

    if (!namaKepalaDesa || namaKepalaDesa === '-' || namaKepalaDesa.length < 3) {
      fieldErrors.namaKepalaDesa =
        'Nama lengkap Kepala Desa wajib diisi (minimal 3 karakter).';
    } else if (namaKepalaDesa.length > 120) {
      fieldErrors.namaKepalaDesa = 'Nama Kepala Desa maksimal 120 karakter.';
    }

    if (!email) {
      fieldErrors.email = 'Alamat Email Desa wajib diisi.';
    } else if (!isValidEmail(email) || email.length > 160) {
      fieldErrors.email =
        'Format Email Desa tidak valid (contoh: pemdes@namadesa.desa.id).';
    }

    if (!rawDomain) {
      fieldErrors.domain = 'Domain Website Desa wajib diisi.';
    } else if (!isValidDomain(rawDomain)) {
      fieldErrors.domain =
        'Format Domain Website Desa tidak valid (contoh: namadesa.desa.id).';
    }

    if (!telepon) {
      fieldErrors.telepon = 'Nomor Telepon / WhatsApp wajib diisi.';
    } else if (!isValidPhone(telepon)) {
      fieldErrors.telepon =
        'Format Nomor Telepon / WA tidak valid (8–15 digit, contoh: 081234567890).';
    }

    if (!setujuSk) {
      fieldErrors.setujuSk =
        'Anda wajib mencentang persetujuan Syarat dan Ketentuan sebelum mengajukan.';
    }

    const hasNewUpload =
      typeof body.dokumenBase64 === 'string' && body.dokumenBase64.trim().length > 0;

    let parsedUpload: ParsedUpload | undefined;
    let uploadErrorStatus = 400;

    if (hasNewUpload) {
      const check = validateAndDecodeUpload(
        body.dokumenBase64,
        body.dokumenNama,
        body.dokumenMime
      );
      if (check.error) {
        fieldErrors.dokumen = check.error;
        uploadErrorStatus = check.status ?? 400;
      } else {
        parsedUpload = check.upload;
      }
    } else if (!isUpdate || !existing?.storedFileName) {
      fieldErrors.dokumen =
        'Dokumen Kesepakatan Kerjasama wajib diunggah (format PDF, JPG, atau PNG, maks. 2 MB).';
    }

    if (Object.keys(fieldErrors).length > 0) {
      const firstError = Object.values(fieldErrors)[0];
      res.status(uploadErrorStatus !== 400 && fieldErrors.dokumen ? uploadErrorStatus : 400).json({
        error: firstError,
        fieldErrors,
      });
      return;
    }

    writeInProgress = true;
    try {
      ensureDirs();
      let storedFileName = existing?.storedFileName ?? '';
      let dokumenNama = existing?.dokumenNama ?? '';
      let dokumenMime = existing?.dokumenMime ?? '';
      let dokumenUkuranBytes = existing?.dokumenUkuranBytes ?? 0;
      let dokumenUkuran = existing?.dokumenUkuran ?? '';
      const oldFileToDelete = parsedUpload && existing ? existing.storedFileName : undefined;

      if (parsedUpload) {
        storedFileName = `${crypto.randomUUID()}${parsedUpload.extension}`;
        const destPath = resolveUploadPath(storedFileName);
        if (!destPath) {
          res.status(500).json({ error: 'Gagal menentukan lokasi penyimpanan dokumen.' });
          return;
        }
        fs.writeFileSync(destPath, parsedUpload.buffer);
        dokumenNama = parsedUpload.displayName;
        dokumenMime = parsedUpload.mime;
        dokumenUkuranBytes = parsedUpload.buffer.length;
        dokumenUkuran = formatBytesID(parsedUpload.buffer.length);
      }

      const now = new Date();
      const emailChanged = existing ? existing.email.toLowerCase() !== email.toLowerCase() : true;
      const keepVerified = Boolean(isUpdate && existing && existing.emailTerverifikasi && !emailChanged);
      const nextStatus: Exclude<KerjasamaStatus, 'Belum Terdaftar'> = keepVerified
        ? 'Terdaftar'
        : 'Menunggu Verifikasi';

      const year = now.getFullYear();
      const randCode = crypto.randomBytes(3).toString('hex').toUpperCase();

      const nextRecord: StoredKerjasamaRecord = {
        status: nextStatus,
        nomorRegistrasi: existing?.nomorRegistrasi || `KJS-${year}-${randCode}`,
        namaDesa:
          typeof body.namaDesa === 'string' && body.namaDesa.trim()
            ? body.namaDesa.trim().slice(0, 120)
            : existing?.namaDesa || 'Desa',
        kodeDesa:
          typeof body.kodeDesa === 'string' && body.kodeDesa.trim()
            ? body.kodeDesa.trim().slice(0, 40)
            : existing?.kodeDesa || '-',
        kecamatan:
          typeof body.kecamatan === 'string' ? body.kecamatan.trim().slice(0, 120) : '-',
        kabupaten:
          typeof body.kabupaten === 'string' ? body.kabupaten.trim().slice(0, 120) : '-',
        provinsi:
          typeof body.provinsi === 'string' ? body.provinsi.trim().slice(0, 120) : '-',
        alamatKantor:
          typeof body.alamatKantor === 'string'
            ? body.alamatKantor.trim().slice(0, 260)
            : '-',
        namaKepalaDesa,
        email,
        domain,
        telepon,
        dokumenNama,
        dokumenMime,
        dokumenUkuranBytes,
        dokumenUkuran,
        storedFileName,
        tanggalDaftar: existing && isUpdate ? existing.tanggalDaftar : formatDateID(now),
        tanggalDiperbarui: formatDateTimeID(now),
        tanggalVerifikasi: keepVerified ? existing?.tanggalVerifikasi ?? null : null,
        terakhirKirimVerifikasi: keepVerified
          ? existing?.terakhirKirimVerifikasi ?? null
          : formatDateTimeID(now),
        emailTerverifikasi: keepVerified,
        setujuSk: true,
      };

      writeStoredRecordAtomic(nextRecord);
      if (oldFileToDelete && oldFileToDelete !== storedFileName) {
        removeStoredFile(oldFileToDelete);
      }

      if (idempotencyKey) {
        recentIdempotencyKeys.set(idempotencyKey, Date.now());
      }

      res.status(isUpdate ? 200 : 201).json({
        status: nextRecord.status,
        record: toPublicRecord(nextRecord),
        emailChanged,
        message: keepVerified
          ? 'Pembaruan data pendaftaran kerjasama berhasil disimpan.'
          : 'Pengajuan pendaftaran kerjasama berhasil dikirim. Silakan lakukan verifikasi email untuk mengaktifkan status kerjasama.',
      });
    } catch {
      res.status(500).json({
        error:
          'Terjadi kendala saat menyimpan data dan berkas ke server. Silakan coba beberapa saat lagi.',
      });
    } finally {
      writeInProgress = false;
    }
  };
}

async function startServer(): Promise<void> {
  ensureDirs();
  const app = express();
  app.disable('x-powered-by');

  app.use(express.json({ limit: '4mb' }));

  app.use((err: unknown, _req: Request, res: Response, next: express.NextFunction) => {
    if (err && typeof err === 'object' && 'type' in err && err.type === 'entity.too.large') {
      res.status(413).json({
        error: 'Ukuran dokumen yang diunggah melebihi batas maksimal 2 MB.',
        fieldErrors: {
          dokumen: 'Ukuran berkas melebihi batas maksimal 2 MB.',
        },
      });
      return;
    }
    next(err);
  });

  app.get('/api/kerjasama', (_req: Request, res: Response) => {
    const rec = readStoredRecord();
    if (!rec) {
      res.json({
        status: 'Belum Terdaftar' as KerjasamaStatus,
        record: null,
      });
      return;
    }
    res.json({
      status: rec.status,
      record: toPublicRecord(rec),
    });
  });

  app.post('/api/kerjasama', handleSaveRegistration(false));
  app.put('/api/kerjasama', handleSaveRegistration(true));

  app.get('/api/kerjasama/document', (req: Request, res: Response) => {
    const rec = readStoredRecord();
    if (!rec) {
      res.status(404).json({ error: 'Dokumen kesepakatan tidak ditemukan.' });
      return;
    }
    const filePath = resolveUploadPath(rec.storedFileName);
    if (!filePath || !fs.existsSync(filePath)) {
      res.status(404).json({ error: 'Berkas dokumen tidak tersedia di penyimpanan server.' });
      return;
    }
    const download = req.query.download === '1';
    const disposition = download ? 'attachment' : 'inline';
    res.setHeader('Content-Type', rec.dokumenMime || 'application/octet-stream');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader(
      'Content-Disposition',
      `${disposition}; filename="${sanitizeDisplayFileName(rec.dokumenNama)}"`
    );
    res.sendFile(filePath);
  });

  app.post('/api/kerjasama/verify-email', (_req: Request, res: Response) => {
    const rec = readStoredRecord();
    if (!rec) {
      res.status(404).json({ error: 'Data pendaftaran belum tersedia.' });
      return;
    }
    const now = new Date();
    const updated: StoredKerjasamaRecord = {
      ...rec,
      status: 'Terdaftar',
      emailTerverifikasi: true,
      tanggalVerifikasi: formatDateTimeID(now),
      tanggalDiperbarui: formatDateTimeID(now),
    };
    writeStoredRecordAtomic(updated);
    res.json({
      status: updated.status,
      record: toPublicRecord(updated),
      message: `Email ${updated.email} berhasil diverifikasi. Status kerjasama desa kini Terdaftar.`,
    });
  });

  app.post('/api/kerjasama/resend-verification', (_req: Request, res: Response) => {
    const rec = readStoredRecord();
    if (!rec) {
      res.status(404).json({ error: 'Data pendaftaran belum tersedia.' });
      return;
    }
    const now = new Date();
    const updated: StoredKerjasamaRecord = {
      ...rec,
      terakhirKirimVerifikasi: formatDateTimeID(now),
    };
    writeStoredRecordAtomic(updated);
    res.json({
      status: updated.status,
      record: toPublicRecord(updated),
      message: `Tautan verifikasi email telah dikirim ulang ke ${updated.email}.`,
    });
  });

  app.delete('/api/kerjasama', (_req: Request, res: Response) => {
    const existing = readStoredRecord();
    if (existing) {
      removeStoredFile(existing.storedFileName);
    }
    if (fs.existsSync(DB_FILE)) {
      fs.unlinkSync(DB_FILE);
    }
    res.json({
      status: 'Belum Terdaftar' as KerjasamaStatus,
      record: null,
      message: 'Data pendaftaran kerjasama telah dihapus.',
    });
  });

  // =========================================================================
  // WILAYAH INDONESIA (Kepmendagri 2025) & SINKRONISASI PANTAU OPENSID
  // =========================================================================
  const WILAYAH_DB_FILE = path.join(DATA_DIR, 'wilayah-indonesia.json');
  const PANTAU_BASE_URL = 'https://pantau.opensid.my.id';
  const PANTAU_CACHE_TTL_MS = 10 * 60 * 1000;
  const PANTAU_SYNC_COOLDOWN_MS = 15 * 1000;

  interface WilayahMeta {
    sumber: string;
    provinsiCount: number;
    kabupatenCount: number;
    kecamatanCount: number;
    desaCount: number;
    kodeposMapped: number;
    updatedAt: string;
  }

  interface RawWilayahFile {
    meta: WilayahMeta;
    provinsi: [string, string, number, number][];
    kabupaten: [string, string, number, number][];
    kecamatan: [string, string][];
    desa: [string, string, string][];
  }

  interface WilayahProvinsiItem {
    kode: string;
    nama: string;
    lat: number;
    lng: number;
  }

  interface WilayahKabupatenItem {
    kode: string;
    kodeProvinsi: string;
    nama: string;
    lat: number;
    lng: number;
  }

  interface WilayahKecamatanItem {
    kode: string;
    kodeKabupaten: string;
    kodeProvinsi: string;
    nama: string;
  }

  interface WilayahDesaSearchRow {
    kodeDesa: string;
    kodeDesaFormatted: string;
    kodeBpsDesa: string;
    namaDesa: string;
    kodeKecamatan: string;
    namaKecamatan: string;
    kodeKabupaten: string;
    namaKabupaten: string;
    kodeProvinsi: string;
    namaProvinsi: string;
    kodePos: string;
    koordinat: [number, number];
    label: string;
    sumber: 'kemendagri' | 'pantau';
    versiOpenSid?: string;
    tglAksesTerakhir?: string;
    searchText: string;
  }

  interface PantauSummaryCache {
    fetchedAt: number;
    provinsiTotal: number;
    kabupatenTotal: number;
    kecamatanTotal: number;
    desaTotal: number;
    desaAktifAkses6: number;
    status: 'ok' | 'unavailable';
    lastError?: string;
  }

  function stripDots(code: string): string {
    return code.replace(/\./g, '');
  }

  function stripHtmlTags(input: unknown): string {
    if (typeof input !== 'string') return '';
    return input.replace(/<[^>]*>/g, '').trim();
  }

  function normalizeWilayahName(name: string): string {
    return name
      .toLowerCase()
      .replace(/^(kabupaten|kab\.?|kota|desa|kelurahan|kel\.?|kecamatan|kec\.?)\s+/i, '')
      .replace(/[^a-z0-9]+/g, ' ')
      .trim();
  }

  function toTitleCaseID(input: string): string {
    const cleaned = input.trim();
    if (!cleaned) return '';
    return cleaned
      .toLowerCase()
      .replace(/\b([a-z])/g, (m) => m.toUpperCase())
      .replace(/\bDki\b/g, 'DKI')
      .replace(/\bDi\b/g, 'DI')
      .replace(/\bDiy\b/g, 'DIY')
      .replace(/\bNtb\b/g, 'NTB')
      .replace(/\bNtt\b/g, 'NTT');
  }

  let wilayahLoaded = false;
  let wilayahMeta: WilayahMeta = {
    sumber: 'Kepmendagri No. 300.2.2-2138 Tahun 2025',
    provinsiCount: 0,
    kabupatenCount: 0,
    kecamatanCount: 0,
    desaCount: 0,
    kodeposMapped: 0,
    updatedAt: new Date().toISOString(),
  };
  let provinsiList: WilayahProvinsiItem[] = [];
  let kabupatenList: WilayahKabupatenItem[] = [];
  let kecamatanList: WilayahKecamatanItem[] = [];
  let desaSearchList: WilayahDesaSearchRow[] = [];
  const provMap = new Map<string, WilayahProvinsiItem>();
  const kabMap = new Map<string, WilayahKabupatenItem>();
  const kecMap = new Map<string, WilayahKecamatanItem>();
  const desaByKecAndName = new Map<string, WilayahDesaSearchRow>();

  function loadWilayahDataset(): void {
    if (wilayahLoaded) return;
    wilayahLoaded = true;
    try {
      if (!fs.existsSync(WILAYAH_DB_FILE)) {
        console.warn('Wilayah dataset file not found:', WILAYAH_DB_FILE);
        return;
      }
      const raw = JSON.parse(fs.readFileSync(WILAYAH_DB_FILE, 'utf-8')) as RawWilayahFile;
      wilayahMeta = raw.meta;

      provinsiList = raw.provinsi.map(([kode, nama, lat, lng]) => {
        const item = { kode, nama, lat, lng };
        provMap.set(kode, item);
        return item;
      });

      kabupatenList = raw.kabupaten.map(([kode, nama, lat, lng]) => {
        const kodeProvinsi = kode.slice(0, 2);
        const item = { kode, kodeProvinsi, nama, lat, lng };
        kabMap.set(kode, item);
        return item;
      });

      kecamatanList = raw.kecamatan.map(([kode, nama]) => {
        const kodeKabupaten = kode.slice(0, 5);
        const kodeProvinsi = kode.slice(0, 2);
        const item = { kode, kodeKabupaten, kodeProvinsi, nama };
        kecMap.set(kode, item);
        return item;
      });

      desaSearchList = raw.desa.map(([kodeDesaFormatted, namaDesa, kodePos]) => {
        const kodeKecamatan = kodeDesaFormatted.slice(0, 8);
        const kodeKabupaten = kodeDesaFormatted.slice(0, 5);
        const kodeProvinsi = kodeDesaFormatted.slice(0, 2);
        const kec = kecMap.get(kodeKecamatan);
        const kab = kabMap.get(kodeKabupaten);
        const prov = provMap.get(kodeProvinsi);
        const namaKecamatan = kec?.nama ?? '';
        const namaKabupaten = kab?.nama ?? '';
        const namaProvinsi = prov?.nama ?? '';
        const kodeDesa = stripDots(kodeDesaFormatted);
        const label = `${namaDesa} - ${namaKecamatan} - ${namaKabupaten} - ${namaProvinsi}`;
        const row: WilayahDesaSearchRow = {
          kodeDesa,
          kodeDesaFormatted,
          kodeBpsDesa: kodeDesa,
          namaDesa,
          kodeKecamatan: stripDots(kodeKecamatan),
          namaKecamatan,
          kodeKabupaten: stripDots(kodeKabupaten),
          namaKabupaten,
          kodeProvinsi,
          namaProvinsi,
          kodePos: kodePos || '',
          koordinat: [kab?.lat ?? prov?.lat ?? -2.5489, kab?.lng ?? prov?.lng ?? 118.0149],
          label,
          sumber: 'kemendagri',
          searchText: `${namaDesa} ${namaKecamatan} ${namaKabupaten} ${namaProvinsi} ${kodeDesa} ${kodeDesaFormatted}`.toLowerCase(),
        };
        const lookupKey = `${kodeKecamatan}|${normalizeWilayahName(namaDesa)}`;
        if (!desaByKecAndName.has(lookupKey)) {
          desaByKecAndName.set(lookupKey, row);
        }
        return row;
      });
    } catch (err) {
      console.error('Failed to load wilayah dataset:', err);
    }
  }

  let pantauSummaryCache: PantauSummaryCache | null = null;
  let lastPantauManualSyncAt = 0;

  async function fetchPantauSummary(forceRefresh = false): Promise<PantauSummaryCache> {
    const now = Date.now();
    if (
      !forceRefresh &&
      pantauSummaryCache &&
      now - pantauSummaryCache.fetchedAt < PANTAU_CACHE_TTL_MS
    ) {
      return pantauSummaryCache;
    }

    try {
      const summaryUrl = new URL('/api/web/summary', PANTAU_BASE_URL);
      const aktifUrl = new URL('/datatables/pengguna-opensid', PANTAU_BASE_URL);
      aktifUrl.searchParams.set('akses', '6');
      aktifUrl.searchParams.set('draw', '1');
      aktifUrl.searchParams.set('start', '0');
      aktifUrl.searchParams.set('length', '1');

      const [sumRes, aktRes] = await Promise.all([
        fetch(summaryUrl.toString(), {
          headers: { Accept: 'application/json' },
          signal: AbortSignal.timeout(8000),
        }),
        fetch(aktifUrl.toString(), {
          headers: {
            Accept: 'application/json',
            'X-Requested-With': 'XMLHttpRequest',
          },
          signal: AbortSignal.timeout(8000),
        }),
      ]);

      if (!sumRes.ok) {
        throw new Error(`HTTP ${sumRes.status}`);
      }

      const sumJson = (await sumRes.json()) as {
        total?: {
          provinsi?: { total?: number };
          kabupaten?: { total?: number };
          kecamatan?: { total?: number };
          desa?: { total?: number };
        };
      };
      let aktifTotal = 0;
      if (aktRes.ok) {
        const aktJson = (await aktRes.json()) as { recordsTotal?: number };
        aktifTotal = Number(aktJson.recordsTotal ?? 0) || 0;
      }

      pantauSummaryCache = {
        fetchedAt: now,
        provinsiTotal: Number(sumJson.total?.provinsi?.total ?? 0) || 0,
        kabupatenTotal: Number(sumJson.total?.kabupaten?.total ?? 0) || 0,
        kecamatanTotal: Number(sumJson.total?.kecamatan?.total ?? 0) || 0,
        desaTotal: Number(sumJson.total?.desa?.total ?? 0) || 0,
        desaAktifAkses6: aktifTotal,
        status: 'ok',
      };
      return pantauSummaryCache;
    } catch {
      const fallback: PantauSummaryCache = pantauSummaryCache
        ? {
            ...pantauSummaryCache,
            status: 'unavailable',
            lastError: 'Server Pantau OpenSID sedang tidak dapat dihubungi. Menampilkan data terakhir.',
          }
        : {
            fetchedAt: now,
            provinsiTotal: 0,
            kabupatenTotal: 0,
            kecamatanTotal: 0,
            desaTotal: 0,
            desaAktifAkses6: 0,
            status: 'unavailable',
            lastError: 'Server Pantau OpenSID sedang tidak dapat dihubungi.',
          };
      pantauSummaryCache = fallback;
      return fallback;
    }
  }

  function toPublicDesaItem(row: WilayahDesaSearchRow) {
    return {
      kodeDesa: row.kodeDesa,
      kodeDesaFormatted: row.kodeDesaFormatted,
      kodeBpsDesa: row.kodeBpsDesa,
      namaDesa: row.namaDesa,
      kodeKecamatan: row.kodeKecamatan,
      namaKecamatan: row.namaKecamatan,
      kodeKabupaten: row.kodeKabupaten,
      namaKabupaten: row.namaKabupaten,
      kodeProvinsi: row.kodeProvinsi,
      namaProvinsi: row.namaProvinsi,
      kodePos: row.kodePos,
      koordinat: row.koordinat,
      label: row.label,
      sumber: row.sumber,
      versiOpenSid: row.versiOpenSid,
      tglAksesTerakhir: row.tglAksesTerakhir,
    };
  }

  loadWilayahDataset();

  app.get('/api/wilayah/summary', async (req: Request, res: Response) => {
    loadWilayahDataset();
    const includePantau = req.query.pantau !== '0';
    const pantau = includePantau ? await fetchPantauSummary(false) : pantauSummaryCache;
    res.json({
      kemendagri: wilayahMeta,
      pantau,
    });
  });

  app.post('/api/wilayah/sync-pantau', async (_req: Request, res: Response) => {
    loadWilayahDataset();
    const now = Date.now();
    const allowForce = now - lastPantauManualSyncAt >= PANTAU_SYNC_COOLDOWN_MS;
    if (allowForce) {
      lastPantauManualSyncAt = now;
    }
    const pantau = await fetchPantauSummary(allowForce);
    res.json({
      kemendagri: wilayahMeta,
      pantau,
      throttled: !allowForce,
    });
  });

  app.get('/api/wilayah/provinsi', (_req: Request, res: Response) => {
    loadWilayahDataset();
    res.json({ data: provinsiList });
  });

  app.get('/api/wilayah/kabupaten', (req: Request, res: Response) => {
    loadWilayahDataset();
    const kodeProvinsi =
      typeof req.query.kode_provinsi === 'string' ? req.query.kode_provinsi.trim() : '';
    if (kodeProvinsi && !/^\d{2}$/.test(kodeProvinsi)) {
      res.status(400).json({ error: 'Format kode provinsi tidak valid.' });
      return;
    }
    const data = kodeProvinsi
      ? kabupatenList.filter((k) => k.kodeProvinsi === kodeProvinsi)
      : kabupatenList;
    res.json({ data });
  });

  app.get('/api/wilayah/kecamatan', (req: Request, res: Response) => {
    loadWilayahDataset();
    const kodeKabupaten =
      typeof req.query.kode_kabupaten === 'string' ? req.query.kode_kabupaten.trim() : '';
    if (kodeKabupaten && !/^\d{2}\.\d{2}$/.test(kodeKabupaten)) {
      res.status(400).json({ error: 'Format kode kabupaten tidak valid.' });
      return;
    }
    const data = kodeKabupaten
      ? kecamatanList.filter((k) => k.kodeKabupaten === kodeKabupaten)
      : kecamatanList.slice(0, 500);
    res.json({ data });
  });

  app.get('/api/wilayah/search', async (req: Request, res: Response) => {
    loadWilayahDataset();
    const qRaw = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 100) : '';
    const kodeProvinsi =
      typeof req.query.kode_provinsi === 'string' ? req.query.kode_provinsi.trim() : '';
    const kodeKabupaten =
      typeof req.query.kode_kabupaten === 'string' ? req.query.kode_kabupaten.trim() : '';
    const kodeKecamatan =
      typeof req.query.kode_kecamatan === 'string' ? req.query.kode_kecamatan.trim() : '';
    const source = req.query.source === 'pantau' ? 'pantau' : 'semua';
    const aksesRaw = typeof req.query.akses === 'string' ? req.query.akses.trim() : '6';
    const akses = /^\d{1,2}$/.test(aksesRaw) ? aksesRaw : '';

    if (kodeProvinsi && !/^\d{2}$/.test(kodeProvinsi)) {
      res.status(400).json({ error: 'Format kode provinsi tidak valid.' });
      return;
    }
    if (kodeKabupaten && !/^\d{2}\.\d{2}$/.test(kodeKabupaten)) {
      res.status(400).json({ error: 'Format kode kabupaten tidak valid.' });
      return;
    }
    if (kodeKecamatan && !/^\d{2}\.\d{2}\.\d{2}$/.test(kodeKecamatan)) {
      res.status(400).json({ error: 'Format kode kecamatan tidak valid.' });
      return;
    }

    const parsedLimit = Number(req.query.limit ?? 50);
    const parsedOffset = Number(req.query.offset ?? 0);
    const limit = Number.isFinite(parsedLimit)
      ? Math.max(1, Math.min(100, Math.floor(parsedLimit)))
      : 50;
    const offset = Number.isFinite(parsedOffset)
      ? Math.max(0, Math.floor(parsedOffset))
      : 0;

    if (source === 'pantau') {
      try {
        const pantauLimit = Math.min(limit, 25);
        const pantauUrl = new URL('/datatables/pengguna-opensid', PANTAU_BASE_URL);
        pantauUrl.searchParams.set('draw', '1');
        pantauUrl.searchParams.set('start', String(offset));
        pantauUrl.searchParams.set('length', String(pantauLimit));
        if (akses) pantauUrl.searchParams.set('akses', akses);
        if (kodeProvinsi) pantauUrl.searchParams.set('kode_provinsi', kodeProvinsi);
        if (kodeKabupaten) pantauUrl.searchParams.set('kode_kabupaten', kodeKabupaten);
        if (kodeKecamatan) pantauUrl.searchParams.set('kode_kecamatan', kodeKecamatan);
        if (qRaw) {
          pantauUrl.searchParams.set('search[value]', qRaw);
          ['nama_desa', 'nama_kecamatan', 'nama_kabupaten', 'nama_provinsi'].forEach(
            (col, idx) => {
              pantauUrl.searchParams.set(`columns[${idx}][data]`, col);
              pantauUrl.searchParams.set(`columns[${idx}][searchable]`, 'true');
            }
          );
        }

        const response = await fetch(pantauUrl.toString(), {
          headers: {
            Accept: 'application/json',
            'X-Requested-With': 'XMLHttpRequest',
          },
          signal: AbortSignal.timeout(9000),
        });

        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }

        const payload = (await response.json()) as {
          recordsTotal?: number;
          recordsFiltered?: number;
          data?: Array<Record<string, unknown>>;
        };

        const rawRows = Array.isArray(payload.data) ? payload.data : [];
        const items = rawRows.map((entry) => {
          const namaDesa = stripHtmlTags(entry.nama_desa);
          const namaKecRaw = stripHtmlTags(entry.nama_kecamatan);
          const kodeKecDot = stripHtmlTags(entry.kode_kecamatan);
          const namaKabRaw = stripHtmlTags(entry.nama_kabupaten);
          const kodeKabDot = stripHtmlTags(entry.kode_kabupaten);
          const namaProvRaw = stripHtmlTags(entry.nama_provinsi);
          const kodeProv = stripHtmlTags(entry.kode_provinsi);
          const versi = stripHtmlTags(entry.versi);
          const tglAkses = stripHtmlTags(entry.tgl_akses);

          const matched = kodeKecDot
            ? desaByKecAndName.get(`${kodeKecDot}|${normalizeWilayahName(namaDesa)}`)
            : undefined;
          const kabFallback = kodeKabDot ? kabMap.get(kodeKabDot) : undefined;
          const provFallback = kodeProv ? provMap.get(kodeProv) : undefined;

          const namaKecamatan = matched?.namaKecamatan || toTitleCaseID(namaKecRaw);
          const namaKabupaten =
            matched?.namaKabupaten || kabFallback?.nama || toTitleCaseID(namaKabRaw);
          const namaProvinsi =
            matched?.namaProvinsi || provFallback?.nama || toTitleCaseID(namaProvRaw);
          const kodeDesaFormatted = matched?.kodeDesaFormatted || '';
          const kodeDesa = matched?.kodeDesa || '';

          return {
            kodeDesa,
            kodeDesaFormatted,
            kodeBpsDesa: matched?.kodeBpsDesa || kodeDesa,
            namaDesa: matched?.namaDesa || namaDesa,
            kodeKecamatan: matched?.kodeKecamatan || stripDots(kodeKecDot),
            namaKecamatan,
            kodeKabupaten: matched?.kodeKabupaten || stripDots(kodeKabDot),
            namaKabupaten,
            kodeProvinsi: matched?.kodeProvinsi || kodeProv,
            namaProvinsi,
            kodePos: matched?.kodePos || '',
            koordinat: matched?.koordinat || [
              kabFallback?.lat ?? provFallback?.lat ?? -2.5489,
              kabFallback?.lng ?? provFallback?.lng ?? 118.0149,
            ],
            label: `${matched?.namaDesa || namaDesa} - ${namaKecamatan} - ${namaKabupaten} - ${namaProvinsi}`,
            sumber: 'pantau' as const,
            versiOpenSid: versi || undefined,
            tglAksesTerakhir: tglAkses || undefined,
          };
        });

        res.json({
          source: 'pantau',
          total: Number(payload.recordsFiltered ?? payload.recordsTotal ?? items.length) || 0,
          recordsTotal: Number(payload.recordsTotal ?? items.length) || 0,
          offset,
          limit: pantauLimit,
          data: items,
        });
        return;
      } catch {
        res.status(502).json({
          error:
            'Tidak dapat terhubung ke server Pantau OpenSID saat ini. Gunakan tab Seluruh Indonesia (Kepmendagri) untuk pencarian offline lengkap.',
          source: 'pantau',
          total: 0,
          recordsTotal: 0,
          data: [],
        });
        return;
      }
    }

    const qTokens = qRaw
      .toLowerCase()
      .split(/[\s,\-/]+/)
      .filter(Boolean);
    const kodeKecPlain = stripDots(kodeKecamatan);
    const kodeKabPlain = stripDots(kodeKabupaten);

    const matched: WilayahDesaSearchRow[] = [];
    let prefixHits: WilayahDesaSearchRow[] = [];
    const qLower = qRaw.toLowerCase();

    for (let i = 0; i < desaSearchList.length; i++) {
      const row = desaSearchList[i];
      if (kodeProvinsi && row.kodeProvinsi !== kodeProvinsi) continue;
      if (kodeKabPlain && row.kodeKabupaten !== kodeKabPlain) continue;
      if (kodeKecPlain && row.kodeKecamatan !== kodeKecPlain) continue;

      if (qTokens.length > 0) {
        let allMatch = true;
        for (let t = 0; t < qTokens.length; t++) {
          if (!row.searchText.includes(qTokens[t])) {
            allMatch = false;
            break;
          }
        }
        if (!allMatch) continue;
        if (qLower && row.namaDesa.toLowerCase().startsWith(qLower)) {
          prefixHits.push(row);
          continue;
        }
      }
      matched.push(row);
    }

    const combined = prefixHits.length > 0 ? prefixHits.concat(matched) : matched;
    const total = combined.length;
    const slice = combined.slice(offset, offset + limit).map(toPublicDesaItem);

    res.json({
      source: 'semua',
      total,
      recordsTotal: desaSearchList.length,
      offset,
      limit,
      meta: wilayahMeta,
      data: slice,
    });
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
        watch: process.env.DISABLE_HMR === 'true' ? null : {},
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.use((req: Request, res: Response) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'Endpoint tidak ditemukan.' });
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT || 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
