import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Bell,
  BookOpen,
  CheckCheck,
  ChevronDown,
  ChevronLeft,
  ExternalLink,
  HelpCircle,
  Home,
  LogOut,
  Menu,
  Search,
  User,
  X,
} from 'lucide-react';
import { ADMIN_SIDEBAR_MENU } from '../data/adminMenu';
import { useDesaAktif, usePortal } from '../context/PortalContext';
import {
  SIDEBAR_NOTIF_EVENT,
  computeSidebarNotifications,
  markAllSidebarUpdatesSeen,
  markSidebarFeatureSeen,
  type NotificationTone,
} from '../utils/sidebarNotifications';
import {
  ADMIN_PROFILE_EVENT,
  appendAdminLoginLog,
  loadAdminProfile,
} from '../utils/adminProfile';
import { useAppSettings } from '../utils/appSettings';

function badgeToneClass(tone: NotificationTone): string {
  if (tone === 'urgent') return 'bg-[#DC2626] text-white';
  if (tone === 'warning') return 'bg-[#D97706] text-white';
  return 'bg-[#059669] text-white';
}

interface AdminLayoutProps {
  title: string;
  subtitle?: string;
  breadcrumb?: string[];
  activeGroupId?: string;
  children: ReactNode;
}

export function AdminLayout({
  title,
  subtitle,
  breadcrumb = [],
  activeGroupId,
  children,
}: AdminLayoutProps) {
  const { state, setAdminLoggedIn } = usePortal();
  const { displayTitle: villageDisplayTitle } = useDesaAktif();
  const { app, disabledModules, isMaintenanceActive } = useAppSettings();
  const location = useLocation();
  const navigate = useNavigate();

  const [sidebarOpenMobile, setSidebarOpenMobile] = useState(false);
  const [sidebarCollapsedDesktop, setSidebarCollapsedDesktop] = useState(false);
  const [menuQuery, setMenuQuery] = useState('');
  const [helpOpen, setHelpOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifTick, setNotifTick] = useState(0);
  const [adminProfile, setAdminProfile] = useState(() => loadAdminProfile());
  const notifRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const refresh = () => setNotifTick((t) => t + 1);
    const refreshProfile = () => setAdminProfile(loadAdminProfile());
    window.addEventListener(SIDEBAR_NOTIF_EVENT, refresh);
    window.addEventListener(ADMIN_PROFILE_EVENT, refreshProfile);
    window.addEventListener('storage', refresh);
    window.addEventListener('storage', refreshProfile);
    return () => {
      window.removeEventListener(SIDEBAR_NOTIF_EVENT, refresh);
      window.removeEventListener(ADMIN_PROFILE_EVENT, refreshProfile);
      window.removeEventListener('storage', refresh);
      window.removeEventListener('storage', refreshProfile);
    };
  }, []);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    if (notifOpen) {
      document.addEventListener('mousedown', handleOutside);
    }
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [notifOpen]);

  // Tandai pembaruan (non-pending) sudah dilihat saat pengguna membuka halaman fitur terkait
  useEffect(() => {
    const matchModul = location.pathname.match(/^\/siteman\/modul\/([^/]+)(?:\/([^/]+))?/);
    if (matchModul) {
      const grp = matchModul[1];
      const sub = matchModul[2];
      markSidebarFeatureSeen(grp, sub, state);
    } else if (location.pathname.startsWith('/siteman/identitas-desa')) {
      markSidebarFeatureSeen('info-desa', undefined, state);
    }
  }, [location.pathname, state.letterRequests.length]);

  const initialExpanded = useMemo(() => {
    const map: Record<string, boolean> = {};
    if (activeGroupId) map[activeGroupId] = true;
    const fullPath = `${location.pathname}${location.search}`;
    for (const group of ADMIN_SIDEBAR_MENU) {
      if (
        group.children?.some(
          (c) => fullPath === c.path || location.pathname === c.path.split('?')[0]
        )
      ) {
        map[group.id] = true;
      }
    }
    return map;
  }, [activeGroupId, location.pathname, location.search]);

  const [expanded, setExpanded] = useState<Record<string, boolean>>(initialExpanded);

  useEffect(() => {
    setExpanded((prev) => {
      let changed = false;
      const next = { ...prev };
      for (const key of Object.keys(initialExpanded)) {
        if (initialExpanded[key] && !next[key]) {
          next[key] = true;
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [initialExpanded]);

  const toggleGroup = (id: string) => {
    setExpanded((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleLogout = () => {
    appendAdminLoginLog('Keluar');
    setAdminLoggedIn(false);
    navigate('/siteman', { replace: true });
  };

  const normalizedQuery = menuQuery.trim().toLowerCase();

  const filteredMenu = useMemo(() => {
    const enabledMenu = ADMIN_SIDEBAR_MENU.filter(
      (group) =>
        group.id === 'beranda' ||
        group.id === 'pengaturan' ||
        !disabledModules.includes(group.id)
    );
    if (!normalizedQuery) return enabledMenu;
    return enabledMenu
      .map((group) => {
        const groupMatch = group.label.toLowerCase().includes(normalizedQuery);
        const matchingChildren = group.children?.filter((child) =>
          child.label.toLowerCase().includes(normalizedQuery)
        );
        if (groupMatch) return group;
        if (matchingChildren && matchingChildren.length > 0) {
          return { ...group, children: matchingChildren };
        }
        return null;
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);
  }, [normalizedQuery, disabledModules]);

  const fullPath = `${location.pathname}${location.search}`;
  const isChildActive = (childPath: string) => {
    if (childPath.includes('?')) {
      return fullPath === childPath;
    }
    return location.pathname === childPath && !location.search;
  };

  const notifications = useMemo(
    () => computeSidebarNotifications(state),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [state, notifTick]
  );

  const renderSidebar = (collapsed = false) => (
    <div className="flex h-full flex-col bg-[#FFFFFF] text-[#0F172A] select-none border-r border-[#E2E8F0]">
      {/* Brand Masthead — 56px matching header */}
      <Link
        to="/siteman"
        title={`Panel Administrator — ${app.title}`}
        className={`flex h-14 shrink-0 items-center border-b border-[#E2E8F0] hover:bg-[#F0F7FF] transition-colors ${
          collapsed ? 'justify-center px-2' : 'gap-2.5 px-4'
        }`}
      >
        <span
          aria-hidden="true"
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#0077B6] text-[11px] font-bold text-white"
        >
          OS
        </span>
        {!collapsed && (
          <span className="min-w-0">
            <span className="block font-display text-[15px] font-bold leading-tight tracking-tight text-[#0F172A] truncate">
              {app.title}
            </span>
            <span className="block font-mono text-[9.5px] uppercase tracking-[0.12em] text-[#475569]">
              Administrator
            </span>
          </span>
        )}
      </Link>

      {/* Sidebar Search (hidden when collapsed to icon rail) */}
      {!collapsed && (
        <div className="p-3 border-b border-[#E2E8F0]">
          <div className="relative">
            <input
              type="text"
              value={menuQuery}
              onChange={(e) => setMenuQuery(e.target.value)}
              placeholder="Cari menu..."
              aria-label="Cari menu administrator"
              className="w-full rounded-lg border-[1.5px] border-[#CBD5E1] bg-[#FAFCFF] py-1.5 pl-3.5 pr-8 text-xs text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#0077B6] focus:bg-[#FFFFFF] focus:outline-none transition-colors"
            />
            {menuQuery ? (
              <button
                type="button"
                onClick={() => setMenuQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#475569] hover:text-[#0077B6]"
                aria-label="Hapus pencarian"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            ) : (
              <Search
                className="absolute right-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#475569]"
                aria-hidden="true"
              />
            )}
          </div>
        </div>
      )}

      {/* Menu Tree */}
      <nav
        className={`flex-1 overflow-y-auto py-2 space-y-0.5 ${collapsed ? 'px-1.5' : 'px-2'}`}
        aria-label="Navigasi Administrator OpenSID"
      >
        {filteredMenu.length === 0 ? (
          <p className="px-3 py-4 text-xs text-[#475569] text-center">
            Menu tidak ditemukan.
          </p>
        ) : (
          filteredMenu.map((group) => {
            const Icon = group.icon;
            const hasChildren = Boolean(group.children && group.children.length > 0);
            const isOpen = !collapsed && (Boolean(normalizedQuery) || Boolean(expanded[group.id]));
            const isDirectActive =
              group.path === location.pathname && !hasChildren;

            const groupNotif = notifications.groupCounts[group.id];

            if (!hasChildren && group.path) {
              const isFlattenedActive =
                isDirectActive ||
                (group.id === 'lapak' && location.pathname.startsWith('/siteman/modul/lapak')) ||
                (group.id === 'hubung-warga' && location.pathname.startsWith('/siteman/modul/hubung-warga')) ||
                (group.id === 'buku-tamu' && location.pathname.startsWith('/siteman/modul/buku-tamu')) ||
                (group.id === 'pengaduan' && location.pathname.startsWith('/siteman/modul/pengaduan')) ||
                (group.id === 'layanan-mandiri' && location.pathname.startsWith('/siteman/modul/layanan-mandiri'));
              return (
                <Link
                  key={group.id}
                  to={group.path}
                  title={collapsed ? group.label : undefined}
                  onClick={() => setSidebarOpenMobile(false)}
                  className={`relative flex items-center rounded-lg transition-colors ${
                    collapsed
                      ? 'flex-col justify-center gap-1 px-1 py-2.5 text-[10px]'
                      : 'justify-between gap-2 px-3 py-2 text-[13px]'
                  } ${
                    isFlattenedActive
                      ? 'bg-[#F0F7FF] text-[#0077B6] font-semibold'
                      : 'text-[#0F172A] font-medium hover:bg-[#F0F7FF]/70 hover:text-[#0077B6]'
                  }`}
                >
                  <span className={`flex items-center min-w-0 ${collapsed ? 'flex-col gap-1' : 'gap-3'}`}>
                    <Icon
                      className={`h-4 w-4 shrink-0 ${isFlattenedActive ? 'text-[#0077B6]' : 'text-[#475569]'}`}
                      aria-hidden="true"
                    />
                    <span className={collapsed ? 'truncate max-w-[60px] text-center leading-tight' : 'truncate'}>
                      {group.label}
                    </span>
                  </span>
                  {groupNotif && groupNotif.count > 0 && (
                    <span
                      title={`${groupNotif.count} notifikasi`}
                      className={`inline-flex h-[18px] min-w-[18px] shrink-0 items-center justify-center rounded-full px-1 font-mono text-[10px] font-bold leading-none ${
                        collapsed ? 'absolute right-1.5 top-1.5 h-4 min-w-[16px] text-[9px]' : ''
                      } ${badgeToneClass(groupNotif.tone)}`}
                    >
                      {groupNotif.count > 99 ? '99+' : groupNotif.count}
                    </span>
                  )}
                </Link>
              );
            }

            const hasActiveChild = group.children?.some((c) =>
              isChildActive(c.path)
            );

            return (
              <div key={group.id}>
                <button
                  type="button"
                  title={collapsed ? group.label : undefined}
                  onClick={() => {
                    if (collapsed) {
                      setSidebarCollapsedDesktop(false);
                      setExpanded((prev) => ({ ...prev, [group.id]: true }));
                    } else {
                      toggleGroup(group.id);
                    }
                  }}
                  className={`relative flex w-full items-center rounded-lg transition-colors ${
                    collapsed
                      ? 'flex-col justify-center gap-1 px-1 py-2.5 text-[10px]'
                      : 'justify-between gap-2 px-3 py-2 text-left text-[13px]'
                  } ${
                    hasActiveChild
                      ? 'bg-[#F0F7FF] text-[#0077B6] font-semibold'
                      : isOpen
                        ? 'bg-[#F0F7FF]/60 text-[#0F172A] font-semibold'
                        : 'text-[#0F172A] font-medium hover:bg-[#F0F7FF]/70 hover:text-[#0077B6]'
                  }`}
                  aria-expanded={isOpen}
                >
                  <span className={`flex items-center min-w-0 ${collapsed ? 'flex-col gap-1' : 'gap-3'}`}>
                    <Icon
                      className={`h-4 w-4 shrink-0 ${hasActiveChild ? 'text-[#0077B6]' : 'text-[#475569]'}`}
                      aria-hidden="true"
                    />
                    <span className={collapsed ? 'truncate max-w-[60px] text-center leading-tight' : 'truncate'}>
                      {group.label}
                    </span>
                  </span>
                  {!collapsed ? (
                    <span className="flex items-center gap-1.5 shrink-0">
                      {groupNotif && groupNotif.count > 0 && (
                        <span
                          title={`${groupNotif.count} pembaruan`}
                          className={`inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full px-1 font-mono text-[10px] font-bold leading-none ${badgeToneClass(groupNotif.tone)}`}
                        >
                          {groupNotif.count > 99 ? '99+' : groupNotif.count}
                        </span>
                      )}
                      {isOpen ? (
                        <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[#475569]" aria-hidden="true" />
                      ) : (
                        <ChevronLeft className="h-3.5 w-3.5 shrink-0 text-[#475569]" aria-hidden="true" />
                      )}
                    </span>
                  ) : (
                    groupNotif && groupNotif.count > 0 && (
                      <span
                        title={`${groupNotif.count} pembaruan`}
                        className={`absolute right-1.5 top-1.5 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full px-1 font-mono text-[9px] font-bold leading-none ${badgeToneClass(groupNotif.tone)}`}
                      >
                        {groupNotif.count > 99 ? '99+' : groupNotif.count}
                      </span>
                    )
                  )}
                </button>

                {isOpen && group.children && (
                  <ul className="mt-0.5 mb-1 space-y-0.5 pl-4">
                    {group.children.map((child) => {
                      const active = isChildActive(child.path);
                      const childNotif = notifications.childCounts[`${group.id}/${child.id}`];
                      return (
                        <li key={child.id}>
                          <Link
                            to={child.path}
                            onClick={() => setSidebarOpenMobile(false)}
                            className={`flex items-center justify-between gap-2 rounded-lg pl-5 pr-3 py-1.5 text-[12.5px] transition-colors ${
                              active
                                ? 'bg-[#E0EFFF] text-[#0077B6] font-semibold'
                                : 'text-[#475569] hover:bg-[#F0F7FF] hover:text-[#0077B6]'
                            }`}
                          >
                            <span className="flex items-center gap-2 min-w-0">
                              <span
                                aria-hidden="true"
                                className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                                  active ? 'bg-[#0077B6]' : 'bg-[#CBD5E1]'
                                }`}
                              />
                              <span className="truncate">{child.label}</span>
                            </span>
                            {childNotif && childNotif.count > 0 && (
                              <span
                                className={`inline-flex h-[16px] min-w-[16px] shrink-0 items-center justify-center rounded-full px-1 font-mono text-[9.5px] font-bold leading-none ${badgeToneClass(childNotif.tone)}`}
                              >
                                {childNotif.count > 99 ? '99+' : childNotif.count}
                              </span>
                            )}
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            );
          })
        )}
      </nav>
    </div>
  );

  return (
    <div className="admin-editorial min-h-[100dvh] bg-[#FAFCFF] flex">
      {/* Desktop Collapsible Sidebar: 240px -> 72px */}
      <aside
        className={`hidden lg:block shrink-0 sticky top-0 h-[100dvh] transition-[width] duration-200 print:hidden ${
          sidebarCollapsedDesktop ? 'w-[72px]' : 'w-[240px]'
        }`}
      >
        {renderSidebar(sidebarCollapsedDesktop)}
      </aside>

      {/* Mobile Drawer */}
      {sidebarOpenMobile && (
        <div
          className="fixed inset-0 z-[200] flex lg:hidden print:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Menu Admin"
        >
          <div className="w-[248px] h-full shadow-[0_12px_32px_rgba(0,0,0,0.08),0_4px_8px_rgba(0,0,0,0.04)]">
            {renderSidebar(false)}
          </div>
          <div
            className="flex-1 bg-[#0F172A]/45 backdrop-blur-[1px]"
            onClick={() => setSidebarOpenMobile(false)}
          />
        </div>
      )}

      {/* Right Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Sticky 56px White Top Header (MediCare+ subtle clinical shadow) */}
        <header className="sticky top-0 z-[100] flex h-14 items-center justify-between gap-2 bg-[#FFFFFF] border-b border-[#E2E8F0] shadow-[0_1px_3px_rgba(0,0,0,0.06),0_1px_2px_rgba(0,0,0,0.04)] px-3 sm:px-5 text-[#0F172A] print:hidden">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpenMobile(true)}
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-[#475569] lg:hidden hover:bg-[#F0F7FF] hover:text-[#0077B6] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0077B6]"
              aria-label="Buka sidebar"
            >
              <Menu className="h-4.5 w-4.5" />
            </button>
            <button
              type="button"
              onClick={() => setSidebarCollapsedDesktop((prev) => !prev)}
              className="hidden lg:inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#475569] hover:bg-[#F0F7FF] hover:text-[#0077B6] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0077B6]"
              aria-label="Toggle sidebar"
            >
              <Menu className="h-4.5 w-4.5" />
            </button>
            <span className="hidden md:inline-block text-[13px] font-semibold text-[#475569] truncate">
              {villageDisplayTitle}
            </span>
          </div>

          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0 text-xs">
            <div ref={notifRef} className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((prev) => !prev)}
                className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#475569] hover:bg-[#F0F7FF] hover:text-[#0077B6] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0077B6]"
                title="Notifikasi Pembaruan"
                aria-label="Notifikasi Pembaruan"
                aria-expanded={notifOpen}
              >
                <Bell className="h-4 w-4" aria-hidden="true" />
                {notifications.total > 0 && (
                  <span className="absolute right-1 top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#DC2626] px-1 font-mono text-[9.5px] font-bold text-white">
                    {notifications.total > 99 ? '99+' : notifications.total}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] text-[#0F172A] shadow-[0_20px_48px_rgba(0,0,0,0.12),0_8px_16px_rgba(0,0,0,0.06)] z-[300] overflow-hidden">
                  <div className="flex items-center justify-between border-b border-[#E2E8F0] bg-[#F0F7FF] px-4 py-2.5">
                    <span className="font-display text-xs font-bold text-[#0F172A]">
                      Notifikasi Fitur ({notifications.total})
                    </span>
                    {notifications.items.some((i) => i.kind === 'update') && (
                      <button
                        type="button"
                        onClick={() => markAllSidebarUpdatesSeen(state)}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0077B6] hover:underline"
                      >
                        <CheckCheck className="h-3 w-3" aria-hidden="true" />
                        <span>Tandai dibaca</span>
                      </button>
                    )}
                  </div>
                  {notifications.items.length === 0 ? (
                    <div className="px-4 py-6 text-center text-xs text-[#475569]">
                      Tidak ada pembaruan atau tugas tertunda.
                    </div>
                  ) : (
                    <ul className="max-h-72 overflow-y-auto divide-y divide-[#E2E8F0]">
                      {notifications.items.map((item) => (
                        <li key={item.id}>
                          <Link
                            to={item.path}
                            onClick={() => setNotifOpen(false)}
                            className="flex items-center justify-between gap-2 px-4 py-2.5 text-xs hover:bg-[#F0F7FF] transition-colors"
                          >
                            <span className="min-w-0">
                              <span className="block font-semibold text-[#0F172A] truncate">
                                {item.label}
                              </span>
                              <span className="font-mono text-[10px] text-[#475569] capitalize">
                                {item.groupId.replace(/-/g, ' ')} ·{' '}
                                {item.kind === 'pending' ? 'Perlu tindakan' : 'Pembaruan baru'}
                              </span>
                            </span>
                            <span
                              className={`inline-flex h-[18px] min-w-[20px] shrink-0 items-center justify-center rounded-full px-1.5 font-mono text-[10px] font-bold ${badgeToneClass(item.tone)}`}
                            >
                              {item.count}
                            </span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setHelpOpen(true)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#475569] hover:bg-[#F0F7FF] hover:text-[#0077B6] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0077B6]"
              title="Informasi Demo"
              aria-label="Informasi Demo"
            >
              <HelpCircle className="h-4 w-4" aria-hidden="true" />
            </button>

            <Link
              to="/"
              className="hidden sm:inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border-[1.5px] border-[#0077B6] bg-[#FFFFFF] px-3 text-xs font-semibold text-[#0077B6] hover:bg-[#F0F7FF] transition-colors"
              title="Lihat Website Publik"
            >
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Website</span>
            </Link>

            <Link
              to="/siteman/modul/admin-web/konten"
              className="hidden md:inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#475569] hover:bg-[#F0F7FF] hover:text-[#0077B6] transition-colors"
              title="Konten Website Desa"
            >
              <BookOpen className="h-4 w-4" aria-hidden="true" />
            </Link>

            <Link
              to="/siteman/profil"
              className={`inline-flex items-center gap-2 rounded-lg px-2.5 py-1 border ml-1 transition-colors ${
                location.pathname === '/siteman/profil'
                  ? 'border-[#90E0EF] bg-[#F0F7FF] text-[#0077B6]'
                  : 'border-[#E2E8F0] bg-[#FFFFFF] text-[#0F172A] hover:bg-[#F0F7FF]'
              }`}
              title="Profil Administrator"
            >
              {adminProfile.avatarUrl ? (
                <img
                  src={adminProfile.avatarUrl}
                  alt={adminProfile.fullName}
                  className="h-6 w-6 rounded-full object-cover border border-[#CBD5E1]"
                />
              ) : (
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#0077B6] text-white">
                  <User className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              )}
              <span className="hidden sm:inline text-[12px] font-semibold max-w-[140px] truncate">
                {adminProfile.fullName}
              </span>
            </Link>

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-[#0077B6] px-3.5 text-[12px] font-semibold text-white hover:bg-[#006399] transition-colors"
              title="Keluar Admin"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Keluar</span>
            </button>
          </div>
        </header>

        {/* Active Maintenance Mode Alert Banner */}
        {isMaintenanceActive && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#FDE68A] bg-[#FFFBEB] px-4 sm:px-6 py-2.5 text-xs text-[#92400E] print:hidden">
            <span className="inline-flex items-center gap-2 font-medium">
              <AlertTriangle className="h-4 w-4 shrink-0 text-[#D97706]" aria-hidden="true" />
              <span>
                <strong>Mode Pemeliharaan Aktif:</strong> Pengunjung publik saat ini tidak dapat mengakses halaman website.
              </span>
            </span>
            <Link
              to="/siteman/modul/pengaturan/modul"
              className="font-semibold text-[#0077B6] hover:underline whitespace-nowrap"
            >
              Atur di Modul &rarr;
            </Link>
          </div>
        )}

        {/* Local Preview Storage Notice Strip */}
        <div className="border-b border-[#FDE68A] bg-[#FFFBEB] px-4 sm:px-6 py-2 text-[11.5px] text-[#92400E] print:hidden">
          <span className="font-mono uppercase tracking-wider font-bold text-[#B45309] mr-2">
            Mode Pratinjau · Penyimpanan Lokal
          </span>
          Seluruh perubahan data kependudukan dan wilayah disimpan di penyimpanan lokal peramban Anda dan belum tersinkronisasi ke server pusat.
        </div>

        {/* Main Content Header & Breadcrumb */}
        <main className="admin-editorial-main w-full flex-1 bg-[#FAFCFF] px-4 sm:px-6 py-6 space-y-5 print:bg-white print:p-0 print:space-y-0">
          <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[#E2E8F0] pb-3.5 print:hidden">
            <div>
              <h1 className="font-display text-[22px] sm:text-[26px] font-bold text-[#0F172A] leading-tight">
                {title}
              </h1>
              {subtitle && (
                <p className="mt-1 text-xs text-[#475569]">
                  {subtitle}
                </p>
              )}
            </div>
            <nav
              aria-label="Breadcrumb"
              className="flex flex-wrap items-center gap-1.5 font-mono text-[11px] text-[#475569]"
            >
              <Link
                to="/siteman"
                className="inline-flex items-center gap-1 text-[#0077B6] hover:underline transition-colors font-medium"
              >
                <Home className="h-3 w-3" aria-hidden="true" />
                <span>Beranda</span>
              </Link>
              {breadcrumb.map((item, i) => (
                <span key={`${item}-${i}`} className="inline-flex items-center gap-1.5">
                  <span aria-hidden="true" className="text-[#CBD5E1]">/</span>
                  <span
                    className={
                      i === breadcrumb.length - 1 ? 'text-[#0F172A] font-semibold' : 'text-[#475569]'
                    }
                  >
                    {item}
                  </span>
                </span>
              ))}
            </nav>
          </div>

          {children}
        </main>

        {/* Minimal Footer */}
        <footer className="border-t border-[#E2E8F0] bg-[#FFFFFF] px-4 sm:px-6 py-3.5 text-xs text-[#475569] flex flex-wrap items-center justify-between gap-2 print:hidden">
          <p>
            Sistem Informasi {app.sebutanDesa}{' '}
            <Link to="/siteman" className="font-semibold text-[#0077B6] hover:underline">
              {app.title}
            </Link>
            , dikembangkan oleh{' '}
            <Link to="/" className="font-semibold text-[#0077B6] hover:underline">
              Komunitas OpenSID
            </Link>
            .
          </p>
          <p className="font-mono text-[11px] font-medium text-[#475569]">{app.timezone}</p>
        </footer>
      </div>

      {/* Help Modal */}
      {helpOpen && (
        <div
          className="fixed inset-0 z-[300] flex items-center justify-center bg-[#0F172A]/55 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          onClick={() => setHelpOpen(false)}
        >
          <div
            className="w-full max-w-sm rounded-xl bg-[#FFFFFF] border border-[#E2E8F0] shadow-[0_12px_32px_rgba(0,0,0,0.08),0_4px_8px_rgba(0,0,0,0.04)] overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#E2E8F0] px-5 py-3.5 text-[#0F172A]">
              <span className="font-display text-sm font-bold">Informasi Aplikasi</span>
              <button
                type="button"
                onClick={() => setHelpOpen(false)}
                className="rounded-lg p-1.5 text-[#475569] hover:bg-[#F0F7FF] hover:text-[#0077B6]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-5 text-xs leading-relaxed text-[#475569] space-y-2.5">
              <p>
                Antarmuka administrator <strong className="text-[#0F172A]">{app.title}</strong> ({villageDisplayTitle}).
              </p>
              <p>
                Seluruh penambahan, perubahan status, dan penghapusan data tersimpan di <span className="font-mono text-[#0F172A]">localStorage</span> peramban.
              </p>
              <div className="pt-2 text-right">
                <button
                  type="button"
                  onClick={() => setHelpOpen(false)}
                  className="min-h-[36px] rounded-lg bg-[#0077B6] px-4 font-semibold text-white hover:bg-[#006399] transition-colors"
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
