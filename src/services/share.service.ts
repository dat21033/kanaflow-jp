import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  setDoc,
  where,
  type Firestore,
} from 'firebase/firestore';
import { firebaseDb, isFirebaseConfigured } from '../lib/firebase';
import type { AuthUser, Card, Deck, SharedDeck } from '../types';
import {
  generateShareId,
  isValidShareId,
  normalizeSharedDeckData,
  resolveSharedOwnerName,
  stripCardForSharing,
  validateShareableDeck,
} from '../utils/share';

const SHARED_DECKS_COLLECTION = 'sharedDecks';
const MAX_ID_GENERATION_ATTEMPTS = 4;

export type ShareServiceErrorCode =
  | 'not-configured'
  | 'offline'
  | 'permission-denied'
  | 'validation'
  | 'unavailable'
  | 'unknown';

export class ShareServiceError extends Error {
  readonly code: ShareServiceErrorCode;

  constructor(message: string, code: ShareServiceErrorCode) {
    super(message);
    this.name = 'ShareServiceError';
    this.code = code;
  }
}

function isBrowserOffline(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine === false;
}

function requireFirestoreDb(): Firestore {
  if (!isFirebaseConfigured || !firebaseDb) {
    throw new ShareServiceError(
      'Chưa cấu hình Firebase (.env.local) nên chưa thể sử dụng tính năng chia sẻ qua Cloud.',
      'not-configured',
    );
  }
  return firebaseDb;
}

