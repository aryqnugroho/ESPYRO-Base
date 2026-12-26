import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router';
import { enumLabel } from '@espyro/shared';
import {
  BatteryCharging,
  BookOpen,
  ChevronDown,
  LayoutDashboard,
  LogOut,
  Menu,
  NotebookPen,
  PlaneTakeoff,
  Plus,
  RefreshCw,
  ScanLine,
  Settings,
  User,
  Users,
  X,
} from 'lucide-react';
import { BRAND_ASSETS } from '../../config/brandAssets';
import { useAuth } from '../../features/auth/AuthContext';
import { useSyncStatus } from '../../offline/useSyncStatus';
import { Star } from '../ui/AviationMotifs';
import { GROUND_STOPS, GroundShiftContext, groundStopForPath, groundStyle } from '../ui/chartGround';
import { StatusStrip } from '../ui/StatusStrip';
import { useSlidingMark } from '../ui/useSlidingMark';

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

// Shortcuts behind the yellow plus on phones. Every one is an existing page.
const QUICK_ACTIONS = [
  { to: '/flights/preflight', label: 'Start Pre-Flight', hint: 'Pilih wahana, baterai, lalu checklist', icon: PlaneTakeoff, tone: 'bg-signal text-ink' },
  { to: '/batteries?scan=1', label: 'Scan QR Baterai', hint: 'Buka quick log dari stiker pack', icon: ScanLine, tone: 'bg-hangar text-surface' },
  { to: '/knowledge/notes/new', label: 'New Note', hint: 'Tulis hasil riset atau uji', icon: NotebookPen, tone: 'bg-haze text-ink' },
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
  const [menuOpen, setMenuOpen] = useState(false);
  const [tabState, setTabState] = useState({ pathname: location.pathname, index: 0 });
  const menuRef = useRef<HTMLDivElement | null>(null);
  const drawerRef = useRef<HTMLDialogElement>(null);
  const quickRef = useRef<HTMLDialogElement>(null);
  const navRef = useSlidingMark<HTMLElement>(location.pathname, 'a', '[data-nav-mark]');
  const mobileNavRef = useSlidingMark<HTMLElement>(location.pathname, 'a', '[data-mobile-mark]', { arc: 9 });
  const { state: syncState, pendingCount, syncNow } = useSyncStatus();

  const tabShift = tabState.pathname === location.pathname ? tabState.index : 0;
  const setTabIndex = useCallback(
    (index: number) =>
      setTabState((prev) =>
        prev.pathname === location.pathname && prev.index === index
          ? prev
          : { pathname: location.pathname, index },
      ),
    [location.pathname],
  );
  const stopIndex = (groundStopForPath(location.pathname) + tabShift) % GROUND_STOPS.length;

  const visibleItems = NAV_ITEMS.filter((item) => !item.leaderOnly || user?.role === 'LEADER');
  const mobileQuickItems = visibleItems.filter((item) => item.mobileQuick);

  useEffect(() => {
    setMenuOpen(false);
    drawerRef.current?.close();
    quickRef.current?.close();
  }, [location.pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    function onPointerDown(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') setMenuOpen(false);
    }
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [menuOpen]);

  async function handleLogout() {
    setMenuOpen(false);
    drawerRef.current?.close();
    await logout();
    navigate('/login');
  }

  const syncDot = syncState === 'offline' ? 'bg-warn' : syncState === 'syncing' ? 'bg-navy' : 'bg-ready';
  const syncText =
    syncState === 'syncing'
      ? 'Syncing...'
      : syncState === 'offline'
        ? 'Offline'
        : pendingCount > 0
          ? `${pendingCount} Pending`
          : 'Online';

  const quickLink = (item: NavItem) => {
    const Icon = item.icon;
    return (
      <NavLink
        key={item.to}
        to={item.to}
        end={item.to === '/'}
        className={({ isActive }) =>
          `flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-panel text-xs whitespace-nowrap transition-[color,transform] duration-200 focus-visible:-outline-offset-2 focus-visible:outline-signal active:scale-95 ${
            isActive ? 'font-semibold text-signal' : 'font-medium text-haze'
          }`
        }
      >
        {({ isActive }) => (
          <>
            <span className={`relative grid h-7 w-12 place-items-center transition-colors duration-100 ${isActive ? 'text-ink delay-150' : ''}`}>
              {isActive && (
                <span data-mobile-mark aria-hidden="true" className="absolute inset-0 rounded-full bg-signal" />
              )}
              <Icon className="relative h-[18px] w-[18px]" strokeWidth={isActive ? 2 : 1.7} aria-hidden="true" />
            </span>
            <span>{item.mobileLabel ?? item.label}</span>
          </>
        )}
      </NavLink>
    );
  };

  const avatar = (
    <span
      aria-hidden="true"
      className="grid size-9 shrink-0 place-items-center rounded-full bg-hangar font-display text-[13px] font-semibold text-signal"
    >
      {getInitials(user?.fullName)}
    </span>
  );

  return (
    <div
      className="chart-ground flex min-h-screen flex-col text-ink"
      // Height of the visible StatusStrip (min-h-11), read by page toolbars that stick below the navbar.
      style={{
        '--strip-h': syncState === 'online' && pendingCount === 0 ? '0rem' : '2.75rem',
        ...groundStyle(stopIndex),
      } as CSSProperties}
    >
      {/* Solid on purpose: a translucent, blurred bar smears whatever scrolls under it. One sticky block, so the offline strip pushes the navbar down instead of covering it */}
      <header className="sticky top-0 z-30 rounded-b-panel bg-surface shadow-rest">
        <StatusStrip state={syncState} pendingCount={pendingCount} onSync={syncNow} />
        <div className="mx-auto flex h-14 w-full max-w-[1280px] items-center justify-between gap-3 px-4 sm:px-6 md:h-16 lg:px-8">
          <Link
            to="/"
            aria-label="ESPYRO Base Home"
            className="flex min-h-11 shrink-0 items-center gap-2.5 py-1 transition-opacity duration-150 hover:opacity-85"
          >
            <img
              src={BRAND_ASSETS.navMark}
              alt=""
              width={46}
              height={32}
              fetchPriority="high"
              className="h-7 w-auto object-contain md:h-8"
            />
            <img
              src={BRAND_ASSETS.navWordNavy}
              alt="ESPYRO"
              width={89}
              height={22}
              fetchPriority="high"
              className="h-[19px] w-auto object-contain md:hidden lg:block lg:h-[22px]"
            />
          </Link>

          <nav ref={navRef} className="hidden items-center rounded-full bg-strip md:flex" aria-label="Primary Navigation">
            {visibleItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  `relative inline-flex min-h-11 items-center rounded-full px-3 text-sm font-medium whitespace-nowrap transition-colors duration-150 lg:px-4 ${
                    // The label turns white as the sliding mark reaches it, not before
                    isActive ? 'text-surface delay-150' : 'text-hangar hover:text-navy'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    {isActive && (
                      <span data-nav-mark aria-hidden="true" className="absolute inset-0 rounded-full bg-hangar">
                        <Star size={16} className="absolute -top-1 right-2 text-signal" />
                      </span>
                    )}
                    <span className="relative">{item.label}</span>
                  </>
                )}
              </NavLink>
            ))}
          </nav>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={syncNow}
              disabled={syncState === 'syncing'}
              title={`Status sinkronisasi: ${syncText}. Klik untuk sinkronisasi ulang.`}
              aria-label={`Status ${syncText}. Klik untuk sinkronisasi sekarang.`}
              className="key inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-full px-3 text-[13px] font-medium whitespace-nowrap text-body hover:bg-strip disabled:opacity-60"
            >
              <span className={`h-2 w-2 shrink-0 rounded-full ${syncDot}`} aria-hidden="true" />
              <span className="hidden sm:inline md:hidden lg:inline">{syncText}</span>
              <RefreshCw
                className={`h-4 w-4 shrink-0 ${syncState === 'syncing' ? 'animate-spin' : ''}`}
                strokeWidth={1.7}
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
                className={`key inline-flex min-h-11 items-center gap-1.5 rounded-full pr-2.5 pl-1 ${menuOpen ? 'bg-strip' : 'hover:bg-strip'}`}
              >
                {avatar}
                <ChevronDown
                  className={`h-4 w-4 shrink-0 text-hangar transition-transform duration-150 ${menuOpen ? 'rotate-180' : ''}`}
                  strokeWidth={1.7}
                  aria-hidden="true"
                />
              </button>

              {menuOpen && (
                <div
                  role="menu"
                  className="menu-enter absolute right-0 mt-2 w-72 rounded-panel bg-surface p-2 shadow-overlay"
                >
                  <div className="px-3 pt-2 pb-3">
                    <div className="font-display text-base leading-snug font-semibold break-words text-hangar">{user?.fullName}</div>
                    <div className="mt-0.5 text-sm text-body">
                      {user && enumLabel(user.role)}
                      {user?.divisionName && `, ${user.divisionName}`}
                    </div>
                    <div className="truncate font-mono text-xs leading-5 text-muted">@{user?.username}</div>
                  </div>

                  <Link
                    role="menuitem"
                    to="/profile"
                    className="flex min-h-11 items-center gap-3 rounded-field px-3 text-sm font-medium text-ink transition-colors duration-150 hover:bg-strip"
                  >
                    <User className="h-[18px] w-[18px] shrink-0 text-navy" strokeWidth={1.7} aria-hidden="true" />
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
                    className="flex min-h-11 w-full items-center gap-3 rounded-field px-3 text-sm font-medium text-ink transition-colors duration-150 hover:bg-strip disabled:opacity-50"
                  >
                    <RefreshCw
                      className={`h-[18px] w-[18px] shrink-0 text-navy ${syncState === 'syncing' ? 'animate-spin' : ''}`}
                      strokeWidth={1.7}
                      aria-hidden="true"
                    />
                    <span>Sync Now</span>
                  </button>
                  <button
                    role="menuitem"
                    type="button"
                    onClick={handleLogout}
                    className="flex min-h-11 w-full items-center gap-3 rounded-field px-3 text-sm font-medium text-danger transition-colors duration-150 hover:bg-danger/8"
                  >
                    <LogOut className="h-[18px] w-[18px] shrink-0" strokeWidth={1.7} aria-hidden="true" />
                    <span>Logout</span>
                  </button>

                  <div className="mt-1 flex items-center gap-2 border-t border-chart/60 px-3 pt-3 pb-1.5 text-xs text-muted">
                    <img
                      src={BRAND_ASSETS.pensCompact}
                      alt=""
                      width={22}
                      height={20}
                      loading="lazy"
                      className="h-5 w-auto shrink-0 object-contain"
                    />
                    UAV Research, PENS
                  </div>
                </div>
              )}
            </div>

            {/* Mobile Drawer Trigger */}
            <button
              type="button"
              onClick={() => drawerRef.current?.showModal()}
              aria-label="Buka menu navigasi"
              className="key grid size-11 shrink-0 place-items-center rounded-full bg-strip text-hangar md:hidden"
            >
              <Menu className="h-5 w-5" strokeWidth={1.7} aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      {/* Bottom padding on phones: floating bar (4rem), its gap and some air */}
      <main className="mx-auto w-full max-w-[1280px] flex-1 px-4 py-6 pb-[calc(7rem+env(safe-area-inset-bottom))] sm:px-6 md:py-8 md:pb-14 lg:px-8">
        <GroundShiftContext.Provider value={setTabIndex}>{children}</GroundShiftContext.Provider>
      </main>

      <nav
        ref={mobileNavRef}
        aria-label="Mobile Quick Navigation"
        className="fixed inset-x-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-20 mx-auto grid h-16 max-w-md grid-cols-5 items-center rounded-tile bg-hangar px-1.5 shadow-overlay md:hidden"
      >
        {mobileQuickItems.slice(0, 2).map(quickLink)}
        <button
          type="button"
          onClick={() => quickRef.current?.showModal()}
          aria-label="Buka pintasan"
          aria-haspopup="dialog"
          className="key plus-key relative z-10 grid size-[52px] place-items-center justify-self-center rounded-full bg-signal text-ink focus-visible:outline-surface"
        >
          <Plus className="h-6 w-6" strokeWidth={2} aria-hidden="true" />
        </button>
        {mobileQuickItems.slice(2).map(quickLink)}
      </nav>

      <dialog
        ref={quickRef}
        aria-labelledby="quick-actions-title"
        onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
        className="espyro-dialog quick-sheet mx-auto mt-auto mb-[calc(0.75rem+env(safe-area-inset-bottom))] w-[calc(100%-1.5rem)] max-w-md rounded-tile bg-surface p-3 text-ink shadow-overlay"
      >
        <div className="flex items-center justify-between pl-3">
          <h2 id="quick-actions-title" className="font-display text-lg font-semibold tracking-[-0.02em] text-hangar">
            Mau mulai apa?
          </h2>
          <button
            type="button"
            onClick={() => quickRef.current?.close()}
            aria-label="Tutup pintasan"
            className="key grid size-11 place-items-center rounded-full text-hangar hover:bg-strip"
          >
            <X className="h-5 w-5" strokeWidth={1.7} aria-hidden="true" />
          </button>
        </div>
        <ul className="mt-2 space-y-2">
          {QUICK_ACTIONS.map(({ to, label, hint, icon: Icon, tone }) => (
            <li key={to}>
              <Link
                to={to}
                onClick={() => quickRef.current?.close()}
                className={`key flex min-h-[72px] items-center gap-4 rounded-panel px-5 ${tone}`}
              >
                <Icon className="h-6 w-6 shrink-0" strokeWidth={1.7} aria-hidden="true" />
                <span className="min-w-0">
                  <span className="block font-semibold">{label}</span>
                  <span className="block text-[13px]">{hint}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </dialog>

      {/* Mobile side sheet. showModal() brings the focus trap, Escape and focus return.
          It scrolls as one, so short and landscape screens can still reach Logout. */}
      <dialog
        ref={drawerRef}
        aria-label="Menu navigasi"
        onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
        className="espyro-dialog espyro-drawer m-0 ml-auto h-dvh max-h-none w-[300px] max-w-[85vw] flex-col overflow-y-auto overscroll-contain rounded-l-tile bg-surface p-0 text-ink shadow-overlay open:flex"
      >
        <div className="sticky top-0 z-10 flex shrink-0 items-start gap-3 bg-surface p-4 pb-3">
          {avatar}
          <div className="min-w-0 flex-1">
            <div className="font-display text-base leading-snug font-semibold break-words text-hangar">{user?.fullName}</div>
            <div className="text-sm text-body">{user && enumLabel(user.role)}</div>
            <div className="truncate font-mono text-xs leading-5 text-muted">@{user?.username}</div>
          </div>
          <button
            type="button"
            onClick={() => drawerRef.current?.close()}
            aria-label="Tutup menu"
            className="key grid size-11 shrink-0 place-items-center rounded-full bg-strip text-hangar"
          >
            <X className="h-5 w-5" strokeWidth={1.7} aria-hidden="true" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 px-3 py-2" aria-label="Mobile Drawer Navigation">
          {[...visibleItems, { to: '/profile', label: 'Profile & Password', icon: User }].map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                onClick={() => drawerRef.current?.close()}
                className={({ isActive }) =>
                  `flex min-h-12 items-center gap-3 rounded-field px-4 text-[15px] font-medium whitespace-nowrap transition-colors duration-150 ${
                    isActive ? 'bg-hangar text-surface' : 'text-ink hover:bg-strip'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <Icon className="h-[18px] w-[18px] shrink-0" strokeWidth={1.7} aria-hidden="true" />
                    <span className="flex-1">{item.label}</span>
                    {isActive && <Star size={14} className="text-signal" />}
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>

        <div className="space-y-1 p-3 pb-[calc(1rem+env(safe-area-inset-bottom))]">
          <button
            type="button"
            onClick={syncNow}
            disabled={syncState === 'syncing'}
            className="key flex min-h-12 w-full items-center gap-3 rounded-field px-4 text-[15px] font-medium text-ink hover:bg-strip disabled:opacity-50"
          >
            <RefreshCw
              className={`h-[18px] w-[18px] ${syncState === 'syncing' ? 'animate-spin' : ''}`}
              strokeWidth={1.7}
              aria-hidden="true"
            />
            <span className="flex-1 text-left">Sync Now</span>
            <span className="inline-flex items-center gap-2 text-[13px] text-muted">
              <span className={`h-2 w-2 shrink-0 rounded-full ${syncDot}`} aria-hidden="true" />
              {syncText}
            </span>
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="key flex min-h-12 w-full items-center gap-3 rounded-field px-4 text-[15px] font-medium text-danger hover:bg-danger/8"
          >
            <LogOut className="h-[18px] w-[18px] shrink-0" strokeWidth={1.7} aria-hidden="true" />
            <span>Logout</span>
          </button>
          <div className="flex items-center gap-2 px-4 pt-3 text-xs text-muted">
            <img
              src={BRAND_ASSETS.pensCompact}
              alt=""
              width={22}
              height={20}
              loading="lazy"
              className="h-5 w-auto shrink-0 object-contain"
            />
            UAV Research, PENS
          </div>
        </div>
      </dialog>
    </div>
  );
}
