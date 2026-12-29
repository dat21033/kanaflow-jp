import { lazy, Suspense } from 'react';
import { Loader2 } from 'lucide-react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { MigrationModal } from './components/auth/MigrationModal';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { AppLayout } from './components/layout/AppLayout';
import { PWAUpdatePrompt } from './components/pwa/PWAUpdatePrompt';
import { ToastProvider } from './components/ui/Toast';
import { AuthProvider } from './contexts/AuthContext';
import { ThemeProvider } from './contexts/ThemeContext';
import { DashboardPage } from './pages/DashboardPage';

const DeckDetailPage = lazy(() =>
  import('./pages/DeckDetailPage').then((module) => ({
    default: module.DeckDetailPage,
  })),
);

const LoginPage = lazy(() =>
  import('./pages/LoginPage').then((module) => ({
    default: module.LoginPage,
  })),
);

const SettingsPage = lazy(() =>
  import('./pages/SettingsPage').then((module) => ({
    default: module.SettingsPage,
  })),
);

const SharedDeckPage = lazy(() =>
  import('./pages/SharedDeckPage').then((module) => ({
    default: module.SharedDeckPage,
  })),
);

const StudyPage = lazy(() =>
  import('./pages/StudyPage').then((module) => ({
    default: module.StudyPage,
  })),
);

function RouteLoadingFallback() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-[50vh] flex-col items-center justify-center gap-3 px-4 py-12 text-slate-500 dark:text-slate-400"
    >
      <Loader2
        className="h-7 w-7 animate-spin text-[#4F46E5] dark:text-indigo-400"
        aria-hidden="true"
      />
      <span className="text-sm font-semibold">Đang tải trang...</span>
    </div>
  );
}

export function App() {
  return (
    <ErrorBoundary>
      <ToastProvider>
        <AuthProvider>
          <ThemeProvider>
            <BrowserRouter>
              <Routes>
                <Route element={<AppLayout />}>
                  <Route path="/" element={<DashboardPage />} />
                  <Route
                    path="/decks/:deckId"
                    element={
                      <Suspense fallback={<RouteLoadingFallback />}>
                        <DeckDetailPage />
                      </Suspense>
                    }
                  />
                  <Route
                    path="/share/:shareId"
                    element={
                      <Suspense fallback={<RouteLoadingFallback />}>
                        <SharedDeckPage />
                      </Suspense>
                    }
                  />
                  <Route
                    path="/settings"
                    element={
                      <Suspense fallback={<RouteLoadingFallback />}>
                        <SettingsPage />
                      </Suspense>
                    }
                  />
                </Route>
                <Route
                  path="/login"
                  element={
                    <Suspense fallback={<RouteLoadingFallback />}>
                      <LoginPage />
                    </Suspense>
                  }
                />
                <Route
                  path="/study/:deckId"
                  element={
                    <Suspense fallback={<RouteLoadingFallback />}>
                      <StudyPage />
                    </Suspense>
                  }
                />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
              <MigrationModal />
              <PWAUpdatePrompt />
            </BrowserRouter>
          </ThemeProvider>
        </AuthProvider>
      </ToastProvider>
    </ErrorBoundary>
  );
}

export default App;
