import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  writeBatch,
  type CollectionReference,
  type DocumentData,
  type DocumentReference,
  type Firestore,
} from 'firebase/firestore';
import type {
  Card,
  Deck,
  ImportCardInput,
  SyncStatus,
  UserSettings,
  UserStats,
} from '../types';
import { isCardDue } from '../utils/srs';
import {
  buildNewCardFromInput,
  generateStorageId,
  normalizeCardData,
  normalizeDeckData,
  normalizeSettingsData,
  normalizeSRSState,
  normalizeStatsData,
} from './storage.helpers';
import type {
  BulkCardUpdateItem,
  CardWithDeck,
  CreateDeckInput,
  DeckCardSummary,
  IStorageService,
  UpdateCardInput,
  UpdateDeckInput,
} from './storage.interface';

const MAX_BATCH_OPS = 450;

type BatchOperation =
  | {
      type: 'set';
      ref: DocumentReference<DocumentData>;
      data: DocumentData;
      merge?: boolean;
    }
  | {
      type: 'delete';
      ref: DocumentReference<DocumentData>;
    };

export type FirestoreSyncObserver = (status: SyncStatus) => void;

function isNavigatorOffline(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine === false;
}

/**
 * Triển khai đầy đủ IStorageService bằng Cloud Firestore.
 * Toàn bộ dữ liệu cá nhân được cô lập nghiêm ngặt dưới nhánh:
 * - users/{uid}/decks/{deckId}
 * - users/{uid}/decks/{deckId}/cards/{cardId}
 * - users/{uid}/meta/settings
 * - users/{uid}/meta/stats
 */
export class FirestoreStorageService implements IStorageService {
  private readonly db: Firestore;
  private readonly uid: string;
  private readonly onSyncChange?: FirestoreSyncObserver;
  private settingsQueue: Promise<unknown> = Promise.resolve();
  private statsQueue: Promise<unknown> = Promise.resolve();

  constructor(
    db: Firestore,
    uid: string,
    onSyncChange?: FirestoreSyncObserver,
  ) {
    this.db = db;
    this.uid = uid;
    this.onSyncChange = onSyncChange;
  }

  getUserId(): string {
    return this.uid;
  }

  private decksCol(): CollectionReference<DocumentData> {
    return collection(this.db, 'users', this.uid, 'decks');
  }

  private deckRef(deckId: string): DocumentReference<DocumentData> {
    return doc(this.db, 'users', this.uid, 'decks', deckId);
  }

  private cardsCol(deckId: string): CollectionReference<DocumentData> {
    return collection(this.db, 'users', this.uid, 'decks', deckId, 'cards');
  }

  private cardRef(
    deckId: string,
    cardId: string,
  ): DocumentReference<DocumentData> {
    return doc(this.db, 'users', this.uid, 'decks', deckId, 'cards', cardId);
  }

  private settingsRef(): DocumentReference<DocumentData> {
    return doc(this.db, 'users', this.uid, 'meta', 'settings');
  }

  private statsRef(): DocumentReference<DocumentData> {
    return doc(this.db, 'users', this.uid, 'meta', 'stats');
  }

  private notifySync(status: SyncStatus): void {
    this.onSyncChange?.(status);
  }

  /**
   * Thực thi ghi Firestore an toàn cho cả chế độ Online và Offline:
   * - Khi đang ngoại tuyến, Firestore vẫn ghi ngay vào IndexedDB persistence cache,
   *   nhưng Promise trả về chỉ resolve khi có mạng trở lại. Ta không chặn UI vô hạn
   *   mà theo dõi đồng bộ nền và báo trạng thái 'offline'.
   */
  private async executeWrite(writeFn: () => Promise<void>): Promise<void> {
    if (isNavigatorOffline()) {
      this.notifySync('offline');
      const backgroundPromise = writeFn();
      void backgroundPromise
        .then(() => {
          this.notifySync(isNavigatorOffline() ? 'offline' : 'synced');
        })
        .catch(() => {
          this.notifySync('error');
        });
      await Promise.resolve();
      return;
    }

    this.notifySync('syncing');
    try {
      await writeFn();
      this.notifySync(isNavigatorOffline() ? 'offline' : 'synced');
    } catch (error) {
      this.notifySync(isNavigatorOffline() ? 'offline' : 'error');
      throw error;
    }
  }

