import { lazy, Suspense, type ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router';
import { AppShell } from './components/layout/AppShell';
import { AstryxProvider } from './components/layout/AstryxProvider';
import { Skeleton } from './components/ui/Feedback';
import { AuthProvider, useAuth } from './features/auth/AuthContext';
import { LoginPage } from './features/auth/LoginPage';
import { RegisterPage } from './features/auth/RegisterPage';
import { DashboardPage } from './features/dashboard/DashboardPage';

const BatteriesPage = lazy(() => import('./features/batteries/BatteriesPage').then((m) => ({ default: m.BatteriesPage })));
const BatteryDetailPage = lazy(() => import('./features/batteries/BatteryDetailPage').then((m) => ({ default: m.BatteryDetailPage })));
const CrewPage = lazy(() => import('./features/crew/CrewPage').then((m) => ({ default: m.CrewPage })));
const ProfilePage = lazy(() => import('./features/crew/ProfilePage').then((m) => ({ default: m.ProfilePage })));
const FlightsPage = lazy(() => import('./features/flights/FlightsPage').then((m) => ({ default: m.FlightsPage })));
const PreFlightPage = lazy(() => import('./features/flights/PreFlightPage').then((m) => ({ default: m.PreFlightPage })));
const FlightDetailPage = lazy(() => import('./features/flights/FlightDetailPage').then((m) => ({ default: m.FlightDetailPage })));
const KnowledgePage = lazy(() => import('./features/knowledge/KnowledgePage').then((m) => ({ default: m.KnowledgePage })));
const NoteEditorPage = lazy(() => import('./features/knowledge/NoteEditorPage').then((m) => ({ default: m.NoteEditorPage })));
const SettingsPage = lazy(() => import('./features/settings/SettingsPage').then((m) => ({ default: m.SettingsPage })));

function RouteFallback() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-10 w-64" />
      <Skeleton className="h-48 w-full border border-chart" />
    </div>
  );
}

function ProtectedRoute({ children, leaderOnly = false }: { children: ReactNode; leaderOnly?: boolean }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-paper p-6">
        <div className="w-full max-w-sm space-y-3 border border-chart bg-surface p-6">
          <Skeleton className="h-6 w-32" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-11 w-full" />
        </div>
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  if (leaderOnly && user.role !== 'LEADER') return <Navigate to="/" replace />;
  return (
    <AppShell>
      <Suspense fallback={<RouteFallback />}>{children}</Suspense>
    </AppShell>
  );
}

function PublicOnlyRoute({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (user) return <Navigate to="/" replace />;
  return <>{children}</>;
}

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <AstryxProvider>
        <Routes>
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
        </AstryxProvider>
    </BrowserRouter>
    </AuthProvider>
  );
}
