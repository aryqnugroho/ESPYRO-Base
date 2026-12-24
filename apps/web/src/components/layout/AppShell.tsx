import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router';
import {
  BatteryCharging,
  BookOpen,
  ChevronDown,
  LayoutDashboard,
  LogOut,
  Menu,
  PlaneTakeoff,
  RefreshCw,
  Settings,
  User,
  Users,
  X,
} from 'lucide-react';
import { BRAND_ASSETS } from '../../config/brandAssets';
import { useAuth } from '../../features/auth/AuthContext';
import { useSyncStatus } from '../../offline/useSyncStatus';
import { Feathers, Star } from '../ui/AviationMotifs';
import { StatusChip } from '../ui/StatusChip';
import { StatusStrip } from '../ui/StatusStrip';

interface NavItem {
  to: string;
  label: string;
  mobileLabel?: string;
  icon: typeof LayoutDashboard;
  leaderOnly?: boolean;
  mobileQuick?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Dashboard', mobileLabel: 'Home', icon: LayoutDashboard, mobileQuick: true },
  { to: '/flights', label: 'Flights', mobileLabel: 'Flights', icon: PlaneTakeoff, mobileQuick: true },
  { to: '/batteries', label: 'Batteries', mobileLabel: 'Battery', icon: BatteryCharging, mobileQuick: true },
  { to: '/knowledge', label: 'Knowledge', mobileLabel: 'Notes', icon: BookOpen, mobileQuick: true },
  { to: '/crew', label: 'Crew', icon: Users },
  { to: '/settings', label: 'Settings', icon: Settings, leaderOnly: true },
];

function getInitials(name?: string | null): string {
  if (!name) return 'ES';
  const words = name
    .replace(/\([^)]*\)/g, ' ')
    .trim()
    .split(/\s+/)
    .map((w) => w.replace(/[^a-zA-Z0-9]/g, ''))
    .filter(Boolean);
  if (words.length === 0) return 'ES';
  if (words.length === 1) return words[0]!.slice(0, 2).toUpperCase();
  return `${words[0]![0] ?? ''}${words[words.length - 1]![0] ?? ''}`.toUpperCase();
}