  /**
   * Chia lô thao tác writeBatch an toàn <= 450 thao tác mỗi batch.
   */
  private async commitBatches(operations: BatchOperation[]): Promise<void> {
    if (operations.length === 0) return;

    await this.executeWrite(async () => {
      for (let i = 0; i < operations.length; i += MAX_BATCH_OPS) {
        const chunk = operations.slice(i, i + MAX_BATCH_OPS);
        const batch = writeBatch(this.db);

        for (const op of chunk) {
          if (op.type === 'set') {
            if (op.merge) {
              batch.set(op.ref, op.data, { merge: true });
            } else {
              batch.set(op.ref, op.data);
            }
          } else {
            batch.delete(op.ref);
          }
        }

        await batch.commit();
      }
    });
  }

  // Deck CRUD
  async getDecks(): Promise<Deck[]> {
    const snapshot = await getDocs(this.decksCol());
    const decks: Deck[] = [];

    snapshot.forEach((docSnap) => {
      const normalized = normalizeDeckData(docSnap.data(), docSnap.id);
      if (normalized) {
        decks.push(normalized);
      }
    });

    return decks.sort((a, b) => b.updatedAt - a.updatedAt);
  }

  async getDeckById(deckId: string): Promise<Deck | null> {
    const snap = await getDoc(this.deckRef(deckId));
    if (!snap.exists()) return null;
    return normalizeDeckData(snap.data(), snap.id);
  }

  async createDeck(input: CreateDeckInput): Promise<Deck> {
    const title = input.title.trim();
    if (!title) {
      throw new Error('Tên bộ từ không được để trống.');
    }

    const now = Date.now();
    const newDeck: Deck = {
      id: generateStorageId(),
      title,
      description: input.description.trim(),
      cardCount: 0,
      masteredCount: 0,
      createdAt: now,
      updatedAt: now,
    };

    await this.executeWrite(() => setDoc(this.deckRef(newDeck.id), newDeck));
    return newDeck;
  }

  async updateDeck(deckId: string, updates: UpdateDeckInput): Promise<Deck> {
    const current = await this.getDeckById(deckId);
    if (!current) {
      throw new Error('Không tìm thấy bộ từ cần cập nhật.');
    }

    const nextTitle =
      updates.title !== undefined ? updates.title.trim() : current.title;
    if (!nextTitle) {
      throw new Error('Tên bộ từ không được để trống.');
    }

    const updatedDeck: Deck = {
      ...current,
      title: nextTitle,
      description:
        updates.description !== undefined
          ? updates.description.trim()
          : current.description,
      updatedAt: Date.now(),
    };

    await this.executeWrite(() => setDoc(this.deckRef(deckId), updatedDeck));
    return updatedDeck;
  }

  async deleteDeck(deckId: string): Promise<void> {
    const cardsSnap = await getDocs(this.cardsCol(deckId));
    const operations: BatchOperation[] = [];

    cardsSnap.forEach((cardSnap) => {
      operations.push({
        type: 'delete',
        ref: cardSnap.ref,
      });
    });

    operations.push({
      type: 'delete',
      ref: this.deckRef(deckId),
    });

    await this.commitBatches(operations);
  }

  // Card CRUD
  async getCardsByDeck(deckId: string): Promise<Card[]> {
    const snapshot = await getDocs(this.cardsCol(deckId));
    const cards: Card[] = [];

    snapshot.forEach((docSnap) => {
      const normalized = normalizeCardData(docSnap.data(), docSnap.id);
      if (normalized) {
        cards.push(normalized);
      }
    });

    return cards.sort((a, b) => a.createdAt - b.createdAt);
  }

