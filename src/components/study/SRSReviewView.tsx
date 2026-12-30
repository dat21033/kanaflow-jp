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
  dotClass: string;
}

const GRADE_BUTTONS: GradeButtonConfig[] = [
  {
    grade: 'again',
    hotkey: '1',
    label: 'Quên',
    buttonClass:
      'border-[var(--danger-border)] bg-[var(--danger-tint)] text-[var(--danger)] hover:brightness-95',
    dotClass: 'bg-[var(--danger)]',
  },
  {
    grade: 'hard',
    hotkey: '2',
    label: 'Khó',
    buttonClass:
      'border-[var(--warning-border)] bg-[var(--warning-tint)] text-[var(--warning)] hover:brightness-95',
    dotClass: 'bg-[var(--warning)]',
  },
  {
    grade: 'good',
    hotkey: '3',
    label: 'Tốt',
    buttonClass:
      'border-[var(--info-border)] bg-[var(--info-tint)] text-[var(--info)] hover:brightness-95',
    dotClass: 'bg-[var(--info)]',
  },
  {
    grade: 'easy',
    hotkey: '4',
    label: 'Dễ',
    buttonClass:
      'border-[var(--success-border)] bg-[var(--success-tint)] text-[var(--success)] hover:brightness-95',
    dotClass: 'bg-[var(--success)]',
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
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
        className="w-full"
      >
        <Card padding="lg" className="space-y-6 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--success-tint)] text-[var(--success)]">
            <CheckCircle2 className="h-7 w-7" strokeWidth={1.75} aria-hidden="true" />
          </div>

          <div className="space-y-2">
            <Badge variant="success">Không có từ quá hạn</Badge>
            <h1 className="font-display text-2xl font-semibold text-[var(--ink-primary)] sm:text-[28px]">
              Hiện không có từ nào đến hạn ôn
            </h1>
            <p className="mx-auto max-w-md text-sm text-[var(--ink-secondary)] sm:text-[15px]">
              {isAllDecksMode
                ? 'Bạn đã hoàn thành toàn bộ lịch ôn SRS trên tất cả các bộ từ. Hãy học thêm từ mới để mở rộng vốn từ.'
                : `Tất cả từ đang ôn trong bộ "${deckTitle}" đều chưa đến lịch nhắc tiếp theo.`}
            </p>
          </div>

          <div className="flex flex-col gap-2.5 pt-1 sm:flex-row sm:justify-center">
            {!isAllDecksMode && hasNewCardsInDeck && onSwitchToGuided && (
              <Button variant="primary" size="lg" onClick={onSwitchToGuided}>
                <BookOpen className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                <span>Học bài mới theo lộ trình</span>
              </Button>
            )}

            <Button
              variant={!isAllDecksMode && hasNewCardsInDeck ? 'secondary' : 'primary'}
              size="lg"
              onClick={onBack}
            >
              <ArrowLeft className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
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
        initial={{ opacity: 0, scale: 0.96, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
        className="w-full space-y-5"
      >
        <Card padding="lg" className="space-y-6 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--warning-tint)] text-[var(--warning)]">
            <Trophy className="h-7 w-7" strokeWidth={1.75} aria-hidden="true" />
          </div>

          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-center gap-2">
              <Badge variant="success">Hoàn thành phiên SRS</Badge>
              {newlyMasteredCount > 0 && (
                <Badge variant="warning" className="font-mono-num">
                  +{newlyMasteredCount} từ mới Đã thuộc
                </Badge>
              )}
            </div>
            <h1 className="font-display text-2xl font-semibold text-[var(--ink-primary)] sm:text-[28px]">
              Đã ôn xong toàn bộ từ đến hạn
            </h1>
            <p className="mx-auto max-w-md text-sm text-[var(--ink-secondary)]">
              {isAllDecksMode
                ? `Bạn đã hoàn thành ${completedKeys.length} thẻ đến hạn trên toàn bộ các bộ từ.`
                : `Bạn đã hoàn thành ${completedKeys.length} thẻ đến hạn trong bộ "${deckTitle}".`}
            </p>
          </div>

          {/* Số liệu tổng hợp 4 mức đánh giá */}
          <div className="mx-auto grid max-w-lg grid-cols-2 gap-2.5 sm:grid-cols-4">
            <div className="rounded-[12px] border border-[var(--danger-border)] bg-[var(--danger-tint)] px-3 py-3">
              <p className="text-xs font-medium text-[var(--danger)]">Quên</p>
              <p className="font-mono-num mt-0.5 text-xl font-semibold text-[var(--danger)]">
                {gradeCounts.again}
              </p>
            </div>
            <div className="rounded-[12px] border border-[var(--warning-border)] bg-[var(--warning-tint)] px-3 py-3">
              <p className="text-xs font-medium text-[var(--warning)]">Khó</p>
              <p className="font-mono-num mt-0.5 text-xl font-semibold text-[var(--warning)]">
                {gradeCounts.hard}
              </p>
            </div>
            <div className="rounded-[12px] border border-[var(--info-border)] bg-[var(--info-tint)] px-3 py-3">
              <p className="text-xs font-medium text-[var(--info)]">Tốt</p>
              <p className="font-mono-num mt-0.5 text-xl font-semibold text-[var(--info)]">
                {gradeCounts.good}
              </p>
            </div>
            <div className="rounded-[12px] border border-[var(--success-border)] bg-[var(--success-tint)] px-3 py-3">
              <p className="text-xs font-medium text-[var(--success)]">Dễ</p>
              <p className="font-mono-num mt-0.5 text-xl font-semibold text-[var(--success)]">
                {gradeCounts.easy}
              </p>
            </div>
          </div>

          {/* Streak & Tiến độ mục tiêu ngày */}
          {latestStats && (
            <div className="mx-auto grid max-w-lg grid-cols-1 gap-3 text-left sm:grid-cols-2">
              <div className="flex items-center gap-3 rounded-[12px] border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/65 p-3.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-[var(--warning-tint)] text-[var(--warning)]">
                  <Flame className="h-4.5 w-4.5 fill-current" strokeWidth={1.75} aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs text-[var(--ink-muted)]">Chuỗi Streak</p>
                  <p className="font-display text-lg font-semibold text-[var(--ink-primary)]">
                    <span className="font-mono-num">{latestStats.currentStreak}</span> ngày
                  </p>
                </div>
              </div>

              <div className="space-y-2 rounded-[12px] border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/65 p-3.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="flex items-center gap-1.5 text-[var(--ink-secondary)]">
                    <Target className="h-3.5 w-3.5 text-[var(--accent)]" strokeWidth={1.75} aria-hidden="true" />
                    Mục tiêu ngày
                  </span>
                  <span
                    className={cn(
                      'font-mono-num font-semibold',
                      goalReached ? 'text-[var(--success)]' : 'text-[var(--accent)]',
                    )}
                  >
                    {todayTotal} / {dailyGoal}
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--border-hairline)]">
                  <div
                    className={cn(
                      'h-full rounded-full transition-[width] duration-300',
                      goalReached ? 'bg-[var(--success)]' : 'bg-[var(--accent)]',
                    )}
                    style={{ width: `${goalPercent}%` }}
                  />
                </div>
              </div>
            </div>
          )}

          {/* Hành động sau hoàn thành */}
          <div className="flex flex-col gap-2.5 pt-1 sm:flex-row sm:justify-center">
            {!isAllDecksMode && (
              <Button variant="primary" size="lg" onClick={onBack}>
                <ArrowLeft className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                <span>Quay về bộ từ</span>
              </Button>
            )}
            <Button
              variant={isAllDecksMode ? 'primary' : 'secondary'}
              size="lg"
              onClick={onGoHome}
            >
              <Home className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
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
              <BookOpen className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              <span className="max-w-[180px] truncate">{activeItem.deckTitle}</span>
            </Badge>
          )}
          {isRequeuedCard && (
            <Badge variant="warning">
              <RotateCcw className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
              Ôn lại
            </Badge>
          )}
        </div>

        <span className="font-mono-num text-xs text-[var(--ink-muted)]">
          Còn lại{' '}
          <strong className="font-semibold text-[var(--ink-primary)]">
            {queue.length}
          </strong>{' '}
          thẻ
        </span>
      </div>

      {/* Thẻ Flashcard 3D trung tâm */}
      <AnimatePresence mode="wait">
        <motion.div
          key={`${activeKey}-${roundCounter}`}
          initial={{ opacity: 0, x: 14 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -14 }}
          transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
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
            className="h-12 text-[15px]"
          >
            <Eye className="h-4.5 w-4.5" strokeWidth={1.75} aria-hidden="true" />
            <span>Hiện đáp án</span>
            <kbd className="font-mono-num hidden rounded-md bg-white/15 px-1.5 py-0.5 text-[11px] font-medium sm:inline-block dark:bg-black/15">
              Space
            </kbd>
          </Button>
        ) : (
          <div className="space-y-2.5">
            <p className="text-center text-xs text-[var(--ink-muted)]">
              Bạn nhớ từ này ở mức nào?
            </p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-2.5">
              {GRADE_BUTTONS.map((btn) => (
                <button
                  key={btn.grade}
                  type="button"
                  disabled={isSaving}
                  onClick={() => void handleGrade(btn.grade)}
                  className={cn(
                    'kf-focus-ring flex cursor-pointer flex-col items-center justify-center gap-1 rounded-[12px] border px-3 py-3 text-center select-none transition-[transform,filter,background-color] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.98] disabled:pointer-events-none disabled:opacity-45',
                    btn.buttonClass,
                  )}
                >
                  <span className="flex items-center gap-1.5 text-sm font-semibold">
                    <kbd className="font-mono-num hidden h-5 min-w-5 items-center justify-center rounded-md border border-current/20 bg-[var(--bg-surface)]/75 px-1 text-[11px] font-medium sm:inline-flex">
                      {btn.hotkey}
                    </kbd>
                    <span>{btn.label}</span>
                  </span>
                  <span className="font-mono-num text-[11px] opacity-80">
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
