import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut as firebaseSignOut,
  type User as FirebaseUser,
} from 'firebase/auth';
import { useToast } from '../components/ui/Toast';
import {
  firebaseAuth,
  googleProvider,
  isFirebaseConfigured,
} from '../lib/firebase';
import {
  getActiveFirestoreService,
  localStorageService,
  subscribeStorageSync,
  useFirestoreBackend,
  useLocalStorageBackend,
} from '../services/storage';
import type { AuthUser, StorageMode, SyncStatus } from '../types';
import {
  getLocalMigrationSummary,
  getMigrationStatus,
  migrateLocalToCloud,
  setMigrationStatus,
  type LocalMigrationSummary,
} from '../utils/migration';

export interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  isFirebaseConfigured: boolean;
  storageMode: StorageMode;
  storageVersion: number;
  isOnline: boolean;
  syncStatus: SyncStatus;
  authError: string | null;
  pendingMigration: LocalMigrationSummary | null;
  localDataSummary: LocalMigrationSummary | null;
  isMigrating: boolean;
  isSigningIn: boolean;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  confirmMigration: () => Promise<void>;
  dismissMigration: () => void;
  triggerManualMigration: () => Promise<void>;
  clearAuthError: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function toAuthUser(fbUser: FirebaseUser): AuthUser {
  return {
    uid: fbUser.uid,
    displayName: fbUser.displayName,
    email: fbUser.email,
    photoURL: fbUser.photoURL,
  };
}

function getFirebaseErrorCode(error: unknown): string {
  if (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    typeof (error as { code: unknown }).code === 'string'
  ) {
    return (error as { code: string }).code;
  }
  return '';
}

function mapFirebaseAuthError(error: unknown): string {
  const code = getFirebaseErrorCode(error);
  switch (code) {
    case 'auth/popup-closed-by-user':
      return 'Bạn đã đóng cửa sổ đăng nhập Google trước khi hoàn tất.';
    case 'auth/cancelled-popup-request':
      return 'Yêu cầu đăng nhập trước đó đã bị hủy. Vui lòng thử lại.';
    case 'auth/popup-blocked':
      return 'Trình duyệt đã chặn cửa sổ bật lên (popup). Hãy cho phép popup cho trang này rồi thử lại.';
    case 'auth/network-request-failed':
      return 'Không có kết nối mạng. Vui lòng kiểm tra Internet và thử lại.';
    case 'auth/unauthorized-domain':
      return 'Tên miền hiện tại chưa được cấp phép trên Firebase Console (Authentication → Settings → Authorized domains).';
    case 'auth/operation-not-allowed':
      return 'Đăng nhập Google chưa được bật trên Firebase Console.';
    case 'auth/user-disabled':
      return 'Tài khoản này đã bị vô hiệu hóa.';
    default:
      return 'Không thể đăng nhập bằng Google. Vui lòng kiểm tra cấu hình Firebase và thử lại.';
  }
}

