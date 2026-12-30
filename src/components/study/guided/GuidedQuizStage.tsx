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
              <RotateCcw className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
              Ôn lại
            </Badge>
          )}
        </div>
        <span className="font-mono-num text-xs text-[var(--ink-muted)]">
          Đạt{' '}
          <strong className="font-semibold text-[var(--success)]">
            {passedCardIds.length}
          </strong>
          /{batchCards.length} từ
        </span>
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={`${currentQuestion.id}-${roundCounter}`}
          initial={{ opacity: 0, x: 14 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -14 }}
          transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
          className="space-y-4"
        >
          <Card padding="lg" className="surface-stationery space-y-4 text-center">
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
                className="kf-focus-ring kf-hover-subtle flex h-8 w-8 cursor-pointer items-center justify-center rounded-[8px] border border-[var(--border-hairline)] text-[var(--ink-muted)] transition-colors hover:text-[var(--ink-primary)] active:scale-[0.96]"
              >
                <Pencil className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              </button>
            </div>

            <div className="space-y-3 py-3">
              <FuriganaText
                text={displayWord}
                showFurigana={showFurigana}
                as="div"
                className="text-4xl font-medium tracking-[0.02em] text-[var(--ink-primary)] sm:text-5xl"
                rtClassName="text-[0.38em] font-normal text-[var(--accent)]"
              />

              {showRomaji && currentCard.romaji && (
                <p className="font-mono-num text-sm tracking-wide text-[var(--ink-muted)] sm:text-base">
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

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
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
                    'kf-focus-ring group relative flex min-h-[62px] w-full cursor-pointer items-center gap-3 rounded-[14px] border px-4 py-3.5 text-left transition-[transform,background-color,border-color,opacity] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] disabled:cursor-default',
                    !isAnswered &&
                      'kf-hover-subtle border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-primary)] shadow-[0_1px_2px_rgba(44,42,38,0.04)] hover:border-[var(--accent-border)] active:scale-[0.985]',
                    showCorrectState &&
                      'border-[var(--success-border)] bg-[var(--success-tint)] text-[var(--ink-primary)]',
                    showWrongState &&
                      'border-[var(--danger-border)] bg-[var(--danger-tint)] text-[var(--ink-primary)]',
                    showDimmed &&
                      'border-[var(--border-subtle)] bg-[var(--bg-surface)] opacity-45',
                  )}
                >
                  <kbd
                    className={cn(
                      'font-mono-num hidden h-6 min-w-6 shrink-0 items-center justify-center rounded-[6px] border text-xs font-medium sm:inline-flex',
                      showCorrectState
                        ? 'border-[var(--success)] bg-[var(--success)] text-[var(--accent-ink)]'
                        : showWrongState
                          ? 'border-[var(--danger)] bg-[var(--danger)] text-[#FBFBF8]'
                          : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--ink-muted)] group-hover:border-[var(--accent-border)] group-hover:text-[var(--accent)]',
                    )}
                  >
                    {index + 1}
                  </kbd>

                  <span className="min-w-0 flex-1 text-sm font-medium leading-snug sm:text-[15px]">
                    {option.label}
                  </span>

                  {showCorrectState && (
                    <CheckCircle2
                      className="h-5 w-5 shrink-0 text-[var(--success)]"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                  )}
                  {showWrongState && (
                    <XCircle
                      className="h-5 w-5 shrink-0 text-[var(--danger)]"
                      strokeWidth={1.75}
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
              transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
              className={cn(
                'space-y-3.5 rounded-2xl border p-4 sm:p-5',
                isCorrectChoice
                  ? 'border-[var(--success-border)] bg-[var(--success-tint)]'
                  : 'border-[var(--danger-border)] bg-[var(--danger-tint)]',
              )}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 space-y-1">
                  <p
                    className={cn(
                      'flex items-center gap-1.5 text-sm font-semibold',
                      isCorrectChoice
                        ? 'text-[var(--success)]'
                        : 'text-[var(--danger)]',
                    )}
                  >
                    {isCorrectChoice ? (
                      <>
                        <CheckCircle2 className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                        <span>Chính xác!</span>
                      </>
                    ) : (
                      <>
                        <XCircle className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                        <span>Chưa đúng — Từ này sẽ xuất hiện lại ở cuối chặng</span>
                      </>
                    )}
                  </p>
                  <div className="flex flex-wrap items-baseline gap-x-2">
                    <FuriganaText
                      text={displayWord}
                      showFurigana={showFurigana}
                      className="text-lg font-medium text-[var(--ink-primary)]"
                      rtClassName="text-[0.52em] font-normal text-[var(--accent)]"
                    />
                    <span className="text-sm font-semibold text-[var(--accent)]">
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
                <kbd className="font-mono-num hidden rounded-md bg-white/15 px-1.5 py-0.5 text-[11px] font-medium sm:inline-block dark:bg-black/15">
                  Enter
                </kbd>
                <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              </Button>
            </motion.div>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
