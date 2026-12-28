import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Eye,
  Flame,
  Home,
  RotateCcw,
  Sparkles,
  Target,
  Trophy,
} from 'lucide-react';
import { useKeyboardShortcuts } from '../../hooks/useKeyboardShortcuts';
import { storageService } from '../../services/storage';
import type { CardWithDeck } from '../../services/storage.interface';
import type { Card as VocabCard, UserStats } from '../../types';
import { cn } from '../../utils/cn';
import type { SpeechRate } from '../../utils/speech';
import {
  calculateNextSRS,
  previewSRSIntervals,
  type SRSGrade,
} from '../../utils/srs';
import { normalizeStatsForToday, recordStudyActivity } from '../../utils/stats';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { Flashcard } from './Flashcard';

export interface SRSReviewViewProps {
  items: CardWithDeck[];
  isAllDecksMode: boolean;
  deckTitle: string;
  hasNewCardsInDeck: boolean;
  dailyGoal: number;
  showFurigana: boolean;
  showRomaji: boolean;
  autoPlayAudio: boolean;
  audioRate: SpeechRate;
  isSpeechSupported: boolean;
  speechTooltip?: string;
  activeAudioKey: string | null;
  shortcutsEnabled: boolean;
  onSpeakWord: (card: VocabCard, rate: SpeechRate) => void;
  onSpeakExample: (card: VocabCard, rate: SpeechRate) => void;
  onCancelSpeech: () => void;
  onEditCard: (card: VocabCard, deckId: string) => void;
  onCardGraded: (deckId: string, updatedCard: VocabCard) => void;
  onSwitchToGuided?: () => void;
  onBack: () => void;
  onGoHome: () => void;
  onProgressChange?: (current: number, total: number) => void;
  onCurrentCardChange?: (card: VocabCard | null, deckId: string | null) => void;
}

interface GradeButtonConfig {
  grade: SRSGrade;
  hotkey: string;
  label: string;
  buttonClass: string;
}

const GRADE_BUTTONS: GradeButtonConfig[] = [
  {
    grade: 'again',
    hotkey: '1',
    label: 'Quên',
    buttonClass:
      'bg-[#EF4444] text-white border-b-4 border-[#B91C1C] hover:bg-[#DC2626] active:border-b-0 active:translate-y-1 active:mb-1 dark:border-[#991B1B]',
  },
  {
    grade: 'hard',
    hotkey: '2',
    label: 'Khó',
    buttonClass:
      'bg-[#F59E0B] text-white border-b-4 border-[#B45309] hover:bg-[#D97706] active:border-b-0 active:translate-y-1 active:mb-1 dark:border-[#92400E]',
  },
  {
    grade: 'good',
    hotkey: '3',
    label: 'Tốt',
    buttonClass:
      'bg-[#4F46E5] text-white border-b-4 border-[#3730A3] hover:bg-[#4338CA] active:border-b-0 active:translate-y-1 active:mb-1 dark:border-[#312E81]',
  },
  {
    grade: 'easy',
    hotkey: '4',
    label: 'Dễ',
    buttonClass:
      'bg-[#22C55E] text-white border-b-4 border-[#15803D] hover:bg-[#16A34A] active:border-b-0 active:translate-y-1 active:mb-1 dark:border-[#166534]',
  },
];

function getItemKey(item: Pick<CardWithDeck, 'deckId'> & { card: { id: string } }): string {
  return `${item.deckId}::${item.card.id}`;
}

