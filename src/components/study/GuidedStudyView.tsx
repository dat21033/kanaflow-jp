import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  CalendarClock,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flame,
  Keyboard,
  Layers,
  ListChecks,
  RotateCw,
  Sparkles,
  Target,
  Trophy,
} from 'lucide-react';
import { useKeyboardShortcuts } from '../../hooks/useKeyboardShortcuts';
import { storageService } from '../../services/storage';
import type { BulkCardUpdateItem } from '../../services/storage.interface';
import type { Card as VocabCard, UserStats } from '../../types';
import { cn } from '../../utils/cn';
import type { SpeechRate } from '../../utils/speech';
import { graduateNewCardToReview } from '../../utils/srs';
import { normalizeStatsForToday, recordStudyActivity } from '../../utils/stats';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { AudioButton } from './AudioButton';
import { Flashcard } from './Flashcard';
import { FuriganaText } from './FuriganaText';
import { GuidedQuizStage } from './guided/GuidedQuizStage';
import { GuidedTypingStage } from './guided/GuidedTypingStage';

type GuidedStage = 'flashcard' | 'quiz' | 'typing' | 'completed';

export interface GuidedStudyViewProps {
  deckId: string;
  deckTitle: string;
  cards: VocabCard[];
  batchSize: number;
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
  onEditCard: (card: VocabCard) => void;
  onBatchGraduated: (updatedCards: VocabCard[]) => void;
  onSwitchToSRS: () => void;
  onBackToDeck: () => void;
  onProgressChange?: (current: number, total: number) => void;
  onCurrentCardChange?: (card: VocabCard | null) => void;
}

const STAGE_STEPS: Array<{
  id: 'flashcard' | 'quiz' | 'typing';
  stepNumber: number;
  label: string;
  shortLabel: string;
  icon: typeof Layers;
}> = [
  {
    id: 'flashcard',
    stepNumber: 1,
    label: 'Làm quen',
    shortLabel: 'Flashcard',
    icon: Layers,
  },
  {
    id: 'quiz',
    stepNumber: 2,
    label: 'Nhận diện',
    shortLabel: 'Trắc nghiệm',
    icon: ListChecks,
  },
  {
    id: 'typing',
    stepNumber: 3,
    label: 'Ghi nhớ sâu',
    shortLabel: 'Gõ từ',
    icon: Keyboard,
  },
];

function getStageOrder(stage: GuidedStage): number {
  if (stage === 'flashcard') return 1;
  if (stage === 'quiz') return 2;
  if (stage === 'typing') return 3;
  return 4;
}

