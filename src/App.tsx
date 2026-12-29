import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { MigrationModal } from './components/auth/MigrationModal';
import { AppLayout } from './components/layout/AppLayout';
import { ToastProvider } from './components/ui/Toast';
import { AuthProvider } from './contexts/AuthContext';
import { ThemeProvider } from './contexts/ThemeContext';
import { DashboardPage } from './pages/DashboardPage';
import { DeckDetailPage } from './pages/DeckDetailPage';
import { LoginPage } from './pages/LoginPage';
import { SettingsPage } from './pages/SettingsPage';
import { SharedDeckPage } from './pages/SharedDeckPage';
import { StudyPage } from './pages/StudyPage';

export function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <ThemeProvider>
          <BrowserRouter>
            <Routes>
              <Route element={<AppLayout />}>
                <Route path="/" element={<DashboardPage />} />
                <Route path="/decks/:deckId" element={<DeckDetailPage />} />
                <Route path="/share/:shareId" element={<SharedDeckPage />} />
                <Route path="/settings" element={<SettingsPage />} />
              </Route>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/study/:deckId" element={<StudyPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
            <MigrationModal />
          </BrowserRouter>
        </ThemeProvider>
      </AuthProvider>
    </ToastProvider>
  );
}

export default App;
