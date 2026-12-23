import { type FormEvent, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Info, Lock, X } from 'lucide-react';
import { usePortal } from '../context/PortalContext';
import { DEFAULT_CITIZEN_ACCOUNT } from '../data/initialSeed';
import { OpenSidLogo } from '../components/OpenSidLogo';
import { formatVillageDisplayName, useAppSettings } from '../utils/appSettings';

function EktpIllustration({ scanned }: { scanned: boolean }) {
  return (
    <div className="relative mx-auto flex h-36 w-56 items-center justify-center">
      {/* Corner brackets [ ] */}
      <span
        aria-hidden="true"
        className={`absolute left-0 top-0 h-5 w-5 border-l-2 border-t-2 transition-colors ${
          scanned ? 'border-emerald-600' : 'border-slate-400'
        }`}
      />
      <span
        aria-hidden="true"
        className={`absolute right-0 top-0 h-5 w-5 border-r-2 border-t-2 transition-colors ${
          scanned ? 'border-emerald-600' : 'border-slate-400'
        }`}
      />
      <span
        aria-hidden="true"
        className={`absolute bottom-0 left-0 h-5 w-5 border-b-2 border-l-2 transition-colors ${
          scanned ? 'border-emerald-600' : 'border-slate-400'
        }`}
      />
      <span
        aria-hidden="true"
        className={`absolute bottom-0 right-0 h-5 w-5 border-b-2 border-r-2 transition-colors ${
          scanned ? 'border-emerald-600' : 'border-slate-400'
        }`}
      />

      {/* Stylized e-KTP Card SVG */}
      <svg
        viewBox="0 0 180 112"
        className="h-24 w-40 drop-shadow-sm"
        aria-label="Ilustrasi pindai kartu e-KTP"
        role="img"
      >
        <rect
          x="2"
          y="2"
          width="176"
          height="108"
          rx="8"
          fill={scanned ? '#ECFDF5' : '#F0F7FF'}
          stroke={scanned ? '#059669' : '#0077B6'}
          strokeWidth="2"
        />
        <rect
          x="2"
          y="2"
          width="176"
          height="22"
          rx="8"
          fill={scanned ? '#059669' : '#0077B6'}
        />
        <rect
          x="2"
          y="16"
          width="176"
          height="8"
          fill={scanned ? '#059669' : '#0077B6'}
        />
        <rect x="28" y="9" width="124" height="5" rx="2" fill="#ffffff" fillOpacity="0.9" />
        {/* Data lines */}
        <rect x="14" y="34" width="60" height="6" rx="2" fill="#0F172A" fillOpacity="0.65" />
        <rect x="14" y="47" width="90" height="4" rx="2" fill="#475569" fillOpacity="0.45" />
        <rect x="14" y="56" width="80" height="4" rx="2" fill="#475569" fillOpacity="0.45" />
        <rect x="14" y="65" width="95" height="4" rx="2" fill="#475569" fillOpacity="0.45" />
        <rect x="14" y="74" width="72" height="4" rx="2" fill="#475569" fillOpacity="0.45" />
        {/* Chip */}
        <rect x="14" y="86" width="22" height="14" rx="3" fill="#48CAE4" fillOpacity="0.85" />
        {/* Photo placeholder in calm clinical blue (no decorative red) */}
        <rect x="122" y="36" width="44" height="56" rx="3" fill="#0077B6" fillOpacity="0.85" />
        <circle cx="144" cy="55" r="9" fill="#ffffff" fillOpacity="0.92" />
        <path
          d="M129 86C129 76 135 71 144 71C153 71 159 76 159 86"
          fill="#ffffff"
          fillOpacity="0.92"
        />
      </svg>

      {scanned && (
        <span className="absolute -bottom-2.5 inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2.5 py-0.5 text-[10px] font-semibold text-white shadow-sm">
          <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
          <span>e-KTP terbaca</span>
        </span>
      )}
    </div>
  );
}

