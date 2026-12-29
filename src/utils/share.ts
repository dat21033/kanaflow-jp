import type {
  AuthUser,
  Card,
  ClonedCardInput,
  Deck,
  SharedCardSnapshot,
  SharedDeck,
  ShareValidationResult,
  SRSState,
} from '../types';

export const MAX_SHARED_CARDS = 500;
export const MAX_SHARED_DOCUMENT_BYTES = 900_000;
export const DEFAULT_SHARED_OWNER_NAME = 'Người dùng KanaFlow';

const SHARE_ID_ALPHABET =
  'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
const SHARE_ID_REGEX = /^[A-Za-z0-9_-]{4,64}$/;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function readFiniteNumber(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

/**
 * Tạo trạng thái SRS mặc định tươi mới cho thẻ được sao chép từ bộ chia sẻ.
 */
export function createFreshSRSState(): SRSState {
  return {
    status: 'new',
    easeFactor: 2.5,
    interval: 0,
    repetitions: 0,
    lapses: 0,
    lastReviewedAt: null,
    nextReviewAt: null,
  };
}

/**
 * Sinh mã shareId URL-safe chỉ gồm [A-Za-z0-9] bằng Web Crypto API.
 * Có fallback an toàn nếu chạy ở môi trường không hỗ trợ crypto.getRandomValues.
 */
export function generateShareId(length = 10): string {
  const safeLength = Math.max(4, Math.min(64, Math.floor(length)));
  const alphabetLen = SHARE_ID_ALPHABET.length;

  if (
    typeof crypto !== 'undefined' &&
    typeof crypto.getRandomValues === 'function'
  ) {
    // Rejection sampling để tránh sai lệch phân bố modulo (256 % 62 = 8 -> ngưỡng 248)
    const maxUnbiasedByte = 256 - (256 % alphabetLen);
    const chars: string[] = [];
    const buffer = new Uint8Array(safeLength * 2);

    while (chars.length < safeLength) {
      crypto.getRandomValues(buffer);
      for (let i = 0; i < buffer.length && chars.length < safeLength; i += 1) {
        const byte = buffer[i];
        if (byte < maxUnbiasedByte) {
          chars.push(SHARE_ID_ALPHABET[byte % alphabetLen]);
        }
      }
    }

    return chars.join('');
  }

  let fallbackId = '';
  for (let i = 0; i < safeLength; i += 1) {
    const idx = Math.floor(Math.random() * alphabetLen);
    fallbackId += SHARE_ID_ALPHABET[idx];
  }
  return fallbackId;
}

/**
 * Kiểm tra định dạng shareId hợp lệ trước khi truy vấn Firestore.
 */
export function isValidShareId(shareId: string): boolean {
  return SHARE_ID_REGEX.test(shareId.trim());
}

/**
 * Lọc sạch dữ liệu thẻ để chia sẻ công khai.
 * Bất biến bảo mật: chỉ giữ lại nội dung từ vựng thuần, loại bỏ hoàn toàn SRS,
 * id gốc, timestamps và mọi thông tin riêng tư khác.
 */
export function stripCardForSharing(card: Card): SharedCardSnapshot {
  const kanji = readString(card.kanji);
  const kana = readString(card.kana);
  const furigana = readString(card.furigana) || kanji || kana;

  return {
    kanji,
    kana,
    furigana,
    romaji: readString(card.romaji),
    hanViet: readString(card.hanViet),
    meaning: readString(card.meaning),
    partOfSpeech: readString(card.partOfSpeech),
    exampleJp: readString(card.exampleJp),
    exampleVi: readString(card.exampleVi),
    note: readString(card.note),
  };
}

/**
 * Dựng dữ liệu đầu vào tạo thẻ mới cho storageService từ bản chụp chia sẻ,
 * luôn khởi tạo lại trạng thái SRS tươi mới (status: 'new').
 */
export function buildClonedCardInput(
  snapshot: SharedCardSnapshot,
): ClonedCardInput {
  const kanji = readString(snapshot.kanji);
  const kana = readString(snapshot.kana);
  const furigana = readString(snapshot.furigana) || kanji || kana;

  return {
    kanji,
    kana,
    furigana,
    romaji: readString(snapshot.romaji),
    hanViet: readString(snapshot.hanViet),
    meaning: readString(snapshot.meaning),
    partOfSpeech: readString(snapshot.partOfSpeech),
    exampleJp: readString(snapshot.exampleJp),
    exampleVi: readString(snapshot.exampleVi),
    note: readString(snapshot.note),
    srs: createFreshSRSState(),
  };
}

/**
 * Ước lượng dung lượng tài liệu JSON theo byte bằng TextEncoder.
 */
export function estimateDocumentSizeBytes(payload: unknown): number {
  const serialized = JSON.stringify(payload) ?? '';
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(serialized).byteLength;
  }
  return unescape(encodeURIComponent(serialized)).length;
}

/**
 * Kiểm tra bộ từ có đủ điều kiện chia sẻ lên Firestore hay không.
 */
