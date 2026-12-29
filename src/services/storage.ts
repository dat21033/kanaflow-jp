import { firebaseDb } from '../lib/firebase';
import type { StorageMode, SyncStatus } from '../types';
import { FirestoreStorageService } from './firestore.service';
import {
  DEFAULT_USER_SETTINGS,
  DEFAULT_USER_STATS,
  LocalStorageService,
} from './localStorage.service';
import type { IStorageService } from './storage.interface';

export type StorageSyncListener = (status: SyncStatus) => void;

export const localStorageService = new LocalStorageService();

let activeBackend: IStorageService = localStorageService;
let activeFirestoreService: FirestoreStorageService | null = null;
let activeMode: StorageMode = 'local';

const syncListeners = new Set<StorageSyncListener>();

function emitSyncStatus(status: SyncStatus): void {
  syncListeners.forEach((listener) => {
    listener(status);
  });
}

export function subscribeStorageSync(
  listener: StorageSyncListener,
): () => void {
  syncListeners.add(listener);
  return () => {
    syncListeners.delete(listener);
  };
}

export function getActiveStorageMode(): StorageMode {
  return activeMode;
}

export function getActiveFirestoreService(): FirestoreStorageService | null {
  return activeFirestoreService;
}

export function useLocalStorageBackend(): void {
  activeBackend = localStorageService;
  activeFirestoreService = null;
  activeMode = 'local';
  emitSyncStatus('local');
}

export function useFirestoreBackend(uid: string): FirestoreStorageService | null {
  if (!firebaseDb || !uid) {
    useLocalStorageBackend();
    return null;
  }

  if (
    activeFirestoreService &&
    activeFirestoreService.getUserId() === uid &&
    activeMode === 'cloud'
  ) {
    return activeFirestoreService;
  }

  const service = new FirestoreStorageService(firebaseDb, uid, emitSyncStatus);
  activeBackend = service;
  activeFirestoreService = service;
  activeMode = 'cloud';
  emitSyncStatus(
    typeof navigator !== 'undefined' && navigator.onLine === false
      ? 'offline'
      : 'synced',
  );
  return service;
}

/**
 * Điểm truy cập duy nhất cho tầng lưu trữ trong toàn bộ UI (Facade).
 * Tự động chuyển mạch mượt mà giữa LocalStorageService (Chế độ Khách)
 * và FirestoreStorageService (Khi đã đăng nhập Google) mà không làm vỡ
 * kiến trúc Đảo ngược phụ thuộc.
 */
export const storageService: IStorageService = {
  getDecks: () => activeBackend.getDecks(),
  getDeckById: (deckId) => activeBackend.getDeckById(deckId),
  createDeck: (input) => activeBackend.createDeck(input),
  updateDeck: (deckId, updates) => activeBackend.updateDeck(deckId, updates),
  deleteDeck: (deckId) => activeBackend.deleteDeck(deckId),

  getCardsByDeck: (deckId) => activeBackend.getCardsByDeck(deckId),
  getCardById: (deckId, cardId) => activeBackend.getCardById(deckId, cardId),
  createCard: (deckId, input) => activeBackend.createCard(deckId, input),
  createCards: (deckId, inputs) => activeBackend.createCards(deckId, inputs),
  updateCard: (deckId, cardId, updates) =>
    activeBackend.updateCard(deckId, cardId, updates),
  updateCards: (deckId, items) => activeBackend.updateCards(deckId, items),
  updateCardsBatch: (deckId, items) =>
    activeBackend.updateCardsBatch(deckId, items),
  deleteCard: (deckId, cardId) => activeBackend.deleteCard(deckId, cardId),

  getAllDueCards: (now) => activeBackend.getAllDueCards(now),
  getDeckSummaries: (now) => activeBackend.getDeckSummaries(now),

  getSettings: () => activeBackend.getSettings(),
  updateSettings: (updates) => activeBackend.updateSettings(updates),

  getStats: () => activeBackend.getStats(),
  updateStats: (updates) => activeBackend.updateStats(updates),
};

export { DEFAULT_USER_SETTINGS, DEFAULT_USER_STATS };
