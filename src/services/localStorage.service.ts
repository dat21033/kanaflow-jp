import { SAMPLE_CARDS, SAMPLE_DECK_INFO } from '../data/sampleCards';
import type {
  Card,
  Deck,
  ImportCardInput,
  SRSState,
  ThemeMode,
  UserSettings,
  UserStats,
} from '../types';
import { DAY_MS, HOUR_MS, isCardDue } from '../utils/srs';
import type {
  BulkCardUpdateItem,
  CardWithDeck,
  CreateDeckInput,
  DeckCardSummary,
  IStorageService,
  UpdateCardInput,
  UpdateDeckInput,
} from './storage.interface';

const STORAGE_KEYS = {
  DECKS: 'kanaflow_decks',
  CARDS_PREFIX: 'kanaflow_cards_',
  SETTINGS: 'kanaflow_settings',
  STATS: 'kanaflow_stats',
  SEEDED: 'kanaflow_seeded',
  THEME: 'kanaflow_theme',
} as const;

export const DEFAULT_USER_SETTINGS: UserSettings = {
  theme: 'light',
  dailyGoal: 20,
  batchSize: 5,
  showFurigana: true,
  showRomaji: false,
  autoPlayAudio: true,
  audioRate: 1.0,
};

export const DEFAULT_USER_STATS: UserStats = {
  currentStreak: 0,
  longestStreak: 0,
  lastStudyDate: null,
  todayReviewedCount: 0,
  todayLearnedCount: 0,
  history: {},
};

export function createDefaultSRSState(): SRSState {
  return {
    status: 'new',
    easeFactor: 2.5,
    interval: 0,
    repetitions: 0,
    lapses: 0,
    nextReviewAt: null,
    lastReviewedAt: null,
  };
}

function generateId(): string {
  if (
    typeof crypto !== 'undefined' &&
    typeof crypto.randomUUID === 'function'
  ) {
    return crypto.randomUUID();
  }
  const randomPart = Math.random().toString(36).slice(2, 10);
  return `kf-${Date.now().toString(36)}-${randomPart}`;
}

