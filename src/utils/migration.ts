import type { FirestoreStorageService } from '../services/firestore.service';
import type { LocalStorageService } from '../services/localStorage.service';
import type { Card, Deck, UserStats } from '../types';
import { getLocalDateKey, normalizeStatsForToday } from './stats';

export type MigrationFlagStatus = 'merged' | 'dismissed';

export interface LocalMigrationSummary {
  deckCount: number;
  cardCount: number;
}

export interface PlannedNewDeck {
  deck: Deck;
  cards: Card[];
}

export interface PlannedCardAppend {
  targetDeck: Deck;
  existingCloudCards: Card[];
  cardsToAdd: Card[];
}

export interface DeckMigrationPlan {
  decksToCreate: PlannedNewDeck[];
  cardsToAppend: PlannedCardAppend[];
  skippedCardsCount: number;
  totalNewDecks: number;
  totalNewCards: number;
}

export interface MigrationExecutionResult {
  createdDecksCount: number;
  addedCardsCount: number;
  skippedCardsCount: number;
  statsMerged: boolean;
  settingsCopied: boolean;
}

const MIGRATION_FLAG_PREFIX = 'kanaflow_migrated_';

export function getMigrationFlagKey(uid: string): string {
  return `${MIGRATION_FLAG_PREFIX}${uid}`;
}

export function getMigrationStatus(uid: string): MigrationFlagStatus | null {
  if (typeof window === 'undefined' || !uid) return null;
  try {
    const raw = window.localStorage.getItem(getMigrationFlagKey(uid));
    if (raw === 'merged' || raw === 'dismissed') {
      return raw;
    }
    return null;
  } catch {
    return null;
  }
}

export function setMigrationStatus(
  uid: string,
  status: MigrationFlagStatus,
): void {
  if (typeof window === 'undefined' || !uid) return;
  try {
    window.localStorage.setItem(getMigrationFlagKey(uid), status);
  } catch {
    // Bỏ qua nếu bộ nhớ trình duyệt bị chặn
  }
}

/**
 * Chuẩn hóa khóa định danh nội dung thẻ (kanji + kana) để chống trùng lặp khi gộp
 * mà không gộp nhầm từ đồng âm khác Kanji (VD: 橋 はし và 箸 はし).
 */
export function getCardContentKey(card: Pick<Card, 'kanji' | 'kana'>): string {
  return `${card.kanji.trim().toLowerCase()}::${card.kana.trim().toLowerCase()}`;
}

function normalizeDeckTitleKey(title: string): string {
  return title.trim().toLowerCase();
}

/**
 * Hàm thuần gộp UserStats giữa Local và Cloud:
 * - Gộp `history`: mỗi ngày YYYY-MM-DD lấy Math.max để tránh cộng đúp khi đồng bộ lại.
 * - `longestStreak`: lấy Math.max.
 * - `currentStreak`: giữ theo ngày học gần nhất (cùng ngày lấy Math.max).
 * - `todayReviewedCount` / `todayLearnedCount`: lấy Math.max nếu cùng ngày hôm nay.
 */
export function mergeUserStats(
  local: UserStats,
  cloud: UserStats,
  now = new Date(),
): UserStats {
  const normLocal = normalizeStatsForToday(local, now);
  const normCloud = normalizeStatsForToday(cloud, now);
  const todayKey = getLocalDateKey(now);

  const mergedHistory: Record<string, number> = { ...normCloud.history };
  for (const [dateKey, localCount] of Object.entries(normLocal.history)) {
    const cloudCount = mergedHistory[dateKey] ?? 0;
    mergedHistory[dateKey] = Math.max(localCount, cloudCount);
  }

  let lastStudyDate: string | null = null;
  let currentStreak = 0;

  if (normLocal.lastStudyDate && normCloud.lastStudyDate) {
    if (normLocal.lastStudyDate === normCloud.lastStudyDate) {
      lastStudyDate = normLocal.lastStudyDate;
      currentStreak = Math.max(normLocal.currentStreak, normCloud.currentStreak);
    } else if (normLocal.lastStudyDate > normCloud.lastStudyDate) {
      lastStudyDate = normLocal.lastStudyDate;
      currentStreak = normLocal.currentStreak;
    } else {
      lastStudyDate = normCloud.lastStudyDate;
      currentStreak = normCloud.currentStreak;
    }
  } else if (normLocal.lastStudyDate) {
    lastStudyDate = normLocal.lastStudyDate;
    currentStreak = normLocal.currentStreak;
  } else if (normCloud.lastStudyDate) {
    lastStudyDate = normCloud.lastStudyDate;
    currentStreak = normCloud.currentStreak;
  }

  const localReviewedToday =
    normLocal.lastStudyDate === todayKey ? normLocal.todayReviewedCount : 0;
  const cloudReviewedToday =
    normCloud.lastStudyDate === todayKey ? normCloud.todayReviewedCount : 0;

  const localLearnedToday =
    normLocal.lastStudyDate === todayKey ? normLocal.todayLearnedCount : 0;
  const cloudLearnedToday =
    normCloud.lastStudyDate === todayKey ? normCloud.todayLearnedCount : 0;

  const longestStreak = Math.max(
    normLocal.longestStreak,
    normCloud.longestStreak,
    currentStreak,
  );

  return {
    currentStreak,
    longestStreak,
    lastStudyDate,
    todayReviewedCount: Math.max(localReviewedToday, cloudReviewedToday),
    todayLearnedCount: Math.max(localLearnedToday, cloudLearnedToday),
    history: mergedHistory,
  };
}