function readInitialOnline(): boolean {
  if (typeof navigator === 'undefined') return true;
  return navigator.onLine !== false;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const { showToast } = useToast();

  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState<boolean>(isFirebaseConfigured);
  const [storageMode, setStorageMode] = useState<StorageMode>('local');
  const [storageVersion, setStorageVersion] = useState<number>(0);
  const [isOnline, setIsOnline] = useState<boolean>(readInitialOnline);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('local');
  const [authError, setAuthError] = useState<string | null>(null);
  const [pendingMigration, setPendingMigration] =
    useState<LocalMigrationSummary | null>(null);
  const [localDataSummary, setLocalDataSummary] =
    useState<LocalMigrationSummary | null>(null);
  const [isMigrating, setIsMigrating] = useState<boolean>(false);
  const [isSigningIn, setIsSigningIn] = useState<boolean>(false);

  // Theo dõi trạng thái mạng online / offline
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      setSyncStatus((prev) =>
        storageMode === 'cloud' && prev === 'offline' ? 'synced' : prev,
      );
    };

    const handleOffline = () => {
      setIsOnline(false);
      if (storageMode === 'cloud') {
        setSyncStatus('offline');
      }
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [storageMode]);

  // Theo dõi trạng thái đồng bộ từ tầng storage facade
  useEffect(() => {
    return subscribeStorageSync((nextStatus) => {
      setSyncStatus(nextStatus);
    });
  }, []);

  // Lắng nghe phiên đăng nhập Firebase Auth
  useEffect(() => {
    if (!isFirebaseConfigured || !firebaseAuth) {
      useLocalStorageBackend();
      setUser(null);
      setStorageMode('local');
      setSyncStatus('local');
      setLoading(false);
      return;
    }

    let cancelled = false;

    const unsubscribe = onAuthStateChanged(firebaseAuth, (fbUser) => {
      if (cancelled) return;

      if (fbUser) {
        const mappedUser = toAuthUser(fbUser);
        const cloudService = useFirestoreBackend(mappedUser.uid);

        setUser(mappedUser);
        setAuthError(null);

        if (cloudService) {
          setStorageMode('cloud');
          setSyncStatus(readInitialOnline() ? 'synced' : 'offline');
        } else {
          setStorageMode('local');
          setSyncStatus('local');
        }

        setStorageVersion((prev) => prev + 1);
        setLoading(false);

        // Kiểm tra dữ liệu cục bộ trên thiết bị để đề xuất gộp lên Cloud
        void getLocalMigrationSummary(localStorageService)
          .then((summary) => {
            if (cancelled) return;
            setLocalDataSummary(summary);
            const migrationStatus = getMigrationStatus(mappedUser.uid);
            if (summary.deckCount >= 1 && migrationStatus === null) {
              setPendingMigration(summary);
            } else {
              setPendingMigration(null);
            }
          })
          .catch(() => {
            if (!cancelled) {
              setPendingMigration(null);
            }
          });
      } else {
        useLocalStorageBackend();
        setUser(null);
        setStorageMode('local');
        setSyncStatus('local');
        setPendingMigration(null);
        setStorageVersion((prev) => prev + 1);
        setLoading(false);
      }
    });

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, []);

  const clearAuthError = useCallback(() => {
    setAuthError(null);
  }, []);

  const signInWithGoogle = useCallback(async () => {
    if (!isFirebaseConfigured || !firebaseAuth || !googleProvider) {
      const msg =
        'Chưa cấu hình Firebase (.env.local). Vui lòng thiết lập biến môi trường để bật đăng nhập Google.';
      setAuthError(msg);
      showToast(msg, 'warning');
      return;
    }

    setAuthError(null);
    setIsSigningIn(true);
    try {
      await signInWithPopup(firebaseAuth, googleProvider);
      showToast('Đăng nhập Google thành công!', 'success');
    } catch (error) {
      const friendlyMessage = mapFirebaseAuthError(error);
      setAuthError(friendlyMessage);
      showToast(friendlyMessage, 'error');
    } finally {
      setIsSigningIn(false);
    }
  }, [showToast]);

  const signOut = useCallback(async () => {
    setAuthError(null);
    setPendingMigration(null);

    try {
      if (firebaseAuth) {
        await firebaseSignOut(firebaseAuth);
      }
    } catch {
      // Vẫn chuyển an toàn về Chế độ Khách ngay cả khi mất mạng lúc đăng xuất
    } finally {
      useLocalStorageBackend();
      setUser(null);
      setStorageMode('local');
      setSyncStatus('local');
      setStorageVersion((prev) => prev + 1);
      showToast('Đã đăng xuất và chuyển về Chế độ Khách (lưu cục bộ).', 'info');
    }
  }, [showToast]);

  const runMigration = useCallback(async () => {
    const cloudService = getActiveFirestoreService();
    if (!user || !cloudService) {
      showToast('Bạn cần đăng nhập Google để đồng bộ lên Cloud.', 'warning');
      return;
    }

    setIsMigrating(true);
    setSyncStatus('syncing');
    try {
      const result = await migrateLocalToCloud(
        localStorageService,
        cloudService,
      );
      setMigrationStatus(user.uid, 'merged');
      setPendingMigration(null);
      setStorageVersion((prev) => prev + 1);
      setSyncStatus(readInitialOnline() ? 'synced' : 'offline');

      if (result.createdDecksCount > 0 || result.addedCardsCount > 0) {
        showToast(
          `Đã đồng bộ ${result.createdDecksCount} bộ từ mới và ${result.addedCardsCount} thẻ lên Cloud!`,
          'success',
        );
      } else {
        showToast(
          'Dữ liệu trên Cloud đã đầy đủ, đã gộp tiến độ Streak mới nhất!',
          'success',
        );
      }
    } catch {
      setSyncStatus(readInitialOnline() ? 'error' : 'offline');
      showToast(
        'Không thể gộp dữ liệu lên Cloud. Vui lòng kiểm tra kết nối và thử lại.',
        'error',
      );
    } finally {
      setIsMigrating(false);
    }
  }, [showToast, user]);

  const confirmMigration = useCallback(async () => {
    await runMigration();
  }, [runMigration]);

  const dismissMigration = useCallback(() => {
    if (user) {
      setMigrationStatus(user.uid, 'dismissed');
    }
    setPendingMigration(null);
    showToast('Đã bỏ qua gộp dữ liệu cục bộ. Đang dùng dữ liệu Cloud.', 'info');
  }, [showToast, user]);

  const triggerManualMigration = useCallback(async () => {
    await runMigration();
  }, [runMigration]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      loading,
      isFirebaseConfigured,
      storageMode,
      storageVersion,
      isOnline,
      syncStatus,
      authError,
      pendingMigration,
      localDataSummary,
      isMigrating,
      isSigningIn,
      signInWithGoogle,
      signOut,
      confirmMigration,
      dismissMigration,
      triggerManualMigration,
      clearAuthError,
    }),
    [
      authError,
      clearAuthError,
      confirmMigration,
      dismissMigration,
      isMigrating,
      isOnline,
      isSigningIn,
      loading,
      localDataSummary,
      pendingMigration,
      signInWithGoogle,
      signOut,
      storageMode,
      storageVersion,
      syncStatus,
      triggerManualMigration,
      user,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth phải được sử dụng bên trong AuthProvider');
  }
  return context;
}