function extractFirestoreErrorCode(error: unknown): string {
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

function mapFirestoreShareError(
  error: unknown,
  fallbackMessage: string,
): ShareServiceError {
  if (error instanceof ShareServiceError) {
    return error;
  }

  const code = extractFirestoreErrorCode(error);
  switch (code) {
    case 'permission-denied':
      return new ShareServiceError(
        'Không có quyền truy cập dữ liệu chia sẻ. Vui lòng kiểm tra tài khoản đăng nhập hoặc cập nhật lại firestore.rules trên Firebase Console.',
        'permission-denied',
      );
    case 'unavailable':
    case 'deadline-exceeded':
    case 'cancelled':
      return new ShareServiceError(
        'Không thể kết nối tới máy chủ Cloud. Vui lòng kiểm tra kết nối Internet và thử lại.',
        'unavailable',
      );
    case 'resource-exhausted':
      return new ShareServiceError(
        'Hệ thống Cloud tạm thời chạm giới hạn lưu lượng hoặc dung lượng tài liệu. Vui lòng thử lại sau ít phút.',
        'unavailable',
      );
    case 'unauthenticated':
      return new ShareServiceError(
        'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại bằng Google.',
        'permission-denied',
      );
    default:
      return new ShareServiceError(fallbackMessage, 'unknown');
  }
}

/**
 * Lấy thông tin công khai của một bộ từ được chia sẻ theo shareId.
 * Trả về null nếu không tồn tại hoặc shareId không hợp lệ.
 */
export async function getSharedDeckById(
  shareId: string,
): Promise<SharedDeck | null> {
  const trimmedId = shareId.trim();
  if (!isValidShareId(trimmedId)) {
    return null;
  }

  const db = requireFirestoreDb();

  if (isBrowserOffline()) {
    throw new ShareServiceError(
      'Thiết bị đang ngoại tuyến. Hãy kết nối Internet để xem bộ từ được chia sẻ.',
      'offline',
    );
  }

  try {
    const snap = await getDoc(doc(db, SHARED_DECKS_COLLECTION, trimmedId));
    if (!snap.exists()) {
      return null;
    }
    return normalizeSharedDeckData(snap.data(), snap.id);
  } catch (error) {
    throw mapFirestoreShareError(
      error,
      'Không thể tải bộ từ được chia sẻ. Vui lòng thử lại sau.',
    );
  }
}

/**
 * Lấy toàn bộ danh sách bộ từ đã chia sẻ của một người dùng.
 * Sắp xếp updatedAt giảm dần ở phía client để không cần composite index trên Firestore.
 */
export async function getSharedDecksByOwner(
  ownerUid: string,
): Promise<SharedDeck[]> {
  const trimmedUid = ownerUid.trim();
  if (!trimmedUid) return [];

  const db = requireFirestoreDb();

  if (isBrowserOffline()) {
    throw new ShareServiceError(
      'Cần kết nối Internet để tải danh sách link chia sẻ.',
      'offline',
    );
  }

  try {
    const q = query(
      collection(db, SHARED_DECKS_COLLECTION),
      where('ownerUid', '==', trimmedUid),
    );
    const snapshot = await getDocs(q);
    const sharedDecks: SharedDeck[] = [];

    snapshot.forEach((docSnap) => {
      const normalized = normalizeSharedDeckData(docSnap.data(), docSnap.id);
      if (normalized) {
        sharedDecks.push(normalized);
      }
    });

    return sharedDecks.sort((a, b) => b.updatedAt - a.updatedAt);
  } catch (error) {
    throw mapFirestoreShareError(
      error,
      'Không thể tải danh sách các bộ từ đã chia sẻ.',
    );
  }
}

/**
 * Tìm link chia sẻ hiện có tương ứng với một bộ từ nguồn của chủ sở hữu.
 */
export async function findSharedDeckBySource(
  ownerUid: string,
  sourceDeckId: string,
): Promise<SharedDeck | null> {
  const trimmedSourceId = sourceDeckId.trim();
  if (!ownerUid.trim() || !trimmedSourceId) return null;

  const ownerDecks = await getSharedDecksByOwner(ownerUid);
  return (
    ownerDecks.find((item) => item.sourceDeckId === trimmedSourceId) ?? null
  );
}

/**
 * Xuất bản mới hoặc cập nhật lại bản chia sẻ công khai cho bộ từ.
 * Luôn lọc bỏ toàn bộ dữ liệu SRS/cá nhân trước khi ghi lên Cloud.
 */
export async function publishSharedDeck(
  owner: AuthUser,
  deck: Deck,
  cards: Card[],
  existing?: SharedDeck | null,
): Promise<SharedDeck> {
  if (!owner.uid.trim()) {
    throw new ShareServiceError(
      'Bạn cần đăng nhập Google để tạo link chia sẻ.',
      'permission-denied',
    );
  }

  const validation = validateShareableDeck(deck, cards);
  if (!validation.valid) {
    throw new ShareServiceError(
      validation.reason ?? 'Bộ từ chưa đạt điều kiện để chia sẻ.',
      'validation',
    );
  }

  const db = requireFirestoreDb();

  if (isBrowserOffline()) {
    throw new ShareServiceError(
      'Cần kết nối Internet để tạo hoặc cập nhật link chia sẻ.',
      'offline',
    );
  }

  const strippedCards = cards.map(stripCardForSharing);
  const now = Date.now();
  const isUpdatingExisting = Boolean(existing && existing.ownerUid === owner.uid);

  try {
    let shareId = isUpdatingExisting && existing ? existing.id : '';

    if (!shareId) {
      for (let attempt = 0; attempt < MAX_ID_GENERATION_ATTEMPTS; attempt += 1) {
        const candidate = generateShareId(10);
        const existingSnap = await getDoc(
          doc(db, SHARED_DECKS_COLLECTION, candidate),
        );
        if (!existingSnap.exists()) {
          shareId = candidate;
          break;
        }
      }
      if (!shareId) {
        shareId = generateShareId(12);
      }
    }

    const payload: SharedDeck = {
      id: shareId,
      sourceDeckId: deck.id,
      ownerUid: owner.uid,
      ownerName: resolveSharedOwnerName(owner),
      title: deck.title.trim(),
      description: deck.description.trim(),
      cardCount: strippedCards.length,
      cards: strippedCards,
      createdAt: isUpdatingExisting && existing ? existing.createdAt : now,
      updatedAt: now,
    };

    await setDoc(doc(db, SHARED_DECKS_COLLECTION, shareId), payload);
    return payload;
  } catch (error) {
    throw mapFirestoreShareError(
      error,
      'Không thể xuất bản link chia sẻ lúc này. Vui lòng thử lại.',
    );
  }
}

/**
 * Thu hồi (xóa) một link chia sẻ công khai khỏi Firestore.
 */
export async function deleteSharedDeck(shareId: string): Promise<void> {
  const trimmedId = shareId.trim();
  if (!isValidShareId(trimmedId)) {
    throw new ShareServiceError('Mã link chia sẻ không hợp lệ.', 'validation');
  }

  const db = requireFirestoreDb();

  if (isBrowserOffline()) {
    throw new ShareServiceError(
      'Cần kết nối Internet để thu hồi link chia sẻ.',
      'offline',
    );
  }

  try {
    await deleteDoc(doc(db, SHARED_DECKS_COLLECTION, trimmedId));
  } catch (error) {
    throw mapFirestoreShareError(
      error,
      'Không thể thu hồi link chia sẻ. Vui lòng thử lại.',
    );
  }
}