/**
 * Hàm thuần lập kế hoạch gộp các bộ từ và thẻ từ Local lên Cloud:
 * - So khớp bộ từ theo `deck.id` hoặc tên bộ (không phân biệt hoa/thường).
 * - Bộ chưa có trên Cloud -> tạo mới cùng toàn bộ thẻ (giữ nguyên id, srs, timestamps).
 * - Bộ đã có trên Cloud -> chỉ thêm các thẻ chưa tồn tại (so khớp theo id hoặc kanji::kana),
 *   tuyệt đối không ghi đè làm mất tiến độ SRS đã có trên Cloud.
 */
export function planDeckMigration(
  localDecks: Deck[],
  localCardsByDeck: Record<string, Card[]>,
  cloudDecks: Deck[],
  cloudCardsByDeck: Record<string, Card[]>,
): DeckMigrationPlan {
  const cloudById = new Map<string, Deck>();
  const cloudByTitle = new Map<string, Deck>();

  for (const deck of cloudDecks) {
    cloudById.set(deck.id, deck);
    const titleKey = normalizeDeckTitleKey(deck.title);
    if (titleKey && !cloudByTitle.has(titleKey)) {
      cloudByTitle.set(titleKey, deck);
    }
  }

  const decksToCreate: PlannedNewDeck[] = [];
  const cardsToAppend: PlannedCardAppend[] = [];
  let skippedCardsCount = 0;
  let totalNewCards = 0;

  for (const localDeck of localDecks) {
    const localCards = localCardsByDeck[localDeck.id] ?? [];
    const matchedCloudDeck =
      cloudById.get(localDeck.id) ??
      cloudByTitle.get(normalizeDeckTitleKey(localDeck.title));

    if (!matchedCloudDeck) {
      decksToCreate.push({
        deck: localDeck,
        cards: localCards,
      });
      totalNewCards += localCards.length;
      continue;
    }

    const existingCloudCards = cloudCardsByDeck[matchedCloudDeck.id] ?? [];
    const existingIds = new Set(existingCloudCards.map((card) => card.id));
    const existingContentKeys = new Set(
      existingCloudCards.map((card) => getCardContentKey(card)),
    );

    const cardsToAdd: Card[] = [];
    for (const localCard of localCards) {
      const contentKey = getCardContentKey(localCard);
      if (existingIds.has(localCard.id) || existingContentKeys.has(contentKey)) {
        skippedCardsCount += 1;
        continue;
      }

      existingIds.add(localCard.id);
      existingContentKeys.add(contentKey);
      cardsToAdd.push(localCard);
    }

    if (cardsToAdd.length > 0) {
      cardsToAppend.push({
        targetDeck: matchedCloudDeck,
        existingCloudCards,
        cardsToAdd,
      });
      totalNewCards += cardsToAdd.length;
    }
  }

  return {
    decksToCreate,
    cardsToAppend,
    skippedCardsCount,
    totalNewDecks: decksToCreate.length,
    totalNewCards,
  };
}

/**
 * Đọc tóm tắt dữ liệu đang lưu trên máy cục bộ.
 */
export async function getLocalMigrationSummary(
  localService: LocalStorageService,
): Promise<LocalMigrationSummary> {
  const decks = await localService.getDecks();
  const cardsCounts = await Promise.all(
    decks.map(async (deck) => (await localService.getCardsByDeck(deck.id)).length),
  );
  const cardCount = cardsCounts.reduce((sum, count) => sum + count, 0);

  return {
    deckCount: decks.length,
    cardCount,
  };
}

/**
 * Thực thi gộp toàn bộ dữ liệu từ LocalStorageService lên FirestoreStorageService.
 */
export async function migrateLocalToCloud(
  localService: LocalStorageService,
  cloudService: FirestoreStorageService,
): Promise<MigrationExecutionResult> {
  const [localDecks, localSettings, localStats, cloudDecks, cloudStats, hasCloudSettings] =
    await Promise.all([
      localService.getDecks(),
      localService.getSettings(),
      localService.getStats(),
      cloudService.getDecks(),
      cloudService.getStats(),
      cloudService.hasCloudSettings(),
    ]);

  const localCardsByDeck: Record<string, Card[]> = {};
  await Promise.all(
    localDecks.map(async (deck) => {
      localCardsByDeck[deck.id] = await localService.getCardsByDeck(deck.id);
    }),
  );

  const cloudCardsByDeck: Record<string, Card[]> = {};
  await Promise.all(
    cloudDecks.map(async (deck) => {
      cloudCardsByDeck[deck.id] = await cloudService.getCardsByDeck(deck.id);
    }),
  );

  const plan = planDeckMigration(
    localDecks,
    localCardsByDeck,
    cloudDecks,
    cloudCardsByDeck,
  );

  for (const item of plan.decksToCreate) {
    await cloudService.saveMigratedDeckWithCards(item.deck, item.cards);
  }

  for (const item of plan.cardsToAppend) {
    await cloudService.appendMigratedCardsToDeck(
      item.targetDeck,
      item.existingCloudCards,
      item.cardsToAdd,
    );
  }

  const mergedStats = mergeUserStats(localStats, cloudStats);
  await cloudService.saveStats(mergedStats);

  let settingsCopied = false;
  if (!hasCloudSettings) {
    await cloudService.saveSettings(localSettings);
    settingsCopied = true;
  }

  return {
    createdDecksCount: plan.totalNewDecks,
    addedCardsCount: plan.totalNewCards,
    skippedCardsCount: plan.skippedCardsCount,
    statsMerged: true,
    settingsCopied,
  };
}
