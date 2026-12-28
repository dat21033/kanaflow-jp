import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  CheckCircle2,
  Pencil,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import { useKeyboardShortcuts } from '../../../hooks/useKeyboardShortcuts';
import type { Card as VocabCard } from '../../../types';
import { cn } from '../../../utils/cn';
import {
  generateQuizQuestions,
  syncQuizQuestionsWithCard,
  type QuizOption,
  type QuizQuestion,
} from '../../../utils/quiz';
import type { SpeechRate } from '../../../utils/speech';
import { Badge } from '../../ui/Badge';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { AudioControls } from '../AudioButton';
import { FuriganaText } from '../FuriganaText';

export interface GuidedQuizStageProps {
  batchCards: VocabCard[];
  allDeckCards: VocabCard[];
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
  onPassedCountChange: (passedCount: number) => void;
  onCurrentCardChange: (card: VocabCard | null) => void;
  onComplete: () => void;
}

export function GuidedQuizStage({
  batchCards,
  allDeckCards,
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
  onPassedCountChange,
  onCurrentCardChange,
  onComplete,
}: GuidedQuizStageProps) {
  const [queue, setQueue] = useState<QuizQuestion[]>(() =>
    generateQuizQuestions(batchCards, 'jp-to-vi', allDeckCards),
  );
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
  const [passedCardIds, setPassedCardIds] = useState<string[]>([]);
  const [requeuedCardIds, setRequeuedCardIds] = useState<string[]>([]);
  const [roundCounter, setRoundCounter] = useState(0);

  const autoPlayRef = useRef(autoPlayAudio);
  autoPlayRef.current = autoPlayAudio;
  const audioRateRef = useRef(audioRate);
  audioRateRef.current = audioRate;

  // Đồng bộ khi người dùng Sửa nhanh hoặc Xóa thẻ giữa Chặng 2
  useEffect(() => {
    const batchMap = new Map(batchCards.map((c) => [c.id, c]));
    const deckMap = new Map(allDeckCards.map((c) => [c.id, c]));

    setQueue((prev) => {
      let synced = prev.filter((q) => batchMap.has(q.card.id));
      for (const updatedCard of allDeckCards) {
        synced = syncQuizQuestionsWithCard(synced, updatedCard);
      }
      synced = synced.map((q) => ({
        ...q,
        options: q.options.filter((opt) => deckMap.has(opt.cardId)),
      }));
      return synced;
    });

    setPassedCardIds((prev) => prev.filter((id) => batchMap.has(id)));
  }, [batchCards, allDeckCards]);

  const currentQuestion = queue[0] ?? null;
  const currentCard = currentQuestion?.card ?? null;
  const isAnswered = selectedOptionId !== null;
  const isRequeued =
    currentCard !== null && requeuedCardIds.includes(currentCard.id);

  const selectedOption = useMemo(
    () =>
      currentQuestion?.options.find((opt) => opt.id === selectedOptionId) ??
      null,
    [currentQuestion, selectedOptionId],
  );
  const isCorrectChoice = Boolean(selectedOption?.isCorrect);
  const isLastStep = queue.length === 1 && isCorrectChoice;

  useEffect(() => {
    onPassedCountChange(passedCardIds.length);
  }, [onPassedCountChange, passedCardIds.length]);

  useEffect(() => {
    onCurrentCardChange(currentCard);
  }, [currentCard, onCurrentCardChange]);

  // Nếu mọi thẻ trong hàng đợi bị xóa hết
  useEffect(() => {
    if (queue.length === 0 && batchCards.length > 0) {
      onComplete();
    }
  }, [batchCards.length, onComplete, queue.length]);

  // Tự động đọc từ khi chuyển câu
  useEffect(() => {
    onCancelSpeech();
    if (!currentCard) return;

    if (autoPlayRef.current && isSpeechSupported) {
      const timer = window.setTimeout(() => {
        onSpeakWord(currentCard, audioRateRef.current);
      }, 150);

      return () => {
        window.clearTimeout(timer);
        onCancelSpeech();
      };
    }

    return () => {
      onCancelSpeech();
    };
  }, [
    currentQuestion?.id,
    roundCounter,
    isSpeechSupported,
    onCancelSpeech,
    onSpeakWord,
    currentCard,
  ]);

  const handleSelectOption = useCallback(
    (option: QuizOption) => {
      if (!currentQuestion || selectedOptionId !== null) return;
      setSelectedOptionId(option.id);
      if (option.isCorrect) {
        setPassedCardIds((prev) =>
          prev.includes(currentQuestion.card.id)
            ? prev
            : [...prev, currentQuestion.card.id],
        );
      }
    },
    [currentQuestion, selectedOptionId],
  );

  const handleNext = useCallback(() => {
    if (!currentQuestion || !isAnswered) return;
    onCancelSpeech();

    if (isCorrectChoice) {
      const remaining = queue.slice(1);
      setSelectedOptionId(null);
      if (remaining.length === 0) {
        onComplete();
        return;
      }
      setQueue(remaining);
      setRoundCounter((prev) => prev + 1);
      return;
    }

    // Sai -> tạo câu hỏi mới cho thẻ này và xếp lại cuối hàng đợi Chặng 2
    const retryCard = currentQuestion.card;
    const [retryQuestion] = generateQuizQuestions(
      [retryCard],
      'jp-to-vi',
      allDeckCards,
    );
    const nextRetry: QuizQuestion = retryQuestion
      ? { ...retryQuestion, id: `${retryQuestion.id}-retry-${roundCounter + 1}` }
      : {
          ...currentQuestion,
          id: `${currentQuestion.id}-retry-${roundCounter + 1}`,
        };

    setRequeuedCardIds((prev) =>
      prev.includes(retryCard.id) ? prev : [...prev, retryCard.id],
    );
    setQueue((prev) => [...prev.slice(1), nextRetry]);
    setSelectedOptionId(null);
    setRoundCounter((prev) => prev + 1);
  }, [
    allDeckCards,
    currentQuestion,
    isAnswered,
    isCorrectChoice,
    onCancelSpeech,
    onComplete,
    queue,
    roundCounter,
  ]);

  const stageShortcuts = useMemo(() => {
    const optionKeys = ['1', '2', '3', '4'].map((keyLabel, idx) => ({
      key: keyLabel,
      enabled:
        shortcutsEnabled &&
        !isAnswered &&
        Boolean(currentQuestion?.options[idx]),
      handler: () => {
        const opt = currentQuestion?.options[idx];
        if (opt) handleSelectOption(opt);
      },
    }));

    return [
      ...optionKeys,
      {
        key: 'Enter',
        enabled: shortcutsEnabled && isAnswered,
        handler: handleNext,
      },
      {
        key: ' ',
        enabled: shortcutsEnabled && isAnswered,
        handler: handleNext,
      },
    ];
  }, [
    currentQuestion,
    handleNext,
    handleSelectOption,
    isAnswered,
    shortcutsEnabled,
  ]);

  useKeyboardShortcuts(stageShortcuts, { enabled: shortcutsEnabled });

  if (!currentQuestion || !currentCard) {
    return null;
  }

  const displayWord =
    currentCard.furigana || currentCard.kanji || currentCard.kana;
  const wordNormalKey = `word-normal-${currentCard.id}`;
  const wordSlowKey = `word-slow-${currentCard.id}`;

  return (
    <div className="w-full space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Badge variant="primary">Chặng 2/3 · Nhận diện</Badge>
          {isRequeued && (
            <Badge variant="warning">
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              Ôn lại
            </Badge>
          )}
        </div>
        <span className="text-xs font-bold tabular-nums text-slate-500 dark:text-slate-400">
          Đạt: <strong className="text-[#22C55E]">{passedCardIds.length}</strong> /{' '}
          {batchCards.length} từ
        </span>
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={`${currentQuestion.id}-${roundCounter}`}
          initial={{ opacity: 0, x: 16 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -16 }}
          transition={{ duration: 0.18 }}
          className="space-y-4"
        >
          <Card padding="lg" className="space-y-4 text-center shadow-md">
            <div className="flex items-center justify-between gap-2">
              <Badge variant="neutral">
                {currentCard.partOfSpeech || 'Chọn nghĩa tiếng Việt'}
              </Badge>
              <button
                type="button"
                onClick={() => {
                  onCancelSpeech();
                  onEditCard(currentCard);
                }}
                aria-label="Sửa nhanh thẻ hiện tại"
                title="Sửa nhanh thẻ (E)"
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-[#E2E8F0] bg-white text-slate-500 transition-colors hover:border-indigo-200 hover:bg-indigo-50 hover:text-[#4F46E5] dark:border-[#334155] dark:bg-slate-800 dark:text-slate-300 dark:hover:border-indigo-500/40 dark:hover:bg-indigo-500/15 dark:hover:text-indigo-300"
              >
                <Pencil className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="space-y-3 py-2">
              <FuriganaText
                text={displayWord}
                showFurigana={showFurigana}
                as="div"
                className="text-4xl font-bold tracking-tight text-[#0F172A] sm:text-5xl dark:text-[#F8FAFC]"
                rtClassName="text-[0.42em] font-medium text-indigo-600/90 dark:text-indigo-300"
              />

              {showRomaji && currentCard.romaji && (
                <p className="text-sm font-semibold tracking-wide text-slate-500 sm:text-base dark:text-slate-400">
                  {currentCard.romaji}
                </p>
              )}

              <div className="flex justify-center pt-1">
                <AudioControls
                  onPlayNormal={() => onSpeakWord(currentCard, 1.0)}
                  onPlaySlow={() => onSpeakWord(currentCard, 0.75)}
                  activeKey={activeAudioKey}
                  normalKey={wordNormalKey}
                  slowKey={wordSlowKey}
                  disabled={!isSpeechSupported}
                  tooltip={speechTooltip}
                  size="sm"
                  targetLabel="từ vựng"
                />
              </div>
            </div>
          </Card>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 sm:gap-3">
            {currentQuestion.options.map((option, index) => {
              const isSelected = option.id === selectedOptionId;
              const showCorrectState = isAnswered && option.isCorrect;
              const showWrongState =
                isAnswered && isSelected && !option.isCorrect;
              const showDimmed = isAnswered && !option.isCorrect && !isSelected;

              return (
                <button
                  key={option.id}
                  type="button"
                  disabled={isAnswered}
                  onClick={() => handleSelectOption(option)}
                  className={cn(
                    'group relative flex min-h-[66px] w-full cursor-pointer items-center gap-3 rounded-2xl border px-4 py-3.5 text-left transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F46E5] disabled:cursor-default',
                    !isAnswered &&
                      'border-[#E2E8F0] border-b-4 border-b-slate-300 bg-white hover:border-indigo-300 hover:bg-indigo-50/50 active:translate-y-[2px] active:border-b-2 dark:border-[#334155] dark:border-b-slate-950 dark:bg-[#1E293B] dark:hover:border-indigo-400/60 dark:hover:bg-slate-800',
                    showCorrectState &&
                      'border-[#22C55E] border-b-4 border-b-[#15803D] bg-emerald-50 text-emerald-950 dark:border-emerald-400 dark:border-b-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-100',
                    showWrongState &&
                      'border-[#EF4444] border-b-4 border-b-[#B91C1C] bg-red-50 text-red-950 dark:border-red-400 dark:border-b-red-600 dark:bg-red-500/15 dark:text-red-100',
                    showDimmed &&
                      'border-[#E2E8F0] bg-white/70 opacity-55 dark:border-[#334155] dark:bg-[#1E293B]/60',
                  )}
                >
                  <span
                    className={cn(
                      'hidden h-7 w-7 shrink-0 items-center justify-center rounded-lg border text-xs font-extrabold sm:inline-flex',
                      showCorrectState
                        ? 'border-emerald-400 bg-[#22C55E] text-white'
                        : showWrongState
                          ? 'border-red-400 bg-[#EF4444] text-white'
                          : 'border-slate-200 bg-slate-100 text-slate-600 group-hover:border-indigo-200 group-hover:bg-indigo-100 group-hover:text-[#4F46E5] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300',
                    )}
                  >
                    {index + 1}
                  </span>

                  <span className="min-w-0 flex-1 text-sm font-bold leading-snug sm:text-base">
                    {option.label}
                  </span>

                  {showCorrectState && (
                    <CheckCircle2
                      className="h-5 w-5 shrink-0 text-[#22C55E]"
                      aria-hidden="true"
                    />
                  )}
                  {showWrongState && (
                    <XCircle
                      className="h-5 w-5 shrink-0 text-[#EF4444]"
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}
          </div>

          {isAnswered && (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.18 }}
              className={cn(
                'space-y-3.5 rounded-2xl border p-4 sm:p-5',
                isCorrectChoice
                  ? 'border-emerald-300 bg-emerald-50/90 dark:border-emerald-500/40 dark:bg-emerald-500/10'
                  : 'border-red-300 bg-red-50/90 dark:border-red-500/40 dark:bg-red-500/10',
              )}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 space-y-1">
                  <p
                    className={cn(
                      'flex items-center gap-1.5 text-sm font-extrabold',
                      isCorrectChoice
                        ? 'text-emerald-700 dark:text-emerald-300'
                        : 'text-red-700 dark:text-red-300',
                    )}
                  >
                    {isCorrectChoice ? (
                      <>
                        <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                        <span>Chính xác!</span>
                      </>
                    ) : (
                      <>
                        <XCircle className="h-4 w-4" aria-hidden="true" />
                        <span>Chưa đúng — Từ này sẽ xuất hiện lại ở cuối chặng</span>
                      </>
                    )}
                  </p>
                  <div className="flex flex-wrap items-baseline gap-x-2">
                    <FuriganaText
                      text={displayWord}
                      showFurigana={showFurigana}
                      className="text-lg font-bold text-[#0F172A] dark:text-[#F8FAFC]"
                      rtClassName="text-[0.55em] font-medium text-indigo-600/90 dark:text-indigo-300"
                    />
                    <span className="text-sm font-bold text-[#4F46E5] dark:text-indigo-300">
                      — {currentCard.meaning}
                    </span>
                  </div>
                </div>

                {currentCard.exampleJp && (
                  <AudioControls
                    onPlayNormal={() => onSpeakExample(currentCard, 1.0)}
                    onPlaySlow={() => onSpeakExample(currentCard, 0.75)}
                    activeKey={activeAudioKey}
                    normalKey={`example-normal-${currentCard.id}`}
                    slowKey={`example-slow-${currentCard.id}`}
                    disabled={!isSpeechSupported}
                    tooltip={speechTooltip}
                    size="sm"
                    targetLabel="câu ví dụ"
                  />
                )}
              </div>

              <Button
                variant={isCorrectChoice ? 'success' : 'primary'}
                size="lg"
                fullWidth
                onClick={handleNext}
              >
                <span>
                  {isLastStep
                    ? 'Chuyển sang Chặng 3: Gõ từ'
                    : 'Câu tiếp theo'}
                </span>
                <span className="hidden rounded-md bg-white/20 px-1.5 py-0.5 text-[11px] font-extrabold sm:inline-block">
                  Enter
                </span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            </motion.div>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
