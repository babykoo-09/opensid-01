import { type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Search, X } from 'lucide-react';
import { usePortal } from '../context/PortalContext';
import { OpenSidLogo } from './OpenSidLogo';
import { formatVillageDisplayName, useAppSettings } from '../utils/appSettings';

interface HeaderProps {
  searchQuery?: string;
  onSearchChange?: (q: string) => void;
  onSearchSubmit?: (q: string) => void;
}

export function Header({
  searchQuery = '',
  onSearchChange,
  onSearchSubmit,
}: HeaderProps) {
  const { state } = usePortal();
  const { app } = useAppSettings();
  const villageTitle = formatVillageDisplayName(state.identity.namaDesa, app.sebutanDesa);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (onSearchSubmit) {
      onSearchSubmit(searchQuery);
    }
  };

  return (
    <header className="bg-[#FFFFFF] border-b border-[#E2E8F0]">
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6 py-3.5">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between md:gap-8">
          {/* Village identity */}
          <Link
            to="/"
            className="flex items-center gap-3 group shrink-0 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0077B6] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FAFCFF]"
          >
            {state.identity.logoUrl ? (
              <img
                src={state.identity.logoUrl}
                alt={`Lambang ${state.identity.namaDesa}`}
                referrerPolicy="no-referrer"
                className="h-11 w-11 shrink-0 object-contain transition-transform duration-200 group-hover:scale-[1.03]"
              />
            ) : (
              <OpenSidLogo className="h-11 w-11 shrink-0 transition-transform duration-200 group-hover:scale-[1.03]" />
            )}
            <div className="min-w-0">
              <h1 className="font-display text-lg sm:text-[20px] font-bold tracking-[0.01em] text-[#0F172A] leading-tight truncate">
                {villageTitle}
              </h1>
              <p className="text-xs font-medium text-[#475569] truncate">
                {state.identity.subjudul}
              </p>
            </div>
          </Link>

          {/* MediCare+ search bar */}
          {onSearchChange && (
            <form
              onSubmit={handleSubmit}
              className="w-full md:max-w-[540px] flex-1"
              role="search"
              aria-label="Pencarian artikel desa"
            >
              <div className="relative flex h-11 items-stretch gap-2">
                <div className="relative flex flex-1 items-center">
                  <Search
                    className="pointer-events-none absolute left-3.5 h-4 w-4 text-[#475569]"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => onSearchChange(e.target.value)}
                    placeholder="Telusuri berita, pengumuman, atau informasi desa"
                    aria-label="Kata kunci pencarian artikel desa"
                    className="h-full w-full rounded-lg border-[1.5px] border-[#CBD5E1] bg-[#FFFFFF] pl-10 pr-10 text-sm text-[#0F172A] placeholder:text-[#94A3B8] transition-colors focus:border-[#0077B6] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0077B6] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FAFCFF]"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => onSearchChange('')}
                      className="absolute right-2 inline-flex h-7 w-7 items-center justify-center rounded-md text-[#475569] hover:bg-[#F0F7FF] hover:text-[#0077B6] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0077B6]"
                      aria-label="Hapus kata kunci"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </div>
                <button
                  type="submit"
                  className="inline-flex h-11 min-w-[44px] shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[#0077B6] px-4 text-sm font-semibold text-[#FFFFFF] hover:bg-[#006399] active:bg-[#005280] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0077B6] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FAFCFF]"
                  aria-label="Cari artikel"
                >
                  <Search className="h-4 w-4" />
                  <span className="hidden sm:inline">Cari</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </header>
  );
}
