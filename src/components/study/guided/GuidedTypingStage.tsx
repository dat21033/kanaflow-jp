import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type CompositionEvent,
  type KeyboardEvent,
} from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Lightbulb,
  Pencil,
  RotateCcw,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { useKeyboardShortcuts } from '../../../hooks/useKeyboardShortcuts';
import type { Card as VocabCard } from '../../../types';
import { cn } from '../../../utils/cn';
import { shuffleArray } from '../../../utils/quiz';
import type { SpeechRate } from '../../../utils/speech';
import {
  buildTypingHint,
  convertTypingInput,
  detectTargetScript,
  evaluateTypingAnswer,
  finalizePendingN,
  type TypingEvaluationResult,
} from '../../../utils/typing';
import { Badge } from '../../ui/Badge';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { AudioControls } from '../AudioButton';
import { FuriganaText } from '../FuriganaText';

export interface GuidedTypingStageProps {
  batchCards: VocabCard[];
  showFurigana: boolean;
  showRomaji: boolean;
  autoPlayAudio: boolean;
  audioRate: SpeechRate;
  isSpeechSupported: boolean;
  speechTooltip?: string;
  activeAudioKey: string | null;
  shortcutsEnabled: boolean;
  isGraduating: boolean;
  onSpeakWord: (card: VocabCard, rate: SpeechRate) => void;
  onSpeakExample: (card: VocabCard, rate: SpeechRate) => void;
  onCancelSpeech: () => void;
  onEditCard: (card: VocabCard) => void;
  onPassedCountChange: (passedCount: number) => void;
  onCurrentCardChange: (card: VocabCard | null) => void;
  onComplete: () => void;
}