export function LayananMandiriPage() {
  const { state, isCitizenLoggedIn, setCitizenLoggedIn } = usePortal();
  const {
    app,
    mandiri,
    isMandiriPublicVisible,
    isMandiriRegistrationAllowed,
  } = useAppSettings();
  const navigate = useNavigate();

  const [loginMode, setLoginMode] = useState<'ektp' | 'nik'>('ektp');
  const [nik, setNik] = useState('');
  const [pin, setPin] = useState('');
  const [cardScanned, setCardScanned] = useState(false);
  const [error, setError] = useState('');
  const [forgotModalOpen, setForgotModalOpen] = useState(false);

  useEffect(() => {
    if (isMandiriPublicVisible && isCitizenLoggedIn) {
      navigate('/layanan-mandiri/beranda', { replace: true });
    }
  }, [isMandiriPublicVisible, isCitizenLoggedIn, navigate]);

  useEffect(() => {
    if (!isMandiriRegistrationAllowed && forgotModalOpen) {
      setForgotModalOpen(false);
    }
  }, [isMandiriRegistrationAllowed, forgotModalOpen]);

  useEffect(() => {
    if (!forgotModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setForgotModalOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [forgotModalOpen]);

  const rawVillageName = state.identity.namaDesa?.trim() || '';
  const displayVillageLabel =
    !rawVillageName || rawVillageName.toLowerCase() === 'website resmi desa'
      ? app.sebutanDesa.toUpperCase()
      : formatVillageDisplayName(rawVillageName, app.sebutanDesa).toUpperCase();
  const sebutanLower = app.sebutanDesa.toLowerCase();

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
            Akses publik ke Layanan Mandiri {formatVillageDisplayName(rawVillageName || app.sebutanDesa, app.sebutanDesa)} saat ini sedang dinonaktifkan oleh administrator. Untuk keperluan administrasi surat, silakan datang langsung ke kantor {sebutanLower}.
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

  const hasKec = state.identity.kecamatan && state.identity.kecamatan !== '-';
  const hasKab = state.identity.kabupaten && state.identity.kabupaten !== '-';
  const hasKodePos = state.identity.kodePos && state.identity.kodePos !== '-';
  const hasAlamat =
    state.identity.alamatKantor &&
    state.identity.alamatKantor !== 'Alamat kantor desa belum diatur';

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleanPin = pin.trim();
    const cleanNik = nik.trim();

    if (loginMode === 'ektp') {
      if (cleanPin === DEFAULT_CITIZEN_ACCOUNT.pin) {
        setCitizenLoggedIn(true);
        setError('');
        navigate('/layanan-mandiri/beranda', { replace: true });
      } else {
        setError(`Kode PIN salah. Gunakan PIN contoh ${DEFAULT_CITIZEN_ACCOUNT.pin}.`);
      }
      return;
    }

    // NIK + PIN mode
    if (
      cleanNik === DEFAULT_CITIZEN_ACCOUNT.nik &&
      cleanPin === DEFAULT_CITIZEN_ACCOUNT.pin
    ) {
      setCitizenLoggedIn(true);
      setError('');
      navigate('/layanan-mandiri/beranda', { replace: true });
    } else {
      setError(
        `NIK atau PIN tidak cocok. Contoh: ${DEFAULT_CITIZEN_ACCOUNT.nik} / ${DEFAULT_CITIZEN_ACCOUNT.pin}`
      );
    }
  };

  const handleToggleMode = () => {
    setError('');
    setPin('');
    setCardScanned(false);
    setLoginMode((prev) => (prev === 'ektp' ? 'nik' : 'ektp'));
  };

  return (
    <div className="min-h-screen w-full bg-[#FAFCFF] flex flex-col items-center justify-center px-4 py-8 sm:py-12">
      {/* Main 2-Column Split Card */}
      <div className="w-full max-w-[960px] grid grid-cols-1 md:grid-cols-2 overflow-hidden rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] shadow-[0_4px_12px_rgba(0,0,0,0.07),0_1px_3px_rgba(0,0,0,0.04)]">
        {/* Left Column: Med Blue Brand Panel */}
        <div className="flex flex-col items-center justify-between bg-[#0077B6] px-7 py-10 sm:px-10 sm:py-12 text-center text-white">
          <div className="flex flex-col items-center">
            <div className="mb-4 h-1 w-14 rounded-full bg-[#90E0EF]" aria-hidden="true" />
            <OpenSidLogo className="h-20 w-20 sm:h-24 sm:w-24" />

            <h1 className="mt-5 font-display text-2xl sm:text-3xl font-bold uppercase tracking-wide leading-tight">
              LAYANAN MANDIRI
            </h1>
            <p className="mt-1 font-display text-lg sm:text-xl font-semibold uppercase tracking-wider text-[#E0EFFF]">
              {displayVillageLabel}
            </p>

            <div className="mt-4 space-y-1 text-xs sm:text-sm text-white/85 leading-relaxed max-w-xs">
              <p>
                {hasKec ? `Kec. ${state.identity.kecamatan}` : 'Kecamatan -'}
                {' · '}
                {hasKab ? `Kab. ${state.identity.kabupaten}` : 'Kabupaten -'}
              </p>
              <p>
                {hasAlamat
                  ? state.identity.alamatKantor
                  : `Alamat kantor ${sebutanLower} belum diatur`}
              </p>
              <p className="font-mono">Kode Pos: {hasKodePos ? state.identity.kodePos : '-'}</p>
            </div>
          </div>

          <div className="mt-8 space-y-2 border-t border-white/20 pt-5 w-full max-w-xs">
            <p className="text-xs sm:text-sm text-white/90 leading-relaxed">
              {mandiri.pesanLogin}
            </p>
            <p className="text-[11px] text-[#E0EFFF]">
              Jam layanan: {state.identity.jamLayanan}
            </p>
          </div>
        </div>

        {/* Right Column: Clean White */}
        <div className="flex flex-col items-center justify-center bg-[#FFFFFF] px-7 py-10 sm:px-12 sm:py-12 text-center">
          <form onSubmit={handleSubmit} className="w-full max-w-xs space-y-4">
            {loginMode === 'ektp' ? (
              <div className="space-y-3">
                <button
                  type="button"
                  onClick={() => {
                    setCardScanned(true);
                    setError('');
                  }}
                  className="mx-auto block w-full rounded-xl border border-[#E2E8F0] bg-[#F0F7FF] px-4 py-5 transition-colors hover:border-[#0077B6]/50 hover:bg-[#E0EFFF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0077B6] focus-visible:ring-offset-2"
                  title="Klik untuk simulasi pindai kartu e-KTP"
                >
                  <EktpIllustration scanned={cardScanned} />
                  <p className="mt-4 text-xs font-medium text-[#475569]">
                    {cardScanned
                      ? 'Kartu e-KTP siap. Masukkan PIN Anda.'
                      : 'Tempelkan e-KTP pada alat pembaca'}
                  </p>
                </button>
              </div>
            ) : (
              <div className="space-y-2 pt-2 text-left">
                <p className="font-display text-sm font-bold uppercase tracking-wide text-[#0F172A] text-center mb-3">
                  Masuk dengan NIK
                </p>
                <label htmlFor="citizen-nik" className="block text-[13px] font-semibold text-[#0F172A]">
                  Nomor Induk Kependudukan <span className="text-[#DC2626]" aria-hidden="true">*</span>
                </label>
                <input
                  id="citizen-nik"
                  type="text"
                  required
                  inputMode="numeric"
                  value={nik}
                  onChange={(e) => setNik(e.target.value)}
                  placeholder="Masukan NIK"
                  aria-label="Nomor Induk Kependudukan"
                  className="min-h-[44px] w-full rounded-lg border-[1.5px] border-[#CBD5E1] bg-[#FFFFFF] px-4 py-2.5 text-center font-mono text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#0077B6] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0077B6] focus-visible:ring-offset-2"
                />
              </div>
            )}

            <div className="text-left">
              <label htmlFor="citizen-pin" className="block text-[13px] font-semibold text-[#0F172A] mb-1.5">
                Kode PIN <span className="text-[#DC2626]" aria-hidden="true">*</span>
              </label>
              <input
                id="citizen-pin"
                type="password"
                required
                inputMode="numeric"
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                placeholder="Masukan PIN"
                aria-label="Kode PIN Layanan Mandiri"
                className="min-h-[44px] w-full rounded-lg border-[1.5px] border-[#CBD5E1] bg-[#FFFFFF] px-4 py-2.5 text-center font-mono text-sm tracking-widest text-[#0F172A] placeholder:tracking-normal placeholder:font-sans placeholder:text-[#94A3B8] focus:border-[#0077B6] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0077B6] focus-visible:ring-offset-2"
              />
            </div>

            {error && (
              <p className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-xs font-medium text-[#DC2626]">
                {error}
              </p>
            )}

            {/* MediCare+ Buttons */}
            <div className="pt-2 space-y-2.5">
              <button
                type="submit"
                className="min-h-[44px] w-full rounded-lg bg-[#0077B6] px-6 text-sm font-semibold uppercase tracking-wide text-white transition-colors hover:bg-[#006399] active:bg-[#005280] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0077B6] focus-visible:ring-offset-2"
              >
                MASUK
              </button>

              <button
                type="button"
                onClick={handleToggleMode}
                className="min-h-[44px] w-full rounded-lg border-[1.5px] border-[#0077B6] bg-[#FFFFFF] px-6 text-sm font-semibold uppercase tracking-wide text-[#0077B6] transition-colors hover:bg-[#F0F7FF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0077B6]"
              >
                {loginMode === 'ektp' ? 'MASUK DENGAN NIK' : 'MASUK DENGAN E-KTP'}
              </button>

              {isMandiriRegistrationAllowed ? (
                <button
                  type="button"
                  onClick={() => setForgotModalOpen(true)}
                  className="min-h-[44px] w-full rounded-lg bg-transparent px-6 text-sm font-semibold uppercase tracking-wide text-[#0077B6] transition-colors hover:bg-[#F0F7FF]"
                >
                  LUPA PIN
                </button>
              ) : (
                <div className="rounded-lg border border-[#FDE68A] bg-[#FFFBEB] px-3 py-2.5 text-left text-[11.5px] leading-relaxed text-[#92400E]">
                  Pendaftaran dan permintaan PIN mandiri sedang dinonaktifkan oleh administrator. Silakan datang langsung ke kantor {sebutanLower}.
                </div>
              )}
            </div>

            <p className="pt-4 font-mono text-[11px] font-medium text-[#475569]">
              {app.title}
            </p>
          </form>
        </div>
      </div>

      {/* Subtle Back to Homepage Link */}
      <Link
        to="/"
        className="mt-6 inline-flex items-center gap-1.5 text-xs font-semibold text-[#475569] hover:text-[#0077B6] transition-colors"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Kembali ke Halaman Utama</span>
      </Link>

      {/* Modal: LUPA PIN */}
      {isMandiriRegistrationAllowed && forgotModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/60 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-label="Bantuan Lupa PIN"
          onClick={() => setForgotModalOpen(false)}
        >
          <div
            className="w-full max-w-sm overflow-hidden rounded-xl bg-[#FFFFFF] border border-[#E2E8F0] shadow-[0_12px_32px_rgba(0,0,0,0.08),0_4px_8px_rgba(0,0,0,0.04)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#E2E8F0] px-5 py-3.5 text-[#0F172A]">
              <div className="flex items-center gap-2">
                <Info className="h-4 w-4 text-[#0077B6]" aria-hidden="true" />
                <h2 className="font-display text-sm font-bold uppercase tracking-wide">
                  Lupa Kode PIN
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setForgotModalOpen(false)}
                className="rounded-lg p-1.5 text-[#475569] hover:bg-[#F0F7FF] hover:text-[#0077B6] transition-colors"
                aria-label="Tutup dialog"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-5 space-y-3 text-sm text-[#475569] leading-relaxed">
              <p>
                Untuk mengatur ulang kode PIN Layanan Mandiri, silakan hubungi operator {sebutanLower} di kantor {sebutanLower} pada jam layanan ({state.identity.jamLayanan}) dengan membawa e-KTP asli.
              </p>

              <div className="rounded-lg border border-[#90E0EF] bg-[#F0F7FF] p-3 text-xs space-y-1">
                <p className="font-semibold text-[#0F172A]">
                  Kredensial Contoh (Simulasi)
                </p>
                <p className="font-mono text-[#0077B6]">
                  NIK: {DEFAULT_CITIZEN_ACCOUNT.nik}
                </p>
                <p className="font-mono text-[#0077B6]">
                  PIN: {DEFAULT_CITIZEN_ACCOUNT.pin}
                </p>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setNik(DEFAULT_CITIZEN_ACCOUNT.nik);
                    setPin(DEFAULT_CITIZEN_ACCOUNT.pin);
                    setForgotModalOpen(false);
                    setError('');
                  }}
                  className="min-h-[38px] rounded-lg border-[1.5px] border-[#0077B6] px-4 text-xs font-semibold text-[#0077B6] hover:bg-[#F0F7FF] transition-colors"
                >
                  Isi Contoh PIN
                </button>
                <button
                  type="button"
                  onClick={() => setForgotModalOpen(false)}
                  className="min-h-[38px] rounded-lg bg-[#0077B6] px-4 text-xs font-semibold text-white hover:bg-[#006399] transition-colors"
                >
                  Tutup
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
