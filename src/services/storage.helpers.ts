import type {
  Card,
  Deck,
  ImportCardInput,
  SRSState,
  ThemeMode,
  UserSettings,
  UserStats,
} from '../types';
import {
  createDefaultSRSState,
  DEFAULT_USER_SETTINGS,
  DEFAULT_USER_STATS,
} from './localStorage.service';

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function generateStorageId(): string {
  if (
    typeof crypto !== 'undefined' &&
    typeof crypto.randomUUID === 'function'
  ) {
    return crypto.randomUUID();
  }
  const randomPart = Math.random().toString(36).slice(2, 10);
  return `kf-${Date.now().toString(36)}-${randomPart}`;
}

export function normalizeString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback;
}

export function normalizeNumber(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

export function normalizeNullableNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

export function detectFallbackTheme(): ThemeMode {
  if (typeof window === 'undefined') return 'light';
  try {
    const stored = window.localStorage.getItem('kanaflow_theme');
    if (stored === 'light' || stored === 'dark') {
      return stored;
    }
  } catch {
    // Bỏ qua nếu localStorage bị chặn
  }
  if (
    window.matchMedia &&
    window.matchMedia('(prefers-color-scheme: dark)').matches
  ) {
    return 'dark';
  }
  return 'light';
}

export function normalizeSRSState(raw: unknown): SRSState {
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

export function normalizeCardData(raw: unknown, fallbackId?: string): Card | null {
  if (!isRecord(raw)) return null;
  const id = normalizeString(raw.id, fallbackId ?? '').trim();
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
    srs: normalizeSRSState(raw.srs),
  };
}

export function normalizeDeckData(raw: unknown, fallbackId?: string): Deck | null {
  if (!isRecord(raw)) return null;
  const id = normalizeString(raw.id, fallbackId ?? '').trim();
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

export function normalizeSettingsData(raw: unknown): UserSettings {
  const defaultTheme = detectFallbackTheme();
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

export function normalizeStatsData(raw: unknown): UserStats {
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

export function buildNewCardFromInput(
  input: ImportCardInput,
  now: number,
): Card {
  const kanji = input.kanji.trim();
  const kana = input.kana.trim();
  const furigana = input.furigana.trim() || kanji || kana;

  return {
    id: generateStorageId(),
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