export function validateShareableDeck(
  deck: Deck,
  cards: Card[],
): ShareValidationResult {
  const title = readString(deck.title);
  if (!title) {
    return {
      valid: false,
      reason: 'Tên bộ từ không được để trống trước khi chia sẻ.',
    };
  }

  if (cards.length === 0) {
    return {
      valid: false,
      reason: 'Bộ từ cần có ít nhất 1 thẻ từ vựng để tạo link chia sẻ.',
    };
  }

  if (cards.length > MAX_SHARED_CARDS) {
    return {
      valid: false,
      reason: `Mỗi link chia sẻ hỗ trợ tối đa ${MAX_SHARED_CARDS} thẻ (bộ hiện tại có ${cards.length} thẻ). Hãy tách nhỏ bộ từ trước khi chia sẻ.`,
    };
  }

  const strippedCards = cards.map(stripCardForSharing);
  const estimatedBytes = estimateDocumentSizeBytes({
    id: '0123456789',
    sourceDeckId: deck.id,
    ownerUid: '0000000000000000000000000000',
    ownerName: DEFAULT_SHARED_OWNER_NAME,
    title,
    description: readString(deck.description),
    cardCount: strippedCards.length,
    cards: strippedCards,
    createdAt: Date.now(),
    updatedAt: Date.now(),
  });

  if (estimatedBytes >= MAX_SHARED_DOCUMENT_BYTES) {
    const sizeKb = Math.ceil(estimatedBytes / 1024);
    return {
      valid: false,
      reason: `Dung lượng bản chia sẻ ước tính (~${sizeKb} KB) vượt giới hạn an toàn 900 KB của hệ thống. Hãy chia nhỏ bộ từ hoặc rút gọn ghi chú.`,
    };
  }

  return { valid: true };
}

/**
 * Ghép URL chia sẻ đầy đủ an toàn, không bị lặp dấu "/".
 */
export function buildShareUrl(shareId: string, origin?: string): string {
  const cleanId = shareId.trim().replace(/^\/+/, '');
  const resolvedOrigin = (
    origin !== undefined
      ? origin
      : typeof window !== 'undefined'
        ? window.location.origin
        : ''
  )
    .trim()
    .replace(/\/+$/, '');

  return resolvedOrigin
    ? `${resolvedOrigin}/share/${cleanId}`
    : `/share/${cleanId}`;
}

/**
 * Lấy tên hiển thị công khai của người chia sẻ (không lộ email cá nhân).
 */
export function resolveSharedOwnerName(
  owner: Pick<AuthUser, 'displayName'>,
): string {
  const name = owner.displayName?.trim();
  return name ? name : DEFAULT_SHARED_OWNER_NAME;
}

/**
 * Chuẩn hóa bản chụp thẻ đọc từ Firestore (chống dữ liệu thiếu hoặc lỗi kiểu).
 */
export function normalizeSharedCardSnapshot(
  raw: unknown,
): SharedCardSnapshot | null {
  if (!isRecord(raw)) return null;

  const kana = readString(raw.kana);
  const meaning = readString(raw.meaning);
  if (!kana || !meaning) return null;

  const kanji = readString(raw.kanji);
  const furigana = readString(raw.furigana) || kanji || kana;

  return {
    kanji,
    kana,
    furigana,
    romaji: readString(raw.romaji),
    hanViet: readString(raw.hanViet),
    meaning,
    partOfSpeech: readString(raw.partOfSpeech),
    exampleJp: readString(raw.exampleJp),
    exampleVi: readString(raw.exampleVi),
    note: readString(raw.note),
  };
}

/**
 * Chuẩn hóa bản ghi SharedDeck đọc từ Firestore.
 */
export function normalizeSharedDeckData(
  raw: unknown,
  fallbackId?: string,
): SharedDeck | null {
  if (!isRecord(raw)) return null;

  const id = readString(raw.id) || (fallbackId ? fallbackId.trim() : '');
  const title = readString(raw.title);
  const ownerUid = readString(raw.ownerUid);
  if (!id || !title || !ownerUid) return null;

  const rawCards = Array.isArray(raw.cards) ? raw.cards : [];
  const cards: SharedCardSnapshot[] = [];
  for (const item of rawCards) {
    const normalized = normalizeSharedCardSnapshot(item);
    if (normalized) {
      cards.push(normalized);
    }
  }

  const now = Date.now();
  const createdAt = readFiniteNumber(raw.createdAt, now);
  const updatedAt = readFiniteNumber(raw.updatedAt, createdAt);

  return {
    id,
    sourceDeckId: readString(raw.sourceDeckId),
    ownerUid,
    ownerName: readString(raw.ownerName) || DEFAULT_SHARED_OWNER_NAME,
    title,
    description: readString(raw.description),
    cardCount: cards.length,
    cards,
    createdAt,
    updatedAt,
  };
}

/**
 * Định dạng thời điểm cập nhật bản chia sẻ sang chuỗi tiếng Việt gọn gàng.
 */
export function formatShareTimestamp(timestamp: number): string {
  if (!Number.isFinite(timestamp) || timestamp <= 0) return 'Vừa xong';
  try {
    return new Intl.DateTimeFormat('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(timestamp));
  } catch {
    return new Date(timestamp).toLocaleDateString();
  }
}