  async getCardById(deckId: string, cardId: string): Promise<Card | null> {
    const snap = await getDoc(this.cardRef(deckId, cardId));
    if (!snap.exists()) return null;
    return normalizeCardData(snap.data(), snap.id);
  }

  async createCard(deckId: string, input: ImportCardInput): Promise<Card> {
    const created = await this.createCards(deckId, [input]);
    const card = created[0];
    if (!card) {
      throw new Error('Không thể tạo thẻ mới.');
    }
    return card;
  }

  async createCards(deckId: string, inputs: ImportCardInput[]): Promise<Card[]> {
    const deck = await this.getDeckById(deckId);
    if (!deck) {
      throw new Error('Không tìm thấy bộ từ để thêm thẻ.');
    }

    if (inputs.length === 0) return [];

    const existingCards = await this.getCardsByDeck(deckId);
    const baseTime = Date.now();
    const createdCards = inputs.map((input, idx) =>
      buildNewCardFromInput(input, baseTime + idx),
    );

    const allCards = [...existingCards, ...createdCards];
    const masteredCount = allCards.filter(
      (card) => card.srs.status === 'mastered',
    ).length;

    const updatedDeck: Deck = {
      ...deck,
      cardCount: allCards.length,
      masteredCount,
      updatedAt: Date.now(),
    };

    const operations: BatchOperation[] = createdCards.map((card) => ({
      type: 'set',
      ref: this.cardRef(deckId, card.id),
      data: card,
    }));

    operations.push({
      type: 'set',
      ref: this.deckRef(deckId),
      data: updatedDeck,
    });

    await this.commitBatches(operations);
    return createdCards;
  }

  async updateCard(
    deckId: string,
    cardId: string,
    updates: UpdateCardInput,
  ): Promise<Card> {
    const updatedList = await this.updateCards(deckId, [{ cardId, updates }]);
    const updated = updatedList[0];
    if (!updated) {
      throw new Error('Không tìm thấy thẻ cần cập nhật.');
    }
    return updated;
  }

  async updateCards(
    deckId: string,
    items: BulkCardUpdateItem[],
  ): Promise<Card[]> {
    if (items.length === 0) return [];

    const [deck, cards] = await Promise.all([
      this.getDeckById(deckId),
      this.getCardsByDeck(deckId),
    ]);

    const updateMap = new Map<string, UpdateCardInput>();
    for (const item of items) {
      updateMap.set(item.cardId, item.updates);
    }

    const now = Date.now();
    const updatedCards: Card[] = [];

    const nextCards = cards.map((card) => {
      const updates = updateMap.get(card.id);
      if (!updates) return card;

      const nextKanji =
        updates.kanji !== undefined ? updates.kanji.trim() : card.kanji;
      const nextKana =
        updates.kana !== undefined ? updates.kana.trim() : card.kana;
      const rawFurigana =
        updates.furigana !== undefined
          ? updates.furigana.trim()
          : card.furigana;

      const updatedCard: Card = {
        ...card,
        id: card.id,
        createdAt: card.createdAt,
        kanji: nextKanji,
        kana: nextKana,
        furigana: rawFurigana || nextKanji || nextKana,
        romaji:
          updates.romaji !== undefined ? updates.romaji.trim() : card.romaji,
        hanViet:
          updates.hanViet !== undefined ? updates.hanViet.trim() : card.hanViet,
        meaning:
          updates.meaning !== undefined ? updates.meaning.trim() : card.meaning,
        partOfSpeech:
          updates.partOfSpeech !== undefined
            ? updates.partOfSpeech.trim()
            : card.partOfSpeech,
        exampleJp:
          updates.exampleJp !== undefined
            ? updates.exampleJp.trim()
            : card.exampleJp,
        exampleVi:
          updates.exampleVi !== undefined
            ? updates.exampleVi.trim()
            : card.exampleVi,
        note: updates.note !== undefined ? updates.note.trim() : card.note,
        srs: updates.srs ? normalizeSRSState(updates.srs) : card.srs,
        updatedAt: now,
      };

      updatedCards.push(updatedCard);
      return updatedCard;
    });

    if (updatedCards.length === 0) return [];

    const operations: BatchOperation[] = updatedCards.map((card) => ({
      type: 'set',
      ref: this.cardRef(deckId, card.id),
      data: card,
    }));

    if (deck) {
      const masteredCount = nextCards.filter(
        (card) => card.srs.status === 'mastered',
      ).length;
      const updatedDeck: Deck = {
        ...deck,
        cardCount: nextCards.length,
        masteredCount,
        updatedAt: now,
      };
      operations.push({
        type: 'set',
        ref: this.deckRef(deckId),
        data: updatedDeck,
      });
    }

    await this.commitBatches(operations);
    return updatedCards;
  }

