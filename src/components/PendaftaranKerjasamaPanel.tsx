import {
  type ChangeEvent,
  type DragEvent,
  type FormEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Clock,
  Download,
  Edit3,
  Eye,
  FileImage,
  FileText,
  Loader2,
  MailCheck,
  Printer,
  RefreshCw,
  RotateCcw,
  Send,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { usePortal } from '../context/PortalContext';
import {
  type KerjasamaFieldErrors,
  type KerjasamaFormState,
  type KerjasamaRecord,
  type KerjasamaStatus,
  formatFileSizeID,
  normalizeDomain,
  validateKerjasamaFile,
  validateKerjasamaForm,
} from '../utils/kerjasamaValidation';

const FALLBACK_CACHE_KEY = 'opensid_pendaftaran_kerjasama_meta_v2';

function cleanValue(raw: string | undefined | null): string {
  const v = (raw ?? '').trim();
  return v === '-' ? '' : v;
}

function createIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `kjs-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function readFileAsBase64(file: File): Promise<{ base64: string; dataUrl: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      const base64 = commaIdx >= 0 ? result.slice(commaIdx + 1) : result;
      if (!base64) {
        reject(new Error('Berkas tidak dapat dibaca.'));
        return;
      }
      resolve({ base64, dataUrl: result });
    };
    reader.onerror = () => reject(new Error('Gagal membaca berkas dokumen.'));
    reader.readAsDataURL(file);
  });
}

function buildEmptyForm(identity: {
  namaKepalaDesa: string;
  email: string;
  website?: string;
  kontakHp?: string;
  telepon: string;
}): KerjasamaFormState {
  const defaultDomain =
    cleanValue(identity.website) ||
    (typeof window !== 'undefined' ? window.location.hostname : '');
  return {
    namaKepalaDesa: cleanValue(identity.namaKepalaDesa),
    email: cleanValue(identity.email),
    domain:
      defaultDomain && defaultDomain.includes('.') ? normalizeDomain(defaultDomain) : '',
    telepon: cleanValue(identity.kontakHp) || cleanValue(identity.telepon),
    dokumenNama: '',
    dokumenMime: '',
    dokumenUkuranBytes: 0,
    dokumenUkuran: '',
    dokumenBase64: '',
    dokumenPreviewUrl: '',
    setujuSk: false,
  };
}

function buildFormFromRecord(record: KerjasamaRecord): KerjasamaFormState {
  return {
    namaKepalaDesa: cleanValue(record.namaKepalaDesa),
    email: record.email,
    domain: record.domain,
    telepon: record.telepon,
    dokumenNama: '',
    dokumenMime: '',
    dokumenUkuranBytes: 0,
    dokumenUkuran: '',
    dokumenBase64: '',
    dokumenPreviewUrl: '',
    setujuSk: record.setujuSk,
  };
}

interface AgreementDocumentProps {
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
  nomorRegistrasi?: string;
  todayLabel: string;
}

function AgreementDocumentContent({
  namaDesa,
  kodeDesa,
  kecamatan,
  kabupaten,
  provinsi,
  alamatKantor,
  namaKepalaDesa,
  email,
  domain,
  telepon,
  nomorRegistrasi,
  todayLabel,
}: AgreementDocumentProps) {
  const hasLocation =
    (kecamatan && kecamatan !== '-') ||
    (kabupaten && kabupaten !== '-') ||
    (provinsi && provinsi !== '-');
  const displayKabupaten = kabupaten && kabupaten !== '-' ? kabupaten : '................';

  return (
    <div className="space-y-4 text-[13px] leading-relaxed text-[#0F172A]">
      {/* Kop / Header Dokumen */}
      <div className="border-b-2 border-[#0F172A] pb-3 text-center">
        <p className="text-[11px] font-semibold tracking-wider text-[#334155]">
          PEMERINTAH DESA {namaDesa && namaDesa !== '-' ? namaDesa.toUpperCase() : '....................'}
        </p>
        <h4 className="mt-0.5 text-[15px] font-bold tracking-wide text-[#0F172A]">
          KESEPAKATAN KERJASAMA
        </h4>
        <p className="text-[12px] text-[#475569]">
          Pemanfaatan Sistem Informasi Desa &amp; Layanan Digital Desa (OpenSID)
        </p>
        {nomorRegistrasi && (
          <p className="mt-1 font-mono text-[11px] text-[#475569] tabular-nums">
            Nomor Registrasi: {nomorRegistrasi}
          </p>
        )}
      </div>

      <p>
        Pada hari ini, tanggal <strong>{todayLabel}</strong>, yang bertanda tangan di
        bawah ini:
      </p>

      <table className="w-full border-collapse text-[12.5px]">
        <tbody>
          <tr>
            <td className="w-[185px] py-1 align-top">Nama Desa</td>
            <td className="w-4 py-1 align-top">:</td>
            <td className="py-1 font-semibold">{namaDesa || '-'}</td>
          </tr>
          <tr>
            <td className="py-1 align-top">Kode Desa</td>
            <td className="py-1 align-top">:</td>
            <td className="py-1 font-mono tabular-nums">{kodeDesa || '-'}</td>
          </tr>
          <tr>
            <td className="py-1 align-top">Kecamatan / Kab. / Prov.</td>
            <td className="py-1 align-top">:</td>
            <td className="py-1">
              {hasLocation
                ? `${kecamatan || '-'} / ${kabupaten || '-'} / ${provinsi || '-'}`
                : '-'}
            </td>
          </tr>
          <tr>
            <td className="py-1 align-top">Alamat Kantor Desa</td>
            <td className="py-1 align-top">:</td>
            <td className="py-1">{alamatKantor || '-'}</td>
          </tr>
          <tr>
            <td className="py-1 align-top">Nama Kepala Desa</td>
            <td className="py-1 align-top">:</td>
            <td className="py-1 font-semibold">
              {namaKepalaDesa || '................................'}
            </td>
          </tr>
          <tr>
            <td className="py-1 align-top">Email Resmi Desa</td>
            <td className="py-1 align-top">:</td>
            <td className="py-1">{email || '................................'}</td>
          </tr>
          <tr>
            <td className="py-1 align-top">Domain Website Desa</td>
            <td className="py-1 align-top">:</td>
            <td className="py-1 font-mono">{domain || '................................'}</td>
          </tr>
          <tr>
            <td className="py-1 align-top">Nomor Telepon / WA</td>
            <td className="py-1 align-top">:</td>
            <td className="py-1 font-mono tabular-nums">
              {telepon || '................................'}
            </td>
          </tr>
        </tbody>
      </table>

      <p>
        Dalam hal ini bertindak untuk dan atas nama Pemerintah Desa{' '}
        <strong>{namaDesa || '....................'}</strong>, selanjutnya disebut
        sebagai <strong>PIHAK KESATU</strong>, menyatakan sepakat untuk mendaftarkan
        desa dalam program kerjasama resmi pemanfaatan aplikasi dan layanan digital
        desa dengan ketentuan sebagai berikut:
      </p>

      <ol className="list-decimal space-y-1.5 pl-5 text-[12.5px]">
        <li>
          <strong>PIHAK KESATU</strong> menjamin seluruh data identitas desa, email,
          domain, dan kontak yang didaftarkan adalah sah dan dapat dipertanggungjawabkan.
        </li>
        <li>
          Dokumen kesepakatan ini ditandatangani oleh Kepala Desa di atas meterai
          Rp10.000 serta disimpan salinan fisiknya sebagai arsip resmi kantor desa.
        </li>
        <li>
          <strong>PIHAK KESATU</strong> bertanggung jawab menjaga kerahasiaan akun
          administrator, data kependudukan, dan keamanan layanan desa sesuai ketentuan
          perlindungan data yang berlaku.
        </li>
        <li>
          Alamat email dan domain website yang tercantum digunakan untuk proses
          verifikasi resmi serta pemberitahuan status kerjasama.
        </li>
      </ol>

      <div className="kerjasama-print-avoid-break grid grid-cols-2 gap-6 pt-8 text-center text-[12px]">
        <div>
          <p>Mengetahui,</p>
          <p className="font-semibold">PIHAK KEDUA</p>
          <div className="h-20" />
          <p className="font-medium underline">Tim Pelaksana Kerjasama</p>
        </div>
        <div>
          <p>
            {displayKabupaten}, {todayLabel}
          </p>
          <p className="font-semibold">PIHAK KESATU (Kepala Desa)</p>
          <div className="flex h-20 items-center justify-center text-[10px] italic text-[#64748B]">
            [ Meterai Rp10.000 ]
          </div>
          <p className="font-medium underline">
            {namaKepalaDesa || '................................'}
          </p>
        </div>
      </div>
    </div>
  );
}

export function PendaftaranKerjasamaPanel() {
  const { state } = usePortal();
  const id = state.identity;

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const submitLockRef = useRef(false);
  const kadesInputRef = useRef<HTMLInputElement | null>(null);
  const emailInputRef = useRef<HTMLInputElement | null>(null);
  const domainInputRef = useRef<HTMLInputElement | null>(null);
  const teleponInputRef = useRef<HTMLInputElement | null>(null);
  const termsInputRef = useRef<HTMLInputElement | null>(null);

  const [initialLoading, setInitialLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [record, setRecord] = useState<KerjasamaRecord | null>(null);
  const [viewMode, setViewMode] = useState<'detail' | 'edit'>('detail');

  const [form, setForm] = useState<KerjasamaFormState>(() => buildEmptyForm(id));
  const [fieldErrors, setFieldErrors] = useState<KerjasamaFieldErrors>({});
  const [isDragging, setIsDragging] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [verifyingEmail, setVerifyingEmail] = useState(false);
  const [resendingEmail, setResendingEmail] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  const [notice, setNotice] = useState('');
  const [errorBanner, setErrorBanner] = useState('');

  const [docModalOpen, setDocModalOpen] = useState(false);
  const [uploadedPreviewOpen, setUploadedPreviewOpen] = useState(false);
  const [termsModalOpen, setTermsModalOpen] = useState(false);

  const persistMetaCache = useCallback((next: KerjasamaRecord | null) => {
    try {
      if (next) {
        window.localStorage.setItem(FALLBACK_CACHE_KEY, JSON.stringify(next));
      } else {
        window.localStorage.removeItem(FALLBACK_CACHE_KEY);
      }
    } catch {
      // Ignore storage quota errors
    }
  }, []);

  const fetchInitialStatus = useCallback(async () => {
    setInitialLoading(true);
    setLoadError('');
    try {
      const response = await fetch('/api/kerjasama', {
        headers: { Accept: 'application/json' },
      });
      if (!response.ok) {
        throw new Error(`Gagal memeriksa status pendaftaran (HTTP ${response.status}).`);
      }
      const data = (await response.json()) as {
        status: KerjasamaStatus;
        record: KerjasamaRecord | null;
      };
      setRecord(data.record);
      persistMetaCache(data.record);
      if (data.record) {
        setForm(buildFormFromRecord(data.record));
        setViewMode('detail');
      } else {
        setForm(buildEmptyForm(id));
        setViewMode('edit');
      }
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Tidak dapat terhubung ke server untuk memeriksa status pendaftaran.';
      setLoadError(message);
    } finally {
      setInitialLoading(false);
    }
  }, [id, persistMetaCache]);

  useEffect(() => {
    void fetchInitialStatus();
    // Load once on mount; manual refresh button handles reloads
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (record) return;
    setForm((prev) => ({
      ...prev,
      namaKepalaDesa: prev.namaKepalaDesa || cleanValue(id.namaKepalaDesa),
      email: prev.email || cleanValue(id.email),
      domain:
        prev.domain ||
        (cleanValue(id.website) ? normalizeDomain(cleanValue(id.website)) : ''),
      telepon: prev.telepon || cleanValue(id.kontakHp) || cleanValue(id.telepon),
    }));
  }, [id.namaKepalaDesa, id.email, id.website, id.kontakHp, id.telepon, record]);

  useEffect(() => {
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDocModalOpen(false);
        setUploadedPreviewOpen(false);
        setTermsModalOpen(false);
        setConfirmDeleteOpen(false);
      }
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, []);

  const showNotice = useCallback((msg: string) => {
    setErrorBanner('');
    setNotice(msg);
  }, []);

  const clearFieldError = useCallback((field: keyof KerjasamaFieldErrors) => {
    setFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  }, []);

  const focusFirstError = useCallback((errors: KerjasamaFieldErrors) => {
    if (errors.namaKepalaDesa) {
      kadesInputRef.current?.focus();
    } else if (errors.email) {
      emailInputRef.current?.focus();
    } else if (errors.domain) {
      domainInputRef.current?.focus();
    } else if (errors.telepon) {
      teleponInputRef.current?.focus();
    } else if (errors.dokumen) {
      fileInputRef.current?.focus();
    } else if (errors.setujuSk) {
      termsInputRef.current?.focus();
    }
  }, []);

  const processSelectedFile = async (file: File | undefined) => {
    if (!file) return;
    const fileError = validateKerjasamaFile(file);
    if (fileError) {
      setFieldErrors((prev) => ({ ...prev, dokumen: fileError }));
      setErrorBanner(fileError);
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    try {
      const { base64, dataUrl } = await readFileAsBase64(file);
      const ext = file.name.toLowerCase();
      const inferredMime =
        file.type ||
        (ext.endsWith('.pdf')
          ? 'application/pdf'
          : ext.endsWith('.png')
            ? 'image/png'
            : 'image/jpeg');

      setForm((prev) => ({
        ...prev,
        dokumenNama: file.name,
        dokumenMime: inferredMime,
        dokumenUkuranBytes: file.size,
        dokumenUkuran: formatFileSizeID(file.size),
        dokumenBase64: base64,
        dokumenPreviewUrl: inferredMime.startsWith('image/') ? dataUrl : '',
      }));
      clearFieldError('dokumen');
      setErrorBanner('');
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Gagal memproses berkas yang dipilih.';
      setFieldErrors((prev) => ({ ...prev, dokumen: msg }));
      setErrorBanner(msg);
    }
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    void processSelectedFile(file);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (submitting) return;
    const file = e.dataTransfer.files?.[0];
    void processSelectedFile(file);
  };

  const handleRemoveSelectedFile = () => {
    setForm((prev) => ({
      ...prev,
      dokumenNama: '',
      dokumenMime: '',
      dokumenUkuranBytes: 0,
      dokumenUkuran: '',
      dokumenBase64: '',
      dokumenPreviewUrl: '',
    }));
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const isEditingExisting = Boolean(record && viewMode === 'edit');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitLockRef.current || submitting) return;

    const clientErrors = validateKerjasamaForm(form, {
      requireDocument: !isEditingExisting,
    });
    if (Object.keys(clientErrors).length > 0) {
      setFieldErrors(clientErrors);
      setNotice('');
      setErrorBanner(
        'Mohon perbaiki bagian formulir yang ditandai sebelum mengajukan pendaftaran.'
      );
      focusFirstError(clientErrors);
      return;
    }

    submitLockRef.current = true;
    setSubmitting(true);
    setErrorBanner('');
    setNotice('');
    setFieldErrors({});

    try {
      const payload = {
        idempotencyKey: createIdempotencyKey(),
        namaDesa: cleanValue(id.namaDesa) || record?.namaDesa || 'Desa',
        kodeDesa: cleanValue(id.kodeDesa) || record?.kodeDesa || '-',
        kecamatan: cleanValue(id.kecamatan) || record?.kecamatan || '-',
        kabupaten: cleanValue(id.kabupaten) || record?.kabupaten || '-',
        provinsi: cleanValue(id.provinsi) || record?.provinsi || '-',
        alamatKantor: cleanValue(id.alamatKantor) || record?.alamatKantor || '-',
        namaKepalaDesa: form.namaKepalaDesa.trim(),
        email: form.email.trim(),
        domain: normalizeDomain(form.domain),
        telepon: form.telepon.trim(),
        setujuSk: form.setujuSk,
        dokumenNama: form.dokumenBase64 ? form.dokumenNama : undefined,
        dokumenMime: form.dokumenBase64 ? form.dokumenMime : undefined,
        dokumenBase64: form.dokumenBase64 || undefined,
      };

      const response = await fetch('/api/kerjasama', {
        method: isEditingExisting ? 'PUT' : 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify(payload),
      });

      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
        fieldErrors?: KerjasamaFieldErrors;
        record?: KerjasamaRecord;
        message?: string;
      };

      if (!response.ok || !data.record) {
        if (data.fieldErrors && Object.keys(data.fieldErrors).length > 0) {
          setFieldErrors(data.fieldErrors);
          focusFirstError(data.fieldErrors);
        }
        setErrorBanner(
          data.error ||
            'Pengajuan gagal disimpan ke server. Periksa kembali isian Anda lalu coba lagi.'
        );
        return;
      }

      setRecord(data.record);
      persistMetaCache(data.record);
      setForm(buildFormFromRecord(data.record));
      if (fileInputRef.current) fileInputRef.current.value = '';
      setFieldErrors({});
      setViewMode('detail');
      showNotice(
        data.message ||
          `Pengajuan kerjasama berhasil dikirim dengan nomor registrasi ${data.record.nomorRegistrasi}. Silakan lakukan verifikasi email ${data.record.email} untuk mengaktifkan status kerjasama.`
      );
    } catch {
      setErrorBanner(
        'Koneksi ke server terputus saat menyimpan pengajuan. Isian formulir Anda tetap aman dan tidak hilang—silakan coba kirim kembali.'
      );
    } finally {
      setSubmitting(false);
      submitLockRef.current = false;
    }
  };

  const handleCancel = () => {
    setFieldErrors({});
    setErrorBanner('');
    if (fileInputRef.current) fileInputRef.current.value = '';

    if (record) {
      setForm(buildFormFromRecord(record));
      setViewMode('detail');
      showNotice('Perubahan yang belum disimpan telah dibatalkan.');
    } else {
      setForm(buildEmptyForm(id));
      showNotice('Isian formulir dikembalikan ke kondisi semula.');
    }
  };

  const handleEnterEditMode = () => {
    if (!record) return;
    setForm(buildFormFromRecord(record));
    setFieldErrors({});
    setErrorBanner('');
    setNotice('');
    setViewMode('edit');
  };

  const handleVerifyEmail = async () => {
    if (!record || verifyingEmail) return;
    setVerifyingEmail(true);
    setErrorBanner('');
    try {
      const response = await fetch('/api/kerjasama/verify-email', {
        method: 'POST',
        headers: { Accept: 'application/json' },
      });
      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
        record?: KerjasamaRecord;
        message?: string;
      };
      if (!response.ok || !data.record) {
        setErrorBanner(data.error || 'Gagal memverifikasi email. Silakan coba lagi.');
        return;
      }
      setRecord(data.record);
      persistMetaCache(data.record);
      showNotice(
        data.message ||
          `Email ${data.record.email} berhasil diverifikasi. Status desa kini Terdaftar.`
      );
    } catch {
      setErrorBanner('Tidak dapat menghubungi server untuk memverifikasi email.');
    } finally {
      setVerifyingEmail(false);
    }
  };

  const handleResendVerification = async () => {
    if (!record || resendingEmail) return;
    setResendingEmail(true);
    setErrorBanner('');
    try {
      const response = await fetch('/api/kerjasama/resend-verification', {
        method: 'POST',
        headers: { Accept: 'application/json' },
      });
      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
        record?: KerjasamaRecord;
        message?: string;
      };
      if (!response.ok || !data.record) {
        setErrorBanner(data.error || 'Gagal mengirim ulang tautan verifikasi.');
        return;
      }
      setRecord(data.record);
      persistMetaCache(data.record);
      showNotice(
        data.message || `Tautan verifikasi dikirim ulang ke ${data.record.email}.`
      );
    } catch {
      setErrorBanner('Gagal terhubung ke server saat mengirim ulang email verifikasi.');
    } finally {
      setResendingEmail(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (deleting) return;
    setDeleting(true);
    setErrorBanner('');
    try {
      const response = await fetch('/api/kerjasama', {
        method: 'DELETE',
        headers: { Accept: 'application/json' },
      });
      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
        message?: string;
      };
      if (!response.ok) {
        setErrorBanner(data.error || 'Gagal menghapus data pendaftaran.');
        return;
      }
      setRecord(null);
      persistMetaCache(null);
      setForm(buildEmptyForm(id));
      setFieldErrors({});
      setConfirmDeleteOpen(false);
      setViewMode('edit');
      showNotice(
        data.message ||
          'Data pendaftaran kerjasama telah dihapus. Anda dapat melakukan pendaftaran baru.'
      );
    } catch {
      setErrorBanner('Tidak dapat terhubung ke server untuk menghapus data pendaftaran.');
    } finally {
      setDeleting(false);
    }
  };

  const handlePrintAgreement = () => {
    window.print();
  };

  const currentStatus: KerjasamaStatus = record?.status ?? 'Belum Terdaftar';
  const todayLabel = useMemo(
    () =>
      new Date().toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }),
    []
  );

  const agreementData: AgreementDocumentProps = {
    namaDesa: cleanValue(id.namaDesa) || record?.namaDesa || '-',
    kodeDesa: cleanValue(id.kodeDesa) || record?.kodeDesa || '-',
    kecamatan: cleanValue(id.kecamatan) || record?.kecamatan || '-',
    kabupaten: cleanValue(id.kabupaten) || record?.kabupaten || '-',
    provinsi: cleanValue(id.provinsi) || record?.provinsi || '-',
    alamatKantor: cleanValue(id.alamatKantor) || record?.alamatKantor || '-',
    namaKepalaDesa:
      form.namaKepalaDesa || record?.namaKepalaDesa || cleanValue(id.namaKepalaDesa),
    email: form.email || record?.email || cleanValue(id.email),
    domain: form.domain ? normalizeDomain(form.domain) : record?.domain || '',
    telepon: form.telepon || record?.telepon || cleanValue(id.kontakHp) || cleanValue(id.telepon),
    nomorRegistrasi: record?.nomorRegistrasi,
    todayLabel,
  };

  const isIdentityIncomplete =
    !cleanValue(id.namaDesa) ||
    id.namaDesa.toLowerCase() === 'website resmi desa' ||
    !cleanValue(id.kodeDesa);

  const printPortalTarget =
    typeof document !== 'undefined' ? document.body : null;

  return (
    <div className="space-y-4">
      {/* Feedback Notifications */}
      {notice && (
        <div
          role="status"
          aria-live="polite"
          className="status-toast-enter flex items-start justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs sm:text-[13px] text-emerald-900"
        >
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
            <span>{notice}</span>
          </div>
          <button
            type="button"
            onClick={() => setNotice('')}
            className="shrink-0 rounded p-0.5 text-emerald-700 hover:bg-emerald-100"
            aria-label="Tutup pemberitahuan"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {errorBanner && (
        <div
          role="alert"
          aria-live="assertive"
          className="status-toast-enter flex items-start justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs sm:text-[13px] text-red-900"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
            <span>{errorBanner}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorBanner('')}
            className="shrink-0 rounded p-0.5 text-red-700 hover:bg-red-100"
            aria-label="Tutup pesan kesalahan"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Initial Loading Skeleton */}
      {initialLoading ? (
        <div className="space-y-4" aria-busy="true" aria-label="Memeriksa status pendaftaran">
          <div className="h-[74px] w-full rounded-xl status-skeleton" />
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            <div className="h-[380px] rounded-xl status-skeleton" />
            <div className="h-[280px] rounded-xl status-skeleton" />
          </div>
        </div>
      ) : loadError ? (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-white p-6 text-center space-y-3"
        >
          <AlertCircle className="mx-auto h-7 w-7 text-red-600" aria-hidden="true" />
          <div>
            <h2 className="text-sm font-bold text-[#0F172A]">
              Gagal Memeriksa Status Pendaftaran Desa
            </h2>
            <p className="mt-1 text-xs text-[#475569]">{loadError}</p>
          </div>
          <button
            type="button"
            onClick={() => void fetchInitialStatus()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0077B6] px-4 py-2 text-xs font-semibold text-white hover:bg-[#006399] whitespace-nowrap shrink-0"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Coba Muat Ulang</span>
          </button>
        </div>
      ) : (
        <>
          {/* Top Status Banner */}
          {currentStatus === 'Belum Terdaftar' && (
            <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-[#BAE6FD] bg-[#F0F9FF] px-4 py-3.5 text-[#0F172A]">
              <div className="flex items-start gap-3">
                <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#0077B6]" aria-hidden="true" />
                <div className="text-[12.5px] leading-relaxed">
                  <p className="font-bold text-[#0C4A6E]">
                    Status: Belum Terdaftar Kerjasama
                  </p>
                  <p className="mt-0.5 text-[#334155]">
                    Desa Anda belum terdaftar dalam layanan kerjasama resmi. Cetak
                    dokumen kesepakatan kerjasama, bubuhi tanda tangan Kepala Desa di
                    atas meterai Rp10.000, lalu unggah hasil pindai melalui formulir di
                    bawah ini.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void fetchInitialStatus()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#BAE6FD] bg-white px-3 py-1.5 text-xs font-medium text-[#0077B6] hover:bg-[#E0F2FE] whitespace-nowrap shrink-0"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Periksa Status</span>
              </button>
            </div>
          )}

          {currentStatus === 'Menunggu Verifikasi' && record && (
            <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-4 py-3.5 text-[#0F172A]">
              <div className="flex items-start gap-3">
                <Clock className="mt-0.5 h-5 w-5 shrink-0 text-[#D97706]" aria-hidden="true" />
                <div className="text-[12.5px] leading-relaxed">
                  <p className="font-bold text-[#92400E]">
                    Status: Menunggu Verifikasi
                  </p>
                  <p className="mt-0.5 text-[#78350F]">
                    Pengajuan nomor{' '}
                    <span className="font-mono font-semibold tabular-nums">
                      {record.nomorRegistrasi}
                    </span>{' '}
                    telah diterima pada <strong>{record.tanggalDaftar}</strong>. Mohon
                    lakukan verifikasi ke alamat email <strong>{record.email}</strong>{' '}
                    untuk mengaktifkan status kerjasama desa.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void fetchInitialStatus()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#FCD34D] bg-white px-3 py-1.5 text-xs font-medium text-[#92400E] hover:bg-[#FEF3C7] whitespace-nowrap shrink-0"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Segarkan Status</span>
              </button>
            </div>
          )}

          {currentStatus === 'Terdaftar' && record && (
            <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] px-4 py-3.5 text-[#0F172A]">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#059669]" aria-hidden="true" />
                <div className="text-[12.5px] leading-relaxed">
                  <p className="font-bold text-[#065F46]">Status: Terdaftar</p>
                  <p className="mt-0.5 text-[#064E3B]">
                    <strong>{record.namaDesa}</strong> (No.{' '}
                    <span className="font-mono font-semibold tabular-nums">
                      {record.nomorRegistrasi}
                    </span>
                    ) telah terdaftar resmi dalam kerjasama sejak{' '}
                    <strong>{record.tanggalDaftar}</strong>. Email{' '}
                    <strong>{record.email}</strong> telah diverifikasi
                    {record.tanggalVerifikasi ? ` pada ${record.tanggalVerifikasi}` : ''}.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void fetchInitialStatus()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#6EE7B7] bg-white px-3 py-1.5 text-xs font-medium text-[#065F46] hover:bg-[#D1FAE5] whitespace-nowrap shrink-0"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Segarkan Status</span>
              </button>
            </div>
          )}

          {isIdentityIncomplete && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-2.5 text-xs text-[#475569]">
              <span>
                Sebagian data Identitas Desa (Nama/Kode Desa) belum dilengkapi sehingga
                belum otomatis terisi pada dokumen perjanjian.
              </span>
              <Link
                to="/siteman/identitas-desa/form"
                className="font-semibold text-[#0077B6] hover:underline whitespace-nowrap shrink-0"
              >
                Lengkapi Identitas Desa
              </Link>
            </div>
          )}

          {/* Main 2-Column Layout */}
          <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            {/* LEFT: Detail View or Registration/Edit Form */}
            <section className="rounded-xl border border-[#E2E8F0] bg-white shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] px-4 py-3.5 sm:px-5">
                <div>
                  <h2 className="text-[14.5px] font-bold text-[#0F172A]">
                    {record && viewMode === 'detail'
                      ? 'Detail Pendaftaran Kerjasama'
                      : record && viewMode === 'edit'
                        ? 'Pembaruan Data Pendaftaran Kerjasama'
                        : 'Formulir Pendaftaran Kerjasama'}
                  </h2>
                  {record && (
                    <p className="mt-0.5 text-[11.5px] text-[#64748B] tabular-nums">
                      No. {record.nomorRegistrasi} · Diperbarui {record.tanggalDiperbarui}
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setDocModalOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0077B6] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#006399] whitespace-nowrap shrink-0"
                >
                  <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Cetak Dokumen Perjanjian</span>
                </button>
              </div>

              {record && viewMode === 'detail' ? (
                <div className="space-y-4 p-4 sm:p-5">
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse border border-[#E2E8F0] text-[12.5px]">
                      <tbody>
                        <tr className="bg-[#F8FAFC]">
                          <th className="w-[210px] border border-[#E2E8F0] px-3 py-2.5 text-left font-medium text-[#475569]">
                            Status Kerjasama
                          </th>
                          <td className="border border-[#E2E8F0] px-3 py-2.5 font-semibold text-[#0F172A]">
                            <span
                              className={
                                record.status === 'Terdaftar'
                                  ? 'text-[#059669]'
                                  : 'text-[#D97706]'
                              }
                            >
                              {record.status}
                            </span>
                            <span className="mx-2 text-[#CBD5E1]">·</span>
                            <span className="font-mono text-xs font-normal text-[#475569] tabular-nums">
                              {record.nomorRegistrasi}
                            </span>
                          </td>
                        </tr>
                        <tr>
                          <th className="border border-[#E2E8F0] px-3 py-2.5 text-left font-medium text-[#475569]">
                            Nama Desa
                          </th>
                          <td className="border border-[#E2E8F0] px-3 py-2.5 font-semibold text-[#0F172A]">
                            {record.namaDesa}
                          </td>
                        </tr>
                        <tr className="bg-[#F8FAFC]">
                          <th className="border border-[#E2E8F0] px-3 py-2.5 text-left font-medium text-[#475569]">
                            Kode Desa
                          </th>
                          <td className="border border-[#E2E8F0] px-3 py-2.5 font-mono tabular-nums text-[#0F172A]">
                            {record.kodeDesa}
                          </td>
                        </tr>
                        <tr>
                          <th className="border border-[#E2E8F0] px-3 py-2.5 text-left font-medium text-[#475569]">
                            Nama Kepala Desa
                          </th>
                          <td className="border border-[#E2E8F0] px-3 py-2.5 text-[#0F172A]">
                            {record.namaKepalaDesa}
                          </td>
                        </tr>
                        <tr className="bg-[#F8FAFC]">
                          <th className="border border-[#E2E8F0] px-3 py-2.5 text-left font-medium text-[#475569]">
                            Email Desa
                          </th>
                          <td className="border border-[#E2E8F0] px-3 py-2.5 text-[#0F172A]">
                            <span>{record.email}</span>
                            <span className="mx-2 text-[#CBD5E1]">·</span>
                            <span
                              className={
                                record.emailTerverifikasi
                                  ? 'text-xs font-semibold text-[#059669]'
                                  : 'text-xs font-semibold text-[#D97706]'
                              }
                            >
                              {record.emailTerverifikasi
                                ? 'Terverifikasi'
                                : 'Menunggu Verifikasi Email'}
                            </span>
                          </td>
                        </tr>
                        <tr>
                          <th className="border border-[#E2E8F0] px-3 py-2.5 text-left font-medium text-[#475569]">
                            Domain Website Desa
                          </th>
                          <td className="border border-[#E2E8F0] px-3 py-2.5 font-mono text-xs text-[#0F172A]">
                            {record.domain}
                          </td>
                        </tr>
                        <tr className="bg-[#F8FAFC]">
                          <th className="border border-[#E2E8F0] px-3 py-2.5 text-left font-medium text-[#475569]">
                            Nomor Telepon / WA
                          </th>
                          <td className="border border-[#E2E8F0] px-3 py-2.5 font-mono text-xs tabular-nums text-[#0F172A]">
                            {record.telepon}
                          </td>
                        </tr>
                        <tr>
                          <th className="border border-[#E2E8F0] px-3 py-2.5 text-left font-medium text-[#475569]">
                            Tanggal Pendaftaran
                          </th>
                          <td className="border border-[#E2E8F0] px-3 py-2.5 tabular-nums text-[#0F172A]">
                            {record.tanggalDaftar}
                            {record.terakhirKirimVerifikasi && !record.emailTerverifikasi && (
                              <span className="ml-2 text-[11px] text-[#64748B]">
                                · Tautan verifikasi dikirim {record.terakhirKirimVerifikasi}
                              </span>
                            )}
                          </td>
                        </tr>
                        <tr className="bg-[#F8FAFC]">
                          <th className="border border-[#E2E8F0] px-3 py-2.5 text-left font-medium text-[#475569]">
                            Dokumen Kesepakatan
                          </th>
                          <td className="border border-[#E2E8F0] px-3 py-2.5">
                            <div className="flex flex-wrap items-center gap-2.5">
                              {record.dokumenMime.startsWith('image/') ? (
                                <FileImage
                                  className="h-4 w-4 shrink-0 text-[#0077B6]"
                                  aria-hidden="true"
                                />
                              ) : (
                                <FileText
                                  className="h-4 w-4 shrink-0 text-[#0077B6]"
                                  aria-hidden="true"
                                />
                              )}
                              <span className="font-medium text-[#0F172A]">
                                {record.dokumenNama}
                              </span>
                              <span className="text-xs text-[#64748B] tabular-nums">
                                ({record.dokumenUkuran})
                              </span>
                              {record.dokumenTersedia ? (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => setUploadedPreviewOpen(true)}
                                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#0077B6] hover:underline whitespace-nowrap shrink-0"
                                  >
                                    <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                                    <span>Lihat</span>
                                  </button>
                                  <a
                                    href={`${record.dokumenUrl}&download=1`}
                                    download={record.dokumenNama}
                                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#0077B6] hover:underline whitespace-nowrap shrink-0"
                                  >
                                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                                    <span>Unduh</span>
                                  </a>
                                </>
                              ) : (
                                <span className="text-xs font-medium text-red-600">
                                  Berkas perlu diunggah ulang
                                </span>
                              )}
                            </div>
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>

                  {/* Action Controls for Registered / Pending Village */}
                  <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-[#E2E8F0] pt-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={handleEnterEditMode}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-3.5 py-2 text-xs font-semibold text-[#0F172A] hover:bg-[#F0F7FF] whitespace-nowrap shrink-0"
                      >
                        <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Perbarui Data</span>
                      </button>

                      {!confirmDeleteOpen ? (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteOpen(true)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3.5 py-2 text-xs font-medium text-red-700 hover:bg-red-50 whitespace-nowrap shrink-0"
                        >
                          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Daftar Ulang</span>
                        </button>
                      ) : (
                        <div className="inline-flex flex-wrap items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs text-red-900">
                          <span>Hapus pendaftaran saat ini?</span>
                          <button
                            type="button"
                            disabled={deleting}
                            onClick={() => void handleConfirmDelete()}
                            className="inline-flex items-center gap-1 rounded bg-red-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-red-700 disabled:opacity-60 whitespace-nowrap shrink-0"
                          >
                            {deleting ? (
                              <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                            ) : (
                              <Trash2 className="h-3 w-3" aria-hidden="true" />
                            )}
                            <span>Ya, Hapus</span>
                          </button>
                          <button
                            type="button"
                            disabled={deleting}
                            onClick={() => setConfirmDeleteOpen(false)}
                            className="rounded border border-red-200 bg-white px-2.5 py-1 text-[11px] font-medium text-[#334155] hover:bg-slate-50 whitespace-nowrap shrink-0"
                          >
                            Batal
                          </button>
                        </div>
                      )}
                    </div>

                    {!record.emailTerverifikasi && (
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={resendingEmail}
                          onClick={() => void handleResendVerification()}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[#FCD34D] bg-[#FFFBEB] px-3.5 py-2 text-xs font-semibold text-[#92400E] hover:bg-[#FEF3C7] disabled:opacity-60 whitespace-nowrap shrink-0"
                        >
                          {resendingEmail ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                          ) : (
                            <Send className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                          <span>Kirim Ulang Email</span>
                        </button>
                        <button
                          type="button"
                          disabled={verifyingEmail}
                          onClick={() => void handleVerifyEmail()}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#059669] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#047857] disabled:opacity-60 whitespace-nowrap shrink-0"
                        >
                          {verifyingEmail ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                          ) : (
                            <MailCheck className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                          <span>Konfirmasi Verifikasi Email</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSubmit} noValidate>
                  <fieldset disabled={submitting} className="space-y-4 p-4 sm:p-5">
                    {isEditingExisting && (
                      <div className="rounded-lg border border-[#BAE6FD] bg-[#F0F9FF] px-3.5 py-2.5 text-xs text-[#0C4A6E]">
                        Anda sedang memperbarui data pendaftaran{' '}
                        <span className="font-mono font-semibold tabular-nums">
                          {record?.nomorRegistrasi}
                        </span>
                        . Biarkan unggahan dokumen kosong bila tidak ingin mengganti
                        berkas lama. Jika Email Desa diubah, status akan kembali ke{' '}
                        <strong>Menunggu Verifikasi</strong>.
                      </div>
                    )}

                    {/* Nama Desa (Read-only from Identity) */}
                    <div className="grid grid-cols-1 items-center gap-1.5 sm:grid-cols-[200px_minmax(0,1fr)] sm:gap-4">
                      <label
                        htmlFor="kj-nama-desa"
                        className="text-xs font-semibold text-[#0F172A]"
                      >
                        Nama Desa
                      </label>
                      <input
                        id="kj-nama-desa"
                        type="text"
                        readOnly
                        value={agreementData.namaDesa}
                        className="w-full rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs text-[#475569]"
                      />
                    </div>

                    {/* Kode Desa (Read-only from Identity) */}
                    <div className="grid grid-cols-1 items-center gap-1.5 sm:grid-cols-[200px_minmax(0,1fr)] sm:gap-4">
                      <label
                        htmlFor="kj-kode-desa"
                        className="text-xs font-semibold text-[#0F172A]"
                      >
                        Kode Desa
                      </label>
                      <input
                        id="kj-kode-desa"
                        type="text"
                        readOnly
                        value={agreementData.kodeDesa}
                        className="w-full max-w-[240px] rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 font-mono text-xs tabular-nums text-[#475569]"
                      />
                    </div>

                    {/* Nama Kepala Desa */}
                    <div className="grid grid-cols-1 items-start gap-1.5 sm:grid-cols-[200px_minmax(0,1fr)] sm:gap-4">
                      <label
                        htmlFor="kj-kades"
                        className="text-xs font-semibold text-[#0F172A] sm:pt-2"
                      >
                        Nama Kepala Desa <span className="text-red-600">*</span>
                      </label>
                      <div>
                        <input
                          ref={kadesInputRef}
                          id="kj-kades"
                          type="text"
                          value={form.namaKepalaDesa}
                          onChange={(e) => {
                            setForm((prev) => ({
                              ...prev,
                              namaKepalaDesa: e.target.value,
                            }));
                            clearFieldError('namaKepalaDesa');
                          }}
                          aria-invalid={Boolean(fieldErrors.namaKepalaDesa)}
                          aria-describedby={
                            fieldErrors.namaKepalaDesa ? 'kj-kades-error' : undefined
                          }
                          placeholder="Nama lengkap Kepala Desa"
                          className={`w-full rounded-lg border bg-white px-3 py-2 text-xs text-[#0F172A] focus:outline-none ${
                            fieldErrors.namaKepalaDesa
                              ? 'border-red-500 focus:border-red-600 focus:ring-2 focus:ring-red-100'
                              : 'border-[#CBD5E1] focus:border-[#0077B6] focus:ring-2 focus:ring-[#E0F2FE]'
                          }`}
                        />
                        {fieldErrors.namaKepalaDesa && (
                          <p
                            id="kj-kades-error"
                            role="alert"
                            className="mt-1 text-[11.5px] font-medium text-red-600"
                          >
                            {fieldErrors.namaKepalaDesa}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Email Desa */}
                    <div className="grid grid-cols-1 items-start gap-1.5 sm:grid-cols-[200px_minmax(0,1fr)] sm:gap-4">
                      <label
                        htmlFor="kj-email"
                        className="text-xs font-semibold text-[#0F172A] sm:pt-2"
                      >
                        Email Desa <span className="text-red-600">*</span>
                      </label>
                      <div>
                        <input
                          ref={emailInputRef}
                          id="kj-email"
                          type="email"
                          value={form.email}
                          onChange={(e) => {
                            setForm((prev) => ({ ...prev, email: e.target.value }));
                            clearFieldError('email');
                          }}
                          aria-invalid={Boolean(fieldErrors.email)}
                          aria-describedby={
                            fieldErrors.email ? 'kj-email-error' : 'kj-email-hint'
                          }
                          placeholder="pemdes@namadesa.desa.id"
                          className={`w-full rounded-lg border bg-white px-3 py-2 text-xs text-[#0F172A] focus:outline-none ${
                            fieldErrors.email
                              ? 'border-red-500 focus:border-red-600 focus:ring-2 focus:ring-red-100'
                              : 'border-[#CBD5E1] focus:border-[#0077B6] focus:ring-2 focus:ring-[#E0F2FE]'
                          }`}
                        />
                        {fieldErrors.email ? (
                          <p
                            id="kj-email-error"
                            role="alert"
                            className="mt-1 text-[11.5px] font-medium text-red-600"
                          >
                            {fieldErrors.email}
                          </p>
                        ) : (
                          <p id="kj-email-hint" className="mt-1 text-[11px] text-[#64748B]">
                            Digunakan untuk verifikasi dan pemberitahuan status kerjasama.
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Domain Website Desa */}
                    <div className="grid grid-cols-1 items-start gap-1.5 sm:grid-cols-[200px_minmax(0,1fr)] sm:gap-4">
                      <label
                        htmlFor="kj-domain"
                        className="text-xs font-semibold text-[#0F172A] sm:pt-2"
                      >
                        Domain Website Desa <span className="text-red-600">*</span>
                      </label>
                      <div>
                        <input
                          ref={domainInputRef}
                          id="kj-domain"
                          type="text"
                          value={form.domain}
                          onChange={(e) => {
                            setForm((prev) => ({ ...prev, domain: e.target.value }));
                            clearFieldError('domain');
                          }}
                          onBlur={(e) => {
                            const cleaned = normalizeDomain(e.target.value);
                            if (cleaned && cleaned !== e.target.value) {
                              setForm((prev) => ({ ...prev, domain: cleaned }));
                            }
                          }}
                          aria-invalid={Boolean(fieldErrors.domain)}
                          aria-describedby={
                            fieldErrors.domain ? 'kj-domain-error' : 'kj-domain-hint'
                          }
                          placeholder="namadesa.desa.id"
                          className={`w-full rounded-lg border bg-white px-3 py-2 font-mono text-xs text-[#0F172A] focus:outline-none ${
                            fieldErrors.domain
                              ? 'border-red-500 focus:border-red-600 focus:ring-2 focus:ring-red-100'
                              : 'border-[#CBD5E1] focus:border-[#0077B6] focus:ring-2 focus:ring-[#E0F2FE]'
                          }`}
                        />
                        {fieldErrors.domain ? (
                          <p
                            id="kj-domain-error"
                            role="alert"
                            className="mt-1 text-[11.5px] font-medium text-red-600"
                          >
                            {fieldErrors.domain}
                          </p>
                        ) : (
                          <p id="kj-domain-hint" className="mt-1 text-[11px] text-[#64748B]">
                            Masukkan nama domain tanpa spasi (mis. pringkasap.desa.id).
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Nomor Telepon / WA */}
                    <div className="grid grid-cols-1 items-start gap-1.5 sm:grid-cols-[200px_minmax(0,1fr)] sm:gap-4">
                      <label
                        htmlFor="kj-telepon"
                        className="text-xs font-semibold text-[#0F172A] sm:pt-2"
                      >
                        Nomor Telepon / WA <span className="text-red-600">*</span>
                      </label>
                      <div>
                        <input
                          ref={teleponInputRef}
                          id="kj-telepon"
                          type="tel"
                          value={form.telepon}
                          onChange={(e) => {
                            setForm((prev) => ({ ...prev, telepon: e.target.value }));
                            clearFieldError('telepon');
                          }}
                          aria-invalid={Boolean(fieldErrors.telepon)}
                          aria-describedby={
                            fieldErrors.telepon ? 'kj-telepon-error' : 'kj-telepon-hint'
                          }
                          placeholder="081234567890"
                          className={`w-full rounded-lg border bg-white px-3 py-2 font-mono text-xs tabular-nums text-[#0F172A] focus:outline-none ${
                            fieldErrors.telepon
                              ? 'border-red-500 focus:border-red-600 focus:ring-2 focus:ring-red-100'
                              : 'border-[#CBD5E1] focus:border-[#0077B6] focus:ring-2 focus:ring-[#E0F2FE]'
                          }`}
                        />
                        {fieldErrors.telepon ? (
                          <p
                            id="kj-telepon-error"
                            role="alert"
                            className="mt-1 text-[11.5px] font-medium text-red-600"
                          >
                            {fieldErrors.telepon}
                          </p>
                        ) : (
                          <p id="kj-telepon-hint" className="mt-1 text-[11px] text-[#64748B]">
                            Nomor aktif yang dapat dihubungi untuk koordinasi verifikasi (8–15 digit).
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Unggah Dokumen Kesepakatan */}
                    <div className="grid grid-cols-1 items-start gap-1.5 sm:grid-cols-[200px_minmax(0,1fr)] sm:gap-4">
                      <label
                        htmlFor="kj-dokumen"
                        className="text-xs font-semibold text-[#0F172A] sm:pt-2"
                      >
                        Dokumen Kesepakatan{' '}
                        {!isEditingExisting && <span className="text-red-600">*</span>}
                      </label>
                      <div className="space-y-2">
                        <input
                          ref={fileInputRef}
                          id="kj-dokumen"
                          type="file"
                          accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                          onChange={handleFileChange}
                          className="sr-only"
                        />

                        <div
                          onDragOver={(e) => {
                            e.preventDefault();
                            if (!submitting) setIsDragging(true);
                          }}
                          onDragLeave={() => setIsDragging(false)}
                          onDrop={handleDrop}
                          className={`rounded-lg border border-dashed p-3.5 transition-colors ${
                            fieldErrors.dokumen
                              ? 'border-red-400 bg-red-50/40'
                              : isDragging
                                ? 'border-[#0077B6] bg-[#E0F2FE]/50'
                                : 'border-[#CBD5E1] bg-[#F8FAFC]'
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2.5">
                            <div className="flex min-w-0 items-center gap-2.5">
                              <Upload
                                className="h-4 w-4 shrink-0 text-[#0077B6]"
                                aria-hidden="true"
                              />
                              <div className="min-w-0 text-xs">
                                {form.dokumenNama ? (
                                  <>
                                    <p className="truncate font-semibold text-[#0F172A]">
                                      {form.dokumenNama}
                                    </p>
                                    <p className="text-[11px] text-[#475569] tabular-nums">
                                      Siap diunggah · {form.dokumenUkuran}
                                    </p>
                                  </>
                                ) : isEditingExisting && record ? (
                                  <>
                                    <p className="truncate font-medium text-[#0F172A]">
                                      Tersimpan: {record.dokumenNama}
                                    </p>
                                    <p className="text-[11px] text-[#64748B] tabular-nums">
                                      {record.dokumenUkuran} · Pilih berkas baru untuk mengganti
                                    </p>
                                  </>
                                ) : (
                                  <>
                                    <p className="font-medium text-[#0F172A]">
                                      Tarik berkas ke sini atau pilih dari perangkat
                                    </p>
                                    <p className="text-[11px] text-[#64748B]">
                                      Format PDF, JPG, atau PNG · Ukuran maksimal 2 MB
                                    </p>
                                  </>
                                )}
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => fileInputRef.current?.click()}
                                className="rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs font-semibold text-[#0077B6] hover:bg-[#F0F7FF] whitespace-nowrap shrink-0"
                              >
                                {form.dokumenNama ? 'Ganti Berkas' : 'Pilih Berkas'}
                              </button>
                              {form.dokumenNama && (
                                <button
                                  type="button"
                                  onClick={handleRemoveSelectedFile}
                                  aria-label="Hapus berkas terpilih"
                                  className="rounded-lg border border-red-200 bg-white p-1.5 text-red-600 hover:bg-red-50"
                                >
                                  <X className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </div>
                          </div>

                          {form.dokumenPreviewUrl && (
                            <div className="mt-3 overflow-hidden rounded-md border border-[#E2E8F0] bg-white p-1.5">
                              <img
                                src={form.dokumenPreviewUrl}
                                alt="Pratinjau dokumen kesepakatan yang dipilih"
                                className="max-h-40 w-full object-contain"
                              />
                            </div>
                          )}
                        </div>

                        {fieldErrors.dokumen ? (
                          <p
                            id="kj-dokumen-error"
                            role="alert"
                            className="text-[11.5px] font-medium text-red-600"
                          >
                            {fieldErrors.dokumen}
                          </p>
                        ) : (
                          <p className="text-[11px] text-[#64748B]">
                            Wajib hasil pindai dokumen bermeterai Rp10.000.{' '}
                            <button
                              type="button"
                              onClick={() => setDocModalOpen(true)}
                              className="font-semibold text-[#0077B6] hover:underline"
                            >
                              Pratinjau template dokumen
                            </button>
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Checkbox Syarat dan Ketentuan */}
                    <div className="grid grid-cols-1 items-start gap-1.5 pt-1 sm:grid-cols-[200px_minmax(0,1fr)] sm:gap-4">
                      <span className="hidden sm:block" />
                      <div>
                        <label className="inline-flex cursor-pointer items-start gap-2.5 text-xs text-[#0F172A]">
                          <input
                            ref={termsInputRef}
                            type="checkbox"
                            checked={form.setujuSk}
                            onChange={(e) => {
                              setForm((prev) => ({
                                ...prev,
                                setujuSk: e.target.checked,
                              }));
                              clearFieldError('setujuSk');
                            }}
                            aria-invalid={Boolean(fieldErrors.setujuSk)}
                            aria-describedby={
                              fieldErrors.setujuSk ? 'kj-terms-error' : undefined
                            }
                            className="mt-0.5 h-4 w-4 rounded border-[#CBD5E1] accent-[#0077B6]"
                          />
                          <span>
                            Saya telah membaca dan menyetujui{' '}
                            <button
                              type="button"
                              onClick={() => setTermsModalOpen(true)}
                              className="font-semibold text-[#0077B6] hover:underline"
                            >
                              Syarat dan Ketentuan
                            </button>{' '}
                            Pendaftaran Kerjasama.
                          </span>
                        </label>
                        {fieldErrors.setujuSk && (
                          <p
                            id="kj-terms-error"
                            role="alert"
                            className="mt-1 text-[11.5px] font-medium text-red-600"
                          >
                            {fieldErrors.setujuSk}
                          </p>
                        )}
                      </div>
                    </div>
                  </fieldset>

                  <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3.5 sm:px-5 rounded-b-xl">
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={handleCancel}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-4 py-2 text-xs font-semibold text-[#334155] hover:bg-slate-100 disabled:opacity-60 whitespace-nowrap shrink-0"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Batal</span>
                    </button>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#059669] px-5 py-2 text-xs font-semibold text-white hover:bg-[#047857] disabled:cursor-not-allowed disabled:opacity-70 whitespace-nowrap shrink-0"
                    >
                      {submitting ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                          <span>Menyimpan...</span>
                        </>
                      ) : (
                        <>
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Daftar / Simpan</span>
                        </>
                      )}
                    </button>
                  </div>
                </form>
              )}
            </section>

            {/* RIGHT SIDEBAR: Panduan Alur Pendaftaran */}
            <aside className="rounded-xl border border-[#E2E8F0] bg-white shadow-xs">
              <div className="border-b border-[#E2E8F0] px-4 py-3.5">
                <h2 className="text-[13.5px] font-bold text-[#0F172A]">
                  Alur Pendaftaran Kerjasama
                </h2>
              </div>
              <div className="space-y-3 p-4 text-[12px] leading-relaxed text-[#334155]">
                <ol className="list-decimal space-y-2 pl-4">
                  <li>
                    Buka pratinjau dan cetak dokumen{' '}
                    <strong>Kesepakatan Kerjasama</strong> (otomatis tanpa header dan
                    footer peramban).
                  </li>
                  <li>
                    Periksa kembali identitas desa, tanggal, dan nama Kepala Desa pada
                    dokumen yang dicetak.
                  </li>
                  <li>
                    Bubuhi tanda tangan <strong>Kepala Desa</strong> selaku Pihak Kesatu
                    di atas meterai Rp10.000.
                  </li>
                  <li>
                    Pindai (<em>scan</em>) dokumen dalam format <strong>PDF</strong>,{' '}
                    <strong>JPG</strong>, atau <strong>PNG</strong> (maks. 2 MB).
                  </li>
                  <li>
                    Lengkapi seluruh kolom wajib, centang Syarat dan Ketentuan, lalu klik{' '}
                    <strong>Daftar / Simpan</strong>.
                  </li>
                  <li>
                    Lakukan verifikasi email dan simpan salinan fisik asli di arsip
                    kantor desa.
                  </li>
                </ol>

                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => setDocModalOpen(true)}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#0077B6] px-3.5 py-2.5 text-xs font-semibold text-white hover:bg-[#006399] whitespace-nowrap"
                  >
                    <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Pratinjau &amp; Cetak Dokumen</span>
                  </button>
                </div>
              </div>
            </aside>
          </div>
        </>
      )}

      {/* Modal: Pratinjau & Cetak Dokumen Kesepakatan */}
      {docModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-dokumen-title"
          onClick={() => setDocModalOpen(false)}
        >
          <div
            className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-[#E2E8F0] bg-white shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between bg-[#0077B6] px-4 py-3 text-white">
              <h3 id="modal-dokumen-title" className="text-sm font-bold">
                Pratinjau Dokumen Kesepakatan Kerjasama
              </h3>
              <button
                type="button"
                onClick={() => setDocModalOpen(false)}
                className="rounded p-1 hover:bg-white/20"
                aria-label="Tutup pratinjau dokumen"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6">
              <AgreementDocumentContent {...agreementData} />
              <p className="mt-6 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-[11px] text-[#475569]">
                Catatan cetak: Dokumen diformat pada kertas A4 tanpa header dan footer
                bawaan peramban. Jika peramban Anda masih menampilkan tanggal atau URL,
                nonaktifkan opsi <em>Headers and footers</em> pada dialog cetak.
              </p>
            </div>

            <div className="flex items-center justify-between border-t border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3">
              <button
                type="button"
                onClick={() => setDocModalOpen(false)}
                className="rounded-lg border border-[#CBD5E1] bg-white px-3.5 py-2 text-xs font-semibold text-[#334155] hover:bg-slate-100 whitespace-nowrap shrink-0"
              >
                Tutup
              </button>
              <button
                type="button"
                onClick={handlePrintAgreement}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0077B6] px-4 py-2 text-xs font-semibold text-white hover:bg-[#006399] whitespace-nowrap shrink-0"
              >
                <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Cetak Dokumen</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Pratinjau Berkas Dokumen yang Sudah Diunggah */}
      {uploadedPreviewOpen && record && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-upload-preview-title"
          onClick={() => setUploadedPreviewOpen(false)}
        >
          <div
            className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-[#E2E8F0] bg-white shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between bg-[#0077B6] px-4 py-3 text-white">
              <h3
                id="modal-upload-preview-title"
                className="truncate text-sm font-bold pr-4"
              >
                {record.dokumenNama}
              </h3>
              <button
                type="button"
                onClick={() => setUploadedPreviewOpen(false)}
                className="rounded p-1 hover:bg-white/20 shrink-0"
                aria-label="Tutup pratinjau berkas"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto bg-[#F1F5F9] p-4">
              {record.dokumenMime.startsWith('image/') ? (
                <img
                  src={record.dokumenUrl}
                  alt={`Dokumen kesepakatan ${record.dokumenNama}`}
                  className="mx-auto max-h-[65vh] rounded border border-[#E2E8F0] bg-white object-contain"
                />
              ) : (
                <iframe
                  title={`Pratinjau ${record.dokumenNama}`}
                  src={record.dokumenUrl}
                  className="h-[65vh] w-full rounded border border-[#E2E8F0] bg-white"
                />
              )}
            </div>

            <div className="flex items-center justify-between border-t border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3">
              <span className="text-xs text-[#64748B] tabular-nums">
                Ukuran berkas: {record.dokumenUkuran}
              </span>
              <div className="flex items-center gap-2">
                <a
                  href={`${record.dokumenUrl}&download=1`}
                  download={record.dokumenNama}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0077B6] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#006399] whitespace-nowrap shrink-0"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Unduh Berkas</span>
                </a>
                <button
                  type="button"
                  onClick={() => setUploadedPreviewOpen(false)}
                  className="rounded-lg border border-[#CBD5E1] bg-white px-3.5 py-2 text-xs font-semibold text-[#334155] hover:bg-slate-100 whitespace-nowrap shrink-0"
                >
                  Tutup
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Syarat & Ketentuan */}
      {termsModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-terms-title"
          onClick={() => setTermsModalOpen(false)}
        >
          <div
            className="w-full max-w-lg overflow-hidden rounded-xl border border-[#E2E8F0] bg-white shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between bg-[#0077B6] px-4 py-3 text-white">
              <h3 id="modal-terms-title" className="text-sm font-bold">
                Syarat dan Ketentuan Kerjasama
              </h3>
              <button
                type="button"
                onClick={() => setTermsModalOpen(false)}
                className="rounded p-1 hover:bg-white/20"
                aria-label="Tutup syarat dan ketentuan"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-2.5 p-5 text-[12.5px] leading-relaxed text-[#334155]">
              <p>
                1. Pendaftaran dilakukan menggunakan identitas resmi desa yang sah,
                lengkap, dan akurat.
              </p>
              <p>
                2. Dokumen kesepakatan wajib ditandatangani oleh Kepala Desa di atas
                meterai Rp10.000 dan disimpan salinan fisiknya di kantor desa.
              </p>
              <p>
                3. Alamat email dan domain website yang didaftarkan digunakan untuk
                proses verifikasi serta pemberitahuan resmi status kerjasama.
              </p>
              <p>
                4. Pemerintah desa bertanggung jawab menjaga kerahasiaan akun
                administrator dan data kependudukan sesuai peraturan perlindungan data
                yang berlaku.
              </p>
              <p>
                5. Berkas yang diunggah wajib berformat PDF, JPG, atau PNG dengan ukuran
                maksimal 2 MB dan dapat terbaca dengan jelas.
              </p>
            </div>
            <div className="flex justify-end gap-2 border-t border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3">
              <button
                type="button"
                onClick={() => setTermsModalOpen(false)}
                className="rounded-lg border border-[#CBD5E1] bg-white px-3.5 py-2 text-xs font-semibold text-[#334155] hover:bg-slate-100 whitespace-nowrap shrink-0"
              >
                Tutup
              </button>
              <button
                type="button"
                onClick={() => {
                  setForm((prev) => ({ ...prev, setujuSk: true }));
                  clearFieldError('setujuSk');
                  setTermsModalOpen(false);
                }}
                className="rounded-lg bg-[#059669] px-4 py-2 text-xs font-semibold text-white hover:bg-[#047857] whitespace-nowrap shrink-0"
              >
                Saya Mengerti &amp; Setuju
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Isolated Print Portal (visible exclusively during @media print) */}
      {printPortalTarget &&
        createPortal(
          <div id="kerjasama-print-portal" aria-hidden="true">
            <AgreementDocumentContent {...agreementData} />
          </div>,
          printPortalTarget
        )}
    </div>
  );
}
