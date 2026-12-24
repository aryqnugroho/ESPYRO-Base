import { lazy, Suspense, useEffect, useRef, useState, type ComponentType, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { BrowserRouter, Navigate, Route, Routes, useLocation, useNavigationType } from 'react-router';
import { AppShell } from './components/layout/AppShell';
import { AstryxProvider } from './components/layout/AstryxProvider';
import { Skeleton } from './components/ui/Feedback';
import { PageSkeleton } from './components/ui/Skeletons';
import { BRAND_ASSETS } from './config/brandAssets';
import { AuthProvider, useAuth } from './features/auth/AuthContext';
import { LoginPage } from './features/auth/LoginPage';
import { RegisterPage } from './features/auth/RegisterPage';
import { DashboardPage } from './features/dashboard/DashboardPage';

const pageLoaders: (() => Promise<unknown>)[] = [];
function lazyPage<K extends string>(load: () => Promise<Record<K, ComponentType>>, name: K) {
  pageLoaders.push(load);
  return lazy(() => load().then((m) => ({ default: m[name] })));
}

const BatteriesPage = lazyPage(() => import('./features/batteries/BatteriesPage'), 'BatteriesPage');
const BatteryDetailPage = lazyPage(() => import('./features/batteries/BatteryDetailPage'), 'BatteryDetailPage');
const CrewPage = lazyPage(() => import('./features/crew/CrewPage'), 'CrewPage');
const ProfilePage = lazyPage(() => import('./features/crew/ProfilePage'), 'ProfilePage');
const FlightsPage = lazyPage(() => import('./features/flights/FlightsPage'), 'FlightsPage');
const PreFlightPage = lazyPage(() => import('./features/flights/PreFlightPage'), 'PreFlightPage');
const FlightDetailPage = lazyPage(() => import('./features/flights/FlightDetailPage'), 'FlightDetailPage');
const KnowledgePage = lazyPage(() => import('./features/knowledge/KnowledgePage'), 'KnowledgePage');
const NoteEditorPage = lazyPage(() => import('./features/knowledge/NoteEditorPage'), 'NoteEditorPage');
const SettingsPage = lazyPage(() => import('./features/settings/SettingsPage'), 'SettingsPage');

// Same frame as AppShell, so a reload fills in instead of swapping layouts
function ShellSkeleton() {
  return (
    <div className="chart-ground min-h-screen">
      <div className="border-b border-chart bg-surface shadow-rest">
        <div className="mx-auto flex h-14 max-w-[1280px] items-center justify-between px-4 sm:px-6 md:h-16 lg:px-8">
          <img src={BRAND_ASSETS.navMark} alt="" width={46} height={32} className="h-7 w-auto md:h-8" />
          <Skeleton className="h-9 w-24" />
        </div>
      </div>
      <div className="mx-auto max-w-[1280px] px-4 py-6 sm:px-6 md:py-7 lg:px-8">
        <PageSkeleton />
      </div>
    </div>
  );
}

function ProtectedRoute({ children, leaderOnly = false }: { children: ReactNode; leaderOnly?: boolean }) {
  const { user, loading } = useAuth();
  const { pathname } = useLocation();
  if (loading) return <ShellSkeleton />;
  if (!user) return <Navigate to="/login" replace />;
  if (leaderOnly && user.role !== 'LEADER') return <Navigate to="/" replace />;
  return (
    <AppShell>
      {/* page-enter sits inside, so it plays on the page itself and not on its skeleton */}
      <Suspense key={pathname} fallback={<PageSkeleton />}>
        <div className="page-enter">{children}</div>
      </Suspense>
    </AppShell>
  );
}

function PublicOnlyRoute({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (user) return <Navigate to="/" replace />;
  return <>{children}</>;
}

// AppRoutes restores scroll itself; the browser would move the old screen before it is captured
window.history.scrollRestoration = 'manual';

/**
 * Holds the old screen until the browser has captured it, then swaps, so every navigation crossfades.
 * React Router only does this for data routers. Browsers without view transitions swap at once.
 */
function AppRoutes() {
  const { user } = useAuth();
  const location = useLocation();
  const navigationType = useNavigationType();
  const [shown, setShown] = useState(location);
  const scrollPositions = useRef(new Map<string, number>());
  const view = location.pathname === shown.pathname ? location : shown;

  useEffect(() => {
    if (location === shown) return;
    if (location.pathname === shown.pathname) {
      setShown(location);
      return;
    }
    scrollPositions.current.set(shown.key, window.scrollY);
    const swap = () => {
      // Top first: a page such as Quick Log may scroll itself while it mounts
      if (navigationType !== 'POP') window.scrollTo(0, 0);
      flushSync(() => setShown(location));
      if (navigationType === 'POP') window.scrollTo(0, scrollPositions.current.get(location.key) ?? 0);
    };
    if (!document.startViewTransition || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      // flushSync is not allowed inside an effect
      queueMicrotask(swap);
      return;
    }
    // Rejects when a second tap skips this transition; the swap itself still runs
    document.startViewTransition(swap).ready.catch(() => undefined);
  }, [location, shown, navigationType]);

  // Fetch the other pages once the first one has settled, so later taps open the page and not a skeleton
  const signedIn = Boolean(user);
  useEffect(() => {
    if (!signedIn) return;
    const timer = setTimeout(() => pageLoaders.forEach((load) => void load().catch(() => undefined)), 1000);
    return () => clearTimeout(timer);
  }, [signedIn]);

  return (
    <Routes location={view}>
      <Route
        path="/login"
        element={
          <PublicOnlyRoute>
            <LoginPage />
          </PublicOnlyRoute>
        }
      />
      <Route path="/register" element={<RegisterPage />} />

      <Route path="/" element={<ProtectedRoute><DashboardPage /></ProtectedRoute>} />
      <Route path="/flights" element={<ProtectedRoute><FlightsPage /></ProtectedRoute>} />
      <Route path="/flights/preflight" element={<ProtectedRoute><PreFlightPage /></ProtectedRoute>} />
      <Route path="/flights/:id" element={<ProtectedRoute><FlightDetailPage /></ProtectedRoute>} />
      <Route path="/batteries" element={<ProtectedRoute><BatteriesPage /></ProtectedRoute>} />
      <Route path="/batteries/:id" element={<ProtectedRoute><BatteryDetailPage /></ProtectedRoute>} />
      <Route path="/batteries/:id/quick-log" element={<ProtectedRoute><BatteryDetailPage /></ProtectedRoute>} />
      <Route path="/knowledge" element={<ProtectedRoute><KnowledgePage /></ProtectedRoute>} />
      <Route path="/knowledge/notes/new" element={<ProtectedRoute><NoteEditorPage /></ProtectedRoute>} />
      <Route path="/knowledge/notes/:id" element={<ProtectedRoute><NoteEditorPage /></ProtectedRoute>} />
      <Route path="/crew" element={<ProtectedRoute><CrewPage /></ProtectedRoute>} />
      <Route path="/profile" element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />
      <Route path="/settings" element={<ProtectedRoute leaderOnly><SettingsPage /></ProtectedRoute>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <AstryxProvider>
          <AppRoutes />
        </AstryxProvider>
      </BrowserRouter>
    </AuthProvider>
  );
}
