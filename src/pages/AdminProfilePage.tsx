import { type ChangeEvent, type FormEvent, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  FolderOpen,
  KeyRound,
  MailCheck,
  RotateCcw,
  Save,
  Shield,
  ShieldCheck,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { AdminLayout } from '../components/AdminLayout';
import { useDesaAktif } from '../context/PortalContext';
import { DEFAULT_ADMIN_CREDENTIALS } from '../data/initialSeed';
import {
  type AdminProfile,
  formatDateTimeID,
  loadAdminProfile,
  saveAdminProfile,
} from '../utils/adminProfile';

type ProfileTab = 'profil' | 'sandi' | 'keamanan' | 'otp';

function getPasswordStrength(pw: string): { label: string; score: number; color: string } {
  if (!pw) return { label: 'Belum diisi', score: 0, color: 'bg-[#E2E8F0]' };
  let score = 0;
  if (pw.length >= 6) score += 1;
  if (pw.length >= 10) score += 1;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score += 1;
  if (/\d/.test(pw) || /[^A-Za-z0-9]/.test(pw)) score += 1;

  if (score <= 1) return { label: 'Lemah', score: 25, color: 'bg-[#DC2626]' };
  if (score === 2) return { label: 'Cukup', score: 50, color: 'bg-[#D97706]' };
  if (score === 3) return { label: 'Baik', score: 75, color: 'bg-[#0077B6]' };
  return { label: 'Kuat', score: 100, color: 'bg-[#059669]' };
}

function generateSixDigitCode(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const arr = new Uint32Array(1);
    crypto.getRandomValues(arr);
    return String(100000 + (arr[0] % 900000));
  }
  return String(Math.floor(100000 + Math.random() * 900000));
}

