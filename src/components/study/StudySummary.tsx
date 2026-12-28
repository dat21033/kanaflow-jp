import { motion } from 'framer-motion';
import {
  ArrowLeft,
  CheckCircle2,
  RotateCcw,
  Sparkles,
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
    ? 'Xuất sắc! Đúng tuyệt đối 100%'
    : accuracy >= 80
      ? 'Làm tốt lắm! Bạn đã nắm khá vững'
      : accuracy >= 50
        ? 'Hoàn thành phiên học!'
        : 'Cố lên nhé! Ôn lại các từ sai sẽ nhớ rất nhanh';

  const Icon = isPerfect ? Trophy : accuracy >= 50 ? Sparkles : Target;

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.96, y: 8 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="w-full space-y-5"
    >
      <Card padding="lg" className="space-y-6 text-center shadow-md">
        <div
          className={
            isPerfect
              ? 'mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-100 text-[#F59E0B] dark:bg-amber-500/15'
              : accuracy >= 50
                ? 'mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-100 text-[#22C55E] dark:bg-emerald-500/15'
                : 'mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-indigo-100 text-[#4F46E5] dark:bg-indigo-500/15 dark:text-indigo-300'
          }
        >
          <Icon className="h-8 w-8" aria-hidden="true" />
        </div>

        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-center gap-2">
            <Badge variant="primary">{modeLabel}</Badge>
            <Badge variant={accuracy >= 80 ? 'success' : 'warning'}>
              Độ chính xác {accuracy}%
            </Badge>
          </div>
          <h1 className="text-2xl font-extrabold text-[#0F172A] sm:text-3xl dark:text-[#F8FAFC]">
            {heading}
          </h1>
          <p className="mx-auto max-w-md text-sm text-slate-600 dark:text-slate-400">
            Bộ từ &ldquo;{deckTitle}&rdquo;
          </p>
        </div>

        {/* Thống kê điểm số */}
        <div className="mx-auto grid max-w-md grid-cols-3 gap-2.5 sm:gap-3">
          <div className="rounded-2xl border border-[#E2E8F0] bg-slate-50 px-3 py-3 dark:border-[#334155] dark:bg-slate-800/60">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Đúng
            </p>
            <p className="mt-0.5 text-xl font-extrabold tabular-nums text-[#22C55E] sm:text-2xl">
              {clampedCorrect}/{totalCount}
            </p>
          </div>

          <div className="rounded-2xl border border-[#E2E8F0] bg-slate-50 px-3 py-3 dark:border-[#334155] dark:bg-slate-800/60">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Chính xác
            </p>
            <p className="mt-0.5 text-xl font-extrabold tabular-nums text-[#4F46E5] sm:text-2xl dark:text-indigo-300">
              {accuracy}%
            </p>
          </div>

          <div className="rounded-2xl border border-[#E2E8F0] bg-slate-50 px-3 py-3 dark:border-[#334155] dark:bg-slate-800/60">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Cần ôn
            </p>
            <p className="mt-0.5 text-xl font-extrabold tabular-nums text-[#EF4444] sm:text-2xl">
              {wrongCards.length}
            </p>
          </div>
        </div>

        {/* Cụm nút hành động chính */}
        <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:justify-center">
          {wrongCards.length > 0 && onReviewWrong ? (
            <Button variant="primary" size="lg" onClick={onReviewWrong}>
              <RotateCcw className="h-5 w-5" aria-hidden="true" />
              <span>Ôn lại {wrongCards.length} từ làm sai</span>
            </Button>
          ) : (
            <Button variant="primary" size="lg" onClick={onRestartAll}>
              <RotateCcw className="h-5 w-5" aria-hidden="true" />
              <span>Học lại toàn bộ</span>
            </Button>
          )}

          {wrongCards.length > 0 && (
            <Button variant="secondary" size="lg" onClick={onRestartAll}>
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>Học lại toàn bộ</span>
            </Button>
          )}

          <Button variant="secondary" size="lg" onClick={onBackToDeck}>
            <ArrowLeft className="h-5 w-5" aria-hidden="true" />
            <span>Quay về bộ từ</span>
          </Button>
        </div>
      </Card>

      {/* Danh sách từ làm sai */}
      {wrongCards.length > 0 ? (
        <Card padding="md" className="space-y-3.5 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-extrabold text-[#0F172A] dark:text-[#F8FAFC]">
              Danh sách từ cần ôn lại ({wrongCards.length})
            </h2>
            <Badge variant="danger">Làm sai</Badge>
          </div>

          <ul className="divide-y divide-[#E2E8F0] dark:divide-[#334155]">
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
                        className="text-lg font-bold text-[#0F172A] dark:text-[#F8FAFC]"
                        rtClassName="text-[0.58em] font-medium text-indigo-600/90 dark:text-indigo-300"
                      />
                      {card.kanji && (
                        <span className="font-jp text-xs font-medium text-slate-500 dark:text-slate-400">
                          {card.kana}
                        </span>
                      )}
                    </div>
                    <p className="truncate text-sm font-semibold text-[#4F46E5] dark:text-indigo-300">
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
        <div className="flex items-center justify-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50/80 px-4 py-3 text-sm font-semibold text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200">
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Không có từ nào làm sai trong lượt này!</span>
        </div>
      )}
    </motion.div>
  );
}
