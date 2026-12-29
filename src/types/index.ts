export type ThemeMode = 'light' | 'dark';

export type CardStatus = 'new' | 'learning' | 'review' | 'mastered';

export type StudyMode = 'guided' | 'srs' | 'flashcard' | 'quiz' | 'typing';

export interface SRSState {
  status: CardStatus;
  /** Mặc định 2.5, tối thiểu 1.3 */
  easeFactor: number;
  /** Số ngày tới lần ôn tiếp theo */
  interval: number;
  repetitions: number;
  lapses: number;
  /** Epoch milliseconds */
  nextReviewAt: number | null;
  /** Epoch milliseconds */
  lastReviewedAt: number | null;
}

export interface Card {
  id: string;
  /** Rỗng nếu từ chỉ viết bằng Kana */
  kanji: string;
  /** Bắt buộc */
  kana: string;
  /** Định dạng Furigana chuẩn: 食[た]べる */
  furigana: string;
  romaji: string;
  hanViet: string;
  /** Bắt buộc */
  meaning: string;
  partOfSpeech: string;
  exampleJp: string;
  exampleVi: string;
  note: string;
  /** Epoch milliseconds */
  createdAt: number;
  /** Epoch milliseconds */
  updatedAt: number;
  srs: SRSState;
}

export interface Deck {
  id: string;
  title: string;
  description: string;
  cardCount: number;
  masteredCount: number;
  /** Epoch milliseconds */
  createdAt: number;
  /** Epoch milliseconds */
  updatedAt: number;
}

export interface UserSettings {
  theme: ThemeMode;
  /** Mặc định 20 từ/ngày */
  dailyGoal: number;
  /** Mặc định 5, trong khoảng 5–7 từ/cụm */
  batchSize: number;
  showFurigana: boolean;
  showRomaji: boolean;
  autoPlayAudio: boolean;
  audioRate: 1.0 | 0.75;
}

export interface UserStats {
  currentStreak: number;
  longestStreak: number;
  /** Định dạng YYYY-MM-DD */
  lastStudyDate: string | null;
  todayReviewedCount: number;
  todayLearnedCount: number;
  /** Số lượt học theo ngày (YYYY-MM-DD -> count) */
  history: Record<string, number>;
}

export type ImportCardInput = Omit<Card, 'id' | 'createdAt' | 'updatedAt' | 'srs'>;

export interface ImportDeckPayload {
  deckTitle?: string;
  description?: string;
  cards: ImportCardInput[];
}

export interface AuthUser {
  uid: string;
  displayName: string | null;
  email: string | null;
  photoURL: string | null;
}

export type StorageMode = 'local' | 'cloud';

export type SyncStatus = 'local' | 'syncing' | 'synced' | 'offline' | 'error';