export function AdminProfilePage() {
  const { desaAktif } = useDesaAktif();
  const [profile, setProfile] = useState<AdminProfile>(() => loadAdminProfile());
  const [activeTab, setActiveTab] = useState<ProfileTab>('profil');
  const [notice, setNotice] = useState<{ tone: 'success' | 'error' | 'info'; text: string } | null>(null);

  // Profil form drafts
  const [email, setEmail] = useState(profile.email);
  const [fullName, setFullName] = useState(profile.fullName);
  const [avatarDraft, setAvatarDraft] = useState(profile.avatarUrl);
  const [selectedFileName, setSelectedFileName] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Password form drafts
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);

  // Email verification modal
  const [verifyModalOpen, setVerifyModalOpen] = useState(false);
  const [verifyCodeSent, setVerifyCodeSent] = useState('');
  const [verifyCodeInput, setVerifyCodeInput] = useState('');

  // OTP activation modal
  const [otpModalOpen, setOtpModalOpen] = useState(false);
  const [otpDraftMethod, setOtpDraftMethod] = useState<'email' | 'authenticator'>(profile.otpMethod);
  const [otpCodeSent, setOtpCodeSent] = useState('');
  const [otpCodeInput, setOtpCodeInput] = useState('');

  const showToast = (tone: 'success' | 'error' | 'info', text: string) => {
    setNotice({ tone, text });
    window.setTimeout(() => {
      setNotice((prev) => (prev?.text === text ? null : prev));
    }, 4500);
  };

  const commitProfile = (next: AdminProfile) => {
    const saved = saveAdminProfile(next);
    setProfile(saved);
  };

  // --- Profil Tab Handlers ---
  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast('error', 'Berkas harus berupa gambar (JPG, PNG, atau WebP).');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      showToast('error', 'Ukuran foto maksimal 2 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setAvatarDraft(reader.result);
        setSelectedFileName(file.name);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleCancelProfile = () => {
    setEmail(profile.email);
    setFullName(profile.fullName);
    setAvatarDraft(profile.avatarUrl);
    setSelectedFileName('');
    if (fileInputRef.current) fileInputRef.current.value = '';
    showToast('info', 'Perubahan profil dibatalkan.');
  };

  const handleSaveProfile = (e: FormEvent) => {
    e.preventDefault();
    const trimmedEmail = email.trim();
    const trimmedName = fullName.trim();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      showToast('error', 'Masukkan alamat email yang valid.');
      return;
    }
    if (!trimmedName) {
      showToast('error', 'Nama lengkap tidak boleh kosong.');
      return;
    }
    const emailChanged = trimmedEmail.toLowerCase() !== profile.email.toLowerCase();
    commitProfile({
      ...profile,
      email: trimmedEmail,
      emailVerified: emailChanged ? false : profile.emailVerified,
      fullName: trimmedName,
      avatarUrl: avatarDraft,
    });
    setSelectedFileName('');
    showToast(
      'success',
      emailChanged
        ? 'Profil disimpan. Karena email berubah, silakan verifikasi ulang alamat email Anda.'
        : 'Data profil administrator berhasil diperbarui.'
    );
  };

  // --- Email Verification ---
  const handleOpenVerifyEmail = () => {
    const code = generateSixDigitCode();
    setVerifyCodeSent(code);
    setVerifyCodeInput('');
    setVerifyModalOpen(true);
  };

  const handleConfirmVerifyEmail = (e: FormEvent) => {
    e.preventDefault();
    if (verifyCodeInput.trim() !== verifyCodeSent) {
      showToast('error', 'Kode verifikasi tidak cocok. Periksa kembali kode yang tertera.');
      return;
    }
    commitProfile({ ...profile, emailVerified: true });
    setVerifyModalOpen(false);
    showToast('success', `Email ${profile.email} berhasil diverifikasi.`);
  };

  // --- Password Tab Handlers ---
  const pwStrength = getPasswordStrength(newPassword);

  const handleSavePassword = (e: FormEvent) => {
    e.preventDefault();
    if (currentPassword !== profile.password) {
      showToast('error', 'Kata sandi lama tidak sesuai.');
      return;
    }
    if (newPassword.length < 6) {
      showToast('error', 'Kata sandi baru minimal 6 karakter.');
      return;
    }
    if (newPassword !== confirmPassword) {
      showToast('error', 'Konfirmasi kata sandi baru tidak cocok.');
      return;
    }
    if (newPassword === currentPassword) {
      showToast('error', 'Kata sandi baru harus berbeda dari kata sandi lama.');
      return;
    }
    commitProfile({
      ...profile,
      password: newPassword,
      passwordUpdatedAt: new Date().toISOString(),
    });
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    showToast('success', 'Kata sandi administrator berhasil diperbarui.');
  };

  const handleResetDefaultPassword = () => {
    commitProfile({
      ...profile,
      password: DEFAULT_ADMIN_CREDENTIALS.password,
      passwordUpdatedAt: new Date().toISOString(),
    });
    showToast('info', `Kata sandi dikembalikan ke bawaan (${DEFAULT_ADMIN_CREDENTIALS.password}).`);
  };

  // --- OTP Tab Handlers ---
  const handleStartOtpActivation = () => {
    const code = generateSixDigitCode();
    setOtpCodeSent(code);
    setOtpCodeInput('');
    setOtpModalOpen(true);
  };

  const handleConfirmOtpActivation = (e: FormEvent) => {
    e.preventDefault();
    if (otpCodeInput.trim() !== otpCodeSent) {
      showToast('error', 'Kode OTP tidak cocok.');
      return;
    }
    commitProfile({
      ...profile,
      otpEnabled: true,
      otpMethod: otpDraftMethod,
    });
    setOtpModalOpen(false);
    showToast('success', 'Aktivasi OTP berhasil diaktifkan pada akun administrator.');
  };

  const handleDisableOtp = () => {
    commitProfile({ ...profile, otpEnabled: false });
    showToast('info', 'Aktivasi OTP dinonaktifkan.');
  };

  const tabs: { id: ProfileTab; label: string; icon: typeof User }[] = [
    { id: 'profil', label: 'Profil', icon: User },
    { id: 'sandi', label: 'Pengaturan Sandi', icon: KeyRound },
    { id: 'keamanan', label: 'Keamanan', icon: Shield },
    { id: 'otp', label: 'Pengaturan Aktivasi OTP', icon: ShieldCheck },
  ];

  const displayedAvatar = avatarDraft || profile.avatarUrl;

  return (
    <AdminLayout
      title="Pengguna"
      subtitle="Ubah data akun, foto profil, kata sandi, dan pengaturan keamanan administrator."
      breadcrumb={['Pengguna', 'Profil']}
    >
      {/* Inline Notification */}
      {notice && (
        <div
          className={`flex items-center justify-between gap-3 rounded-lg border px-4 py-3 text-xs font-medium ${
            notice.tone === 'success'
              ? 'border-[#A7F3D0] bg-[#ECFDF5] text-[#059669]'
              : notice.tone === 'error'
              ? 'border-[#FECACA] bg-[#FEF2F2] text-[#DC2626]'
              : 'border-[#90E0EF] bg-[#F0F7FF] text-[#0077B6]'
          }`}
          role="status"
        >
          <span>{notice.text}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="text-current opacity-70 hover:opacity-100"
            aria-label="Tutup pemberitahuan"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* 2-Column Layout mirroring OpenSID Pengguna > Ubah Data */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[290px_minmax(0,1fr)] items-start">
        {/* LEFT CARD: Avatar & Verifikasi Email */}
        <aside className="rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] p-5 shadow-[0_1px_3px_rgba(0,0,0,0.06),0_1px_2px_rgba(0,0,0,0.04)]">
          <div className="mx-auto aspect-square w-full max-w-[220px] overflow-hidden rounded-xl border border-[#E2E8F0] bg-[#F0F7FF] flex items-center justify-center">
            {displayedAvatar ? (
              <img
                src={displayedAvatar}
                alt={`Foto profil ${profile.fullName}`}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex flex-col items-center justify-center text-center p-6">
                <div className="flex h-20 w-20 items-center justify-center rounded-full bg-[#FFFFFF] text-[#0077B6] border border-[#90E0EF]">
                  <User className="h-10 w-10" aria-hidden="true" />
                </div>
                <span className="mt-3 font-mono text-[10.5px] uppercase tracking-wider text-[#475569]">
                  Foto Profil Default
                </span>
              </div>
            )}
          </div>

          <div className="mt-4 text-center">
            <h2 className="font-display text-base font-bold text-[#0F172A] truncate">
              {profile.fullName}
            </h2>
            <p className="mt-0.5 font-mono text-xs text-[#475569]">
              @{profile.username} &middot; {profile.roleLabel}
            </p>
          </div>

          {/* Email Verification Button / Status */}
          <div className="mt-4">
            {profile.emailVerified ? (
              <div className="flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-lg border border-[#A7F3D0] bg-[#ECFDF5] px-3 py-2 text-xs font-bold text-[#059669]">
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                <span>Email Terverifikasi</span>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleOpenVerifyEmail}
                className="inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-lg bg-[#D97706] px-4 py-2 text-xs font-semibold text-white hover:bg-[#B45309] transition-colors"
              >
                <MailCheck className="h-4 w-4" aria-hidden="true" />
                <span>Verifikasi Email</span>
              </button>
            )}
          </div>

          {/* Account Quick Metadata */}
          <dl className="mt-5 divide-y divide-[#E2E8F0] border-t border-[#E2E8F0] text-xs">
            <div className="flex items-center justify-between py-2.5 gap-2">
              <dt className="text-[#475569]">Status OTP</dt>
              <dd className={`rounded border px-2 py-0.5 font-mono text-[10.5px] font-bold ${
                profile.otpEnabled
                  ? 'border-[#A7F3D0] bg-[#ECFDF5] text-[#059669]'
                  : 'border-[#FDE68A] bg-[#FFFBEB] text-[#D97706]'
              }`}>
                {profile.otpEnabled ? 'Aktif' : 'Tidak Aktif'}
              </dd>
            </div>
            <div className="flex items-center justify-between py-2.5 gap-2">
              <dt className="text-[#475569]">Batas Sesi</dt>
              <dd className="font-mono font-semibold tabular-nums text-[#0F172A]">
                {profile.sessionTimeoutMinutes} menit
              </dd>
            </div>
            <div className="flex items-center justify-between py-2.5 gap-2">
              <dt className="text-[#475569]">Ubah Sandi</dt>
              <dd className="font-mono text-[11px] tabular-nums text-[#475569] text-right">
                {profile.passwordUpdatedAt ? formatDateTimeID(profile.passwordUpdatedAt) : 'Bawaan'}
              </dd>
            </div>
          </dl>

          {/* Read-only Connected Village Information (synced from Identitas Desa) */}
          <div className="mt-4 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 text-xs">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#E2E8F0]">
              <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#475569]">
                Desa Terhubung
              </span>
              <Link
                to="/siteman/identitas-desa"
                className="text-[11px] font-semibold text-[#0077B6] hover:underline whitespace-nowrap"
              >
                Kelola &rarr;
              </Link>
            </div>
            <dl className="mt-2.5 space-y-2">
              <div>
                <dt className="text-[11px] text-[#64748B]">Nama Desa</dt>
                <dd className="font-semibold text-[#0F172A] leading-snug">
                  {desaAktif.hasNamedDesa ? desaAktif.displayTitle : 'Belum diatur'}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-[11px] text-[#64748B]">Kode Desa</dt>
                <dd className="font-mono text-[11px] font-semibold tabular-nums text-[#0F172A]">
                  {desaAktif.kode_desa || '-'}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] text-[#64748B]">Wilayah</dt>
                <dd className="text-[11px] text-[#475569] leading-snug">
                  {desaAktif.wilayahLabel}
                </dd>
              </div>
            </dl>
          </div>
        </aside>

        {/* RIGHT CARD: Tabbed Form */}
        <section className="overflow-hidden rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] shadow-[0_1px_3px_rgba(0,0,0,0.06),0_1px_2px_rgba(0,0,0,0.04)]">
          {/* Tabs Header */}
          <div className="flex overflow-x-auto border-b border-[#E2E8F0] bg-[#FFFFFF] px-4 gap-1 no-scrollbar">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex min-h-[44px] items-center gap-1.5 border-b-2 px-3.5 py-3 text-xs whitespace-nowrap shrink-0 transition-colors ${
                    active
                      ? 'border-[#0077B6] text-[#0077B6] font-semibold'
                      : 'border-transparent text-[#475569] font-medium hover:text-[#0077B6]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{tab.label}</span>
                  {tab.id === 'otp' && (
                    <span
                      className={`ml-1 rounded px-2 py-0.5 font-mono text-[10px] font-bold uppercase ${
                        profile.otpEnabled
                          ? 'bg-[#ECFDF5] text-[#059669] border border-[#A7F3D0]'
                          : 'bg-[#FFFBEB] text-[#D97706] border border-[#FDE68A]'
                      }`}
                    >
                      {profile.otpEnabled ? 'Aktif' : 'Tidak Aktif'}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* TAB 1: PROFIL */}
          {activeTab === 'profil' && (
            <form onSubmit={handleSaveProfile} className="p-6 space-y-5">
              <div>
                <label
                  htmlFor="profile-username"
                  className="block text-[13px] font-semibold text-[#0F172A] mb-1.5"
                >
                  Username
                </label>
                <input
                  id="profile-username"
                  type="text"
                  value={profile.username}
                  disabled
                  readOnly
                  className="min-h-[44px] w-full rounded-lg border-[1.5px] border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2 font-mono text-sm text-[#475569] cursor-not-allowed"
                />
                <p className="mt-1.5 text-xs text-[#475569]">
                  Username utama tidak dapat diubah untuk menjaga konsistensi autentikasi.
                </p>
              </div>

              <div>
                <label
                  htmlFor="profile-email"
                  className="block text-[13px] font-semibold text-[#0F172A] mb-1.5"
                >
                  Email <span className="text-[#DC2626]" aria-hidden="true">*</span>
                </label>
                <input
                  id="profile-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@desa.id"
                  className="min-h-[44px] w-full rounded-lg border-[1.5px] border-[#CBD5E1] bg-white px-3.5 py-2 text-sm text-[#0F172A] focus:border-[#0077B6] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0077B6] focus-visible:ring-offset-2"
                />
              </div>

              <div>
                <label
                  htmlFor="profile-fullname"
                  className="block text-[13px] font-semibold text-[#0F172A] mb-1.5"
                >
                  Nama Lengkap <span className="text-[#DC2626]" aria-hidden="true">*</span>
                </label>
                <input
                  id="profile-fullname"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Administrator"
                  className="min-h-[44px] w-full rounded-lg border-[1.5px] border-[#CBD5E1] bg-white px-3.5 py-2 text-sm text-[#0F172A] focus:border-[#0077B6] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0077B6] focus-visible:ring-offset-2"
                />
              </div>

              <div>
                <label
                  htmlFor="profile-photo-display"
                  className="block text-[13px] font-semibold text-[#0F172A] mb-1.5"
                >
                  Ganti Foto
                </label>
                <div className="flex items-stretch gap-2">
                  <input
                    id="profile-photo-display"
                    type="text"
                    readOnly
                    value={
                      selectedFileName ||
                      (avatarDraft ? 'Foto kustom terpasang' : '')
                    }
                    placeholder="Pilih berkas JPG, PNG, atau WebP (maks. 2 MB)"
                    className="min-h-[44px] flex-1 min-w-0 rounded-lg border-[1.5px] border-[#CBD5E1] bg-white px-3.5 py-2 text-sm text-[#0F172A] placeholder:text-[#94A3B8]"
                  />
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-[#0077B6] px-4 text-xs font-semibold text-white hover:bg-[#006399] transition-colors whitespace-nowrap shrink-0"
                  >
                    <FolderOpen className="h-4 w-4" aria-hidden="true" />
                    <span>Browse</span>
                  </button>
                </div>
                {avatarDraft && (
                  <button
                    type="button"
                    onClick={() => {
                      setAvatarDraft('');
                      setSelectedFileName('');
                      if (fileInputRef.current) fileInputRef.current.value = '';
                    }}
                    className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-[#DC2626] hover:underline"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Hapus foto dan kembali ke default</span>
                  </button>
                )}
              </div>

              <div className="flex items-center justify-between gap-3 border-t border-[#E2E8F0] pt-4">
                <button
                  type="button"
                  onClick={handleCancelProfile}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border-[1.5px] border-[#0077B6] bg-[#FFFFFF] px-5 text-xs font-semibold text-[#0077B6] hover:bg-[#F0F7FF] transition-colors"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                  <span>Batal</span>
                </button>
                <button
                  type="submit"
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-[#0077B6] px-6 text-xs font-semibold text-white hover:bg-[#006399] active:bg-[#005280] transition-colors"
                >
                  <Check className="h-4 w-4" aria-hidden="true" />
                  <span>Simpan</span>
                </button>
              </div>
            </form>
          )}

          {/* TAB 2: PENGATURAN SANDI */}
          {activeTab === 'sandi' && (
            <form onSubmit={handleSavePassword} className="p-6 space-y-5">
              <div>
                <label
                  htmlFor="pw-current"
                  className="block text-[13px] font-semibold text-[#0F172A] mb-1.5"
                >
                  Kata Sandi Lama <span className="text-[#DC2626]" aria-hidden="true">*</span>
                </label>
                <div className="relative">
                  <input
                    id="pw-current"
                    type={showCurrentPw ? 'text' : 'password'}
                    required
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder="Masukkan kata sandi saat ini"
                    className="min-h-[44px] w-full rounded-lg border-[1.5px] border-[#CBD5E1] bg-white px-3.5 py-2 pr-10 text-sm text-[#0F172A] focus:border-[#0077B6] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0077B6] focus-visible:ring-offset-2"
                  />
                  <button
                    type="button"
                    onClick={() => setShowCurrentPw((v) => !v)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#475569] hover:text-[#0077B6]"
                    aria-label="Tampilkan atau sembunyikan kata sandi lama"
                  >
                    {showCurrentPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="pw-new"
                  className="block text-[13px] font-semibold text-[#0F172A] mb-1.5"
                >
                  Kata Sandi Baru <span className="text-[#DC2626]" aria-hidden="true">*</span>
                </label>
                <div className="relative">
                  <input
                    id="pw-new"
                    type={showNewPw ? 'text' : 'password'}
                    required
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Minimal 6 karakter"
                    className="min-h-[44px] w-full rounded-lg border-[1.5px] border-[#CBD5E1] bg-white px-3.5 py-2 pr-10 text-sm text-[#0F172A] focus:border-[#0077B6] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0077B6] focus-visible:ring-offset-2"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPw((v) => !v)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#475569] hover:text-[#0077B6]"
                    aria-label="Tampilkan atau sembunyikan kata sandi baru"
                  >
                    {showNewPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {/* Strength Bar */}
                <div className="mt-2 space-y-1">
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#E2E8F0]">
                    <div
                      className={`h-full transition-all duration-200 ${pwStrength.color}`}
                      style={{ width: `${pwStrength.score}%` }}
                    />
                  </div>
                  <p className="font-mono text-[11px] text-[#475569]">
                    Kekuatan sandi: <strong className="text-[#0F172A]">{pwStrength.label}</strong>
                  </p>
                </div>
              </div>

              <div>
                <label
                  htmlFor="pw-confirm"
                  className="block text-[13px] font-semibold text-[#0F172A] mb-1.5"
                >
                  Konfirmasi Kata Sandi Baru <span className="text-[#DC2626]" aria-hidden="true">*</span>
                </label>
                <div className="relative">
                  <input
                    id="pw-confirm"
                    type={showConfirmPw ? 'text' : 'password'}
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Ulangi kata sandi baru"
                    className="min-h-[44px] w-full rounded-lg border-[1.5px] border-[#CBD5E1] bg-white px-3.5 py-2 pr-10 text-sm text-[#0F172A] focus:border-[#0077B6] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0077B6] focus-visible:ring-offset-2"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPw((v) => !v)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#475569] hover:text-[#0077B6]"
                    aria-label="Tampilkan atau sembunyikan konfirmasi kata sandi"
                  >
                    {showConfirmPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E8F0] pt-4">
                <button
                  type="button"
                  onClick={handleResetDefaultPassword}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border-[1.5px] border-[#0077B6] bg-white px-4 text-xs font-semibold text-[#0077B6] hover:bg-[#F0F7FF] transition-colors"
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  <span>Reset ke Sandi Bawaan</span>
                </button>
                <button
                  type="submit"
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-[#0077B6] px-6 text-xs font-semibold text-white hover:bg-[#006399] transition-colors"
                >
                  <Save className="h-4 w-4" aria-hidden="true" />
                  <span>Perbarui Sandi</span>
                </button>
              </div>
            </form>
          )}

          {/* TAB 3: KEAMANAN */}
          {activeTab === 'keamanan' && (
            <div className="p-6 space-y-6">
              <div className="space-y-4">
                <h3 className="font-display text-sm font-bold text-[#0F172A] border-b border-[#E2E8F0] pb-2">
                  Preferensi Proteksi Akun
                </h3>

                <label className="flex items-start justify-between gap-4 rounded-lg border border-[#E2E8F0] bg-[#F0F7FF]/60 p-4 cursor-pointer">
                  <div>
                    <div className="text-xs font-bold text-[#0F172A]">
                      Konfirmasi Sebelum Menghapus Data
                    </div>
                    <p className="mt-0.5 text-xs text-[#475569]">
                      Tampilkan dialog konfirmasi sebelum tindakan penghapusan permanen dijalankan di modul admin.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={profile.requireDeleteConfirm}
                    onChange={(e) => {
                      commitProfile({ ...profile, requireDeleteConfirm: e.target.checked });
                      showToast('success', 'Preferensi konfirmasi penghapusan diperbarui.');
                    }}
                    className="mt-0.5 h-5 w-5 rounded border-[#CBD5E1] accent-[#0077B6]"
                  />
                </label>

                <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#E2E8F0] bg-[#F0F7FF]/60 p-4">
                  <div>
                    <div className="text-xs font-bold text-[#0F172A]">
                      Batas Waktu Sesi Otomatis
                    </div>
                    <p className="mt-0.5 text-xs text-[#475569]">
                      Tentukan durasi sesi sebelum operator diminta melakukan autentikasi ulang.
                    </p>
                  </div>
                  <select
                    value={profile.sessionTimeoutMinutes}
                    onChange={(e) => {
                      const val = Number(e.target.value) as AdminProfile['sessionTimeoutMinutes'];
                      commitProfile({ ...profile, sessionTimeoutMinutes: val });
                      showToast('success', `Batas waktu sesi diatur ke ${val} menit.`);
                    }}
                    className="min-h-[40px] rounded-lg border-[1.5px] border-[#CBD5E1] bg-white px-3 py-1.5 font-mono text-xs font-semibold text-[#0F172A]"
                  >
                    <option value={15}>15 menit</option>
                    <option value={30}>30 menit</option>
                    <option value={60}>60 menit</option>
                    <option value={120}>120 menit</option>
                  </select>
                </div>
              </div>

              {/* Login Audit Table */}
              <div>
                <h3 className="font-display text-sm font-bold text-[#0F172A] border-b border-[#E2E8F0] pb-2 mb-3">
                  Riwayat Aktivitas Masuk
                </h3>
                <div className="overflow-x-auto rounded-lg border border-[#E2E8F0]">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#F0F7FF] border-b border-[#E2E8F0] text-[#475569]">
                      <tr>
                        <th className="px-4 py-2.5">WAKTU</th>
                        <th className="px-4 py-2.5">PERANGKAT</th>
                        <th className="px-4 py-2.5 text-right">STATUS</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E2E8F0]">
                      {profile.loginLogs.map((log) => (
                        <tr key={log.id} className="hover:bg-[#F0F7FF]/50">
                          <td className="px-4 py-2.5 font-mono tabular-nums text-[#0F172A] whitespace-nowrap">
                            {formatDateTimeID(log.timestamp)}
                          </td>
                          <td className="px-4 py-2.5 text-[#475569]">
                            {log.device}
                          </td>
                          <td className="px-4 py-2.5 text-right">
                            <span
                              className={`inline-block rounded border px-2 py-0.5 font-mono text-[10.5px] font-bold uppercase ${
                                log.status === 'Berhasil'
                                  ? 'border-[#A7F3D0] bg-[#ECFDF5] text-[#059669]'
                                  : log.status === 'Gagal'
                                  ? 'border-[#FECACA] bg-[#FEF2F2] text-[#DC2626]'
                                  : 'border-[#CBD5E1] bg-[#F8FAFC] text-[#475569]'
                              }`}
                            >
                              {log.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: PENGATURAN AKTIVASI OTP */}
          {activeTab === 'otp' && (
            <div className="p-6 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3 rounded-lg border border-[#E2E8F0] bg-[#F0F7FF]/60 p-4">
                <div>
                  <h3 className="font-display text-sm font-bold text-[#0F172A]">
                    Autentikasi Dua Faktor (OTP)
                  </h3>
                  <p className="mt-1 max-w-xl text-xs leading-relaxed text-[#475569]">
                    Tambahkan lapisan keamanan kedua saat masuk ke panel administrator menggunakan kode 6 digit sekali pakai.
                  </p>
                </div>
                <span
                  className={`rounded border px-2.5 py-1 font-mono text-[11px] font-bold uppercase ${
                    profile.otpEnabled
                      ? 'border-[#A7F3D0] bg-[#ECFDF5] text-[#059669]'
                      : 'border-[#FDE68A] bg-[#FFFBEB] text-[#D97706]'
                  }`}
                >
                  {profile.otpEnabled ? 'Aktif' : 'Tidak Aktif'}
                </span>
              </div>

              <div className="space-y-3">
                <p className="text-xs font-bold text-[#0F172A]">Metode Pengiriman Kode</p>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => setOtpDraftMethod('email')}
                    className={`rounded-lg border-[1.5px] p-4 text-left transition-colors ${
                      otpDraftMethod === 'email'
                        ? 'border-[#0077B6] bg-[#F0F7FF]'
                        : 'border-[#E2E8F0] bg-[#FFFFFF] hover:bg-[#F0F7FF]/50'
                    }`}
                  >
                    <div className="text-xs font-bold text-[#0F172A]">OTP melalui Email</div>
                    <p className="mt-1 font-mono text-[11px] text-[#475569] truncate">
                      {profile.email}
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => setOtpDraftMethod('authenticator')}
                    className={`rounded-lg border-[1.5px] p-4 text-left transition-colors ${
                      otpDraftMethod === 'authenticator'
                        ? 'border-[#0077B6] bg-[#F0F7FF]'
                        : 'border-[#E2E8F0] bg-[#FFFFFF] hover:bg-[#F0F7FF]/50'
                    }`}
                  >
                    <div className="text-xs font-bold text-[#0F172A]">Aplikasi Autentikator</div>
                    <p className="mt-1 text-[11px] text-[#475569]">
                      Kode 6 digit sementara (simulasi lokal).
                    </p>
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[#E2E8F0] pt-4">
                {profile.otpEnabled ? (
                  <>
                    {otpDraftMethod !== profile.otpMethod && (
                      <button
                        type="button"
                        onClick={() => {
                          commitProfile({ ...profile, otpMethod: otpDraftMethod });
                          showToast('success', 'Metode OTP berhasil diperbarui.');
                        }}
                        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-[#0077B6] px-5 text-xs font-semibold text-white hover:bg-[#006399] transition-colors"
                      >
                        <Save className="h-4 w-4" aria-hidden="true" />
                        <span>Simpan Metode</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleDisableOtp}
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-[#DC2626] px-5 text-xs font-semibold text-white hover:bg-[#B91C1C] transition-colors"
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                      <span>Nonaktifkan OTP</span>
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={handleStartOtpActivation}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-[#059669] px-5 text-xs font-semibold text-white hover:bg-[#047857] transition-colors"
                  >
                    <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                    <span>Aktifkan OTP</span>
                  </button>
                )}
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Modal: Verifikasi Email */}
      {verifyModalOpen && (
        <div
          className="fixed inset-0 z-[300] flex items-center justify-center bg-[#0F172A]/55 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          onClick={() => setVerifyModalOpen(false)}
        >
          <div
            className="w-full max-w-sm overflow-hidden rounded-xl border border-[#E2E8F0] bg-white shadow-[0_12px_32px_rgba(0,0,0,0.08),0_4px_8px_rgba(0,0,0,0.04)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#E2E8F0] bg-[#FFFFFF] px-5 py-3.5 text-[#0F172A]">
              <span className="font-display text-sm font-bold">Verifikasi Alamat Email</span>
              <button type="button" onClick={() => setVerifyModalOpen(false)} className="rounded-lg p-1.5 text-[#475569] hover:bg-[#F0F7FF] hover:text-[#0077B6]">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleConfirmVerifyEmail} className="p-5 space-y-4 text-xs text-[#475569]">
              <p className="leading-relaxed">
                Masukkan kode 6 digit untuk memverifikasi alamat email <strong className="text-[#0F172A]">{profile.email}</strong>.
              </p>
              <div className="rounded-lg border border-[#90E0EF] bg-[#F0F7FF] px-3 py-2.5 flex items-center justify-between">
                <span>Kode verifikasi (pratinjau):</span>
                <span className="font-mono text-sm font-bold tracking-widest text-[#0077B6]">
                  {verifyCodeSent}
                </span>
              </div>
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                required
                value={verifyCodeInput}
                onChange={(e) => setVerifyCodeInput(e.target.value.replace(/\D/g, ''))}
                placeholder="Masukkan 6 digit kode"
                className="min-h-[44px] w-full rounded-lg border-[1.5px] border-[#CBD5E1] px-3 py-2 text-center font-mono text-base tracking-[0.35em] text-[#0F172A] focus:border-[#0077B6] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0077B6]"
              />
              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setVerifyModalOpen(false)}
                  className="min-h-[38px] rounded-lg border-[1.5px] border-[#0077B6] px-4 font-semibold text-[#0077B6] hover:bg-[#F0F7FF]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="min-h-[38px] rounded-lg bg-[#0077B6] px-4 font-semibold text-white hover:bg-[#006399]"
                >
                  Verifikasi
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Aktivasi OTP */}
      {otpModalOpen && (
        <div
          className="fixed inset-0 z-[300] flex items-center justify-center bg-[#0F172A]/55 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          onClick={() => setOtpModalOpen(false)}
        >
          <div
            className="w-full max-w-sm overflow-hidden rounded-xl border border-[#E2E8F0] bg-white shadow-[0_12px_32px_rgba(0,0,0,0.08),0_4px_8px_rgba(0,0,0,0.04)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#E2E8F0] bg-[#FFFFFF] px-5 py-3.5 text-[#0F172A]">
              <span className="font-display text-sm font-bold">Konfirmasi Aktivasi OTP</span>
              <button type="button" onClick={() => setOtpModalOpen(false)} className="rounded-lg p-1.5 text-[#475569] hover:bg-[#F0F7FF] hover:text-[#0077B6]">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleConfirmOtpActivation} className="p-5 space-y-4 text-xs text-[#475569]">
              <p className="leading-relaxed">
                Masukkan kode uji coba berikut untuk mengaktifkan autentikasi dua faktor melalui{' '}
                <strong className="text-[#0F172A]">{otpDraftMethod === 'email' ? profile.email : 'Aplikasi Autentikator'}</strong>.
              </p>
              <div className="rounded-lg border border-[#90E0EF] bg-[#F0F7FF] px-3 py-2.5 flex items-center justify-between">
                <span>Kode OTP (pratinjau):</span>
                <span className="font-mono text-sm font-bold tracking-widest text-[#0077B6]">
                  {otpCodeSent}
                </span>
              </div>
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                required
                value={otpCodeInput}
                onChange={(e) => setOtpCodeInput(e.target.value.replace(/\D/g, ''))}
                placeholder="Masukkan 6 digit OTP"
                className="min-h-[44px] w-full rounded-lg border-[1.5px] border-[#CBD5E1] px-3 py-2 text-center font-mono text-base tracking-[0.35em] text-[#0F172A] focus:border-[#0077B6] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0077B6]"
              />
              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setOtpModalOpen(false)}
                  className="min-h-[38px] rounded-lg border-[1.5px] border-[#0077B6] px-4 font-semibold text-[#0077B6] hover:bg-[#F0F7FF]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="min-h-[38px] rounded-lg bg-[#059669] px-4 font-semibold text-white hover:bg-[#047857]"
                >
                  Aktifkan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
