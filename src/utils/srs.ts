import type { Card, SRSState } from '../types';

export type SRSGrade = 'again' | 'hard' | 'good' | 'easy';

export const MINUTE_MS = 60 * 1000;
export const HOUR_MS = 60 * MINUTE_MS;
export const DAY_MS = 24 * HOUR_MS;
export const MIN_EASE_FACTOR = 1.3;
export const DEFAULT_EASE_FACTOR = 2.5;
export const MASTERED_INTERVAL_DAYS = 21;

function roundEaseFactor(value: number): number {
  return Math.max(MIN_EASE_FACTOR, Number(value.toFixed(2)));
}

/**
 * Thuật toán SRS SM-2 cải tiến (hàm thuần, không phụ thuộc React).
 * Bất biến bắt buộc:
 * - easeFactor không bao giờ nhỏ hơn 1.3.
 * - Thẻ chỉ đạt trạng thái 'mastered' khi interval >= 21 ngày.
 */
export function calculateNextSRS(
  current: SRSState,
  grade: SRSGrade,
  now = Date.now(),
): SRSState {
  const prevEf = Math.max(
    MIN_EASE_FACTOR,
    current.easeFactor || DEFAULT_EASE_FACTOR,
  );
  const prevInterval = Math.max(0, current.interval || 0);
  const prevReps = Math.max(0, current.repetitions || 0);
  const prevLapses = Math.max(0, current.lapses || 0);

  if (grade === 'again') {
    return {
      status: 'learning',
      easeFactor: roundEaseFactor(prevEf - 0.2),
      interval: 0,
      repetitions: 0,
      lapses: prevLapses + 1,
      nextReviewAt: now + 10 * MINUTE_MS,
      lastReviewedAt: now,
    };
  }

  if (grade === 'hard') {
    const easeFactor = roundEaseFactor(prevEf - 0.15);
    const interval =
      prevInterval === 0 ? 1 : Math.max(1, Math.round(prevInterval * 1.2));
    return {
      status: interval >= MASTERED_INTERVAL_DAYS ? 'mastered' : 'review',
      easeFactor,
      interval,
      repetitions: prevReps + 1,
      lapses: prevLapses,
      nextReviewAt: now + interval * DAY_MS,
      lastReviewedAt: now,
    };
  }

  if (grade === 'good') {
    const easeFactor = prevEf;
    let interval: number;
    if (prevReps === 0 || prevInterval === 0) {
      interval = 1;
    } else if (prevReps === 1) {
      interval = 6;
    } else {
      interval = Math.max(prevInterval + 1, Math.round(prevInterval * prevEf));
    }

    return {
      status: interval >= MASTERED_INTERVAL_DAYS ? 'mastered' : 'review',
      easeFactor,
      interval,
      repetitions: prevReps + 1,
      lapses: prevLapses,
      nextReviewAt: now + interval * DAY_MS,
      lastReviewedAt: now,
    };
  }

  // grade === 'easy'
  const easeFactor = roundEaseFactor(prevEf + 0.15);
  let interval: number;
  if (prevReps === 0 || prevInterval === 0) {
    interval = 4;
  } else if (prevReps === 1) {
    interval = Math.max(7, Math.round(Math.max(6, prevInterval * prevEf) * 1.3));
  } else {
    const goodInterval = Math.max(
      prevInterval + 1,
      Math.round(prevInterval * prevEf),
    );
    interval = Math.max(
      goodInterval + 1,
      Math.round(prevInterval * prevEf * 1.3),
    );
  }

  return {
    status: interval >= MASTERED_INTERVAL_DAYS ? 'mastered' : 'review',
    easeFactor,
    interval,
    repetitions: prevReps + 1,
    lapses: prevLapses,
    nextReviewAt: now + interval * DAY_MS,
    lastReviewedAt: now,
  };
}

/**
 * Tốt nghiệp thẻ mới sang 'review' sau khi hoàn tất cả 3 chặng trong GuidedStudyView.
 */
export function graduateNewCardToReview(
  current: SRSState,
  now = Date.now(),
): SRSState {
  return {
    status: 'review',
    easeFactor: Math.max(
      MIN_EASE_FACTOR,
      current.easeFactor || DEFAULT_EASE_FACTOR,
    ),
    interval: 1,
    repetitions: 1,
    lapses: Math.max(0, current.lapses || 0),
    lastReviewedAt: now,
    nextReviewAt: now + DAY_MS,
  };
}

/**
 * Kiểm tra thẻ có đang đến hạn ôn tập SRS hay không.
 */
export function isCardDue(card: Card, now = Date.now()): boolean {
  return (
    card.srs.status !== 'new' &&
    card.srs.nextReviewAt !== null &&
    card.srs.nextReviewAt <= now
  );
}

/**
 * Định dạng nhãn khoảng thời gian ôn bằng tiếng Việt gọn gàng cho nút đánh giá SRS.
 */
export function formatIntervalLabel(intervalDays: number): string {
  if (intervalDays <= 0) {
    return '10 phút';
  }
  if (intervalDays < 30) {
    return `${intervalDays} ngày`;
  }
  if (intervalDays < 365) {
    const months = Number((intervalDays / 30).toFixed(1));
    return `${months} tháng`;
  }
  const years = Number((intervalDays / 365).toFixed(1));
  return `${years} năm`;
}

/**
 * Xem trước nhãn thời gian ôn dự kiến trên cả 4 nút đánh giá SM-2.
 */
export function previewSRSIntervals(
  current: SRSState,
  now = Date.now(),
): Record<SRSGrade, string> {
  return {
    again: formatIntervalLabel(calculateNextSRS(current, 'again', now).interval),
    hard: formatIntervalLabel(calculateNextSRS(current, 'hard', now).interval),
    good: formatIntervalLabel(calculateNextSRS(current, 'good', now).interval),
    easy: formatIntervalLabel(calculateNextSRS(current, 'easy', now).interval),
  };
}

/**
 * Nhãn trạng thái hạn ôn kế tiếp dùng trong danh sách từ vựng.
 */
export function formatNextReviewLabel(
  srs: SRSState,
  now = Date.now(),
): string {
  if (srs.status === 'new') {
    return 'Chưa học';
  }
  if (srs.nextReviewAt === null) {
    return 'Chưa có lịch';
  }
  if (srs.nextReviewAt <= now) {
    return 'Đến hạn';
  }

  const diffMs = srs.nextReviewAt - now;
  if (diffMs < HOUR_MS) {
    const mins = Math.max(1, Math.ceil(diffMs / MINUTE_MS));
    return `Ôn sau ${mins} phút`;
  }
  if (diffMs < DAY_MS) {
    const hours = Math.max(1, Math.ceil(diffMs / HOUR_MS));
    return `Ôn sau ${hours} giờ`;
  }
  const days = Math.max(1, Math.round(diffMs / DAY_MS));
  return `Ôn sau ${formatIntervalLabel(days)}`;
}
