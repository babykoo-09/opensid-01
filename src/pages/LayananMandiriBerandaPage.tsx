import { type FormEvent, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  FilePlus2,
  Lock,
  LogOut,
  UserCheck,
} from 'lucide-react';
import { usePortal } from '../context/PortalContext';
import { DEFAULT_CITIZEN_ACCOUNT } from '../data/initialSeed';
import { formatArticleDate } from '../utils/formatters';
import { formatVillageDisplayName, useAppSettings } from '../utils/appSettings';
import { useLivePopulationData } from '../utils/livePopulationData';

const JENIS_SURAT_OPTIONS = [
  'Surat Keterangan Domisili',
  'Surat Keterangan Usaha',
  'Surat Pengantar SKCK',
  'Surat Keterangan Tidak Mampu (SKTM)',
  'Surat Keterangan Kelahiran',
  'Surat Keterangan Kematian',
];

export function LayananMandiriBerandaPage() {
  const { state, setCitizenLoggedIn, submitLetterRequest } = usePortal();
  const { app, isMandiriPublicVisible } = useAppSettings();
  const { residents } = useLivePopulationData();
  const navigate = useNavigate();

  const matchedResident = residents.find((r) => r.nik === DEFAULT_CITIZEN_ACCOUNT.nik);
  const citizenProfile = {
    nik: matchedResident?.nik || DEFAULT_CITIZEN_ACCOUNT.nik,
    nama: matchedResident?.nama || DEFAULT_CITIZEN_ACCOUNT.nama,
    tempatTglLahir: matchedResident?.tanggalLahir
      ? formatArticleDate(matchedResident.tanggalLahir)
      : DEFAULT_CITIZEN_ACCOUNT.tempatTglLahir,
    alamat: matchedResident
      ? [matchedResident.alamat, matchedResident.dusun].filter(Boolean).join(', ')
      : DEFAULT_CITIZEN_ACCOUNT.alamat,
  };

  const [jenisSurat, setJenisSurat] = useState(JENIS_SURAT_OPTIONS[0]);
  const [keperluan, setKeperluan] = useState('');
  const [ticketCreated, setTicketCreated] = useState('');

  const rawVillageName = state.identity.namaDesa?.trim() || '';
  const villageTitle =
    !rawVillageName || rawVillageName.toLowerCase() === 'website resmi desa'
      ? app.sebutanDesa
      : formatVillageDisplayName(rawVillageName, app.sebutanDesa);

  if (!isMandiriPublicVisible) {
    return (
      <div className="min-h-screen w-full bg-[#FAFCFF] flex flex-col items-center justify-center px-4 py-12">
        <div className="w-full max-w-md rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-8 text-center shadow-[0_4px_12px_rgba(0,0,0,0.07),0_1px_3px_rgba(0,0,0,0.04)]">
          <div className="mx-auto mb-4 h-1 w-14 rounded-full bg-[#CBD5E1]" aria-hidden="true" />
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full border border-[#E2E8F0] bg-[#F0F7FF] text-[#0077B6]">
            <Lock className="h-5 w-5" aria-hidden="true" />
          </div>
          <h1 className="font-display text-xl font-bold text-[#0F172A]">
            Layanan Mandiri Sementara Tidak Tersedia
          </h1>
          <p className="mt-2.5 text-sm leading-relaxed text-[#475569]">
            Administrator telah menonaktifkan akses publik Layanan Mandiri {villageTitle}. Anda tidak dapat mengajukan atau mengakses layanan mandiri untuk sementara waktu.
          </p>
          <p className="mt-3 font-mono text-[11px] text-[#64748B]">{app.title}</p>
          <Link
            to="/"
            className="mt-6 inline-flex min-h-[42px] items-center justify-center gap-2 rounded-lg bg-[#0077B6] px-5 text-sm font-semibold text-white hover:bg-[#006399] transition-colors"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Kembali ke Beranda</span>
          </Link>
        </div>
      </div>
    );
  }

  const handleLogout = () => {
    setCitizenLoggedIn(false);
    navigate('/layanan-mandiri', { replace: true });
  };

  const handleSubmitLetter = (e: FormEvent) => {
    e.preventDefault();
    if (!keperluan.trim()) return;
    const req = submitLetterRequest({
      nik: citizenProfile.nik,
      namaPemohon: citizenProfile.nama,
      jenisSurat,
      keperluan: keperluan.trim(),
    });
    setKeperluan('');
    setTicketCreated(req.nomorTiket);
    window.setTimeout(() => setTicketCreated(''), 5000);
  };

  const myRequests = state.letterRequests.filter(
    (req) => req.nik === citizenProfile.nik
  );

  return (
    <div className="min-h-screen bg-[#FAFCFF]">
      {/* Sticky MediCare+ Header */}
      <header className="sticky top-0 z-20 bg-[#FFFFFF] text-[#0F172A] border-b border-[#E2E8F0] shadow-[0_1px_3px_rgba(0,0,0,0.06),0_1px_2px_rgba(0,0,0,0.04)]">
        <div className="mx-auto flex max-w-[1280px] items-center justify-between gap-4 px-4 sm:px-6 h-14">
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              aria-hidden="true"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#0077B6] text-white"
            >
              <UserCheck className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="font-display font-bold text-sm sm:text-base truncate">
              Layanan Mandiri — {villageTitle}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Link
              to="/"
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border-[1.5px] border-[#0077B6] bg-[#FFFFFF] px-3.5 text-xs font-semibold text-[#0077B6] hover:bg-[#F0F7FF] transition-colors whitespace-nowrap"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Beranda Web</span>
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#0077B6] px-3.5 text-xs font-semibold text-white hover:bg-[#006399] transition-colors whitespace-nowrap"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Keluar</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1280px] px-4 sm:px-6 py-6 space-y-5">
        {/* Citizen Profile Card */}
        <section className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-5 sm:p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
          <div className="border-b border-[#E2E8F0] pb-3">
            <h1 className="font-display text-[18px] font-semibold text-[#0F172A]">
              Profil Warga Terdaftar
            </h1>
          </div>
          <dl className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-4 text-sm">
            <div>
              <dt className="text-xs font-medium text-[#64748B]">Nama Lengkap</dt>
              <dd className="font-semibold text-[#0F172A] mt-0.5">
                {citizenProfile.nama}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-[#64748B]">NIK</dt>
              <dd className="font-mono text-xs font-semibold text-[#0077B6] mt-1 tabular-nums">
                {citizenProfile.nik}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-[#64748B]">Tanggal Lahir</dt>
              <dd className="text-[#0F172A] mt-0.5">
                {citizenProfile.tempatTglLahir}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-[#64748B]">Alamat</dt>
              <dd className="text-[#0F172A] mt-0.5">{citizenProfile.alamat}</dd>
            </div>
          </dl>
        </section>

        {/* Section heading */}
        <div className="flex items-center gap-2 text-sm font-semibold text-[#0F172A]">
          <FilePlus2 className="h-4 w-4 text-[#0077B6]" aria-hidden="true" />
          <span>Permohonan Surat ({myRequests.length})</span>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,4fr)_minmax(0,6fr)] items-start">
            {/* Submission Form */}
            <section className="rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] p-5 shadow-[0_1px_3px_rgba(0,0,0,0.06),0_1px_2px_rgba(0,0,0,0.04)]">
              <h2 className="font-display text-[18px] font-semibold text-[#0F172A] mb-4">
                Ajukan Permohonan Surat
              </h2>

              {ticketCreated && (
                <div className="mb-4 rounded-lg border border-[#A7F3D0] bg-[#ECFDF5] px-3 py-2.5 text-xs font-medium text-[#065F46]">
                  Permohonan terkirim dengan nomor tiket{' '}
                  <strong className="font-mono">{ticketCreated}</strong>. Status dapat diproses melalui halaman Admin (/siteman).
                </div>
              )}

              <form onSubmit={handleSubmitLetter} className="space-y-4">
                <div>
                  <label htmlFor="lm-jenis-surat" className="block text-[13px] font-semibold text-[#0F172A] mb-1.5">
                    Jenis Surat <span className="text-[#DC2626]" aria-hidden="true">*</span>
                  </label>
                  <select
                    id="lm-jenis-surat"
                    value={jenisSurat}
                    onChange={(e) => setJenisSurat(e.target.value)}
                    className="min-h-[44px] w-full rounded-lg border-[1.5px] border-[#CBD5E1] bg-[#FFFFFF] px-3 py-2 text-sm text-[#0F172A] focus:border-[#0077B6] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0077B6] focus-visible:ring-offset-2"
                  >
                    {JENIS_SURAT_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="lm-keperluan" className="block text-[13px] font-semibold text-[#0F172A] mb-1.5">
                    Keperluan <span className="text-[#DC2626]" aria-hidden="true">*</span>
                  </label>
                  <textarea
                    id="lm-keperluan"
                    required
                    rows={3}
                    value={keperluan}
                    onChange={(e) => setKeperluan(e.target.value)}
                    placeholder="Contoh: Persyaratan pendaftaran kerja / perpanjangan administrasi bank"
                    className="w-full rounded-lg border-[1.5px] border-[#CBD5E1] bg-[#FFFFFF] px-3.5 py-2.5 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#0077B6] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0077B6] focus-visible:ring-offset-2"
                  />
                </div>

                <button
                  type="submit"
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[#0077B6] px-4 text-sm font-semibold text-white hover:bg-[#006399] active:bg-[#005280] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0077B6] focus-visible:ring-offset-2"
                >
                  <FilePlus2 className="h-4 w-4" aria-hidden="true" />
                  <span>Kirim Pengajuan Surat</span>
                </button>
              </form>
            </section>

            {/* Request History */}
            <section className="rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] p-5 shadow-[0_1px_3px_rgba(0,0,0,0.06),0_1px_2px_rgba(0,0,0,0.04)]">
              <h2 className="font-display text-[18px] font-semibold text-[#0F172A] mb-4">
                Riwayat Pengajuan Surat ({myRequests.length})
              </h2>

              {myRequests.length === 0 ? (
                <p className="rounded-lg border border-[#E2E8F0] bg-[#F0F7FF] px-4 py-10 text-center text-sm text-[#475569]">
                  Anda belum memiliki riwayat pengajuan surat.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-[#E2E8F0] bg-[#F0F7FF] text-xs font-semibold uppercase tracking-[0.04em] text-[#475569]">
                        <th className="py-2.5 px-3">Nomor Tiket</th>
                        <th className="py-2.5 px-3">Jenis Surat</th>
                        <th className="py-2.5 px-3">Tanggal</th>
                        <th className="py-2.5 px-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E2E8F0]">
                      {myRequests.map((req) => (
                        <tr key={req.id} className="hover:bg-[#F0F7FF]/60 transition-colors">
                          <td className="py-3 px-3 font-mono text-xs tabular-nums font-semibold text-[#0077B6] whitespace-nowrap">
                            {req.nomorTiket}
                          </td>
                          <td className="py-3 px-3">
                            <div className="font-semibold text-[#0F172A]">
                              {req.jenisSurat}
                            </div>
                            <div className="text-xs text-[#475569]">
                              {req.keperluan}
                            </div>
                          </td>
                          <td className="py-3 px-3 font-mono text-xs text-[#475569] whitespace-nowrap">
                            {formatArticleDate(req.tanggalAjuan)}
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[11px] font-bold uppercase ${
                                req.status === 'Siap Diambil'
                                  ? 'border-[#A7F3D0] bg-[#ECFDF5] text-[#059669]'
                                  : req.status === 'Diproses'
                                  ? 'border-[#FDE68A] bg-[#FFFBEB] text-[#D97706]'
                                  : 'border-[#90E0EF] bg-[#F0F7FF] text-[#0077B6]'
                              }`}
                            >
                              {req.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>
      </main>
    </div>
  );
}
