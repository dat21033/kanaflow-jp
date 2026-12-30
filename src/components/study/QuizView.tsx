import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeftRight,
  ArrowRight,
  CheckCircle2,
  Pencil,
  XCircle,
} from 'lucide-react';
import { useKeyboardShortcuts } from '../../hooks/useKeyboardShortcuts';
import type { Card as VocabCard } from '../../types';
import { cn } from '../../utils/cn';
import {
  generateQuizQuestions,
  syncQuizQuestionsWithCard,
  type QuizDirection,
  type QuizOption,
  type QuizQuestion,
} from '../../utils/quiz';
import type { SpeechRate } from '../../utils/speech';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { AudioControls } from './AudioButton';
import { FuriganaText } from './FuriganaText';
import { StudySummary } from './StudySummary';

export interface QuizViewProps {
  deckId: string;
  deckTitle: string;
  cards: VocabCard[];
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
  onBackToDeck: () => void;
  onProgressChange?: (current: number, total: number) => void;
  onCurrentCardChange?: (card: VocabCard | null) => void;
}

export function QuizView({
  deckId,
  deckTitle,
  cards,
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
  onBackToDeck,
  onProgressChange,
  onCurrentCardChange,
}: QuizViewProps) {
  const [direction, setDirection] = useState<QuizDirection>('jp-to-vi');
  const [isReviewingWrong, setIsReviewingWrong] = useState(false);
  const [questions, setQuestions] = useState<QuizQuestion[]>(() =>
    generateQuizQuestions(cards, 'jp-to-vi', cards),
  );
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
  const [correctCount, setCorrectCount] = useState(0);
  const [wrongCards, setWrongCards] = useState<VocabCard[]>([]);
  const [isCompleted, setIsCompleted] = useState(false);

  const deckIdRef = useRef(deckId);
  const autoPlayRef = useRef(autoPlayAudio);
  autoPlayRef.current = autoPlayAudio;
  const audioRateRef = useRef(audioRate);
  audioRateRef.current = audioRate;

  // Khởi tạo lại phiên nếu chuyển sang bộ từ khác
  useEffect(() => {
    if (deckIdRef.current !== deckId) {
      deckIdRef.current = deckId;
      setDirection('jp-to-vi');
      setIsReviewingWrong(false);
      setQuestions(generateQuizQuestions(cards, 'jp-to-vi', cards));
      setCurrentIndex(0);
      setSelectedOptionId(null);
      setCorrectCount(0);
      setWrongCards([]);
      setIsCompleted(false);
    }
  }, [deckId, cards]);

  // Đồng bộ thẻ khi người dùng Sửa nhanh hoặc Xóa thẻ ngay trong phiên Quiz
  useEffect(() => {
    const cardMap = new Map(cards.map((item) => [item.id, item]));

    setQuestions((prev) => {
      if (prev.length === 0 && cards.length > 0 && !isCompleted) {
        return generateQuizQuestions(cards, direction, cards);
      }

      let synced = prev.filter((q) => cardMap.has(q.card.id));
      for (const updatedCard of cards) {
        synced = syncQuizQuestionsWithCard(synced, updatedCard);
      }

      // Loại bỏ các phương án thuộc thẻ đã bị xóa
      synced = synced.map((q) => ({
        ...q,
        options: q.options.filter((opt) => cardMap.has(opt.cardId)),
      }));

      return synced;
    });

    setWrongCards((prev) =>
      prev
        .map((item) => cardMap.get(item.id))
        .filter((item): item is VocabCard => Boolean(item)),
    );
  }, [cards, direction, isCompleted]);

  // Đảm bảo currentIndex và selectedOptionId luôn hợp lệ sau khi xóa thẻ
  useEffect(() => {
    if (questions.length === 0 && cards.length > 0 && !isCompleted) {
      setIsCompleted(true);
      setSelectedOptionId(null);
      return;
    }

    if (questions.length > 0 && currentIndex >= questions.length) {
      setCurrentIndex(questions.length - 1);
      setSelectedOptionId(null);
      return;
    }

    const activeQ = questions[currentIndex];
    if (
      activeQ &&
      selectedOptionId !== null &&
      !activeQ.options.some((opt) => opt.id === selectedOptionId)
    ) {
      setSelectedOptionId(null);
    }
  }, [questions, currentIndex, selectedOptionId, cards.length, isCompleted]);

  const currentQuestion = questions[currentIndex] ?? null;
  const currentCard = currentQuestion?.card ?? null;
  const isAnswered = selectedOptionId !== null;

  const selectedOption = useMemo(
    () =>
      currentQuestion?.options.find((opt) => opt.id === selectedOptionId) ??
      null,
    [currentQuestion, selectedOptionId],
  );

  // Báo tiến độ và thẻ hiện tại lên StudyPage (cho thanh tiến độ & phím tắt chung)
  useEffect(() => {
    const total = questions.length;
    const current =
      total === 0 ? 0 : isCompleted ? total : Math.min(total, currentIndex + 1);
    onProgressChange?.(current, total);
  }, [currentIndex, isCompleted, onProgressChange, questions.length]);

  useEffect(() => {
    onCurrentCardChange?.(isCompleted ? null : currentCard);
  }, [currentCard, isCompleted, onCurrentCardChange]);

  // Tự động đọc từ mới khi ở chiều Nhật -> Việt
  useEffect(() => {
    onCancelSpeech();
    if (
      isCompleted ||
      !currentQuestion ||
      currentQuestion.direction !== 'jp-to-vi'
    ) {
      return;
    }

    if (autoPlayRef.current && isSpeechSupported) {
      const targetCard = currentQuestion.card;
      const timer = window.setTimeout(() => {
        onSpeakWord(targetCard, audioRateRef.current);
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
    currentQuestion?.direction,
    isCompleted,
    isSpeechSupported,
    onCancelSpeech,
    onSpeakWord,
  ]);

  const startSession = useCallback(
    (
      targetCards: VocabCard[],
      nextDirection: QuizDirection,
      reviewingWrong: boolean,
    ) => {
      onCancelSpeech();
      setDirection(nextDirection);
      setIsReviewingWrong(reviewingWrong);
      setQuestions(generateQuizQuestions(targetCards, nextDirection, cards));
      setCurrentIndex(0);
      setSelectedOptionId(null);
      setCorrectCount(0);
      setWrongCards([]);
      setIsCompleted(false);
    },
    [cards, onCancelSpeech],
  );

  const handleDirectionChange = (nextDirection: QuizDirection) => {
    if (nextDirection === direction) return;
    startSession(cards, nextDirection, false);
  };

  const handleSelectOption = useCallback(
    (option: QuizOption) => {
      if (!currentQuestion || selectedOptionId !== null) return;

      setSelectedOptionId(option.id);

      if (option.isCorrect) {
        setCorrectCount((prev) => prev + 1);
        if (
          currentQuestion.direction === 'vi-to-jp' &&
          autoPlayRef.current &&
          isSpeechSupported
        ) {
          onSpeakWord(currentQuestion.card, audioRateRef.current);
        }
      } else {
        setWrongCards((prev) => {
          if (prev.some((item) => item.id === currentQuestion.card.id)) {
            return prev;
          }
          return [...prev, currentQuestion.card];
        });
      }
    },
    [currentQuestion, isSpeechSupported, onSpeakWord, selectedOptionId],
  );

  const handleNext = useCallback(() => {
    if (!isAnswered) return;
    onCancelSpeech();

    if (currentIndex >= questions.length - 1) {
      setIsCompleted(true);
      setSelectedOptionId(null);
      return;
    }

    setSelectedOptionId(null);
    setCurrentIndex((prev) => prev + 1);
  }, [currentIndex, isAnswered, onCancelSpeech, questions.length]);

  const handleReviewWrong = () => {
    if (wrongCards.length === 0) return;
    startSession(wrongCards, direction, true);
  };

  const handleRestartAll = () => {
    startSession(cards, direction, false);
  };

  // Phím tắt riêng của Trắc nghiệm: 1–4 chọn đáp án, Enter / Space sang câu tiếp theo
  const quizShortcuts = useMemo(() => {
    const optionKeys = ['1', '2', '3', '4'].map((keyLabel, idx) => ({
      key: keyLabel,
      enabled:
        shortcutsEnabled &&
        !isCompleted &&
        !isAnswered &&
        Boolean(currentQuestion?.options[idx]),
      handler: () => {
        const option = currentQuestion?.options[idx];
        if (option) {
          handleSelectOption(option);
        }
      },
    }));

    return [
      ...optionKeys,
      {
        key: 'Enter',
        enabled: shortcutsEnabled && !isCompleted && isAnswered,
        handler: handleNext,
      },
      {
        key: ' ',
        enabled: shortcutsEnabled && !isCompleted && isAnswered,
        handler: handleNext,
      },
    ];
  }, [
    currentQuestion,
    handleNext,
    handleSelectOption,
    isAnswered,
    isCompleted,
    shortcutsEnabled,
  ]);

  useKeyboardShortcuts(quizShortcuts, { enabled: shortcutsEnabled });

  if (isCompleted) {
    return (
      <StudySummary
        modeLabel={
          direction === 'jp-to-vi'
            ? 'Trắc nghiệm (Nhật → Việt)'
            : 'Trắc nghiệm (Việt → Nhật)'
        }
        deckTitle={deckTitle}
        totalCount={questions.length}
        correctCount={correctCount}
        wrongCards={wrongCards}
        showFurigana={showFurigana}
        isSpeechSupported={isSpeechSupported}
        speechTooltip={speechTooltip}
        activeAudioKey={activeAudioKey}
        onSpeakCard={onSpeakWord}
        onReviewWrong={wrongCards.length > 0 ? handleReviewWrong : undefined}
        onRestartAll={handleRestartAll}
        onBackToDeck={onBackToDeck}
      />
    );
  }

  if (!currentQuestion || !currentCard) {
    return null;
  }

  const displayWord =
    currentCard.furigana || currentCard.kanji || currentCard.kana;
  const wordNormalKey = `word-normal-${currentCard.id}`;
  const wordSlowKey = `word-slow-${currentCard.id}`;
  const isCorrectChoice = Boolean(selectedOption?.isCorrect);

  return (
    <div className="w-full space-y-4 sm:space-y-5">
      {/* Thanh chọn chiều câu hỏi nhỏ gọn */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          role="group"
          aria-label="Chọn chiều câu hỏi trắc nghiệm"
          className="inline-flex rounded-[10px] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-0.5"
        >
          <button
            type="button"
            onClick={() => handleDirectionChange('jp-to-vi')}
            aria-pressed={direction === 'jp-to-vi'}
            className={cn(
              'kf-focus-ring inline-flex cursor-pointer items-center gap-1.5 rounded-[8px] px-3 py-1.5 text-xs font-medium transition-all duration-150 sm:text-sm',
              direction === 'jp-to-vi'
                ? 'bg-[var(--bg-surface)] text-[var(--accent)] shadow-[0_1px_2px_rgba(44,42,38,0.08)]'
                : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]',
            )}
          >
            <ArrowLeftRight className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            <span>Nhật → Việt</span>
          </button>

          <button
            type="button"
            onClick={() => handleDirectionChange('vi-to-jp')}
            aria-pressed={direction === 'vi-to-jp'}
            className={cn(
              'kf-focus-ring inline-flex cursor-pointer items-center gap-1.5 rounded-[8px] px-3 py-1.5 text-xs font-medium transition-all duration-150 sm:text-sm',
              direction === 'vi-to-jp'
                ? 'bg-[var(--bg-surface)] text-[var(--accent)] shadow-[0_1px_2px_rgba(44,42,38,0.08)]'
                : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]',
            )}
          >
            <span>Việt → Nhật</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          {isReviewingWrong && <Badge variant="warning">Ôn từ làm sai</Badge>}
          <span className="font-mono-num text-xs text-[var(--ink-muted)]">
            Đúng{' '}
            <strong className="font-semibold text-[var(--success)]">
              {correctCount}
            </strong>
          </span>
        </div>
      </div>

      {/* Thẻ câu hỏi + 4 đáp án */}
      <AnimatePresence mode="wait">
        <motion.div
          key={currentQuestion.id}
          initial={{ opacity: 0, x: 14 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -14 }}
          transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
          className="space-y-4"
        >
          {/* Khung đề bài */}
          <Card padding="lg" className="surface-stationery relative space-y-4 text-center">
            <div className="flex items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {currentCard.partOfSpeech ? (
                  <Badge variant="neutral">{currentCard.partOfSpeech}</Badge>
                ) : (
                  <Badge variant="primary">
                    {direction === 'jp-to-vi'
                      ? 'Chọn nghĩa tiếng Việt'
                      : 'Chọn từ tiếng Nhật'}
                  </Badge>
                )}
              </div>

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

            {direction === 'jp-to-vi' ? (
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
            ) : (
              <div className="space-y-2 py-4">
                <p className="text-[11px] font-medium tracking-[0.08em] text-[var(--ink-muted)] uppercase">
                  Chọn từ tiếng Nhật tương ứng
                </p>
                <h2 className="font-display text-2xl font-semibold text-[var(--ink-primary)] sm:text-3xl">
                  {currentCard.meaning}
                </h2>
              </div>
            )}
          </Card>

          {/* Danh sách đáp án */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {currentQuestion.options.map((option, index) => {
              const isSelected = option.id === selectedOptionId;
              const showCorrectState = isAnswered && option.isCorrect;
              const showWrongState = isAnswered && isSelected && !option.isCorrect;
              const showDimmed = isAnswered && !option.isCorrect && !isSelected;

              return (
                <button
                  key={option.id}
                  type="button"
                  disabled={isAnswered}
                  onClick={() => handleSelectOption(option)}
                  className={cn(
                    'kf-focus-ring group relative flex min-h-[64px] w-full cursor-pointer items-center gap-3 rounded-[14px] border px-4 py-3.5 text-left transition-[transform,background-color,border-color,opacity] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] disabled:cursor-default',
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
                  {/* Số thứ tự phím tắt 1-4 */}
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

                  <div className="min-w-0 flex-1">
                    {direction === 'jp-to-vi' ? (
                      <span className="block text-sm font-medium leading-snug sm:text-[15px]">
                        {option.label}
                      </span>
                    ) : (
                      <div className="space-y-0.5">
                        <FuriganaText
                          text={option.label}
                          showFurigana={showFurigana}
                          as="div"
                          className="text-xl font-medium leading-[1.8] text-[var(--ink-primary)] sm:text-2xl"
                          rtClassName="text-[0.48em] font-normal text-[var(--accent)]"
                        />
                        {showRomaji && option.romaji && (
                          <span className="font-mono-num block text-xs text-[var(--ink-muted)]">
                            {option.romaji}
                          </span>
                        )}
                      </div>
                    )}
                  </div>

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

          {/* Khung phản hồi tức thì & Nút câu tiếp theo */}
          {isAnswered && (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
              className={cn(
                'space-y-4 rounded-2xl border p-4 sm:p-5',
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
                        <span>Chưa chính xác — Đáp án đúng là:</span>
                      </>
                    )}
                  </p>

                  <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                    <FuriganaText
                      text={displayWord}
                      showFurigana={showFurigana}
                      className="text-xl font-medium text-[var(--ink-primary)]"
                      rtClassName="text-[0.52em] font-normal text-[var(--accent)]"
                    />
                    <span className="text-sm font-semibold text-[var(--accent)]">
                      — {currentCard.meaning}
                    </span>
                  </div>

                  {currentCard.hanViet && (
                    <p className="text-xs font-medium tracking-wider text-[var(--warning)] uppercase">
                      Hán Việt: {currentCard.hanViet}
                    </p>
                  )}
                </div>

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

              {currentCard.exampleJp && (
                <div className="flex items-start justify-between gap-3 rounded-[10px] bg-[var(--bg-surface)]/85 px-3.5 py-2.5">
                  <div className="min-w-0 space-y-0.5">
                    <FuriganaText
                      text={currentCard.exampleJp}
                      showFurigana={showFurigana}
                      as="p"
                      className="text-sm font-normal text-[var(--ink-primary)]"
                      rtClassName="text-[0.58em] font-normal text-[var(--ink-muted)]"
                    />
                    {currentCard.exampleVi && (
                      <p className="text-xs text-[var(--ink-secondary)]">
                        {currentCard.exampleVi}
                      </p>
                    )}
                  </div>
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
                    className="shrink-0"
                  />
                </div>
              )}

              <Button
                variant={isCorrectChoice ? 'success' : 'primary'}
                size="lg"
                fullWidth
                onClick={handleNext}
              >
                <span>
                  {currentIndex === questions.length - 1
                    ? 'Xem kết quả'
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