  async updateCardsBatch(
    deckId: string,
    items: BulkCardUpdateItem[],
  ): Promise<Card[]> {
    return this.updateCards(deckId, items);
  }

  async deleteCard(deckId: string, cardId: string): Promise<void> {
    const [deck, cards] = await Promise.all([
      this.getDeckById(deckId),
      this.getCardsByDeck(deckId),
    ]);

    const remainingCards = cards.filter((card) => card.id !== cardId);
    const operations: BatchOperation[] = [
      {
        type: 'delete',
        ref: this.cardRef(deckId, cardId),
      },
    ];

    if (deck) {
      const masteredCount = remainingCards.filter(
        (card) => card.srs.status === 'mastered',
      ).length;
      const updatedDeck: Deck = {
        ...deck,
        cardCount: remainingCards.length,
        masteredCount,
        updatedAt: Date.now(),
      };
      operations.push({
        type: 'set',
        ref: this.deckRef(deckId),
        data: updatedDeck,
      });
    }

    await this.commitBatches(operations);
  }

  // SRS & Tổng hợp tiến độ
  async getAllDueCards(now = Date.now()): Promise<CardWithDeck[]> {
    const decks = await this.getDecks();
    const cardsPerDeck = await Promise.all(
      decks.map(async (deck) => ({
        deck,
        cards: await this.getCardsByDeck(deck.id),
      })),
    );

    const dueItems: CardWithDeck[] = [];
    for (const { deck, cards } of cardsPerDeck) {
      for (const card of cards) {
        if (isCardDue(card, now)) {
          dueItems.push({
            deckId: deck.id,
            deckTitle: deck.title,
            card,
          });
        }
      }
    }

    return dueItems.sort((a, b) => {
      const timeA = a.card.srs.nextReviewAt ?? 0;
      const timeB = b.card.srs.nextReviewAt ?? 0;
      return timeA - timeB;
    });
  }

  async getDeckSummaries(
    now = Date.now(),
  ): Promise<Record<string, DeckCardSummary>> {
    const decks = await this.getDecks();
    const cardsPerDeck = await Promise.all(
      decks.map(async (deck) => ({
        deck,
        cards: await this.getCardsByDeck(deck.id),
      })),
    );

    const summaries: Record<string, DeckCardSummary> = {};
    for (const { deck, cards } of cardsPerDeck) {
      let newCount = 0;
      let learningCount = 0;
      let reviewCount = 0;
      let masteredCount = 0;
      let dueCount = 0;

      for (const card of cards) {
        if (card.srs.status === 'new') newCount += 1;
        else if (card.srs.status === 'learning') learningCount += 1;
        else if (card.srs.status === 'review') reviewCount += 1;
        else if (card.srs.status === 'mastered') masteredCount += 1;

        if (isCardDue(card, now)) {
          dueCount += 1;
        }
      }

      summaries[deck.id] = {
        deckId: deck.id,
        totalCount: cards.length,
        newCount,
        learningCount,
        reviewCount,
        masteredCount,
        dueCount,
      };
    }

    return summaries;
  }

