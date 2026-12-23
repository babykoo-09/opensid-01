import { Link } from 'react-router-dom';
import { usePortal } from '../context/PortalContext';
import { formatVillageDisplayName, useAppSettings } from '../utils/appSettings';

export function Footer() {
  const { state } = usePortal();
  const { app, isMandiriPublicVisible } = useAppSettings();
  const villageTitle = formatVillageDisplayName(state.identity.namaDesa, app.sebutanDesa);
  const currentYear = new Date().getFullYear();

  return (
    <footer className="mt-12 border-t border-[#E2E8F0] bg-[#FFFFFF]">
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6 py-8">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-display text-sm font-bold text-[#0F172A]">
              {villageTitle}
            </p>
            <p className="mt-0.5 text-xs text-[#475569]">
              {state.identity.alamatKantor}
            </p>
            <p className="mt-1 text-xs text-[#475569]">
              Jam layanan: {state.identity.jamLayanan}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-5 text-xs font-semibold text-[#475569]">
            <Link to="/" className="hover:text-[#0077B6] transition-colors">
              Beranda
            </Link>
            <Link to="/profil-desa" className="hover:text-[#0077B6] transition-colors">
              Profil Desa
            </Link>
            <Link to="/data-statistik" className="hover:text-[#0077B6] transition-colors">
              Data Statistik
            </Link>
            {isMandiriPublicVisible && (
              <Link to="/layanan-mandiri" className="hover:text-[#0077B6] transition-colors">
                Layanan Mandiri
              </Link>
            )}
            <Link to="/siteman" className="hover:text-[#0077B6] transition-colors">
              Portal Admin
            </Link>
          </div>
        </div>

        <div className="mt-6 border-t border-[#E2E8F0] pt-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between text-xs text-[#475569]">
          <p className="flex flex-wrap items-center gap-1.5 tabular-nums">
            <span>&copy; {currentYear} {villageTitle}</span>
            <span aria-hidden="true" className="text-[#CBD5E1]">&bull;</span>
            <Link
              to="/siteman"
              className="font-mono font-medium text-[#0077B6] hover:underline"
            >
              {app.title}
            </Link>
            <span aria-hidden="true" className="text-[#CBD5E1]">|</span>
            <Link
              to="/siteman/identitas-desa"
              className="font-medium text-[#0F172A] hover:text-[#0077B6] hover:underline transition-colors"
            >
              Identitas {app.sebutanDesa}
            </Link>
          </p>
          <p className="text-[#475569]">
            Data tersimpan secara lokal di peramban.
          </p>
        </div>
      </div>
    </footer>
  );
}
