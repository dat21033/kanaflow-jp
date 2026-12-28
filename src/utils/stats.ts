import type { UserStats } from '../types';

export type StudyActivityKind = 'review' | 'learn';

export interface ActivityDay {
  dateKey: string;
  shortLabel: string;
  count: number;
  isToday: boolean;
}

const WEEKDAY_SHORT_LABELS = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'] as const;

/**
 * Tạo chuỗi ngày YYYY-MM-DD theo múi giờ địa phương.
 * Tuyệt đối không dùng toISOString().slice(0, 10) để tránh lệch ngày UTC+7.
 */
export function getLocalDateKey(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Lấy chuỗi ngày liền trước (YYYY-MM-DD) theo giờ địa phương.
 */
export function getPreviousDateKey(dateKey: string): string {
  const parts = dateKey.split('-');
  const year = Number.parseInt(parts[0] ?? '', 10);
  const month = Number.parseInt(parts[1] ?? '', 10);
  const day = Number.parseInt(parts[2] ?? '', 10);

  if (
    !Number.isFinite(year) ||
    !Number.isFinite(month) ||
    !Number.isFinite(day)
  ) {
    const fallback = new Date();
    fallback.setDate(fallback.getDate() - 1);
    return getLocalDateKey(fallback);
  }

  const localDate = new Date(year, month - 1, day);
  localDate.setDate(localDate.getDate() - 1);
  return getLocalDateKey(localDate);
}

/**
 * Chuẩn hóa thống kê người dùng theo ngày hôm nay:
 * - Nếu sang ngày mới: reset todayReviewedCount và todayLearnedCount về 0.
 * - Nếu đứt chuỗi (lastStudyDate khác hôm nay và khác hôm qua): reset currentStreak về 0,
 *   nhưng vẫn giữ nguyên longestStreak và history.
 */
export function normalizeStatsForToday(
  stats: UserStats,
  now = new Date(),
): UserStats {
  const today = getLocalDateKey(now);
  const yesterday = getPreviousDateKey(today);
  const isToday = stats.lastStudyDate === today;
  const isStreakAlive = isToday || stats.lastStudyDate === yesterday;

  return {
    currentStreak: isStreakAlive ? Math.max(0, stats.currentStreak) : 0,
    longestStreak: Math.max(0, stats.longestStreak),
    lastStudyDate: stats.lastStudyDate,
    todayReviewedCount: isToday ? Math.max(0, stats.todayReviewedCount) : 0,
    todayLearnedCount: isToday ? Math.max(0, stats.todayLearnedCount) : 0,
    history: { ...stats.history },
  };
}

/**
 * Ghi nhận hoạt động học mới ('learn') hoặc ôn tập ('review') vào UserStats,
 * tự động cập nhật chuỗi ngày học (Streak), kỷ lục và lịch sử ngày.
 */
export function recordStudyActivity(
  stats: UserStats,
  kind: StudyActivityKind,
  amount = 1,
  now = new Date(),
): UserStats {
  const normalized = normalizeStatsForToday(stats, now);
  const safeAmount = Math.max(0, Math.floor(amount));
  if (safeAmount === 0) {
    return normalized;
  }

  const today = getLocalDateKey(now);
  const yesterday = getPreviousDateKey(today);

  let nextStreak: number;
  if (normalized.lastStudyDate === today) {
    nextStreak = Math.max(1, normalized.currentStreak);
  } else if (normalized.lastStudyDate === yesterday) {
    nextStreak = Math.max(1, normalized.currentStreak + 1);
  } else {
    nextStreak = 1;
  }

  const nextHistory: Record<string, number> = {
    ...normalized.history,
    [today]: (normalized.history[today] ?? 0) + safeAmount,
  };

  return {
    currentStreak: nextStreak,
    longestStreak: Math.max(normalized.longestStreak, nextStreak),
    lastStudyDate: today,
    todayReviewedCount:
      normalized.todayReviewedCount + (kind === 'review' ? safeAmount : 0),
    todayLearnedCount:
      normalized.todayLearnedCount + (kind === 'learn' ? safeAmount : 0),
    history: nextHistory,
  };
}

/**
 * Trả về mảng `days` ngày gần nhất (tính đến hôm nay theo giờ địa phương)
 * để hiển thị biểu đồ hoạt động trên Dashboard.
 */
export function getRecentActivityDays(
  stats: UserStats,
  days = 7,
  now = new Date(),
): ActivityDay[] {
  const safeDays = Math.max(1, Math.floor(days));
  const result: ActivityDay[] = [];

  for (let offset = safeDays - 1; offset >= 0; offset -= 1) {
    const date = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() - offset,
    );
    const dateKey = getLocalDateKey(date);
    const shortLabel = WEEKDAY_SHORT_LABELS[date.getDay()] ?? 'T2';
    const rawCount = stats.history[dateKey] ?? 0;

    result.push({
      dateKey,
      shortLabel,
      count: Number.isFinite(rawCount) && rawCount > 0 ? rawCount : 0,
      isToday: offset === 0,
    });
  }

  return result;
}
