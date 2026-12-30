import { motion } from 'framer-motion';
import {
  ArrowLeft,
  CheckCircle2,
  RotateCcw,
  Target,
  Trophy,
} from 'lucide-react';
import type { Card as VocabCard } from '../../types';
import type { SpeechRate } from '../../utils/speech';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { AudioButton } from './AudioButton';
import { FuriganaText } from './FuriganaText';

export interface StudySummaryProps {
  modeLabel: string;
  deckTitle: string;
  totalCount: number;
  correctCount: number;
  wrongCards: VocabCard[];
  showFurigana: boolean;
  isSpeechSupported: boolean;
  speechTooltip?: string;
  activeAudioKey: string | null;
  onSpeakCard: (card: VocabCard, rate: SpeechRate) => void;
  onReviewWrong?: () => void;
  onRestartAll: () => void;
  onBackToDeck: () => void;
}

export function StudySummary({
  modeLabel,
  deckTitle,
  totalCount,
  correctCount,
  wrongCards,
  showFurigana,
  isSpeechSupported,
  speechTooltip,
  activeAudioKey,
  onSpeakCard,
  onReviewWrong,
  onRestartAll,
  onBackToDeck,
}: StudySummaryProps) {
  const safeTotal = Math.max(1, totalCount);
  const clampedCorrect = Math.min(safeTotal, Math.max(0, correctCount));
  const accuracy = Math.round((clampedCorrect / safeTotal) * 100);
  const isPerfect = wrongCards.length === 0 && clampedCorrect === totalCount;

  const heading = isPerfect
    ? 'Xuất sắc — Đúng trọn vẹn 100%'
    : accuracy >= 80
      ? 'Làm tốt lắm, bạn đã nắm khá vững'
      : accuracy >= 50
        ? 'Hoàn thành phiên luyện tập'
        : 'Ôn lại vài từ chưa nhớ để khắc sâu hơn';

  const Icon = isPerfect ? Trophy : accuracy >= 50 ? CheckCircle2 : Target;

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.96, y: 8 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
      className="w-full space-y-5"
    >
      <Card padding="lg" className="space-y-6 text-center">
        <div
          className={
            isPerfect
              ? 'mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--warning-tint)] text-[var(--warning)]'
              : accuracy >= 50
                ? 'mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--success-tint)] text-[var(--success)]'
                : 'mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--accent-tint)] text-[var(--accent)]'
          }
        >
          <Icon className="h-7 w-7" strokeWidth={1.75} aria-hidden="true" />
        </div>

        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-center gap-2">
            <Badge variant="primary">{modeLabel}</Badge>
            <Badge
              variant={accuracy >= 80 ? 'success' : 'warning'}
              className="font-mono-num"
            >
              Chính xác {accuracy}%
            </Badge>
          </div>
          <h1 className="font-display text-2xl font-semibold text-[var(--ink-primary)] sm:text-[28px]">
            {heading}
          </h1>
          <p className="mx-auto max-w-md text-sm text-[var(--ink-secondary)]">
            Bộ từ &ldquo;{deckTitle}&rdquo;
          </p>
        </div>

        {/* Thống kê điểm số phân tách bằng hairline */}
        <div className="mx-auto grid max-w-md grid-cols-3 divide-x divide-[var(--border-hairline)] overflow-hidden rounded-[14px] border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/65">
          <div className="px-3 py-3.5">
            <p className="text-xs text-[var(--ink-muted)]">Đúng</p>
            <p className="font-mono-num mt-1 text-xl font-semibold text-[var(--success)] sm:text-2xl">
              {clampedCorrect}/{totalCount}
            </p>
          </div>

          <div className="px-3 py-3.5">
            <p className="text-xs text-[var(--ink-muted)]">Chính xác</p>
            <p className="font-mono-num mt-1 text-xl font-semibold text-[var(--accent)] sm:text-2xl">
              {accuracy}%
            </p>
          </div>

          <div className="px-3 py-3.5">
            <p className="text-xs text-[var(--ink-muted)]">Cần ôn</p>
            <p className="font-mono-num mt-1 text-xl font-semibold text-[var(--danger)] sm:text-2xl">
              {wrongCards.length}
            </p>
          </div>
        </div>

        {/* Cụm nút hành động chính */}
        <div className="flex flex-col gap-2.5 pt-1 sm:flex-row sm:justify-center">
          {wrongCards.length > 0 && onReviewWrong ? (
            <Button variant="primary" size="lg" onClick={onReviewWrong}>
              <RotateCcw className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              <span>Ôn lại {wrongCards.length} từ làm sai</span>
            </Button>
          ) : (
            <Button variant="primary" size="lg" onClick={onRestartAll}>
              <RotateCcw className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              <span>Học lại toàn bộ</span>
            </Button>
          )}

          {wrongCards.length > 0 && (
            <Button variant="secondary" size="lg" onClick={onRestartAll}>
              <RotateCcw className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              <span>Học lại toàn bộ</span>
            </Button>
          )}

          <Button variant="ghost" size="lg" onClick={onBackToDeck}>
            <ArrowLeft className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            <span>Quay về bộ từ</span>
          </Button>
        </div>
      </Card>

      {/* Danh sách từ làm sai */}
      {wrongCards.length > 0 ? (
        <Card padding="md" className="space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-base font-semibold text-[var(--ink-primary)]">
              Danh sách từ cần ôn lại{' '}
              <span className="font-mono-num text-sm font-normal text-[var(--ink-muted)]">
                ({wrongCards.length})
              </span>
            </h2>
            <Badge variant="danger">Làm sai</Badge>
          </div>

          <ul className="divide-y divide-[var(--border-subtle)]">
            {wrongCards.map((card) => {
              const displayWord = card.furigana || card.kanji || card.kana;
              const normalKey = `word-normal-${card.id}`;

              return (
                <li
                  key={card.id}
                  className="flex items-center justify-between gap-3 py-3 first:pt-1 last:pb-1"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                      <FuriganaText
                        text={displayWord}
                        showFurigana={showFurigana}
                        className="text-lg font-medium text-[var(--ink-primary)]"
                        rtClassName="text-[0.56em] font-normal text-[var(--accent)]"
                      />
                      {card.kanji && (
                        <span className="font-jp text-xs text-[var(--ink-muted)]">
                          {card.kana}
                        </span>
                      )}
                    </div>
                    <p className="truncate text-sm font-medium text-[var(--accent)]">
                      {card.meaning}
                    </p>
                  </div>

                  <AudioButton
                    rate={1.0}
                    size="sm"
                    showLabel={false}
                    disabled={!isSpeechSupported}
                    isPlaying={activeAudioKey === normalKey}
                    onPlay={() => onSpeakCard(card, 1.0)}
                    ariaLabel={`Nghe lại từ ${card.kana}`}
                    title={speechTooltip ?? `Nghe phát âm ${card.kana} (1.0x)`}
                  />
                </li>
              );
            })}
          </ul>
        </Card>
      ) : (
        <div className="flex items-center justify-center gap-2 rounded-[14px] border border-[var(--success-border)] bg-[var(--success-tint)] px-4 py-3 text-sm font-medium text-[var(--success)]">
          <CheckCircle2 className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <span>Không có từ nào làm sai trong lượt này!</span>
        </div>
      )}
    </motion.div>
  );
}
