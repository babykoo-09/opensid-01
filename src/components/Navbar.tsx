import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Home, Menu, X } from 'lucide-react';
import { LiveClock } from './LiveClock';

interface NavbarProps {
  onResetFilter?: () => void;
}

export function Navbar({ onResetFilter }: NavbarProps) {
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = [
    { label: 'Beranda', to: '/', icon: true },
    { label: 'Profil Desa', to: '/profil-desa', icon: false },
    { label: 'Data Statistik', to: '/data-statistik', icon: false },
  ];

  const isActive = (to: string) => {
    if (to === '/') return location.pathname === '/';
    return location.pathname.startsWith(to);
  };

  return (
    <nav
      className="sticky top-0 z-30 bg-[#FFFFFF] border-b border-[#E2E8F0] shadow-[0_1px_3px_rgba(0,0,0,0.06),0_1px_2px_rgba(0,0,0,0.04)]"
      aria-label="Navigasi utama"
    >
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6">
        <div className="flex h-14 items-center justify-between gap-4">
          {/* Desktop Menu */}
          <div className="hidden md:flex items-center gap-1.5">
            {navItems.map((item) => {
              const active = isActive(item.to);
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={() => {
                    if (item.to === '/' && onResetFilter) {
                      onResetFilter();
                    }
                  }}
                  className={`inline-flex h-10 items-center gap-1.5 rounded-lg px-4 text-sm whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0077B6] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FAFCFF] ${
                    active
                      ? 'bg-[#0077B6] font-semibold text-[#FFFFFF] shadow-[0_1px_2px_rgba(0,119,182,0.2)]'
                      : 'bg-transparent font-medium text-[#0F172A] hover:bg-[#F0F7FF] hover:text-[#0077B6]'
                  }`}
                >
                  {item.icon && <Home className="h-4 w-4" aria-hidden="true" />}
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </div>

          {/* Mobile Hamburger */}
          <div className="flex md:hidden items-center justify-between w-full">
            <Link
              to="/"
              onClick={() => {
                setMobileOpen(false);
                if (onResetFilter) onResetFilter();
              }}
              className="inline-flex min-h-[44px] items-center gap-2 text-sm font-bold text-[#0F172A] whitespace-nowrap"
            >
              <Home className="h-4 w-4 text-[#0077B6]" aria-hidden="true" />
              <span>Beranda</span>
            </Link>
            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-[#0F172A] hover:bg-[#F0F7FF] hover:text-[#0077B6] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0077B6]"
              aria-expanded={mobileOpen}
              aria-label="Toggle menu navigasi"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>

          {/* Desktop Live Date & Clock */}
          <div className="hidden md:flex items-center shrink-0">
            <LiveClock variant="navbar" />
          </div>
        </div>

        {/* Mobile Expanded Menu */}
        {mobileOpen && (
          <div className="md:hidden border-t border-[#E2E8F0] pb-3 pt-2 space-y-1">
            {navItems.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => {
                  setMobileOpen(false);
                  if (item.to === '/' && onResetFilter) {
                    onResetFilter();
                  }
                }}
                className={`flex min-h-[44px] items-center rounded-lg px-3.5 text-sm transition-colors ${
                  isActive(item.to)
                    ? 'bg-[#F0F7FF] font-semibold text-[#0077B6]'
                    : 'font-medium text-[#475569] hover:bg-[#F0F7FF] hover:text-[#0077B6]'
                }`}
              >
                {item.label}
              </Link>
            ))}
          </div>
        )}
      </div>

      {/* Mobile Clock Strip */}
      <div className="md:hidden bg-[#F0F7FF] border-t border-[#E2E8F0] px-4 py-1.5">
        <LiveClock variant="strip" />
      </div>
    </nav>
  );
}