function cardsStorageKey(deckId: string): string {
  return `${STORAGE_KEYS.CARDS_PREFIX}${deckId}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readRawItem(key: string): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeRawItem(key: string, value: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Bỏ qua nếu bộ nhớ đầy hoặc bị chặn bởi chế độ riêng tư
  }
}

function removeRawItem(key: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Bỏ qua lỗi xóa storage
  }
}

function readJson<T>(key: string, fallback: T): T {
  const raw = readRawItem(key);
  if (raw === null) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, data: unknown): void {
  try {
    writeRawItem(key, JSON.stringify(data));
  } catch {
    // Bỏ qua nếu serialize thất bại
  }
}

function detectInitialTheme(): ThemeMode {
  const storedTheme = readRawItem(STORAGE_KEYS.THEME);
  if (storedTheme === 'light' || storedTheme === 'dark') {
    return storedTheme;
  }
  if (
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-color-scheme: dark)').matches
  ) {
    return 'dark';
  }
  return 'light';
}

function normalizeString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback;
}

function normalizeNumber(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function normalizeNullableNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function normalizeSRS(raw: unknown): SRSState {
  if (!isRecord(raw)) return createDefaultSRSState();

  const rawStatus = raw.status;
  const status: SRSState['status'] =
    rawStatus === 'new' ||
    rawStatus === 'learning' ||
    rawStatus === 'review' ||
    rawStatus === 'mastered'
      ? rawStatus
      : 'new';

  const easeFactor = Math.max(1.3, normalizeNumber(raw.easeFactor, 2.5));

  return {
    status,
    easeFactor,
    interval: Math.max(0, normalizeNumber(raw.interval, 0)),
    repetitions: Math.max(0, normalizeNumber(raw.repetitions, 0)),
    lapses: Math.max(0, normalizeNumber(raw.lapses, 0)),
    nextReviewAt: normalizeNullableNumber(raw.nextReviewAt),
    lastReviewedAt: normalizeNullableNumber(raw.lastReviewedAt),
  };
}

function normalizeCard(raw: unknown): Card | null {
  if (!isRecord(raw)) return null;
  const id = normalizeString(raw.id).trim();
  const kana = normalizeString(raw.kana).trim();
  const meaning = normalizeString(raw.meaning).trim();
  if (!id || !kana || !meaning) return null;

  const kanji = normalizeString(raw.kanji).trim();
  const rawFurigana = normalizeString(raw.furigana).trim();
  const now = Date.now();

  return {
    id,
    kanji,
    kana,
    furigana: rawFurigana || kanji || kana,
    romaji: normalizeString(raw.romaji).trim(),
    hanViet: normalizeString(raw.hanViet).trim(),
    meaning,
    partOfSpeech: normalizeString(raw.partOfSpeech).trim(),
    exampleJp: normalizeString(raw.exampleJp).trim(),
    exampleVi: normalizeString(raw.exampleVi).trim(),
    note: normalizeString(raw.note).trim(),
    createdAt: normalizeNumber(raw.createdAt, now),
    updatedAt: normalizeNumber(raw.updatedAt, now),
    srs: normalizeSRS(raw.srs),
  };
}

function normalizeDeck(raw: unknown): Deck | null {
  if (!isRecord(raw)) return null;
  const id = normalizeString(raw.id).trim();
  const title = normalizeString(raw.title).trim();
  if (!id || !title) return null;

  const now = Date.now();
  return {
    id,
    title,
    description: normalizeString(raw.description).trim(),
    cardCount: Math.max(0, normalizeNumber(raw.cardCount, 0)),
    masteredCount: Math.max(0, normalizeNumber(raw.masteredCount, 0)),
    createdAt: normalizeNumber(raw.createdAt, now),
    updatedAt: normalizeNumber(raw.updatedAt, now),
  };
}

function normalizeSettings(raw: unknown): UserSettings {
  const defaultTheme = detectInitialTheme();
  if (!isRecord(raw)) {
    return { ...DEFAULT_USER_SETTINGS, theme: defaultTheme };
  }

  const theme: ThemeMode =
    raw.theme === 'dark' || raw.theme === 'light' ? raw.theme : defaultTheme;
  const rawDailyGoal = normalizeNumber(
    raw.dailyGoal,
    DEFAULT_USER_SETTINGS.dailyGoal,
  );
  const dailyGoal = Math.max(1, Math.min(200, Math.round(rawDailyGoal)));

  const rawBatchSize = normalizeNumber(
    raw.batchSize,
    DEFAULT_USER_SETTINGS.batchSize,
  );
  const batchSize = Math.max(5, Math.min(7, Math.round(rawBatchSize)));

  const audioRate: 1.0 | 0.75 = raw.audioRate === 0.75 ? 0.75 : 1.0;

  return {
    theme,
    dailyGoal,
    batchSize,
    showFurigana:
      typeof raw.showFurigana === 'boolean'
        ? raw.showFurigana
        : DEFAULT_USER_SETTINGS.showFurigana,
    showRomaji:
      typeof raw.showRomaji === 'boolean'
        ? raw.showRomaji
        : DEFAULT_USER_SETTINGS.showRomaji,
    autoPlayAudio:
      typeof raw.autoPlayAudio === 'boolean'
        ? raw.autoPlayAudio
        : DEFAULT_USER_SETTINGS.autoPlayAudio,
    audioRate,
  };
}

function normalizeStats(raw: unknown): UserStats {
  if (!isRecord(raw)) return { ...DEFAULT_USER_STATS, history: {} };

  const history: Record<string, number> = {};
  if (isRecord(raw.history)) {
    for (const [dateKey, count] of Object.entries(raw.history)) {
      if (typeof count === 'number' && Number.isFinite(count) && count >= 0) {
        history[dateKey] = count;
      }
    }
  }

  return {
    currentStreak: Math.max(0, normalizeNumber(raw.currentStreak, 0)),
    longestStreak: Math.max(0, normalizeNumber(raw.longestStreak, 0)),
    lastStudyDate:
      typeof raw.lastStudyDate === 'string' ? raw.lastStudyDate : null,
    todayReviewedCount: Math.max(0, normalizeNumber(raw.todayReviewedCount, 0)),
    todayLearnedCount: Math.max(0, normalizeNumber(raw.todayLearnedCount, 0)),
    history,
  };
}

function buildCardFromInput(input: ImportCardInput, now: number): Card {
  const kanji = input.kanji.trim();
  const kana = input.kana.trim();
  const furigana = input.furigana.trim() || kanji || kana;

  return {
    id: generateId(),
    kanji,
    kana,
    furigana,
    romaji: input.romaji.trim(),
    hanViet: input.hanViet.trim(),
    meaning: input.meaning.trim(),
    partOfSpeech: input.partOfSpeech.trim(),
    exampleJp: input.exampleJp.trim(),
    exampleVi: input.exampleVi.trim(),
    note: input.note.trim(),
    createdAt: now,
    updatedAt: now,
    srs: createDefaultSRSState(),
  };
}

export class LocalStorageService implements IStorageService {
  private ensureSeeded(): void {
    if (readRawItem(STORAGE_KEYS.SEEDED) === '1') {
      return;
    }

    const existingRaw = readJson<unknown>(STORAGE_KEYS.DECKS, null);
    const hasExistingDecks =
      Array.isArray(existingRaw) &&
      existingRaw.some((item) => normalizeDeck(item) !== null);

    if (!hasExistingDecks) {
      const now = Date.now();
      const dueSampleIds = new Set([
        'sample-card-2',
        'sample-card-6',
        'sample-card-8',
        'sample-card-10',
      ]);

      const seededCards: Card[] = SAMPLE_CARDS.map((card, index) => {
        const nextSrs: SRSState = { ...card.srs };
        if (nextSrs.status !== 'new' && nextSrs.nextReviewAt === null) {
          if (dueSampleIds.has(card.id)) {
            nextSrs.nextReviewAt = now - (index + 1) * HOUR_MS;
            nextSrs.lastReviewedAt = now - Math.max(1, nextSrs.interval) * DAY_MS;
          } else {
            nextSrs.nextReviewAt = now + Math.max(1, nextSrs.interval) * DAY_MS;
            nextSrs.lastReviewedAt = now - DAY_MS;
          }
        }

        return {
          ...card,
          srs: nextSrs,
        };
      });

      const masteredCount = seededCards.filter(
        (card) => card.srs.status === 'mastered',
      ).length;

      const seededDeck: Deck = {
        id: SAMPLE_DECK_INFO.id,
        title: SAMPLE_DECK_INFO.title,
        description: SAMPLE_DECK_INFO.description,
        cardCount: seededCards.length,
        masteredCount,
        createdAt: SAMPLE_DECK_INFO.createdAt,
        updatedAt: SAMPLE_DECK_INFO.updatedAt,
      };

      writeJson(STORAGE_KEYS.DECKS, [seededDeck]);
      writeJson(cardsStorageKey(seededDeck.id), seededCards);
    }

    writeRawItem(STORAGE_KEYS.SEEDED, '1');
  }

  private readDecksSync(): Deck[] {
    this.ensureSeeded();
    const raw = readJson<unknown>(STORAGE_KEYS.DECKS, []);
    if (!Array.isArray(raw)) return [];
    const decks: Deck[] = [];
    for (const item of raw) {
      const normalized = normalizeDeck(item);
      if (normalized) decks.push(normalized);
    }
    return decks;
  }

  private writeDecksSync(decks: Deck[]): void {
    writeJson(STORAGE_KEYS.DECKS, decks);
  }

  private readCardsSync(deckId: string): Card[] {
    this.ensureSeeded();
    const raw = readJson<unknown>(cardsStorageKey(deckId), []);
    if (!Array.isArray(raw)) return [];
    const cards: Card[] = [];
    for (const item of raw) {
      const normalized = normalizeCard(item);
      if (normalized) cards.push(normalized);
    }
    return cards;
  }

  private writeCardsAndSyncDeck(deckId: string, cards: Card[]): void {
    writeJson(cardsStorageKey(deckId), cards);

    const decks = this.readDecksSync();
    const index = decks.findIndex((deck) => deck.id === deckId);
    if (index === -1) return;

    const masteredCount = cards.filter(
      (card) => card.srs.status === 'mastered',
    ).length;

    decks[index] = {
      ...decks[index],
      cardCount: cards.length,
      masteredCount,
      updatedAt: Date.now(),
    };

    this.writeDecksSync(decks);
  }

  // Deck CRUD
  async getDecks(): Promise<Deck[]> {
    const decks = this.readDecksSync();
    return [...decks].sort((a, b) => b.updatedAt - a.updatedAt);
  }

  async getDeckById(deckId: string): Promise<Deck | null> {
    const decks = this.readDecksSync();
    return decks.find((deck) => deck.id === deckId) ?? null;
  }

  async createDeck(input: CreateDeckInput): Promise<Deck> {
    const decks = this.readDecksSync();
    const now = Date.now();
    const title = input.title.trim();
    if (!title) {
      throw new Error('Tên bộ từ không được để trống.');
    }

    const newDeck: Deck = {
      id: generateId(),
      title,
      description: input.description.trim(),
      cardCount: 0,
      masteredCount: 0,
      createdAt: now,
      updatedAt: now,
    };

    decks.unshift(newDeck);
    this.writeDecksSync(decks);
    writeJson(cardsStorageKey(newDeck.id), []);
    return newDeck;
  }

  async updateDeck(deckId: string, updates: UpdateDeckInput): Promise<Deck> {
    const decks = this.readDecksSync();
    const index = decks.findIndex((deck) => deck.id === deckId);
    if (index === -1) {
      throw new Error('Không tìm thấy bộ từ cần cập nhật.');
    }

    const current = decks[index];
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

    decks[index] = updatedDeck;
    this.writeDecksSync(decks);
    return updatedDeck;
  }

  async deleteDeck(deckId: string): Promise<void> {
    const decks = this.readDecksSync();
    const nextDecks = decks.filter((deck) => deck.id !== deckId);
    this.writeDecksSync(nextDecks);
    removeRawItem(cardsStorageKey(deckId));
  }

  // Card CRUD
  async getCardsByDeck(deckId: string): Promise<Card[]> {
    return this.readCardsSync(deckId);
  }

  async getCardById(deckId: string, cardId: string): Promise<Card | null> {
    const cards = this.readCardsSync(deckId);
    return cards.find((card) => card.id === cardId) ?? null;
  }

  async createCard(deckId: string, input: ImportCardInput): Promise<Card> {
    const deck = await this.getDeckById(deckId);
    if (!deck) {
      throw new Error('Không tìm thấy bộ từ để thêm thẻ.');
    }

    const cards = this.readCardsSync(deckId);
    const newCard = buildCardFromInput(input, Date.now());
    const nextCards = [...cards, newCard];
    this.writeCardsAndSyncDeck(deckId, nextCards);
    return newCard;
  }

  async createCards(deckId: string, inputs: ImportCardInput[]): Promise<Card[]> {
    const deck = await this.getDeckById(deckId);
    if (!deck) {
      throw new Error('Không tìm thấy bộ từ để nhập thẻ.');
    }

    if (inputs.length === 0) return [];

    const cards = this.readCardsSync(deckId);
    const baseTime = Date.now();
    const createdCards = inputs.map((input, idx) =>
      buildCardFromInput(input, baseTime + idx),
    );
    const nextCards = [...cards, ...createdCards];
    this.writeCardsAndSyncDeck(deckId, nextCards);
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

    const cards = this.readCardsSync(deckId);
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
        srs: updates.srs ? normalizeSRS(updates.srs) : card.srs,
        updatedAt: now,
      };

      updatedCards.push(updatedCard);
      return updatedCard;
    });

    if (updatedCards.length > 0) {
      this.writeCardsAndSyncDeck(deckId, nextCards);
    }

    return updatedCards;
  }

  async updateCardsBatch(
    deckId: string,
    items: BulkCardUpdateItem[],
  ): Promise<Card[]> {
    return this.updateCards(deckId, items);
  }

  async deleteCard(deckId: string, cardId: string): Promise<void> {
    const cards = this.readCardsSync(deckId);
    const nextCards = cards.filter((card) => card.id !== cardId);
    this.writeCardsAndSyncDeck(deckId, nextCards);
  }

  async getAllDueCards(now = Date.now()): Promise<CardWithDeck[]> {
    const decks = this.readDecksSync();
    const dueItems: CardWithDeck[] = [];

    for (const deck of decks) {
      const cards = this.readCardsSync(deck.id);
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
    const decks = this.readDecksSync();
    const summaries: Record<string, DeckCardSummary> = {};
    let decksChanged = false;

    const syncedDecks = decks.map((deck) => {
      const cards = this.readCardsSync(deck.id);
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

      if (deck.cardCount !== cards.length || deck.masteredCount !== masteredCount) {
        decksChanged = true;
        return {
          ...deck,
          cardCount: cards.length,
          masteredCount,
        };
      }

      return deck;
    });

    if (decksChanged) {
      this.writeDecksSync(syncedDecks);
    }

    return summaries;
  }

  // User Settings
  async getSettings(): Promise<UserSettings> {
    const raw = readJson<unknown>(STORAGE_KEYS.SETTINGS, null);
    return normalizeSettings(raw);
  }

  async updateSettings(updates: Partial<UserSettings>): Promise<UserSettings> {
    const current = normalizeSettings(
      readJson<unknown>(STORAGE_KEYS.SETTINGS, null),
    );
    const merged = normalizeSettings({ ...current, ...updates });
    writeJson(STORAGE_KEYS.SETTINGS, merged);
    writeRawItem(STORAGE_KEYS.THEME, merged.theme);
    return merged;
  }

  // User Stats
  async getStats(): Promise<UserStats> {
    const raw = readJson<unknown>(STORAGE_KEYS.STATS, null);
    return normalizeStats(raw);
  }

  async updateStats(updates: Partial<UserStats>): Promise<UserStats> {
    const current = normalizeStats(readJson<unknown>(STORAGE_KEYS.STATS, null));
    const merged = normalizeStats({
      ...current,
      ...updates,
      history: updates.history
        ? { ...current.history, ...updates.history }
        : current.history,
    });
    writeJson(STORAGE_KEYS.STATS, merged);
    return merged;
  }
}
