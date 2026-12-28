import type {
  Card,
  Deck,
  ImportCardInput,
  UserSettings,
  UserStats,
} from '../types';

export type CreateDeckInput = Pick<Deck, 'title' | 'description'>;
export type UpdateDeckInput = Partial<Pick<Deck, 'title' | 'description'>>;
export type UpdateCardInput = Partial<Omit<Card, 'id' | 'createdAt'>>;

export interface BulkCardUpdateItem {
  cardId: string;
  updates: UpdateCardInput;
}

export interface CardWithDeck {
  deckId: string;
  deckTitle: string;
  card: Card;
}

export interface DeckCardSummary {
  deckId: string;
  totalCount: number;
  newCount: number;
  learningCount: number;
  reviewCount: number;
  masteredCount: number;
  dueCount: number;
}

/**
 * Hợp đồng lưu trữ thống nhất cho toàn bộ ứng dụng.
 * Giai đoạn 3 implement bằng LocalStorageService;
 * Giai đoạn 6 implement bằng FirestoreStorageService.
 */
export interface IStorageService {
  // Deck CRUD
  getDecks(): Promise<Deck[]>;
  getDeckById(deckId: string): Promise<Deck | null>;
  createDeck(input: CreateDeckInput): Promise<Deck>;
  updateDeck(deckId: string, updates: UpdateDeckInput): Promise<Deck>;
  deleteDeck(deckId: string): Promise<void>;

  // Card CRUD
  getCardsByDeck(deckId: string): Promise<Card[]>;
  getCardById(deckId: string, cardId: string): Promise<Card | null>;
  createCard(deckId: string, input: ImportCardInput): Promise<Card>;
  createCards(deckId: string, inputs: ImportCardInput[]): Promise<Card[]>;
  updateCard(deckId: string, cardId: string, updates: UpdateCardInput): Promise<Card>;
  updateCards(deckId: string, items: BulkCardUpdateItem[]): Promise<Card[]>;
  updateCardsBatch(deckId: string, items: BulkCardUpdateItem[]): Promise<Card[]>;
  deleteCard(deckId: string, cardId: string): Promise<void>;

  // SRS & Tổng hợp tiến độ
  getAllDueCards(now?: number): Promise<CardWithDeck[]>;
  getDeckSummaries(now?: number): Promise<Record<string, DeckCardSummary>>;

  // User Settings
  getSettings(): Promise<UserSettings>;
  updateSettings(updates: Partial<UserSettings>): Promise<UserSettings>;

  // User Stats
  getStats(): Promise<UserStats>;
  updateStats(updates: Partial<UserStats>): Promise<UserStats>;
}