export function GuidedStudyView({
  deckId,
  deckTitle,
  cards,
  batchSize,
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
  onBatchGraduated,
  onSwitchToSRS,
  onBackToDeck,
  onProgressChange,
  onCurrentCardChange,
}: GuidedStudyViewProps) {
  const clampedBatchSize = Math.min(Math.max(batchSize, 5), 7);

  const [batchRound, setBatchRound] = useState(0);
  const [batchCardIds, setBatchCardIds] = useState<string[]>(() =>
    cards
      .filter((c) => c.srs.status === 'new')
      .slice(0, clampedBatchSize)
      .map((c) => c.id),
  );
  const [stage, setStage] = useState<GuidedStage>('flashcard');
  const [stage1Index, setStage1Index] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [stage2Passed, setStage2Passed] = useState(0);
  const [stage3Passed, setStage3Passed] = useState(0);
  const [isGraduating, setIsGraduating] = useState(false);
  const [graduatedCards, setGraduatedCards] = useState<VocabCard[]>([]);
  const [latestStats, setLatestStats] = useState<UserStats | null>(null);

  const deckIdRef = useRef(deckId);
  const graduatingRef = useRef(false);
  const autoPlayRef = useRef(autoPlayAudio);
  autoPlayRef.current = autoPlayAudio;
  const audioRateRef = useRef(audioRate);
  audioRateRef.current = audioRate;

  // Khởi tạo lại nếu chuyển sang bộ từ khác
  useEffect(() => {
    if (deckIdRef.current !== deckId) {
      deckIdRef.current = deckId;
      graduatingRef.current = false;
      setBatchCardIds(
        cards
          .filter((c) => c.srs.status === 'new')
          .slice(0, clampedBatchSize)
          .map((c) => c.id),
      );
      setStage('flashcard');
      setStage1Index(0);
      setIsFlipped(false);
      setStage2Passed(0);
      setStage3Passed(0);
      setGraduatedCards([]);
      setBatchRound((prev) => prev + 1);
    }
  }, [cards, clampedBatchSize, deckId]);

  const cardMap = useMemo(
    () => new Map(cards.map((item) => [item.id, item])),
    [cards],
  );

  // Danh sách thẻ trong cụm hiện tại (luôn đồng bộ nếu người dùng Sửa nhanh hoặc Xóa thẻ)
  const batchCards = useMemo(
    () =>
      batchCardIds
        .map((id) => cardMap.get(id))
        .filter((item): item is VocabCard => Boolean(item)),
    [batchCardIds, cardMap],
  );

  const remainingNewCards = useMemo(
    () => cards.filter((c) => c.srs.status === 'new'),
    [cards],
  );

  // Đảm bảo chỉ số Stage 1 luôn hợp lệ nếu có thẻ bị xóa
  useEffect(() => {
    if (stage === 'flashcard' && batchCards.length > 0 && stage1Index >= batchCards.length) {
      setStage1Index(batchCards.length - 1);
      setIsFlipped(false);
    }
  }, [batchCards.length, stage, stage1Index]);

  const stage1Card =
    stage === 'flashcard' ? (batchCards[stage1Index] ?? null) : null;

  // Báo tiến độ tổng 3 chặng lên StudyPage
  useEffect(() => {
    const unitTotal = batchCards.length * 3;
    if (unitTotal === 0) {
      onProgressChange?.(0, 0);
      return;
    }

    let current = 0;
    if (stage === 'flashcard') {
      current = Math.min(batchCards.length, stage1Index + 1);
    } else if (stage === 'quiz') {
      current = batchCards.length + Math.min(batchCards.length, stage2Passed);
    } else if (stage === 'typing') {
      current =
        batchCards.length * 2 + Math.min(batchCards.length, stage3Passed);
    } else {
      current = unitTotal;
    }

    onProgressChange?.(current, unitTotal);
  }, [
    batchCards.length,
    onProgressChange,
    stage,
    stage1Index,
    stage2Passed,
    stage3Passed,
  ]);

  // Báo thẻ hiện tại cho Chặng 1 & Màn hình hoàn thành
  useEffect(() => {
    if (stage === 'flashcard') {
      onCurrentCardChange?.(stage1Card);
    } else if (stage === 'completed') {
      onCurrentCardChange?.(null);
    }
  }, [onCurrentCardChange, stage, stage1Card]);

  // Tự động đọc phát âm ở Chặng 1 (Flashcard)
  useEffect(() => {
    if (stage !== 'flashcard') return;
    onCancelSpeech();
    if (!stage1Card) return;

    if (autoPlayRef.current && isSpeechSupported) {
      const timer = window.setTimeout(() => {
        onSpeakWord(stage1Card, audioRateRef.current);
      }, 160);
      return () => {
        window.clearTimeout(timer);
        onCancelSpeech();
      };
    }

    return () => {
      onCancelSpeech();
    };
  }, [isSpeechSupported, onCancelSpeech, onSpeakWord, stage, stage1Card]);

  const handleStage1Flip = useCallback(() => {
    setIsFlipped((prev) => !prev);
  }, []);

  const handleStage1Prev = useCallback(() => {
    if (stage1Index <= 0) return;
    onCancelSpeech();
    setIsFlipped(false);
    setStage1Index((prev) => Math.max(0, prev - 1));
  }, [onCancelSpeech, stage1Index]);

  const handleStage1Next = useCallback(() => {
    onCancelSpeech();
    setIsFlipped(false);
    if (stage1Index >= batchCards.length - 1) {
      setStage2Passed(0);
      setStage('quiz');
      return;
    }
    setStage1Index((prev) => prev + 1);
  }, [batchCards.length, onCancelSpeech, stage1Index]);

  const handleCompleteStage2 = useCallback(() => {
    onCancelSpeech();
    setStage3Passed(0);
    setStage('typing');
  }, [onCancelSpeech]);

  const handleCompleteStage3 = useCallback(async () => {
    if (graduatingRef.current) return;
    graduatingRef.current = true;
    setIsGraduating(true);
    onCancelSpeech();

    try {
      const now = Date.now();
      const bulkItems: BulkCardUpdateItem[] = batchCards.map((card) => ({
        cardId: card.id,
        updates: {
          srs: graduateNewCardToReview(card.srs, now),
        },
      }));

      const updatedCards = await storageService.updateCardsBatch(
        deckId,
        bulkItems,
      );

      const currentStats = await storageService.getStats();
      const nextStats = recordStudyActivity(
        currentStats,
        'learn',
        updatedCards.length,
      );
      const savedStats = await storageService.updateStats(nextStats);

      setLatestStats(normalizeStatsForToday(savedStats));
      setGraduatedCards(updatedCards);
      onBatchGraduated(updatedCards);
      setStage('completed');
    } finally {
      setIsGraduating(false);
      graduatingRef.current = false;
    }
  }, [batchCards, deckId, onBatchGraduated, onCancelSpeech]);

  const handleStartNextBatch = () => {
    onCancelSpeech();
    const nextIds = remainingNewCards
      .slice(0, clampedBatchSize)
      .map((c) => c.id);
    setBatchCardIds(nextIds);
    setStage('flashcard');
    setStage1Index(0);
    setIsFlipped(false);
    setStage2Passed(0);
    setStage3Passed(0);
    setGraduatedCards([]);
    setBatchRound((prev) => prev + 1);
  };

  // Phím tắt riêng Chặng 1 (Flashcard)
  const stage1Shortcuts = useMemo(
    () => [
      {
        key: ' ',
        enabled: shortcutsEnabled && stage === 'flashcard' && Boolean(stage1Card),
        handler: handleStage1Flip,
      },
      {
        key: 'ArrowLeft',
        enabled: shortcutsEnabled && stage === 'flashcard' && stage1Index > 0,
        handler: handleStage1Prev,
      },
      {
        key: 'ArrowRight',
        enabled: shortcutsEnabled && stage === 'flashcard' && Boolean(stage1Card),
        handler: handleStage1Next,
      },
    ],
    [
      handleStage1Flip,
      handleStage1Next,
      handleStage1Prev,
      shortcutsEnabled,
      stage,
      stage1Card,
      stage1Index,
    ],
  );

  useKeyboardShortcuts(stage1Shortcuts, {
    enabled: shortcutsEnabled && stage === 'flashcard',
  });

  // Trạng thái bộ từ không còn thẻ 'new' nào để học mới
  if (stage !== 'completed' && batchCards.length === 0) {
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
            <Badge variant="success">Đã học hết từ mới</Badge>
            <h1 className="text-2xl font-extrabold text-[#0F172A] sm:text-3xl dark:text-[#F8FAFC]">
              Bạn đã học hết toàn bộ từ mới trong bộ này!
            </h1>
            <p className="mx-auto max-w-md text-sm text-slate-600 sm:text-base dark:text-slate-400">
              Tất cả thẻ trong bộ &ldquo;{deckTitle}&rdquo; đã vào lịch ôn SRS
              hoặc đã thuộc. Bạn có thể chuyển sang Ôn SRS để củng cố trí nhớ!
            </p>
          </div>

          <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:justify-center">
            <Button variant="primary" size="lg" onClick={onSwitchToSRS}>
              <Clock className="h-5 w-5" aria-hidden="true" />
              <span>Ôn SRS ngay</span>
            </Button>
            <Button variant="secondary" size="lg" onClick={onBackToDeck}>
              <ArrowLeft className="h-5 w-5" aria-hidden="true" />
              <span>Quay về bộ từ</span>
            </Button>
          </div>
        </Card>
      </motion.div>
    );
  }

  // Màn hình hoàn thành cụm từ sau khi vượt qua đủ 3 chặng
  if (stage === 'completed') {
    const nextBatchCount = Math.min(clampedBatchSize, remainingNewCards.length);
    const todayTotal = latestStats
      ? latestStats.todayReviewedCount + latestStats.todayLearnedCount
      : graduatedCards.length;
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
              <Badge variant="success">Hoàn thành cả 3 chặng</Badge>
              <Badge variant="primary">
                <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
                Hẹn ôn vào ngày mai
              </Badge>
            </div>
            <h1 className="text-2xl font-extrabold text-[#0F172A] sm:text-3xl dark:text-[#F8FAFC]">
              Tuyệt vời! Đã tốt nghiệp {graduatedCards.length} từ mới
            </h1>
            <p className="mx-auto max-w-md text-sm text-slate-600 dark:text-slate-400">
              Các từ dưới đây đã chuyển vào lịch nhắc ôn SRS (sau 1 ngày) để giúp
              bạn ghi nhớ lâu dài.
            </p>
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

          {/* Nút hành động */}
          <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:justify-center">
            {nextBatchCount > 0 ? (
              <Button variant="primary" size="lg" onClick={handleStartNextBatch}>
                <Sparkles className="h-5 w-5" aria-hidden="true" />
                <span>Học tiếp cụm {nextBatchCount} từ mới tiếp theo</span>
              </Button>
            ) : (
              <Button variant="primary" size="lg" onClick={onSwitchToSRS}>
                <Clock className="h-5 w-5" aria-hidden="true" />
                <span>Chuyển sang Ôn SRS</span>
              </Button>
            )}

            <Button variant="secondary" size="lg" onClick={onBackToDeck}>
              <ArrowLeft className="h-5 w-5" aria-hidden="true" />
              <span>Quay về bộ từ</span>
            </Button>
          </div>
        </Card>

        {/* Danh sách các từ vừa tốt nghiệp vào lịch SRS */}
        <Card padding="md" className="space-y-3 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-extrabold text-[#0F172A] dark:text-[#F8FAFC]">
              Các từ vừa vào lịch SRS ({graduatedCards.length})
            </h2>
            <Badge variant="success">Ôn sau 1 ngày</Badge>
          </div>

          <ul className="divide-y divide-[#E2E8F0] dark:divide-[#334155]">
            {graduatedCards.map((card) => {
              const displayWord = card.furigana || card.kanji || card.kana;
              const normalKey = `word-normal-${card.id}`;
              return (
                <li
                  key={card.id}
                  className="flex items-center justify-between gap-3 py-3 first:pt-1 last:pb-1"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-baseline gap-x-2">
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
                    onPlay={() => onSpeakWord(card, 1.0)}
                    ariaLabel={`Nghe lại từ ${card.kana}`}
                    title={speechTooltip ?? `Nghe phát âm ${card.kana} (1.0x)`}
                  />
                </li>
              );
            })}
          </ul>
        </Card>
      </motion.div>
    );
  }

  const currentStageOrder = getStageOrder(stage);

  return (
    <div className="w-full space-y-5">
      {/* Thanh chỉ báo tiến trình 3 chặng */}
      <nav
        aria-label="Lộ trình 3 chặng học từ mới"
        className="grid grid-cols-3 gap-2 rounded-2xl border border-[#E2E8F0] bg-white p-2 shadow-2xs dark:border-[#334155] dark:bg-[#1E293B]"
      >
        {STAGE_STEPS.map((step) => {
          const isDone = currentStageOrder > step.stepNumber;
          const isActive = currentStageOrder === step.stepNumber;
          const StepIcon = step.icon;

          return (
            <div
              key={step.id}
              aria-current={isActive ? 'step' : undefined}
              className={cn(
                'flex items-center justify-center gap-2 rounded-xl px-2 py-2 text-center transition-colors sm:justify-start sm:px-3',
                isActive &&
                  'bg-[#4F46E5] text-white shadow-xs dark:bg-indigo-500',
                isDone &&
                  'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300',
                !isActive &&
                  !isDone &&
                  'text-slate-400 dark:text-slate-500',
              )}
            >
              <span
                className={cn(
                  'flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-xs font-extrabold',
                  isActive && 'bg-white/20 text-white',
                  isDone && 'bg-[#22C55E] text-white',
                  !isActive &&
                    !isDone &&
                    'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400',
                )}
              >
                {isDone ? (
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <StepIcon className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </span>

              <div className="min-w-0 text-left">
                <span className="block truncate text-[11px] font-extrabold leading-tight sm:text-xs">
                  {step.stepNumber}. {step.label}
                </span>
                <span
                  className={cn(
                    'hidden truncate text-[10px] font-semibold sm:block',
                    isActive
                      ? 'text-indigo-100'
                      : isDone
                        ? 'text-emerald-600/90 dark:text-emerald-300/80'
                        : 'text-slate-400 dark:text-slate-500',
                  )}
                >
                  {step.shortLabel}
                </span>
              </div>
            </div>
          );
        })}
      </nav>

      {/* Nội dung từng chặng */}
      {stage === 'flashcard' && stage1Card && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Badge variant="primary">
              Chặng 1/3 · Làm quen ({stage1Index + 1}/{batchCards.length} từ)
            </Badge>
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Cụm {batchCards.length} từ mới
            </span>
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={`${stage1Card.id}-${batchRound}`}
              initial={{ opacity: 0, x: 18 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -18 }}
              transition={{ duration: 0.2 }}
            >
              <Flashcard
                card={stage1Card}
                isFlipped={isFlipped}
                onFlip={handleStage1Flip}
                showFurigana={showFurigana}
                showRomaji={showRomaji}
                isSpeechSupported={isSpeechSupported}
                speechTooltip={speechTooltip}
                activeAudioKey={activeAudioKey}
                onSpeakWord={(rate) => onSpeakWord(stage1Card, rate)}
                onSpeakExample={(rate) => onSpeakExample(stage1Card, rate)}
                onEdit={() => onEditCard(stage1Card)}
              />
            </motion.div>
          </AnimatePresence>

          {/* Điều khiển Chặng 1 */}
          {stage1Index === batchCards.length - 1 ? (
            <div className="space-y-2.5 pt-1">
              <div className="grid grid-cols-2 gap-2.5">
                <Button
                  variant="secondary"
                  size="md"
                  disabled={stage1Index === 0}
                  onClick={handleStage1Prev}
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  <span>Thẻ trước</span>
                </Button>
                <Button variant="secondary" size="md" onClick={handleStage1Flip}>
                  <RotateCw className="h-4 w-4" aria-hidden="true" />
                  <span>Lật thẻ</span>
                </Button>
              </div>
              <Button
                variant="success"
                size="lg"
                fullWidth
                onClick={handleStage1Next}
              >
                <span>Chuyển sang Chặng 2: Trắc nghiệm</span>
                <ArrowRight className="h-5 w-5" aria-hidden="true" />
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)_minmax(0,1.15fr)] gap-2 pt-1 sm:grid-cols-3 sm:gap-3">
              <Button
                variant="secondary"
                size="sm"
                disabled={stage1Index === 0}
                onClick={handleStage1Prev}
                className="rounded-2xl! px-2! py-3! text-xs! whitespace-nowrap sm:px-5! sm:py-3.5! sm:text-sm!"
              >
                <ChevronLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Thẻ trước</span>
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={handleStage1Flip}
                className="rounded-2xl! px-2! py-3! text-xs! whitespace-nowrap sm:px-5! sm:py-3.5! sm:text-sm!"
              >
                <RotateCw className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Lật thẻ</span>
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={handleStage1Next}
                className="rounded-2xl! px-2! py-3! text-xs! whitespace-nowrap sm:px-5! sm:py-3.5! sm:text-sm!"
              >
                <span>Thẻ tiếp theo</span>
                <ChevronRight className="h-4 w-4 shrink-0" aria-hidden="true" />
              </Button>
            </div>
          )}
        </div>
      )}

      {stage === 'quiz' && (
        <GuidedQuizStage
          key={`quiz-${batchRound}`}
          batchCards={batchCards}
          allDeckCards={cards}
          showFurigana={showFurigana}
          showRomaji={showRomaji}
          autoPlayAudio={autoPlayAudio}
          audioRate={audioRate}
          isSpeechSupported={isSpeechSupported}
          speechTooltip={speechTooltip}
          activeAudioKey={activeAudioKey}
          shortcutsEnabled={shortcutsEnabled}
          onSpeakWord={onSpeakWord}
          onSpeakExample={onSpeakExample}
          onCancelSpeech={onCancelSpeech}
          onEditCard={onEditCard}
          onPassedCountChange={setStage2Passed}
          onCurrentCardChange={(c) => onCurrentCardChange?.(c)}
          onComplete={handleCompleteStage2}
        />
      )}

      {stage === 'typing' && (
        <GuidedTypingStage
          key={`typing-${batchRound}`}
          batchCards={batchCards}
          showFurigana={showFurigana}
          showRomaji={showRomaji}
          autoPlayAudio={autoPlayAudio}
          audioRate={audioRate}
          isSpeechSupported={isSpeechSupported}
          speechTooltip={speechTooltip}
          activeAudioKey={activeAudioKey}
          shortcutsEnabled={shortcutsEnabled}
          isGraduating={isGraduating}
          onSpeakWord={onSpeakWord}
          onSpeakExample={onSpeakExample}
          onCancelSpeech={onCancelSpeech}
          onEditCard={onEditCard}
          onPassedCountChange={setStage3Passed}
          onCurrentCardChange={(c) => onCurrentCardChange?.(c)}
          onComplete={() => void handleCompleteStage3()}
        />
      )}
    </div>
  );
}