  // User Settings
  async getSettings(): Promise<UserSettings> {
    const snap = await getDoc(this.settingsRef());
    if (!snap.exists()) {
      return normalizeSettingsData(null);
    }
    return normalizeSettingsData(snap.data());
  }

  async hasCloudSettings(): Promise<boolean> {
    const snap = await getDoc(this.settingsRef());
    return snap.exists();
  }

  async saveSettings(settings: UserSettings): Promise<UserSettings> {
    const normalized = normalizeSettingsData(settings);
    await this.executeWrite(() => setDoc(this.settingsRef(), normalized));
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem('kanaflow_theme', normalized.theme);
      } catch {
        // Bỏ qua lỗi localStorage
      }
    }
    return normalized;
  }

  async updateSettings(updates: Partial<UserSettings>): Promise<UserSettings> {
    const run = async (): Promise<UserSettings> => {
      const current = await this.getSettings();
      return this.saveSettings({ ...current, ...updates });
    };
    const result = this.settingsQueue.then(run, run);
    this.settingsQueue = result.catch(() => undefined);
    return result;
  }

  // User Stats
  async getStats(): Promise<UserStats> {
    const snap = await getDoc(this.statsRef());
    if (!snap.exists()) {
      return normalizeStatsData(null);
    }
    return normalizeStatsData(snap.data());
  }

  async saveStats(stats: UserStats): Promise<UserStats> {
    const normalized = normalizeStatsData(stats);
    await this.executeWrite(() => setDoc(this.statsRef(), normalized));
    return normalized;
  }

  async updateStats(updates: Partial<UserStats>): Promise<UserStats> {
    const run = async (): Promise<UserStats> => {
      const current = await this.getStats();
      return this.saveStats({
        ...current,
        ...updates,
        history: updates.history
          ? { ...current.history, ...updates.history }
          : current.history,
      });
    };
    const result = this.statsQueue.then(run, run);
    this.statsQueue = result.catch(() => undefined);
    return result;
  }

  // Hỗ trợ Migration (Gộp dữ liệu Cục bộ -> Cloud mà vẫn bảo toàn id, srs, timestamps)
  async saveMigratedDeckWithCards(deck: Deck, cards: Card[]): Promise<void> {
    const masteredCount = cards.filter(
      (card) => card.srs.status === 'mastered',
    ).length;

    const normalizedDeck: Deck = {
      ...deck,
      cardCount: cards.length,
      masteredCount,
    };

    const operations: BatchOperation[] = [
      {
        type: 'set',
        ref: this.deckRef(normalizedDeck.id),
        data: normalizedDeck,
      },
      ...cards.map<BatchOperation>((card) => ({
        type: 'set',
        ref: this.cardRef(normalizedDeck.id, card.id),
        data: card,
      })),
    ];

    await this.commitBatches(operations);
  }

  async appendMigratedCardsToDeck(
    deck: Deck,
    existingCards: Card[],
    newCards: Card[],
  ): Promise<void> {
    if (newCards.length === 0) return;

    const combinedCards = [...existingCards, ...newCards];
    const masteredCount = combinedCards.filter(
      (card) => card.srs.status === 'mastered',
    ).length;

    const updatedDeck: Deck = {
      ...deck,
      cardCount: combinedCards.length,
      masteredCount,
      updatedAt: Math.max(deck.updatedAt, Date.now()),
    };

    const operations: BatchOperation[] = [
      ...newCards.map<BatchOperation>((card) => ({
        type: 'set',
        ref: this.cardRef(deck.id, card.id),
        data: card,
      })),
      {
        type: 'set',
        ref: this.deckRef(deck.id),
        data: updatedDeck,
      },
    ];

    await this.commitBatches(operations);
  }
}
