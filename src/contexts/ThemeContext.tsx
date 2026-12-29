import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { storageService } from '../services/storage';
import type { ThemeMode } from '../types';
import { useAuth } from './AuthContext';

interface ThemeContextValue {
  theme: ThemeMode;
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

function getFallbackTheme(): ThemeMode {
  if (typeof window === 'undefined') return 'light';
  if (
    window.matchMedia &&
    window.matchMedia('(prefers-color-scheme: dark)').matches
  ) {
    return 'dark';
  }
  return 'light';
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const { storageVersion } = useAuth();
  const [theme, setThemeState] = useState<ThemeMode>(getFallbackTheme);

  // Đồng bộ theme đã lưu từ storageService mỗi khi khởi chạy hoặc đổi tài khoản
  useEffect(() => {
    let cancelled = false;
    void storageService.getSettings().then((settings) => {
      if (!cancelled) {
        setThemeState(settings.theme);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [storageVersion]);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [theme]);

  const setTheme = useCallback((nextTheme: ThemeMode) => {
    setThemeState(nextTheme);
    void storageService.updateSettings({ theme: nextTheme });
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => {
      const nextTheme: ThemeMode = prev === 'dark' ? 'light' : 'dark';
      void storageService.updateSettings({ theme: nextTheme });
      return nextTheme;
    });
  }, []);

  const value = useMemo(
    () => ({ theme, setTheme, toggleTheme }),
    [theme, setTheme, toggleTheme],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme phải được sử dụng bên trong ThemeProvider');
  }
  return context;
}
