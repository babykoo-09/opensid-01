import { type FormEvent, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  FileText,
  Home,
  Image as ImageIcon,
  MapPin,
  Package,
  ShieldCheck,
  UserCheck,
  Users,
  UsersRound,
} from 'lucide-react';
import { useDesaAktif, usePortal } from '../context/PortalContext';
import { DEFAULT_ADMIN_CREDENTIALS } from '../data/initialSeed';
import { MODULE_TABLE_SCHEMAS } from '../data/adminModuleConfigs';
import { OpenSidLogo } from '../components/OpenSidLogo';
import { OpenSidLoader } from '../components/OpenSidLoader';
import { AdminLayout } from '../components/AdminLayout';
import { PengunjungPanel } from '../components/AdminSpecialPanels';
import { formatArticleDate, formatNumberID } from '../utils/formatters';
import { appendAdminLoginLog, bindAdminToDesa, loadAdminProfile } from '../utils/adminProfile';
import { useAppSettings } from '../utils/appSettings';
import { useWilayahRepository } from '../utils/wilayahRepository';
import { usePendudukSummary } from '../utils/populationRepository';

void MODULE_TABLE_SCHEMAS;

export function SitemanPage() {
  const {
    state,
    isAdminLoggedIn,
    setAdminLoggedIn,
  } = usePortal();
  const { desaAktif, displayTitle: villageDisplayTitle } = useDesaAktif();
  const { app } = useAppSettings();
  const { summary: wilayahSummary } = useWilayahRepository();
  const { moduleCounts } = usePendudukSummary();

  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const rawRedirect = searchParams.get('redirect') ?? '';
  const redirectTarget = rawRedirect.startsWith('/siteman') ? rawRedirect : '';
  const showAuthRequiredNotice = Boolean(redirectTarget);

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [otpStep, setOtpStep] = useState(false);
  const [otpChallenge, setOtpChallenge] = useState('');
  const [otpInput, setOtpInput] = useState('');
  const [enteringPanel, setEnteringPanel] = useState(false);

  const completeLogin = () => {
    bindAdminToDesa(desaAktif.kode_desa);
    appendAdminLoginLog('Berhasil');
    setLoginError('');
    setOtpStep(false);
    setOtpInput('');
    setEnteringPanel(true);
  };

  const handleFinishTransition = () => {
    setEnteringPanel(false);
    setAdminLoggedIn(true);
    if (redirectTarget && redirectTarget !== '/siteman') {
      navigate(redirectTarget, { replace: true });
    }
  };

  const handleLogin = (e: FormEvent) => {
    e.preventDefault();
    const profile = loadAdminProfile();
    if (
      username.trim() === profile.username &&
      password === profile.password
    ) {
      if (profile.otpEnabled) {
        let code: string;
        if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
          const arr = new Uint32Array(1);
          crypto.getRandomValues(arr);
          code = String(100000 + (arr[0] % 900000));
        } else {
          code = String(Math.floor(100000 + Math.random() * 900000));
        }
        setOtpChallenge(code);
        setOtpInput('');
        setOtpStep(true);
        setLoginError('');
        return;
      }
      completeLogin();
    } else {
      appendAdminLoginLog('Gagal');
      setLoginError('Nama pengguna atau kata sandi tidak cocok.');
    }
  };

  const handleVerifyOtp = (e: FormEvent) => {
    e.preventDefault();
    if (otpInput.trim() === otpChallenge) {
      completeLogin();
    } else {
      appendAdminLoginLog('Gagal');
      setLoginError('Kode OTP tidak cocok.');
    }
  };

  if (enteringPanel) {
    return (
      <OpenSidLoader
        villageName={villageDisplayTitle}
        subtitle={`Membuka Panel Administrator — ${app.title}`}
        durationMs={750}
        onComplete={handleFinishTransition}
      />
    );
  }

  if (!isAdminLoggedIn) {
    const profile = loadAdminProfile();
    const isCustomPassword = profile.password !== DEFAULT_ADMIN_CREDENTIALS.password;

    return (
      <div className="admin-editorial min-h-[100dvh] bg-[#FAFCFF] flex flex-col items-center justify-center px-4 py-10">
        <div className="w-full max-w-md overflow-hidden rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] shadow-[0_4px_12px_rgba(0,0,0,0.07),0_1px_3px_rgba(0,0,0,0.04)]">
          <div className="bg-[#FFFFFF] px-6 pt-7 pb-5 text-center text-[#0F172A] border-b border-[#E2E8F0]">
            <div className="mx-auto mb-3 h-1 w-16 rounded-full bg-[#0077B6]" aria-hidden="true" />
            <OpenSidLogo className="mx-auto h-14 w-14 mb-2.5" />
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#0077B6] mb-1">
              Portal Administrasi Resmi
            </p>
            <h1 className="font-display text-[22px] font-bold tracking-tight text-[#0F172A]">
              {app.title}
            </h1>
            <p className="text-xs text-[#475569] mt-1">
              {villageDisplayTitle}
            </p>
          </div>

          {otpStep ? (
            <form onSubmit={handleVerifyOtp} className="p-6 space-y-4">
              <div className="rounded-lg border border-[#90E0EF] bg-[#F0F7FF] px-3.5 py-2.5 text-xs text-[#0F172A]">
                Autentikasi dua faktor aktif. Masukkan kode OTP 6 digit untuk melanjutkan masuk.
              </div>
              <div className="rounded-lg border border-[#E2E8F0] bg-[#FAFCFF] px-3.5 py-2.5 flex items-center justify-between text-xs">
                <span className="text-[#475569]">Kode OTP (pratinjau):</span>
                <span className="font-mono text-sm font-bold tracking-widest text-[#0077B6]">
                  {otpChallenge}
                </span>
              </div>
              {loginError && (
                <div className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-xs font-medium text-[#DC2626]">
                  {loginError}
                </div>
              )}
              <div>
                <label htmlFor="admin-otp" className="block text-[13px] font-semibold text-[#0F172A] mb-1.5">
                  Kode OTP <span className="text-[#DC2626]" aria-hidden="true">*</span>
                </label>
                <input
                  id="admin-otp"
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  required
                  value={otpInput}
                  onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, ''))}
                  placeholder="000000"
                  className="min-h-[44px] w-full rounded-lg border-[1.5px] border-[#CBD5E1] px-3 py-2 text-center font-mono text-base tracking-[0.35em] text-[#0F172A] focus:border-[#0077B6] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0077B6] focus-visible:ring-offset-2"
                />
              </div>
              <button
                type="submit"
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[#0077B6] px-5 text-sm font-semibold text-white hover:bg-[#006399] active:bg-[#005280] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0077B6] focus-visible:ring-offset-2"
              >
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                <span>Verifikasi &amp; Masuk</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setOtpStep(false);
                  setLoginError('');
                }}
                className="w-full text-center text-xs font-semibold text-[#0077B6] hover:underline"
              >
                Kembali ke form login
              </button>
            </form>
          ) : (
            <form onSubmit={handleLogin} className="p-6 space-y-4">
              {showAuthRequiredNotice && (
                <div className="rounded-lg border border-[#FDE68A] bg-[#FFFBEB] px-3.5 py-2.5 text-xs text-[#92400E]">
                  Halaman <strong>Informasi Desa &amp; Panel Admin</strong> hanya dapat diakses setelah autentikasi.
                </div>
              )}

              <div className="rounded-lg border border-[#90E0EF] bg-[#F0F7FF] p-3.5 text-xs text-[#0F172A]">
                <div className="font-mono text-[10px] uppercase tracking-wider font-semibold text-[#475569] mb-1">
                  {isCustomPassword ? 'Akses Akun Tersimpan' : 'Kredensial Demo'}
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-semibold text-[#0F172A]">
                    {isCustomPassword ? `${profile.username} / ••••••` : `${profile.username} / ${profile.password}`}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setUsername(profile.username);
                      setPassword(profile.password);
                      setLoginError('');
                    }}
                    className="text-[#0077B6] font-semibold hover:underline"
                  >
                    Isi Otomatis
                  </button>
                </div>
              </div>

              {loginError && (
                <div className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-xs font-medium text-[#DC2626]">
                  {loginError}
                </div>
              )}

              <div>
                <label
                  htmlFor="admin-user"
                  className="block text-[13px] font-semibold text-[#0F172A] mb-1.5"
                >
                  Nama Pengguna <span className="text-[#DC2626]" aria-hidden="true">*</span>
                </label>
                <input
                  id="admin-user"
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="admin"
                  className="min-h-[44px] w-full rounded-lg border-[1.5px] border-[#CBD5E1] bg-[#FFFFFF] px-3.5 py-2 text-sm text-[#0F172A] focus:border-[#0077B6] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0077B6] focus-visible:ring-offset-2"
                />
              </div>

              <div>
                <label
                  htmlFor="admin-pass"
                  className="block text-[13px] font-semibold text-[#0F172A] mb-1.5"
                >
                  Kata Sandi <span className="text-[#DC2626]" aria-hidden="true">*</span>
                </label>
                <input
                  id="admin-pass"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan kata sandi"
                  className="min-h-[44px] w-full rounded-lg border-[1.5px] border-[#CBD5E1] bg-[#FFFFFF] px-3.5 py-2 text-sm text-[#0F172A] focus:border-[#0077B6] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0077B6] focus-visible:ring-offset-2"
                />
              </div>

              <button
                type="submit"
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[#0077B6] px-5 text-sm font-semibold text-white hover:bg-[#006399] active:bg-[#005280] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0077B6] focus-visible:ring-offset-2"
              >
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                <span>Masuk ke Panel</span>
              </button>

              <div className="pt-3 text-center border-t border-[#E2E8F0]">
                <Link
                  to="/"
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#475569] hover:text-[#0077B6] transition-colors"
                >
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Kembali ke Halaman Website</span>
                </Link>
              </div>
            </form>
          )}
        </div>
      </div>
    );
  }

  const statBoxes = [
    {
      label: 'Wilayah Dusun',
      value: wilayahSummary.totalDusun,
      meta: `${formatNumberID(wilayahSummary.totalRw)} RW · ${formatNumberID(wilayahSummary.totalRt)} RT`,
      iconBg: 'bg-[#F0F7FF] text-[#0077B6]',
      to: '/siteman/identitas-desa?tab=wilayah-administratif',
      icon: MapPin,
    },
    {
      label: 'Total Penduduk',
      value: wilayahSummary.totalPenduduk,
      meta: `${formatNumberID(wilayahSummary.totalL)} L · ${formatNumberID(wilayahSummary.totalP)} P`,
      iconBg: 'bg-[#F0F7FF] text-[#0077B6]',
      to: '/siteman/modul/kependudukan/penduduk',
      icon: Users,
    },
    {
      label: 'Kepala Keluarga',
      value: wilayahSummary.totalKk,
      meta: `Dari ${formatNumberID(wilayahSummary.totalDusun)} dusun aktif`,
      iconBg: 'bg-[#ECFDF5] text-[#059669]',
      to: '/siteman/modul/kependudukan/keluarga',
      icon: Home,
    },
    {
      label: 'Surat Tercetak',
      value: state.letterRequests.filter((l) => l.status === 'Siap Diambil').length,
      meta: 'Siap diambil warga',
      iconBg: 'bg-[#F0F7FF] text-[#0077B6]',
      to: '/siteman/modul/layanan-surat/arsip-layanan',
      icon: FileText,
    },
    {
      label: 'Kelompok Warga',
      value: moduleCounts.kelompok,
      meta: 'Terdata di modul Kelompok',
      iconBg: 'bg-[#F0F7FF] text-[#0077B6]',
      to: '/siteman/modul/kependudukan/kelompok',
      icon: UsersRound,
    },
    {
      label: 'Program Bantuan',
      value: moduleCounts.programBantuan,
      meta: 'Terdata di modul Bantuan',
      iconBg: 'bg-[#FFFBEB] text-[#D97706]',
      to: '/siteman/modul/bantuan/program-bantuan',
      icon: Package,
    },
    {
      label: 'Layanan Mandiri',
      value: state.letterRequests.length,
      meta: 'Total pengajuan masuk',
      iconBg: 'bg-[#ECFDF5] text-[#059669]',
      to: '/siteman/modul/layanan-mandiri/pendaftar',
      icon: UserCheck,
    },
  ];

  return (
    <AdminLayout
      title="Ikhtisar Administrasi Desa"
      subtitle="Ringkasan data kependudukan, arsip layanan, dan pembaruan redaksi desa."
      breadcrumb={['Dashboard']}
      activeGroupId="beranda"
    >
      {/* Ringkasan KPI Utama */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {statBoxes.map((box) => {
          const Icon = box.icon;
          return (
            <div
              key={box.label}
              className="flex flex-col justify-between overflow-hidden rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-all duration-150 hover:border-[#CBD5E1] hover:shadow-[0_4px_12px_rgba(15,23,42,0.06)]"
            >
              <div className="flex items-start justify-between gap-3 p-5">
                <div className="min-w-0">
                  <p className="text-[12.5px] font-medium text-[#475569] truncate">
                    {box.label}
                  </p>
                  <div className="mt-2 font-mono text-[28px] font-semibold tabular-nums leading-none tracking-tight text-[#0F172A]">
                    {formatNumberID(box.value)}
                  </div>
                  <p className="mt-1.5 text-[11.5px] text-[#64748B] tabular-nums truncate">
                    {box.meta}
                  </p>
                </div>
                <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${box.iconBg}`}>
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
              </div>
              <Link
                to={box.to}
                className="flex items-center justify-between border-t border-[#F1F5F9] bg-[#F8FAFC] px-5 py-2.5 text-xs font-semibold text-[#0077B6] hover:bg-[#F0F7FF] transition-colors"
              >
                <span>Lihat rincian</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          );
        })}
      </div>

      {/* Statistika Pengunjung & Ringkasan Artikel Terbaru */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2 items-start">
        <PengunjungPanel />

        <section className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-5 sm:p-6 space-y-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#E2E8F0] pb-3.5">
            <div>
              <h2 className="font-display text-[18px] font-semibold text-[#0F172A]">
                Ringkasan Artikel Terbaru
              </h2>
              <p className="text-xs text-[#64748B] mt-0.5 tabular-nums">
                {state.articles.length} publikasi tercatat
              </p>
            </div>
            <Link
              to="/siteman/modul/admin-web/konten"
              className="text-xs font-semibold text-[#0077B6] hover:underline whitespace-nowrap"
            >
              Kelola Artikel &rarr;
            </Link>
          </div>
          {state.articles.length === 0 ? (
            <p className="rounded-lg border border-dashed border-[#CBD5E1] bg-[#F8FAFC] px-4 py-10 text-center text-sm text-[#475569]">
              Belum ada artikel yang diterbitkan pada portal desa.
            </p>
          ) : (
            <ul className="divide-y divide-[#F1F5F9]">
              {state.articles.slice(0, 5).map((art) => (
                <li key={art.id} className="flex items-center justify-between gap-3 py-3 hover:bg-[#F8FAFC] px-2.5 -mx-2.5 rounded-lg transition-colors">
                  <div className="min-w-0">
                    <Link
                      to={`/artikel/${art.slug}`}
                      className="font-display text-sm font-semibold text-[#0F172A] hover:text-[#0077B6] line-clamp-1 transition-colors"
                    >
                      {art.title}
                    </Link>
                    <p className="mt-0.5 text-xs text-[#64748B]">
                      {art.category} &middot; {formatArticleDate(art.date)}
                    </p>
                  </div>
                  <span className="shrink-0 text-xs font-semibold text-[#059669]">
                    Terbit
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Galeri Desa (dipindahkan dari Admin Web -> Tampilan & Media) */}
      <section className="rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] p-5 sm:p-6 space-y-4 shadow-[0_1px_3px_rgba(0,0,0,0.06),0_1px_2px_rgba(0,0,0,0.04)]">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#E2E8F0] pb-3">
          <div>
            <h2 className="font-display text-[20px] font-semibold text-[#0F172A] flex items-center gap-2">
              <ImageIcon className="h-5 w-5 text-[#0077B6]" aria-hidden="true" />
              <span>Galeri Desa</span>
            </h2>
            <p className="font-mono text-[11px] text-[#475569] mt-0.5">
              {state.gallery.length} foto terdokumentasi
            </p>
          </div>
          <Link
            to="/siteman/modul/admin-web/tampilan"
            className="text-xs font-semibold text-[#0077B6] hover:underline"
          >
            Atur Tampilan Web &rarr;
          </Link>
        </div>

        {state.gallery.length === 0 ? (
          <div className="rounded-lg border border-dashed border-[#CBD5E1] bg-[#FAFCFF] px-4 py-10 text-center text-sm text-[#475569]">
            <ImageIcon className="mx-auto mb-2 h-8 w-8 text-[#94A3B8]" aria-hidden="true" />
            <p className="font-semibold text-[#0F172A]">Belum ada foto galeri desa</p>
            <p className="mt-1 text-xs text-[#64748B]">
              Muat contoh data dummy dari halaman utama atau tambahkan dokumentasi kegiatan desa untuk ditampilkan di sini.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {state.gallery.map((g) => (
              <div
                key={g.id}
                className="overflow-hidden rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] transition-shadow hover:shadow-[0_4px_12px_rgba(0,0,0,0.06)]"
              >
                <div className="aspect-[4/3] bg-[#F0F7FF] overflow-hidden">
                  <img
                    src={g.imageUrl}
                    alt={g.judul}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                    loading="lazy"
                  />
                </div>
                <div className="p-3">
                  <p className="text-xs font-semibold text-[#0F172A] truncate">
                    {g.judul}
                  </p>
                  <p className="mt-0.5 font-mono text-[11px] text-[#475569]">
                    {g.tanggal}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </AdminLayout>
  );
}