export function SRSReviewView({
  items,
  isAllDecksMode,
  deckTitle,
  hasNewCardsInDeck,
  dailyGoal,
  showFurigana,
  showRomaji,
  autoPlayAudio,
  audioRate,
  isSpeechSupported,
  speechTooltip,
  activeAudioKey,
  shortcutsEnabled,
  onSpeakWord,
  onSpeakExample,
  onCancelSpeech,
  onEditCard,
  onCardGraded,
  onSwitchToGuided,
  onBack,
  onGoHome,
  onProgressChange,
  onCurrentCardChange,
}: SRSReviewViewProps) {
  const [queue, setQueue] = useState<CardWithDeck[]>(() => items);
  const [sessionTotal, setSessionTotal] = useState<number>(() => items.length);
  const [completedKeys, setCompletedKeys] = useState<string[]>([]);
  const [requeuedKeys, setRequeuedKeys] = useState<string[]>([]);
  const [gradeCounts, setGradeCounts] = useState<Record<SRSGrade, number>>({
    again: 0,
    hard: 0,
    good: 0,
    easy: 0,
  });
  const [newlyMasteredCount, setNewlyMasteredCount] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [latestStats, setLatestStats] = useState<UserStats | null>(null);
  const [roundCounter, setRoundCounter] = useState(0);

  const autoPlayRef = useRef(autoPlayAudio);
  autoPlayRef.current = autoPlayAudio;
  const audioRateRef = useRef(audioRate);
  audioRateRef.current = audioRate;
  const completedSetRef = useRef<Set<string>>(new Set());

  // Đồng bộ nội dung thẻ khi người dùng Sửa nhanh hoặc Xóa thẻ ngay trong phiên SRS
  useEffect(() => {
    const itemMap = new Map<string, CardWithDeck>();
    for (const item of items) {
      itemMap.set(getItemKey(item), item);
    }

    setQueue((prev) =>
      prev
        .map((queuedItem) => {
          const updated = itemMap.get(getItemKey(queuedItem));
          return updated ?? null;
        })
        .filter((item): item is CardWithDeck => item !== null),
    );

    const remainingCompletedCount = completedKeys.filter((key) =>
      itemMap.has(key),
    ).length;
    setSessionTotal((prev) =>
      Math.min(prev, Math.max(remainingCompletedCount, items.length)),
    );
  }, [items, completedKeys]);

  // Tải stats ban đầu để màn hình tổng kết luôn có dữ liệu mới nhất
  useEffect(() => {
    let cancelled = false;
    void storageService.getStats().then((loaded) => {
      if (!cancelled) {
        setLatestStats(normalizeStatsForToday(loaded));
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const activeItem = queue[0] ?? null;
  const activeKey = activeItem ? getItemKey(activeItem) : null;
  const isEmptyInitial = sessionTotal === 0 && completedKeys.length === 0;
  const isCompleted = !isEmptyInitial && queue.length === 0;
  const isRequeuedCard = activeKey !== null && requeuedKeys.includes(activeKey);

  // Báo tiến độ và thẻ hiện tại lên StudyPage
  useEffect(() => {
    const total = Math.max(sessionTotal, completedKeys.length);
    const current = isCompleted ? total : completedKeys.length;
    onProgressChange?.(current, total);
  }, [completedKeys.length, isCompleted, onProgressChange, sessionTotal]);

  useEffect(() => {
    if (isCompleted || !activeItem) {
      onCurrentCardChange?.(null, null);
    } else {
      onCurrentCardChange?.(activeItem.card, activeItem.deckId);
    }
  }, [activeItem, isCompleted, onCurrentCardChange]);

  // Tự động đọc từ vựng mỗi khi sang thẻ mới
  useEffect(() => {
    onCancelSpeech();
    if (isCompleted || !activeItem) {
      return;
    }

    if (autoPlayRef.current && isSpeechSupported) {
      const targetCard = activeItem.card;
      const timer = window.setTimeout(() => {
        onSpeakWord(targetCard, audioRateRef.current);
      }, 160);

      return () => {
        window.clearTimeout(timer);
        onCancelSpeech();
      };
    }

    return () => {
      onCancelSpeech();
    };
  }, [
    activeKey,
    roundCounter,
    isCompleted,
    isSpeechSupported,
    onCancelSpeech,
    onSpeakWord,
  ]);

  const intervalPreviews = useMemo(
    () =>
      activeItem
        ? previewSRSIntervals(activeItem.card.srs)
        : { again: '10 phút', hard: '1 ngày', good: '1 ngày', easy: '4 ngày' },
    [activeItem],
  );

  const handleFlip = useCallback(() => {
    if (isSaving || !activeItem) return;
    setIsFlipped((prev) => !prev);
  }, [activeItem, isSaving]);

  const handleGrade = useCallback(
    async (grade: SRSGrade) => {
      if (!activeItem || !isFlipped || isSaving) return;

      setIsSaving(true);
      onCancelSpeech();

      const itemKey = getItemKey(activeItem);
      const prevStatus = activeItem.card.srs.status;
      const nextSrs = calculateNextSRS(activeItem.card.srs, grade);

      try {
        const updatedCard = await storageService.updateCard(
          activeItem.deckId,
          activeItem.card.id,
          { srs: nextSrs },
        );

        onCardGraded(activeItem.deckId, updatedCard);

        setGradeCounts((prev) => ({
          ...prev,
          [grade]: prev[grade] + 1,
        }));

        if (grade === 'again') {
          setRequeuedKeys((prev) =>
            prev.includes(itemKey) ? prev : [...prev, itemKey],
          );
          setQueue((prev) => {
            if (prev.length === 0) return prev;
            const [, ...rest] = prev;
            return [...rest, { ...activeItem, card: updatedCard }];
          });
        } else {
          if (prevStatus !== 'mastered' && nextSrs.status === 'mastered') {
            setNewlyMasteredCount((prev) => prev + 1);
          }

          setQueue((prev) => prev.slice(1));

          if (!completedSetRef.current.has(itemKey)) {
            completedSetRef.current.add(itemKey);
            setCompletedKeys((prev) => [...prev, itemKey]);

            const currentStats = await storageService.getStats();
            const updatedStats = recordStudyActivity(currentStats, 'review', 1);
            const savedStats = await storageService.updateStats(updatedStats);
            setLatestStats(normalizeStatsForToday(savedStats));
          }
        }

        setIsFlipped(false);
        setRoundCounter((prev) => prev + 1);
      } finally {
        setIsSaving(false);
      }
    },
    [activeItem, isFlipped, isSaving, onCancelSpeech, onCardGraded],
  );

  // Phím tắt riêng của Ôn SRS: Space lật thẻ, 1–4 đánh giá sau khi lật
  const srsShortcuts = useMemo(
    () => [
      {
        key: ' ',
        enabled: shortcutsEnabled && !isCompleted && !isEmptyInitial && !isSaving,
        handler: handleFlip,
      },
      {
        key: '1',
        enabled: shortcutsEnabled && !isCompleted && isFlipped && !isSaving,
        handler: () => void handleGrade('again'),
      },
      {
        key: '2',
        enabled: shortcutsEnabled && !isCompleted && isFlipped && !isSaving,
        handler: () => void handleGrade('hard'),
      },
      {
        key: '3',
        enabled: shortcutsEnabled && !isCompleted && isFlipped && !isSaving,
        handler: () => void handleGrade('good'),
      },
      {
        key: '4',
        enabled: shortcutsEnabled && !isCompleted && isFlipped && !isSaving,
        handler: () => void handleGrade('easy'),
      },
    ],
    [
      handleFlip,
      handleGrade,
      isCompleted,
      isEmptyInitial,
      isFlipped,
      isSaving,
      shortcutsEnabled,
    ],
  );

  useKeyboardShortcuts(srsShortcuts, { enabled: shortcutsEnabled });

  // Trạng thái không có thẻ nào đến hạn ôn
  if (isEmptyInitial) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25 }}
        className="w-full"
      >
        <Card padding="lg" className="space-y-6 text-center shadow-md">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-100 text-[#22C55E] dark:bg-emerald-500/15">
            <CheckCircle2 className="h-8 w-8" aria-hidden="true" />
          </div>

          <div className="space-y-2">
            <Badge variant="success">Không có từ quá hạn</Badge>
            <h1 className="text-2xl font-extrabold text-[#0F172A] sm:text-3xl dark:text-[#F8FAFC]">
              Tuyệt vời! Hiện không có từ nào đến hạn ôn
            </h1>
            <p className="mx-auto max-w-md text-sm text-slate-600 sm:text-base dark:text-slate-400">
              {isAllDecksMode
                ? 'Bạn đã hoàn thành toàn bộ lịch ôn SRS trên tất cả các bộ từ. Hãy học thêm từ mới để mở rộng vốn từ nhé!'
                : `Tất cả từ đang ôn trong bộ "${deckTitle}" đều chưa đến lịch nhắc tiếp theo.`}
            </p>
          </div>

          <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:justify-center">
            {!isAllDecksMode && hasNewCardsInDeck && onSwitchToGuided && (
              <Button variant="primary" size="lg" onClick={onSwitchToGuided}>
                <Sparkles className="h-5 w-5" aria-hidden="true" />
                <span>Học bài mới theo lộ trình</span>
              </Button>
            )}

            <Button
              variant={!isAllDecksMode && hasNewCardsInDeck ? 'secondary' : 'primary'}
              size="lg"
              onClick={onBack}
            >
              <ArrowLeft className="h-5 w-5" aria-hidden="true" />
              <span>{isAllDecksMode ? 'Về Trang chủ' : 'Quay về bộ từ'}</span>
            </Button>
          </div>
        </Card>
      </motion.div>
    );
  }

  // Màn hình tổng kết sau khi hoàn thành phiên SRS
  if (isCompleted) {
    const todayTotal = latestStats
      ? latestStats.todayReviewedCount + latestStats.todayLearnedCount
      : completedKeys.length;
    const goalPercent = Math.min(
      100,
      Math.round((todayTotal / Math.max(1, dailyGoal)) * 100),
    );
    const goalReached = todayTotal >= dailyGoal;

    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.28 }}
        className="w-full space-y-5"
      >
        <Card padding="lg" className="space-y-6 text-center shadow-md">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-100 text-[#F59E0B] dark:bg-amber-500/15">
            <Trophy className="h-8 w-8" aria-hidden="true" />
          </div>

          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-center gap-2">
              <Badge variant="success">Hoàn thành phiên SRS</Badge>
              {newlyMasteredCount > 0 && (
                <Badge variant="warning">
                  +{newlyMasteredCount} từ mới Đã thuộc
                </Badge>
              )}
            </div>
            <h1 className="text-2xl font-extrabold text-[#0F172A] sm:text-3xl dark:text-[#F8FAFC]">
              Xuất sắc! Bạn đã ôn xong toàn bộ từ đến hạn
            </h1>
            <p className="mx-auto max-w-md text-sm text-slate-600 dark:text-slate-400">
              {isAllDecksMode
                ? `Bạn đã hoàn thành ${completedKeys.length} thẻ đến hạn trên toàn bộ các bộ từ.`
                : `Bạn đã hoàn thành ${completedKeys.length} thẻ đến hạn trong bộ "${deckTitle}".`}
            </p>
          </div>

          {/* Số liệu tổng hợp */}
          <div className="mx-auto grid max-w-lg grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-2xl border border-red-200/80 bg-red-50/70 px-3 py-3 dark:border-red-500/25 dark:bg-red-500/10">
              <p className="text-xs font-bold text-red-600 dark:text-red-300">
                Quên
              </p>
              <p className="mt-0.5 text-xl font-extrabold tabular-nums text-[#EF4444]">
                {gradeCounts.again}
              </p>
            </div>
            <div className="rounded-2xl border border-amber-200/80 bg-amber-50/70 px-3 py-3 dark:border-amber-500/25 dark:bg-amber-500/10">
              <p className="text-xs font-bold text-amber-700 dark:text-amber-300">
                Khó
              </p>
              <p className="mt-0.5 text-xl font-extrabold tabular-nums text-[#F59E0B]">
                {gradeCounts.hard}
              </p>
            </div>
            <div className="rounded-2xl border border-indigo-200/80 bg-indigo-50/70 px-3 py-3 dark:border-indigo-500/25 dark:bg-indigo-500/10">
              <p className="text-xs font-bold text-[#4F46E5] dark:text-indigo-300">
                Tốt
              </p>
              <p className="mt-0.5 text-xl font-extrabold tabular-nums text-[#4F46E5] dark:text-indigo-300">
                {gradeCounts.good}
              </p>
            </div>
            <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/70 px-3 py-3 dark:border-emerald-500/25 dark:bg-emerald-500/10">
              <p className="text-xs font-bold text-emerald-700 dark:text-emerald-300">
                Dễ
              </p>
              <p className="mt-0.5 text-xl font-extrabold tabular-nums text-[#22C55E]">
                {gradeCounts.easy}
              </p>
            </div>
          </div>

          {/* Streak & Tiến độ mục tiêu ngày */}
          {latestStats && (
            <div className="mx-auto grid max-w-lg grid-cols-1 gap-3 text-left sm:grid-cols-2">
              <div className="flex items-center gap-3 rounded-2xl border border-[#E2E8F0] bg-slate-50/90 p-3.5 dark:border-[#334155] dark:bg-slate-800/60">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-[#F59E0B] dark:bg-amber-500/15">
                  <Flame className="h-5 w-5 fill-current" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] font-bold tracking-wide text-slate-500 uppercase dark:text-slate-400">
                    Chuỗi Streak
                  </p>
                  <p className="text-lg font-extrabold text-[#0F172A] dark:text-[#F8FAFC]">
                    {latestStats.currentStreak} ngày
                  </p>
                </div>
              </div>

              <div className="space-y-2 rounded-2xl border border-[#E2E8F0] bg-slate-50/90 p-3.5 dark:border-[#334155] dark:bg-slate-800/60">
                <div className="flex items-center justify-between gap-2 text-xs font-bold">
                  <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                    <Target className="h-3.5 w-3.5 text-[#4F46E5] dark:text-indigo-400" aria-hidden="true" />
                    Mục tiêu ngày
                  </span>
                  <span
                    className={
                      goalReached
                        ? 'text-[#22C55E]'
                        : 'text-[#4F46E5] dark:text-indigo-300'
                    }
                  >
                    {todayTotal} / {dailyGoal} từ
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                  <div
                    className={cn(
                      'h-full rounded-full transition-all duration-300',
                      goalReached ? 'bg-[#22C55E]' : 'bg-[#4F46E5] dark:bg-indigo-400',
                    )}
                    style={{ width: `${goalPercent}%` }}
                  />
                </div>
              </div>
            </div>
          )}

          {/* Hành động sau hoàn thành */}
          <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:justify-center">
            {!isAllDecksMode && (
              <Button variant="primary" size="lg" onClick={onBack}>
                <ArrowLeft className="h-5 w-5" aria-hidden="true" />
                <span>Quay về bộ từ</span>
              </Button>
            )}
            <Button
              variant={isAllDecksMode ? 'primary' : 'secondary'}
              size="lg"
              onClick={onGoHome}
            >
              <Home className="h-5 w-5" aria-hidden="true" />
              <span>Về Trang chủ</span>
            </Button>
          </div>
        </Card>
      </motion.div>
    );
  }

  if (!activeItem) {
    return null;
  }

  return (
    <div className="w-full space-y-4 sm:space-y-5">
      {/* Thanh thông tin phụ của thẻ đang ôn */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {isAllDecksMode && (
            <Badge variant="neutral">
              <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="max-w-[180px] truncate">{activeItem.deckTitle}</span>
            </Badge>
          )}
          {isRequeuedCard && (
            <Badge variant="warning">
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              Ôn lại
            </Badge>
          )}
        </div>

        <span className="text-xs font-bold tabular-nums text-slate-500 dark:text-slate-400">
          Còn lại: <strong className="text-[#4F46E5] dark:text-indigo-300">{queue.length}</strong> thẻ
        </span>
      </div>

      {/* Thẻ Flashcard 3D trung tâm */}
      <AnimatePresence mode="wait">
        <motion.div
          key={`${activeKey}-${roundCounter}`}
          initial={{ opacity: 0, x: 18 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -18 }}
          transition={{ duration: 0.2 }}
          className="w-full"
        >
          <Flashcard
            card={activeItem.card}
            isFlipped={isFlipped}
            onFlip={handleFlip}
            showFurigana={showFurigana}
            showRomaji={showRomaji}
            isSpeechSupported={isSpeechSupported}
            speechTooltip={speechTooltip}
            activeAudioKey={activeAudioKey}
            onSpeakWord={(rate) => onSpeakWord(activeItem.card, rate)}
            onSpeakExample={(rate) => onSpeakExample(activeItem.card, rate)}
            onEdit={() => onEditCard(activeItem.card, activeItem.deckId)}
          />
        </motion.div>
      </AnimatePresence>

      {/* Cụm điều khiển SRS phía dưới (tối ưu ngón cái Mobile & phím tắt Desktop) */}
      <div className="pt-1">
        {!isFlipped ? (
          <Button
            variant="primary"
            size="lg"
            fullWidth
            disabled={isSaving}
            onClick={handleFlip}
            className="py-4 text-base"
          >
            <Eye className="h-5 w-5" aria-hidden="true" />
            <span>Hiện đáp án</span>
            <span className="hidden rounded-md bg-white/20 px-2 py-0.5 text-xs font-extrabold sm:inline-block">
              Space
            </span>
          </Button>
        ) : (
          <div className="space-y-2.5">
            <p className="text-center text-xs font-semibold text-slate-500 dark:text-slate-400">
              Bạn nhớ từ này ở mức nào?
            </p>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {GRADE_BUTTONS.map((btn) => (
                <button
                  key={btn.grade}
                  type="button"
                  disabled={isSaving}
                  onClick={() => void handleGrade(btn.grade)}
                  className={cn(
                    'flex cursor-pointer flex-col items-center justify-center gap-0.5 rounded-2xl px-3 py-3 text-center font-bold select-none transition-all duration-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F46E5] disabled:pointer-events-none disabled:opacity-50',
                    btn.buttonClass,
                  )}
                >
                  <span className="flex items-center gap-1.5 text-sm font-extrabold sm:text-base">
                    <span className="hidden h-5 w-5 items-center justify-center rounded-md bg-black/20 text-[11px] font-extrabold sm:inline-flex">
                      {btn.hotkey}
                    </span>
                    <span>{btn.label}</span>
                  </span>
                  <span className="text-xs font-semibold text-white/90">
                    {intervalPreviews[btn.grade]}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