export function AppShell({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const { state: syncState, pendingCount, syncNow } = useSyncStatus();

  const visibleItems = NAV_ITEMS.filter((item) => !item.leaderOnly || user?.role === 'LEADER');
  const mobileQuickItems = visibleItems.filter((item) => item.mobileQuick);

  useEffect(() => {
    setMenuOpen(false);
    setDrawerOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!menuOpen && !drawerOpen) return;
    function onPointerDown(e: MouseEvent) {
      if (menuOpen && menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setMenuOpen(false);
        setDrawerOpen(false);
      }
    }
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [menuOpen, drawerOpen]);

  async function handleLogout() {
    setMenuOpen(false);
    setDrawerOpen(false);
    await logout();
    navigate('/login');
  }

  const syncDot = syncState === 'offline' ? 'bg-[#9a3d0a]' : syncState === 'syncing' ? 'bg-navy' : 'bg-[#13653f]';
  const syncText =
    syncState === 'syncing'
      ? 'Syncing...'
      : syncState === 'offline'
        ? 'Offline'
        : pendingCount > 0
          ? `${pendingCount} Pending`
          : 'Online';

  return (
    <div
      className="flex min-h-screen flex-col bg-paper text-ink"
      // Height of the visible StatusStrip (min-h-9), read by page toolbars that stick below the navbar.
      style={{ '--strip-h': syncState === 'online' && pendingCount === 0 ? '0rem' : '2.25rem' } as CSSProperties}
    >
      {/* One sticky block, so the offline strip pushes the navbar down instead of covering it */}
      <header className="sticky top-0 z-30 border-b border-chart bg-white/95 backdrop-blur-md">
        <StatusStrip state={syncState} pendingCount={pendingCount} onSync={syncNow} />
        <div className="mx-auto flex h-14 w-full max-w-[1280px] items-center justify-between gap-3 px-4 sm:px-6 md:h-16 lg:px-8">
          {/* Left: Pre-trimmed horizontal Brand() lockup from espyro-website-main */}
          <Link
            to="/"
            aria-label="ESPYRO Base Home"
            className="flex shrink-0 items-center gap-2.5 py-1 transition-opacity duration-150 hover:opacity-85"
          >
            <img
              src={BRAND_ASSETS.navMark}
              alt=""
              width={46}
              height={32}
              className="h-7 w-auto object-contain md:h-8"
            />
            <img
              src={BRAND_ASSETS.navWordNavy}
              alt="ESPYRO"
              width={89}
              height={22}
              className="h-[19px] w-auto object-contain md:h-[22px]"
            />
          </Link>

          {/* Center: Primary Navigation with signature Star active marker */}
          <nav className="hidden items-center gap-1 md:flex" aria-label="Primary Navigation">
            {visibleItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  `relative inline-flex min-h-11 items-center px-3 font-sans text-sm whitespace-nowrap transition-colors duration-150 ${
                    isActive
                      ? 'font-bold text-navy'
                      : 'font-medium text-hangar hover:text-navy'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <span>{item.label}</span>
                    {isActive && (
                      <Star
                        size={9}
                        className="absolute bottom-1 left-1/2 -translate-x-1/2 text-[#886d00]"
                      />
                    )}
                  </>
                )}
              </NavLink>
            ))}
          </nav>

          {/* Right: Live Sync Status + Account Menu / Mobile Trigger */}
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={syncNow}
              disabled={syncState === 'syncing'}
              title={`Status sinkronisasi: ${syncText}. Klik untuk sinkronisasi ulang.`}
              aria-label={`Status ${syncText}. Klik untuk sinkronisasi sekarang.`}
              className="inline-flex min-h-11 items-center gap-2 rounded-[2px] border border-chart bg-paper px-2.5 font-mono text-xs font-medium whitespace-nowrap text-navy transition-colors duration-150 hover:border-navy hover:bg-strip disabled:opacity-60 sm:min-h-9"
            >
              <span className={`h-2 w-2 shrink-0 rounded-full ${syncDot}`} aria-hidden="true" />
              <span className="hidden uppercase sm:inline">{syncText}</span>
              <RefreshCw
                className={`h-3.5 w-3.5 shrink-0 ${syncState === 'syncing' ? 'animate-spin' : ''}`}
                strokeWidth={1.6}
                aria-hidden="true"
              />
            </button>

            {/* Desktop Account Popover */}
            <div ref={menuRef} className="relative hidden md:block">
              <button
                type="button"
                onClick={() => setMenuOpen((prev) => !prev)}
                aria-expanded={menuOpen}
                aria-haspopup="menu"
                aria-label="Menu akun pengguna"
                className={`inline-flex min-h-10 items-center gap-2 rounded-[2px] border px-1.5 py-1 pr-2 transition-colors duration-150 ${
                  menuOpen
                    ? 'border-navy bg-strip'
                    : 'border-chart bg-surface hover:border-navy hover:bg-strip'
                }`}
              >
                <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center bg-hangar font-mono text-xs font-semibold text-signal">
                  {getInitials(user?.fullName)}
                </span>
                <ChevronDown
                  className={`h-3.5 w-3.5 shrink-0 text-navy transition-transform duration-150 ${menuOpen ? 'rotate-180' : ''}`}
                  strokeWidth={1.6}
                  aria-hidden="true"
                />
              </button>

              {menuOpen && (
                <div
                  role="menu"
                  className="shadow-popover absolute right-0 mt-2 w-64 border border-chart bg-surface"
                >
                  <div className="border-b border-chart bg-strip px-3.5 py-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate font-display text-sm font-semibold text-hangar">
                        {user?.fullName}
                      </span>
                      <StatusChip tone={user?.role === 'LEADER' ? 'navy' : 'neutral'}>
                        {user?.role === 'LEADER' ? 'Leader' : 'Member'}
                      </StatusChip>
                    </div>
                    <div className="mt-0.5 truncate font-mono text-xs text-muted">
                      @{user?.username}
                    </div>
                  </div>

                  <div className="p-1.5">
                    <Link
                      role="menuitem"
                      to="/profile"
                      className="flex min-h-10 items-center gap-2.5 px-3 font-sans text-sm font-medium text-body transition-colors duration-150 hover:bg-strip hover:text-hangar"
                    >
                      <User className="h-4 w-4 shrink-0 text-navy" strokeWidth={1.6} aria-hidden="true" />
                      <span>Profile & Password</span>
                    </Link>
                    <button
                      role="menuitem"
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        syncNow();
                      }}
                      disabled={syncState === 'syncing'}
                      className="flex min-h-10 w-full items-center gap-2.5 px-3 font-sans text-sm font-medium text-body transition-colors duration-150 hover:bg-strip hover:text-hangar disabled:opacity-50"
                    >
                      <RefreshCw
                        className={`h-4 w-4 shrink-0 text-navy ${syncState === 'syncing' ? 'animate-spin' : ''}`}
                        strokeWidth={1.6}
                        aria-hidden="true"
                      />
                      <span>Sync Now</span>
                    </button>
                  </div>

                  <div className="border-t border-chart p-1.5">
                    <button
                      role="menuitem"
                      type="button"
                      onClick={handleLogout}
                      className="flex min-h-10 w-full items-center gap-2.5 px-3 font-sans text-sm font-medium text-[#9b1c1c] transition-colors duration-150 hover:bg-[#fdecec]"
                    >
                      <LogOut className="h-4 w-4 shrink-0" strokeWidth={1.6} aria-hidden="true" />
                      <span>Logout</span>
                    </button>
                  </div>

                  <div className="flex items-center justify-between border-t border-chart bg-paper px-3.5 py-2">
                    <span className="flex items-center gap-2">
                      <img
                        src={BRAND_ASSETS.pensCompact}
                        alt="PENS"
                        width={22}
                        height={20}
                        loading="lazy"
                        className="h-5 w-auto shrink-0 object-contain"
                      />
                      <span className="font-mono text-xs text-muted">PENS</span>
                    </span>
                    <Feathers className="scale-75 text-navy/60" />
                  </div>
                </div>
              )}
            </div>

            {/* Mobile Drawer Trigger */}
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Buka menu navigasi"
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[2px] border border-chart bg-surface text-navy transition-colors duration-150 hover:border-navy hover:bg-strip md:hidden"
            >
              <Menu className="h-5 w-5" strokeWidth={1.6} aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Canvas with snappy 220ms route enter transition */}
      <main className="mx-auto w-full max-w-[1280px] flex-1 px-4 py-6 pb-[calc(6rem+env(safe-area-inset-bottom))] sm:px-6 md:py-7 md:pb-12 lg:px-8">
        <div key={location.pathname} className="page-enter">
          {children}
        </div>
      </main>

      {/* Mobile Bottom Quick Nav (solid surface, no second blur) */}
      <nav
        aria-label="Mobile Quick Navigation"
        className="fixed right-0 bottom-0 left-0 z-20 grid grid-cols-4 border-t border-chart bg-surface pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        {mobileQuickItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                `flex min-h-14 flex-col items-center justify-center gap-1 border-t-2 px-1 font-sans text-xs whitespace-nowrap transition-colors duration-150 ${
                  isActive
                    ? 'border-navy bg-strip font-semibold text-navy'
                    : 'border-transparent font-medium text-muted'
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" strokeWidth={1.6} aria-hidden="true" />
              <span>{item.mobileLabel ?? item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      {/* Mobile Light-Mode Slide-Over Sheet */}
      {drawerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Menu navigasi"
          className="fixed inset-0 z-40 flex justify-end md:hidden"
        >
          <div className="fixed inset-0 bg-hangar/40" onClick={() => setDrawerOpen(false)} aria-hidden="true" />
          {/* The panel scrolls as one, so short and landscape screens can still reach Logout */}
          <div className="shadow-popover relative z-10 flex w-[290px] max-w-[85vw] flex-col overflow-y-auto overscroll-contain border-l border-chart bg-surface text-ink">
            <div className="sticky top-0 z-10 flex h-14 shrink-0 items-center justify-between border-b border-chart bg-strip px-4">
              <div className="flex items-center gap-2">
                <img
                  src={BRAND_ASSETS.navMark}
                  alt=""
                  width={34}
                  height={24}
                  className="h-6 w-auto object-contain"
                />
                <img
                  src={BRAND_ASSETS.navWordNavy}
                  alt="ESPYRO"
                  width={73}
                  height={18}
                  className="h-[18px] w-auto object-contain"
                />
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Tutup menu"
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[2px] border border-chart bg-surface text-navy hover:border-navy hover:bg-paper"
              >
                <X className="h-5 w-5" strokeWidth={1.6} aria-hidden="true" />
              </button>
            </div>

            <div className="border-b border-chart px-4 py-3.5">
              <div className="flex items-center gap-3">
                <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center bg-hangar font-mono text-xs font-semibold text-signal">
                  {getInitials(user?.fullName)}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-display text-sm font-semibold text-hangar">{user?.fullName}</div>
                  <div className="truncate font-mono text-xs text-muted">
                    @{user?.username} · {user?.role}
                  </div>
                </div>
              </div>
            </div>

            <nav className="flex-1 divide-y divide-chart/60 p-2" aria-label="Mobile Drawer Navigation">
              {[...visibleItems, { to: '/profile', label: 'Profile & Password', icon: User }].map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.to === '/'}
                    onClick={() => setDrawerOpen(false)}
                    className={({ isActive }) =>
                      `flex min-h-11 items-center gap-3 px-3.5 font-sans text-sm whitespace-nowrap transition-colors duration-150 ${
                        isActive
                          ? 'bg-strip font-semibold text-navy'
                          : 'font-medium text-body hover:bg-paper hover:text-hangar'
                      }`
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <Icon className="h-4 w-4 shrink-0" strokeWidth={1.6} aria-hidden="true" />
                        <span className="flex-1">{item.label}</span>
                        {isActive && <Star size={10} className="text-[#886d00]" />}
                      </>
                    )}
                  </NavLink>
                );
              })}
            </nav>

            <div className="space-y-2.5 border-t border-chart bg-paper p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
              <button
                type="button"
                onClick={syncNow}
                disabled={syncState === 'syncing'}
                className="flex min-h-11 w-full items-center justify-between rounded-[2px] border border-chart bg-surface px-3.5 font-mono text-xs font-medium text-navy hover:border-navy disabled:opacity-50"
              >
                <span className="inline-flex items-center gap-2 whitespace-nowrap uppercase">
                  <span className={`h-2 w-2 shrink-0 rounded-full ${syncDot}`} aria-hidden="true" />
                  <span>{syncText}</span>
                </span>
                <RefreshCw
                  className={`h-4 w-4 text-navy ${syncState === 'syncing' ? 'animate-spin' : ''}`}
                  strokeWidth={1.6}
                  aria-hidden="true"
                />
              </button>

              <button
                type="button"
                onClick={handleLogout}
                className="flex min-h-11 w-full items-center justify-center gap-2 rounded-[3px] border border-chart bg-surface px-3 font-sans text-sm font-medium whitespace-nowrap text-[#9b1c1c] hover:border-[#9b1c1c]/50 hover:bg-[#fdecec]"
              >
                <LogOut className="h-4 w-4 shrink-0" strokeWidth={1.6} aria-hidden="true" />
                <span>Logout</span>
              </button>

              <div className="flex items-center justify-between border-t border-chart pt-3">
                <span className="flex items-center gap-2">
                  <img
                    src={BRAND_ASSETS.pensCompact}
                    alt="PENS"
                    width={22}
                    height={20}
                    loading="lazy"
                    className="h-5 w-auto shrink-0 object-contain"
                  />
                  <span className="font-mono text-xs text-muted">UAV Research, PENS</span>
                </span>
                <Feathers className="scale-75 text-navy/60" />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