export function GuidedTypingStage({
  batchCards,
  showFurigana,
  showRomaji,
  autoPlayAudio,
  audioRate,
  isSpeechSupported,
  speechTooltip,
  activeAudioKey,
  shortcutsEnabled,
  isGraduating,
  onSpeakWord,
  onSpeakExample,
  onCancelSpeech,
  onEditCard,
  onPassedCountChange,
  onCurrentCardChange,
  onComplete,
}: GuidedTypingStageProps) {
  const [queue, setQueue] = useState<VocabCard[]>(() =>
    shuffleArray(batchCards),
  );
  const [inputValue, setInputValue] = useState('');
  const [autoConvertRomaji, setAutoConvertRomaji] = useState(true);
  const [hintLevel, setHintLevel] = useState<0 | 1 | 2 | 3>(0);
  const [evaluation, setEvaluation] = useState<TypingEvaluationResult | null>(
    null,
  );
  const [overriddenAsCorrect, setOverriddenAsCorrect] = useState(false);
  const [passedCardIds, setPassedCardIds] = useState<string[]>([]);
  const [requeuedCardIds, setRequeuedCardIds] = useState<string[]>([]);
  const [roundCounter, setRoundCounter] = useState(0);

  const inputRef = useRef<HTMLInputElement | null>(null);
  const isComposingRef = useRef(false);
  const autoPlayRef = useRef(autoPlayAudio);
  autoPlayRef.current = autoPlayAudio;
  const audioRateRef = useRef(audioRate);
  audioRateRef.current = audioRate;
  const shortcutsEnabledRef = useRef(shortcutsEnabled);
  shortcutsEnabledRef.current = shortcutsEnabled;

  const setInputRef = useCallback((node: HTMLInputElement | null) => {
    inputRef.current = node;
    if (node && shortcutsEnabledRef.current) {
      window.requestAnimationFrame(() => {
        node.focus();
      });
    }
  }, []);

  // Đồng bộ khi Sửa nhanh hoặc Xóa thẻ trong Chặng 3
  useEffect(() => {
    const batchMap = new Map(batchCards.map((c) => [c.id, c]));
    setQueue((prev) =>
      prev
        .map((item) => batchMap.get(item.id))
        .filter((item): item is VocabCard => Boolean(item)),
    );
    setPassedCardIds((prev) => prev.filter((id) => batchMap.has(id)));
  }, [batchCards]);

  const currentCard = queue[0] ?? null;
  const isRequeued =
    currentCard !== null && requeuedCardIds.includes(currentCard.id);
  const isTreatedCorrect = Boolean(
    evaluation && (evaluation.isCorrect || overriddenAsCorrect),
  );
  const isLastStep = queue.length === 1 && isTreatedCorrect;

  const targetScript = useMemo(
    () => (currentCard ? detectTargetScript(currentCard.kana) : 'hiragana'),
    [currentCard],
  );
  const hint = useMemo(
    () =>
      currentCard
        ? buildTypingHint(currentCard, hintLevel)
        : { level: 0 as const, maskedKana: '', romajiHint: '', isFullReveal: false },
    [currentCard, hintLevel],
  );

  useEffect(() => {
    onPassedCountChange(passedCardIds.length);
  }, [onPassedCountChange, passedCardIds.length]);

  useEffect(() => {
    onCurrentCardChange(currentCard);
  }, [currentCard, onCurrentCardChange]);

  useEffect(() => {
    if (!shortcutsEnabled || !currentCard) return;
    const frame = window.requestAnimationFrame(() => {
      inputRef.current?.focus();
    });
    return () => window.cancelAnimationFrame(frame);
  }, [currentCard?.id, roundCounter, shortcutsEnabled, currentCard]);

  const handleInputChange = (event: ChangeEvent<HTMLInputElement>) => {
    if (evaluation) return;
    const rawValue = event.target.value;
    if (isComposingRef.current || !autoConvertRomaji) {
      setInputValue(rawValue);
      return;
    }
    setInputValue(convertTypingInput(rawValue, targetScript));
  };

  const handleCompositionStart = () => {
    isComposingRef.current = true;
  };

  const handleCompositionEnd = (event: CompositionEvent<HTMLInputElement>) => {
    isComposingRef.current = false;
    if (evaluation) return;
    const committed = event.currentTarget.value;
    if (
      autoConvertRomaji &&
      /^[A-Za-z0-9\s\u3040-\u30FFー-]+$/.test(committed) &&
      /[A-Za-z-]/.test(committed)
    ) {
      setInputValue(convertTypingInput(committed, targetScript));
    } else {
      setInputValue(committed);
    }
  };

  const handleRevealHint = useCallback(() => {
    if (evaluation || hintLevel >= 3) return;
    setHintLevel((prev) => Math.min(3, prev + 1) as 0 | 1 | 2 | 3);
    inputRef.current?.focus();
  }, [evaluation, hintLevel]);

  const handleCheckAnswer = useCallback(() => {
    if (!currentCard || evaluation) return;
    if (inputValue.trim().length === 0) return;

    const finalized = finalizePendingN(inputValue, targetScript);
    const result = evaluateTypingAnswer(finalized, currentCard);

    setInputValue(finalized);
    setEvaluation(result);
    setOverriddenAsCorrect(false);

    if (result.isCorrect) {
      setPassedCardIds((prev) =>
        prev.includes(currentCard.id) ? prev : [...prev, currentCard.id],
      );
      if (autoPlayRef.current && isSpeechSupported) {
        onSpeakWord(currentCard, audioRateRef.current);
      }
    }
  }, [
    currentCard,
    evaluation,
    inputValue,
    isSpeechSupported,
    onSpeakWord,
    targetScript,
  ]);

  const handleOverrideAsCorrect = () => {
    if (!currentCard || !evaluation || evaluation.isCorrect || overriddenAsCorrect) {
      return;
    }
    setOverriddenAsCorrect(true);
    setPassedCardIds((prev) =>
      prev.includes(currentCard.id) ? prev : [...prev, currentCard.id],
    );
    if (autoPlayRef.current && isSpeechSupported) {
      onSpeakWord(currentCard, audioRateRef.current);
    }
  };

  const handleNext = useCallback(() => {
    if (!currentCard || !evaluation || isGraduating) return;
    onCancelSpeech();

    const passed = evaluation.isCorrect || overriddenAsCorrect;
    setInputValue('');
    setHintLevel(0);
    setEvaluation(null);
    setOverriddenAsCorrect(false);

    if (passed) {
      const remaining = queue.slice(1);
      if (remaining.length === 0) {
        onComplete();
        return;
      }
      setQueue(remaining);
      setRoundCounter((prev) => prev + 1);
      return;
    }

    // Sai (không bấm "Lỡ tay") -> xếp lại cuối hàng đợi Chặng 3
    setRequeuedCardIds((prev) =>
      prev.includes(currentCard.id) ? prev : [...prev, currentCard.id],
    );
    setQueue((prev) => [...prev.slice(1), currentCard]);
    setRoundCounter((prev) => prev + 1);
  }, [
    currentCard,
    evaluation,
    isGraduating,
    onCancelSpeech,
    onComplete,
    overriddenAsCorrect,
    queue,
  ]);

  const handleInputKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing || event.keyCode === 229) {
      return;
    }
    if (event.key === 'Enter') {
      event.preventDefault();
      event.stopPropagation();
      if (!evaluation) {
        handleCheckAnswer();
      } else {
        handleNext();
      }
    }
  };

  const stageShortcuts = useMemo(
    () => [
      {
        key: 'h',
        code: 'KeyH',
        alt: true,
        allowInInput: true,
        enabled: shortcutsEnabled && !evaluation && hintLevel < 3,
        handler: handleRevealHint,
      },
      {
        key: 'Enter',
        enabled: shortcutsEnabled && Boolean(evaluation) && !isGraduating,
        handler: handleNext,
      },
    ],
    [
      evaluation,
      handleNext,
      handleRevealHint,
      hintLevel,
      isGraduating,
      shortcutsEnabled,
    ],
  );

  useKeyboardShortcuts(stageShortcuts, { enabled: shortcutsEnabled });

  if (!currentCard) {
    return null;
  }

  const displayWord =
    currentCard.furigana || currentCard.kanji || currentCard.kana;
  const wordNormalKey = `word-normal-${currentCard.id}`;
  const wordSlowKey = `word-slow-${currentCard.id}`;
  const scriptLabel = targetScript === 'katakana' ? 'Katakana' : 'Hiragana';

  return (
    <div className="w-full space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="primary">Chặng 3/3 · Ghi nhớ sâu</Badge>
          <Badge variant={targetScript === 'katakana' ? 'warning' : 'neutral'}>
            {scriptLabel}
          </Badge>
          {isRequeued && (
            <Badge variant="warning">
              <RotateCcw className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
              Ôn lại
            </Badge>
          )}
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={autoConvertRomaji}
          onClick={() => setAutoConvertRomaji((prev) => !prev)}
          className={cn(
            'kf-focus-ring inline-flex cursor-pointer items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors duration-150 active:scale-[0.98]',
            autoConvertRomaji
              ? 'border-[var(--accent-border)] bg-[var(--accent-tint)] text-[var(--accent)]'
              : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-secondary)]',
          )}
        >
          <span>Tự đổi Romaji</span>
          <span
            aria-hidden="true"
            className={cn(
              'relative inline-flex h-4 w-7 shrink-0 items-center rounded-full transition-colors',
              autoConvertRomaji ? 'bg-[var(--accent)]' : 'bg-[var(--border-strong)]',
            )}
          >
            <span
              className={cn(
                'inline-block h-3 w-3 rounded-full bg-[var(--bg-surface)] shadow-xs transition-transform dark:bg-[#F2F0EB]',
                autoConvertRomaji ? 'translate-x-3.5' : 'translate-x-0.5',
              )}
            />
          </span>
        </button>
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={`${currentCard.id}-${roundCounter}`}
          initial={{ opacity: 0, x: 14 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -14 }}
          transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
          className="space-y-4"
        >
          <Card padding="lg" className="surface-stationery space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <Badge variant="neutral">
                  {currentCard.partOfSpeech || 'Gõ từ tiếng Nhật'}
                </Badge>
                {currentCard.hanViet && (
                  <Badge variant="warning" className="tracking-wider uppercase">
                    {currentCard.hanViet}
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

            <div className="space-y-1.5 py-2 text-center">
              <p className="text-[11px] font-medium tracking-[0.08em] text-[var(--ink-muted)] uppercase">
                Gõ từ tiếng Nhật có nghĩa là
              </p>
              <h2 className="font-display text-2xl font-semibold text-[var(--ink-primary)] sm:text-3xl">
                {currentCard.meaning}
              </h2>
            </div>

            {hint.level > 0 && !evaluation && (
              <motion.div
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.16 }}
                className="rounded-[12px] border border-[var(--warning-border)] bg-[var(--warning-tint)] px-4 py-3 text-center"
              >
                <p className="font-mono-num text-[11px] font-medium tracking-wider text-[var(--warning)] uppercase">
                  Gợi ý bước {hint.level}/3
                </p>
                <p className="font-jp mt-1 text-xl font-medium tracking-widest text-[var(--ink-primary)]">
                  {hint.maskedKana}
                </p>
                {hint.romajiHint && (
                  <p className="font-mono-num mt-1 text-xs text-[var(--ink-secondary)]">
                    Romaji: {hint.romajiHint}
                  </p>
                )}
              </motion.div>
            )}

            <div className="space-y-3 pt-1">
              <div className="flex flex-col gap-2.5 sm:flex-row">
                <input
                  ref={setInputRef}
                  type="text"
                  value={inputValue}
                  readOnly={Boolean(evaluation)}
                  onChange={handleInputChange}
                  onCompositionStart={handleCompositionStart}
                  onCompositionEnd={handleCompositionEnd}
                  onKeyDown={handleInputKeyDown}
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  aria-label="Nhập từ tiếng Nhật"
                  placeholder={
                    autoConvertRomaji
                      ? targetScript === 'katakana'
                        ? 'Gõ Romaji (VD: ko-hi-) hoặc Katakana...'
                        : 'Gõ Romaji (VD: taberu), Kana hoặc Kanji...'
                      : 'Nhập trực tiếp bằng bộ gõ tiếng Nhật...'
                  }
                  className={cn(
                    'font-jp min-w-0 flex-1 rounded-[12px] border px-4 py-3 text-lg font-medium tracking-wide transition-all duration-150 focus:outline-none sm:text-xl',
                    !evaluation &&
                      'border-[var(--border-strong)] bg-[var(--bg-subtle)]/55 text-[var(--ink-primary)] placeholder:font-sans placeholder:text-sm placeholder:font-normal placeholder:text-[var(--ink-muted)] focus:border-[var(--accent)] focus:bg-[var(--bg-surface)] focus:shadow-[0_0_0_3px_var(--accent-tint)]',
                    evaluation &&
                      isTreatedCorrect &&
                      'border-[var(--success)] bg-[var(--success-tint)] text-[var(--ink-primary)]',
                    evaluation &&
                      !isTreatedCorrect &&
                      'border-[var(--danger)] bg-[var(--danger-tint)] text-[var(--ink-primary)]',
                  )}
                />

                {!evaluation && (
                  <Button
                    variant="primary"
                    size="lg"
                    disabled={inputValue.trim().length === 0}
                    onClick={handleCheckAnswer}
                    className="h-auto w-full shrink-0 py-3 sm:w-auto"
                  >
                    <Check className="h-4.5 w-4.5" strokeWidth={2} aria-hidden="true" />
                    <span>Kiểm tra</span>
                  </Button>
                )}
              </div>

              {!evaluation && (
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--ink-muted)]">
                  <button
                    type="button"
                    disabled={hintLevel >= 3}
                    onClick={handleRevealHint}
                    className="kf-focus-ring inline-flex cursor-pointer items-center gap-1.5 rounded-[8px] border border-[var(--warning-border)] bg-[var(--warning-tint)] px-3 py-1.5 text-xs font-medium text-[var(--warning)] transition-[transform,filter] duration-150 hover:brightness-95 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    <Lightbulb className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                    <span>
                      {hintLevel === 0
                        ? 'Gợi ý'
                        : hintLevel < 3
                          ? `Gợi ý thêm (${hintLevel}/3)`
                          : 'Đã hiện hết gợi ý'}
                    </span>
                    <kbd className="font-mono-num hidden rounded border border-current/20 px-1 py-0.5 text-[10px] sm:inline-block">
                      Alt+H
                    </kbd>
                  </button>

                  <span className="font-mono-num text-xs">
                    Đạt{' '}
                    <strong className="font-semibold text-[var(--success)]">
                      {passedCardIds.length}
                    </strong>
                    /{batchCards.length} từ
                  </span>
                </div>
              )}
            </div>
          </Card>

          {evaluation && (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
              className={cn(
                'space-y-4 rounded-2xl border p-4 sm:p-5',
                isTreatedCorrect
                  ? 'border-[var(--success-border)] bg-[var(--success-tint)]'
                  : 'border-[var(--danger-border)] bg-[var(--danger-tint)]',
              )}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 space-y-2">
                  <p
                    className={cn(
                      'flex items-center gap-1.5 text-sm font-semibold',
                      isTreatedCorrect
                        ? 'text-[var(--success)]'
                        : 'text-[var(--danger)]',
                    )}
                  >
                    {isTreatedCorrect ? (
                      <>
                        {overriddenAsCorrect ? (
                          <Sparkles className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                        ) : (
                          <CheckCircle2 className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                        )}
                        <span>
                          {overriddenAsCorrect
                            ? 'Đã ghi nhận là đúng!'
                            : 'Chính xác!'}
                        </span>
                      </>
                    ) : (
                      <>
                        <XCircle className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                        <span>Chưa khớp — Từ này sẽ lặp lại ở cuối chặng</span>
                      </>
                    )}
                  </p>

                  {!isTreatedCorrect && (
                    <div className="flex flex-wrap items-center gap-2 text-sm">
                      <span className="text-xs font-medium text-[var(--danger)]">
                        Bạn gõ:
                      </span>
                      <span className="font-jp rounded-[6px] bg-[var(--bg-surface)]/80 px-2.5 py-0.5 font-medium text-[var(--danger)] line-through">
                        {inputValue.trim() || evaluation.normalizedInput}
                      </span>
                    </div>
                  )}

                  <div className="space-y-0.5">
                    <div className="flex flex-wrap items-baseline gap-x-2">
                      <FuriganaText
                        text={displayWord}
                        showFurigana={showFurigana}
                        className="text-2xl font-medium text-[var(--ink-primary)]"
                        rtClassName="text-[0.5em] font-normal text-[var(--accent)]"
                      />
                      {currentCard.kanji && (
                        <span className="font-jp text-sm text-[var(--ink-secondary)]">
                          ({currentCard.kana})
                        </span>
                      )}
                    </div>
                    {(showRomaji || !isTreatedCorrect) && currentCard.romaji && (
                      <p className="font-mono-num text-xs text-[var(--ink-muted)]">
                        {currentCard.romaji}
                      </p>
                    )}
                  </div>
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

              <div className="flex flex-col gap-2.5 sm:flex-row">
                {!isTreatedCorrect && (
                  <Button
                    variant="secondary"
                    size="lg"
                    onClick={handleOverrideAsCorrect}
                    className="w-full sm:w-auto"
                  >
                    <RotateCcw className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                    <span>Lỡ tay, tính là đúng</span>
                  </Button>
                )}

                <Button
                  variant={isTreatedCorrect ? 'success' : 'primary'}
                  size="lg"
                  fullWidth
                  disabled={isGraduating}
                  onClick={handleNext}
                  className="sm:flex-1"
                >
                  <span>
                    {isLastStep
                      ? isGraduating
                        ? 'Đang lưu tiến độ...'
                        : 'Hoàn thành cụm từ'
                      : 'Câu tiếp theo'}
                  </span>
                  <kbd className="font-mono-num hidden rounded-md bg-white/15 px-1.5 py-0.5 text-[11px] font-medium sm:inline-block dark:bg-black/15">
                    Enter
                  </kbd>
                  <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                </Button>
              </div>
            </motion.div>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
