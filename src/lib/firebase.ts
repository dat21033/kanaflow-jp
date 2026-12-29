import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, type Auth } from 'firebase/auth';
import {
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  type Firestore,
} from 'firebase/firestore';

interface FirebaseEnvConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
}

function readEnvString(value: string | undefined): string {
  return typeof value === 'string' ? value.trim() : '';
}

function isPlaceholderValue(value: string): boolean {
  const normalized = value.toLowerCase();
  return (
    normalized.length === 0 ||
    normalized.startsWith('your_') ||
    normalized.startsWith('your-') ||
    normalized.startsWith('replace_') ||
    normalized.startsWith('<') ||
    /^x{3,}$/.test(normalized) ||
    normalized.startsWith('xxx_') ||
    normalized.startsWith('xxx-') ||
    normalized === 'changeme' ||
    normalized === 'placeholder'
  );
}

const firebaseConfig: FirebaseEnvConfig = {
  apiKey: readEnvString(import.meta.env.VITE_FIREBASE_API_KEY),
  authDomain: readEnvString(import.meta.env.VITE_FIREBASE_AUTH_DOMAIN),
  projectId: readEnvString(import.meta.env.VITE_FIREBASE_PROJECT_ID),
  storageBucket: readEnvString(import.meta.env.VITE_FIREBASE_STORAGE_BUCKET),
  messagingSenderId: readEnvString(
    import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  ),
  appId: readEnvString(import.meta.env.VITE_FIREBASE_APP_ID),
};

/**
 * Chỉ trả về true khi toàn bộ biến môi trường thiết yếu đã được cấu hình
 * và không phải giá trị mẫu placeholder.
 */
export function checkFirebaseConfigured(config: FirebaseEnvConfig): boolean {
  return (
    !isPlaceholderValue(config.apiKey) &&
    !isPlaceholderValue(config.authDomain) &&
    !isPlaceholderValue(config.projectId) &&
    !isPlaceholderValue(config.appId)
  );
}

export const isFirebaseConfigured: boolean =
  checkFirebaseConfigured(firebaseConfig);

let firebaseApp: FirebaseApp | null = null;
let firebaseAuth: Auth | null = null;
let firebaseDb: Firestore | null = null;
let googleProvider: GoogleAuthProvider | null = null;

if (isFirebaseConfigured) {
  firebaseApp =
    getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

  firebaseAuth = getAuth(firebaseApp);
  googleProvider = new GoogleAuthProvider();
  googleProvider.setCustomParameters({ prompt: 'select_account' });

  try {
    firebaseDb = initializeFirestore(firebaseApp, {
      localCache: persistentLocalCache({
        tabManager: persistentMultipleTabManager(),
      }),
    });
  } catch {
    // Fallback an toàn nếu Vite HMR đã khởi tạo Firestore trước đó
    // hoặc trình duyệt ở chế độ riêng tư chặn IndexedDB.
    firebaseDb = getFirestore(firebaseApp);
  }
}

export { firebaseApp, firebaseAuth, firebaseDb, googleProvider };
