import { type ReactNode, useEffect, useState } from 'react';
import { BrowserRouter, Link, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { ShieldCheck, Wrench } from 'lucide-react';
import { PortalProvider, usePortal } from './context/PortalContext';
import { OpenSidLoader } from './components/OpenSidLoader';
import { OpenSidLogo } from './components/OpenSidLogo';
import { formatVillageDisplayName, useAppSettings } from './utils/appSettings';
import { HomePage } from './pages/HomePage';
import { ProfilDesaPage } from './pages/ProfilDesaPage';
import { DataStatistikPage } from './pages/DataStatistikPage';
import { ArticleDetailPage } from './pages/ArticleDetailPage';
import { SitemanPage } from './pages/SitemanPage';
import { IdentitasDesaPage } from './pages/IdentitasDesaPage';
import { AdminModulePage } from './pages/AdminModulePage';
import { AdminProfilePage } from './pages/AdminProfilePage';
import { LayananMandiriPage } from './pages/LayananMandiriPage';
import { LayananMandiriBerandaPage } from './pages/LayananMandiriBerandaPage';

const BOOT_SPLASH_KEY = 'opensid_boot_splash_shown';

function RequireAdmin({ children }: { children: ReactNode }) {
  const { isAdminLoggedIn } = usePortal();
  const location = useLocation();

  if (!isAdminLoggedIn) {
    const target = `${location.pathname}${location.search}`;
    return (
      <Navigate
        to={`/siteman?redirect=${encodeURIComponent(target)}`}
        replace
      />
    );
  }

  return <>{children}</>;
}

function RequireCitizen({ children }: { children: ReactNode }) {
  const { isCitizenLoggedIn } = usePortal();
  if (!isCitizenLoggedIn) {
    return <Navigate to="/layanan-mandiri" replace />;
  }
  return <>{children}</>;
}

function PublicMaintenanceGate({ children }: { children: ReactNode }) {
  const { state } = usePortal();
  const { app, isMaintenanceActive } = useAppSettings();

  if (!isMaintenanceActive) {
    return <>{children}</>;
  }

  const rawVillageName = state.identity.namaDesa?.trim() || '';
  const villageTitle =
    !rawVillageName || rawVillageName.toLowerCase() === 'website resmi desa'
      ? app.sebutanDesa
      : formatVillageDisplayName(rawVillageName, app.sebutanDesa);
  const hasAlamat =
    state.identity.alamatKantor &&
    state.identity.alamatKantor !== 'Alamat kantor desa belum diatur';

  return (
    <div className="min-h-[100dvh] w-full bg-[#FAFCFF] flex flex-col items-center justify-center px-4 py-12">
      <div className="w-full max-w-lg rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-8 sm:p-10 text-center shadow-[0_4px_12px_rgba(0,0,0,0.07),0_1px_3px_rgba(0,0,0,0.04)]">
        <div className="mx-auto mb-4 h-1 w-14 rounded-full bg-[#D97706]" aria-hidden="true" />
        <OpenSidLogo className="mx-auto h-14 w-14 mb-4" />
        <div className="mx-auto mb-3 inline-flex h-11 w-11 items-center justify-center rounded-full border border-[#FDE68A] bg-[#FFFBEB] text-[#D97706]">
          <Wrench className="h-5 w-5" aria-hidden="true" />
        </div>
        <h1 className="font-display text-xl sm:text-2xl font-bold text-[#0F172A]">
          Situs Sedang Dalam Pemeliharaan
        </h1>
        <p className="mt-1 font-display text-sm font-semibold text-[#0077B6]">
          {villageTitle}
        </p>
        <p className="mt-3 text-sm leading-relaxed text-[#475569]">
          Mohon maaf atas ketidaknyamanannya. Saat ini portal publik sedang menjalani pemeliharaan dan pembaruan layanan oleh administrator. Silakan kunjungi kembali beberapa saat lagi.
        </p>

        {(hasAlamat || state.identity.jamLayanan || state.identity.telepon) && (
          <div className="mt-5 rounded-xl border border-[#E2E8F0] bg-[#F0F7FF] px-4 py-3 text-xs text-[#475569] space-y-1">
            {hasAlamat && <p>{state.identity.alamatKantor}</p>}
            {state.identity.jamLayanan && (
              <p>Jam layanan kantor: {state.identity.jamLayanan}</p>
            )}
            {state.identity.telepon && state.identity.telepon !== '-' && (
              <p className="font-mono">Telp: {state.identity.telepon}</p>
            )}
          </div>
        )}

        <div className="mt-6 pt-5 border-t border-[#E2E8F0] flex flex-col sm:flex-row items-center justify-between gap-3">
          <span className="font-mono text-[11px] font-medium text-[#64748B]">
            {app.title}
          </span>
          <Link
            to="/siteman"
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border-[1.5px] border-[#0077B6] bg-[#FFFFFF] px-4 text-xs font-semibold text-[#0077B6] hover:bg-[#F0F7FF] transition-colors"
          >
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Masuk Administrator</span>
          </Link>
        </div>
      </div>
    </div>
  );
}

function AppRoutesWithLoader() {
  const { state } = usePortal();
  const { app } = useAppSettings();
  const [showSplash, setShowSplash] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      return window.sessionStorage.getItem(BOOT_SPLASH_KEY) !== 'true';
    } catch {
      return false;
    }
  });

  const rawVillageName = state.identity.namaDesa?.trim() || '';
  const villageTitle =
    !rawVillageName || rawVillageName.toLowerCase() === 'website resmi desa'
      ? app.sebutanDesa
      : formatVillageDisplayName(rawVillageName, app.sebutanDesa);

  useEffect(() => {
    document.title = `${villageTitle} — ${app.title}`;
  }, [villageTitle, app.title]);

  const handleSplashDone = () => {
    setShowSplash(false);
    try {
      window.sessionStorage.setItem(BOOT_SPLASH_KEY, 'true');
    } catch {
      // Ignore sessionStorage errors
    }
  };

  return (
    <>
      {showSplash && (
        <OpenSidLoader
          villageName={villageTitle}
          subtitle={app.title}
          durationMs={1250}
          onComplete={handleSplashDone}
        />
      )}
      <BrowserRouter>
        <Routes>
          <Route
            path="/"
            element={
              <PublicMaintenanceGate>
                <HomePage />
              </PublicMaintenanceGate>
            }
          />
          <Route
            path="/profil-desa"
            element={
              <PublicMaintenanceGate>
                <ProfilDesaPage />
              </PublicMaintenanceGate>
            }
          />
          <Route
            path="/data-statistik"
            element={
              <PublicMaintenanceGate>
                <DataStatistikPage />
              </PublicMaintenanceGate>
            }
          />
          <Route
            path="/artikel/:slug"
            element={
              <PublicMaintenanceGate>
                <ArticleDetailPage />
              </PublicMaintenanceGate>
            }
          />
          <Route path="/siteman" element={<SitemanPage />} />
          <Route
            path="/siteman/profil"
            element={
              <RequireAdmin>
                <AdminProfilePage />
              </RequireAdmin>
            }
          />
          <Route
            path="/siteman/identitas-desa"
            element={
              <RequireAdmin>
                <IdentitasDesaPage />
              </RequireAdmin>
            }
          />
          <Route
            path="/siteman/identitas-desa/form"
            element={
              <RequireAdmin>
                <IdentitasDesaPage defaultView="form" />
              </RequireAdmin>
            }
          />
          <Route
            path="/siteman/modul/:moduleId"
            element={
              <RequireAdmin>
                <AdminModulePage />
              </RequireAdmin>
            }
          />
          <Route
            path="/siteman/modul/:moduleId/:subId"
            element={
              <RequireAdmin>
                <AdminModulePage />
              </RequireAdmin>
            }
          />
          <Route
            path="/layanan-mandiri"
            element={
              <PublicMaintenanceGate>
                <LayananMandiriPage />
              </PublicMaintenanceGate>
            }
          />
          <Route
            path="/layanan-mandiri/beranda"
            element={
              <PublicMaintenanceGate>
                <RequireCitizen>
                  <LayananMandiriBerandaPage />
                </RequireCitizen>
              </PublicMaintenanceGate>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </>
  );
}

export default function App() {
  return (
    <PortalProvider>
      <AppRoutesWithLoader />
    </PortalProvider>
  );
}
