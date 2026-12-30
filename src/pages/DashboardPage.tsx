import { useCallback, useEffect, useMemo, useState, type MouseEvent } from 'react';
import { motion } from 'framer-motion';
import {
  BookOpen,
  CheckCircle2,
  ChevronRight,
  Clock,
  Download,
  Flame,
  FolderPlus,
  Pencil,
  Play,
  Plus,
  Target,
  Trash2,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { DeckFormModal } from '../components/deck/DeckFormModal';
import { ExportModal } from '../components/deck/ExportModal';
import { ImportModal, type ImportSummary } from '../components/deck/ImportModal';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { useToast } from '../components/ui/Toast';
import { useAuth } from '../contexts/AuthContext';
import { SAMPLE_CARDS, SAMPLE_DECK_INFO } from '../data/sampleCards';
import {
  DEFAULT_USER_SETTINGS,
  DEFAULT_USER_STATS,
  storageService,
} from '../services/storage';
import type { DeckCardSummary } from '../services/storage.interface';
import type { Deck, UserSettings, UserStats } from '../types';
import { cn } from '../utils/cn';
import {
  getLocalDateKey,
  getRecentActivityDays,
  normalizeStatsForToday,
} from '../utils/stats';

export function DashboardPage() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const { storageMode, storageVersion } = useAuth();

  const [decks, setDecks] = useState<Deck[]>([]);
  const [deckSummaries, setDeckSummaries] = useState<
    Record<string, DeckCardSummary>
  >({});
  const [settings, setSettings] = useState<UserSettings>(DEFAULT_USER_SETTINGS);
  const [stats, setStats] = useState<UserStats>(DEFAULT_USER_STATS);
  const [isLoading, setIsLoading] = useState(true);

  const [importModalOpen, setImportModalOpen] = useState(false);
  const [deckFormOpen, setDeckFormOpen] = useState(false);
  const [editingDeck, setEditingDeck] = useState<Deck | null>(null);
  const [exportingDeck, setExportingDeck] = useState<Deck | null>(null);
  const [deletingDeck, setDeletingDeck] = useState<Deck | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isSeedingSample, setIsSeedingSample] = useState(false);

  const loadDashboardData = useCallback(async () => {
    try {
      const [loadedDecks, loadedSettings, loadedStats, loadedSummaries] =
        await Promise.all([
          storageService.getDecks(),
          storageService.getSettings(),
          storageService.getStats(),
          storageService.getDeckSummaries(),
        ]);

      setDecks(loadedDecks);
      setSettings(loadedSettings);
      setStats(normalizeStatsForToday(loadedStats));
      setDeckSummaries(loadedSummaries);
    } catch {
      showToast('Không thể tải dữ liệu bộ từ vựng.', 'error');
    } finally {
      setIsLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    setIsLoading(true);
    void loadDashboardData();
  }, [loadDashboardData, storageVersion]);

  const todayKey = getLocalDateKey();
  const dailyGoal = Math.max(1, settings.dailyGoal);
  const todayReviewed = stats.todayReviewedCount;
  const todayLearned = stats.todayLearnedCount;
  const todayTotal = todayReviewed + todayLearned;
  const currentStreak = stats.currentStreak;
  const longestStreak = stats.longestStreak;
  const studiedToday = todayTotal > 0 || stats.lastStudyDate === todayKey;
  const goalReached = todayTotal >= dailyGoal;
  const dailyProgressPercent = Math.min(
    100,
    Math.round((todayTotal / dailyGoal) * 100),
  );

  const recentDays = useMemo(() => getRecentActivityDays(stats, 7), [stats]);
  const weeklyTotal = useMemo(
    () => recentDays.reduce((sum, day) => sum + day.count, 0),
    [recentDays],
  );
  const maxDayCount = useMemo(
    () => Math.max(1, ...recentDays.map((day) => day.count)),
    [recentDays],
  );

  const totalCardsCount = decks.reduce((sum, deck) => sum + deck.cardCount, 0);
  const totalDueCount = useMemo(
    () =>
      Object.values(deckSummaries).reduce(
        (sum, summary) => sum + summary.dueCount,
        0,
      ),
    [deckSummaries],
  );

  const firstDeckWithNew = useMemo(
    () =>
      decks.find((deck) => (deckSummaries[deck.id]?.newCount ?? 0) > 0) ?? null,
    [decks, deckSummaries],
  );
  const firstStudyableDeck =
    decks.find((deck) => deck.cardCount > 0) ?? decks[0] ?? null;

  const handleOpenCreateDeck = () => {
    setEditingDeck(null);
    setDeckFormOpen(true);
  };

  const handleOpenEditDeck = (
    event: MouseEvent<HTMLButtonElement>,
    deck: Deck,
  ) => {
    event.stopPropagation();
    setEditingDeck(deck);
    setDeckFormOpen(true);
  };

  const handleOpenExportDeck = (
    event: MouseEvent<HTMLButtonElement>,
    deck: Deck,
  ) => {
    event.stopPropagation();
    setExportingDeck(deck);
  };

  const handleOpenDeleteDeck = (
    event: MouseEvent<HTMLButtonElement>,
    deck: Deck,
  ) => {
    event.stopPropagation();
    setDeletingDeck(deck);
  };

  const handleSaveDeck = async (data: { title: string; description: string }) => {
    if (editingDeck) {
      await storageService.updateDeck(editingDeck.id, data);
      showToast(`Đã cập nhật bộ "${data.title}".`, 'success');
    } else {
      const created = await storageService.createDeck(data);
      showToast(`Đã tạo bộ từ mới "${created.title}".`, 'success');
    }
    await loadDashboardData();
  };

  const handleConfirmDeleteDeck = async () => {
    if (!deletingDeck) return;
    setIsDeleting(true);
    try {
      const deletedTitle = deletingDeck.title;
      await storageService.deleteDeck(deletingDeck.id);
      setDeletingDeck(null);
      await loadDashboardData();
      showToast(`Đã xóa bộ từ "${deletedTitle}".`, 'info');
    } catch {
      showToast('Không thể xóa bộ từ. Vui lòng thử lại.', 'error');
    } finally {
      setIsDeleting(false);
    }
  };

  const handleImported = async (summary: ImportSummary) => {
    await loadDashboardData();
    navigate(`/decks/${summary.deckId}`);
  };

  const handleLoadSampleDeck = async () => {
    setIsSeedingSample(true);
    try {
      const newDeck = await storageService.createDeck({
        title: SAMPLE_DECK_INFO.title,
        description: SAMPLE_DECK_INFO.description,
      });
      await storageService.createCards(
        newDeck.id,
        SAMPLE_CARDS.map((card) => ({
          kanji: card.kanji,
          kana: card.kana,
          furigana: card.furigana,
          romaji: card.romaji,
          hanViet: card.hanViet,
          meaning: card.meaning,
          partOfSpeech: card.partOfSpeech,
          exampleJp: card.exampleJp,
          exampleVi: card.exampleVi,
          note: card.note,
        })),
      );
      await loadDashboardData();
      showToast('Đã nạp bộ 10 từ vựng mẫu JLPT N5!', 'success');
    } catch {
      showToast('Không thể nạp bộ từ mẫu. Vui lòng thử lại.', 'error');
    } finally {
      setIsSeedingSample(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
      className="space-y-8"
    >
      {/* Tầng 1: Hôm nay & Nhịp tiến độ — Bố cục bất đối xứng kiểu Things 3 / Craft */}
      <section aria-label="Tổng quan hôm nay">
        <Card padding="none" className="overflow-hidden">
          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_310px]">
            {/* Cột trái: Tiêu điểm Ôn tập hôm nay (Single-CTA) */}
            <div className="flex flex-col justify-between gap-6 p-6 sm:p-8">
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs font-medium text-[var(--ink-muted)]">
                  <span className="inline-flex items-center gap-1.5 text-[var(--ink-secondary)]">
                    <span
                      aria-hidden="true"
                      className={cn(
                        'h-2 w-2 rounded-full',
                        totalDueCount > 0
                          ? 'bg-[var(--accent)]'
                          : 'bg-[var(--success)]',
                      )}
                    />
                    <span>Hôm nay</span>
                  </span>
                  <span aria-hidden="true" className="opacity-40">
                    /
                  </span>
                  <span className="font-mono-num">
                    {decks.length} bộ từ · {totalCardsCount} thẻ
                  </span>
                </div>

                <h1 className="font-display text-2xl font-semibold leading-[1.2] text-[var(--ink-primary)] sm:text-[28px]">
                  {totalDueCount > 0 ? (
                    <>
                      Bạn có{' '}
                      <span className="font-mono-num text-[var(--accent)]">
                        {totalDueCount}
                      </span>{' '}
                      từ đến hạn ôn tập
                    </>
                  ) : (
                    'Không còn từ nào đến hạn hôm nay'
                  )}
                </h1>

                <p className="max-w-xl text-sm leading-relaxed text-[var(--ink-secondary)] sm:text-[15px]">
                  {totalDueCount > 0
                    ? 'Ôn tập đúng điểm rơi quên lãng giúp ghi nhớ bền vững hơn mà không tốn nhiều sức. Bắt đầu phiên SRS tổng hợp ngay.'
                    : firstDeckWithNew
                      ? `Tất cả lịch ôn đều đã gọn gàng. Bạn có thể học tiếp cụm từ mới trong bộ "${firstDeckWithNew.title}".`
                      : 'Lịch ôn tập đang rất thong thả. Hãy thêm bộ từ mới hoặc luyện tập lại bất cứ lúc nào.'}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                {totalDueCount > 0 ? (
                  <Button
                    variant="primary"
                    size="lg"
                    onClick={() => navigate('/study/all?mode=srs')}
                    className="w-full sm:w-auto"
                  >
                    <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                    <span>Ôn tập ngay</span>
                    <span className="font-mono-num ml-0.5 rounded-md bg-white/15 px-1.5 py-0.5 text-xs dark:bg-black/15">
                      {totalDueCount}
                    </span>
                  </Button>
                ) : firstDeckWithNew ? (
                  <Button
                    variant="primary"
                    size="lg"
                    onClick={() =>
                      navigate(`/study/${firstDeckWithNew.id}?mode=guided`)
                    }
                    className="w-full sm:w-auto"
                  >
                    <BookOpen className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                    <span>Học bài mới ngay</span>
                  </Button>
                ) : firstStudyableDeck ? (
                  <Button
                    variant="primary"
                    size="lg"
                    onClick={() =>
                      navigate(`/study/${firstStudyableDeck.id}?mode=flashcard`)
                    }
                    className="w-full sm:w-auto"
                  >
                    <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                    <span>Luyện Flashcard</span>
                  </Button>
                ) : (
                  <Button
                    variant="primary"
                    size="lg"
                    onClick={() => setImportModalOpen(true)}
                    className="w-full sm:w-auto"
                  >
                    <Plus className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                    <span>Nhập bộ từ đầu tiên</span>
                  </Button>
                )}
              </div>
            </div>

            {/* Cột phải: Mục tiêu ngày & Streak tích hợp tinh tế bằng hairline */}
            <div className="flex flex-col justify-between divide-y divide-[var(--border-hairline)] border-t border-[var(--border-hairline)] bg-[var(--bg-subtle)]/55 lg:border-t-0 lg:border-l">
              {/* Mục tiêu ngày */}
              <div className="space-y-3 p-5 sm:p-6">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium tracking-wide text-[var(--ink-secondary)]">
                    {goalReached ? (
                      <CheckCircle2
                        className="h-3.5 w-3.5 text-[var(--success)]"
                        strokeWidth={2}
                        aria-hidden="true"
                      />
                    ) : (
                      <Target
                        className="h-3.5 w-3.5 text-[var(--accent)]"
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                    )}
                    <span>Mục tiêu ngày</span>
                  </span>

                  <span
                    className={cn(
                      'font-mono-num text-sm font-semibold',
                      goalReached
                        ? 'text-[var(--success)]'
                        : 'text-[var(--ink-primary)]',
                    )}
                  >
                    {todayTotal}
                    <span className="font-normal text-[var(--ink-muted)]">
                      {' '}
                      / {dailyGoal}
                    </span>
                  </span>
                </div>

                <div
                  className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--border-hairline)]"
                  role="progressbar"
                  aria-valuenow={todayTotal}
                  aria-valuemin={0}
                  aria-valuemax={dailyGoal}
                  aria-label="Tiến độ mục tiêu ngày"
                >
                  <div
                    className={cn(
                      'h-full rounded-full transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]',
                      goalReached ? 'bg-[var(--success)]' : 'bg-[var(--accent)]',
                    )}
                    style={{ width: `${dailyProgressPercent}%` }}
                  />
                </div>

                <div className="flex items-center justify-between text-xs text-[var(--ink-muted)]">
                  <span className="font-mono-num">
                    Ôn {todayReviewed} · Mới {todayLearned}
                  </span>
                  {goalReached && (
                    <span className="font-medium text-[var(--success)]">
                      Đạt mục tiêu
                    </span>
                  )}
                </div>
              </div>

              {/* Chuỗi Streak */}
              <div className="flex items-center justify-between gap-3 p-5 sm:p-6">
                <div className="flex items-center gap-3">
                  <div
                    className={cn(
                      'flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] transition-colors',
                      studiedToday
                        ? 'bg-[var(--warning-tint)] text-[var(--warning)]'
                        : 'bg-[var(--bg-surface)] text-[var(--ink-muted)] border border-[var(--border-hairline)]',
                    )}
                  >
                    <Flame
                      className={cn('h-5 w-5', studiedToday && 'fill-current')}
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                  </div>
                  <div>
                    <p className="text-xs font-medium text-[var(--ink-secondary)]">
                      Chuỗi Streak
                    </p>
                    <p className="font-display text-lg font-semibold leading-tight text-[var(--ink-primary)]">
                      <span className="font-mono-num">{currentStreak}</span> ngày
                    </p>
                  </div>
                </div>

                <div className="text-right">
                  {studiedToday && (
                    <span className="inline-block rounded-full bg-[var(--warning-tint)] px-2 py-0.5 text-[11px] font-medium text-[var(--warning)]">
                      Đã học
                    </span>
                  )}
                  <p className="font-mono-num mt-1 text-[11px] text-[var(--ink-muted)]">
                    Kỷ lục {longestStreak}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </Card>
      </section>

      {/* Tầng 2: Biểu đồ hoạt động 7 ngày — Nhỏ gọn, thanh thoáng */}
      <section aria-label="Hoạt động 7 ngày gần nhất">
        <Card padding="sm" className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-sm font-semibold text-[var(--ink-primary)]">
              Nhịp học 7 ngày qua
            </h2>
            <span className="font-mono-num text-xs font-medium text-[var(--ink-secondary)]">
              {weeklyTotal} lượt ôn & học
            </span>
          </div>

          <div className="grid grid-cols-7 gap-2 sm:gap-3">
            {recentDays.map((day) => {
              const heightPercent =
                day.count > 0
                  ? Math.max(18, Math.round((day.count / maxDayCount) * 100))
                  : 8;

              return (
                <div
                  key={day.dateKey}
                  className="flex flex-col items-center gap-1.5"
                  title={`${day.dateKey}: ${day.count} lượt học`}
                >
                  <span className="font-mono-num text-[11px] text-[var(--ink-muted)]">
                    {day.count > 0 ? day.count : '·'}
                  </span>
                  <div className="flex h-16 w-full max-w-[34px] items-end justify-center rounded-[10px] bg-[var(--bg-subtle)] p-1">
                    <div
                      className={cn(
                        'w-full rounded-[6px] transition-[height] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]',
                        day.count === 0
                          ? 'bg-[var(--border-hairline)]'
                          : day.isToday
                            ? day.count >= dailyGoal
                              ? 'bg-[var(--success)]'
                              : 'bg-[var(--accent)]'
                            : 'bg-[var(--accent)]/45',
                      )}
                      style={{ height: `${heightPercent}%` }}
                    />
                  </div>
                  <span
                    className={cn(
                      'text-[11px] font-medium',
                      day.isToday
                        ? 'font-semibold text-[var(--accent)]'
                        : 'text-[var(--ink-muted)]',
                    )}
                  >
                    {day.isToday ? 'Nay' : day.shortLabel}
                  </span>
                </div>
              );
            })}
          </div>
        </Card>
      </section>

      {/* Tầng 3: Danh sách bộ từ vựng */}
      <section aria-label="Danh sách bộ từ vựng" className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="space-y-0.5">
            <h2 className="font-display text-lg font-semibold text-[var(--ink-primary)] sm:text-xl">
              Bộ từ vựng của bạn
            </h2>
            <p className="text-sm text-[var(--ink-secondary)]">
              Chọn bộ từ để học theo lộ trình, ôn SRS hoặc nhập thêm từ Gemini
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={handleOpenCreateDeck}
            >
              <FolderPlus className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              <span>Tạo bộ trống</span>
            </Button>

            <Button
              variant="primary"
              size="sm"
              onClick={() => setImportModalOpen(true)}
            >
              <Plus className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
              <span>Nhập từ vựng</span>
            </Button>
          </div>
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {[0, 1].map((skeleton) => (
              <div
                key={skeleton}
                className="h-44 animate-pulse rounded-2xl bg-[var(--bg-subtle)]"
              />
            ))}
          </div>
        ) : decks.length === 0 ? (
          <Card padding="lg" className="space-y-5 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-[12px] bg-[var(--accent-tint)] text-[var(--accent)]">
              <BookOpen className="h-6 w-6" strokeWidth={1.75} aria-hidden="true" />
            </div>
            <div className="space-y-1.5">
              <h3 className="font-display text-lg font-semibold text-[var(--ink-primary)]">
                Chưa có bộ từ vựng nào
              </h3>
              <p className="mx-auto max-w-md text-sm text-[var(--ink-secondary)]">
                Bắt đầu bằng cách dán danh sách JSON/CSV từ Gemini hoặc tạo một
                bộ từ trống để tự thêm thẻ.
              </p>
            </div>
            <div className="flex flex-col justify-center gap-2.5 pt-1 sm:flex-row">
              <Button
                variant="primary"
                size="md"
                onClick={() => setImportModalOpen(true)}
              >
                <Plus className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                <span>Nhập từ vựng từ Gemini / File</span>
              </Button>
              <Button
                variant="secondary"
                size="md"
                onClick={handleOpenCreateDeck}
              >
                <FolderPlus className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                <span>Tạo bộ trống</span>
              </Button>
              {storageMode === 'cloud' && (
                <Button
                  variant="ghost"
                  size="md"
                  disabled={isSeedingSample}
                  onClick={() => void handleLoadSampleDeck()}
                >
                  <BookOpen className="h-4 w-4 text-[var(--accent)]" strokeWidth={1.75} aria-hidden="true" />
                  <span>
                    {isSeedingSample ? 'Đang nạp...' : 'Nạp 10 từ mẫu N5'}
                  </span>
                </Button>
              )}
            </div>
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {decks.map((deck) => {
              const summary = deckSummaries[deck.id];
              const cardCount = summary?.totalCount ?? deck.cardCount;
              const masteredCount = summary?.masteredCount ?? deck.masteredCount;
              const dueCount = summary?.dueCount ?? 0;
              const newCount = summary?.newCount ?? 0;
              const masteredPercent =
                cardCount > 0
                  ? Math.round((masteredCount / cardCount) * 100)
                  : 0;

              return (
                <Card
                  key={deck.id}
                  interactive
                  role="button"
                  tabIndex={0}
                  onClick={() => navigate(`/decks/${deck.id}`)}
                  onKeyDown={(event) => {
                    if (event.target !== event.currentTarget) return;
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault();
                      navigate(`/decks/${deck.id}`);
                    }
                  }}
                  className="group kf-focus-ring flex flex-col justify-between gap-5"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1 space-y-1">
                        <h3 className="font-display truncate text-base font-semibold text-[var(--ink-primary)] sm:text-[17px]">
                          {deck.title}
                        </h3>
                        <p className="line-clamp-2 text-sm leading-relaxed text-[var(--ink-secondary)]">
                          {deck.description || 'Chưa có mô tả cho bộ từ này.'}
                        </p>
                      </div>

                      {/* Cụm nút thao tác phụ tinh giản, hiện rõ khi hover/focus */}
                      <div className="kf-hover-deck-actions flex shrink-0 items-center gap-0.5">
                        <button
                          type="button"
                          onClick={(event) => handleOpenEditDeck(event, deck)}
                          aria-label={`Đổi tên hoặc sửa mô tả bộ ${deck.title}`}
                          title="Đổi tên / Sửa mô tả"
                          className="kf-focus-ring kf-hover-subtle flex h-8 w-8 cursor-pointer items-center justify-center rounded-[8px] text-[var(--ink-muted)] transition-colors hover:text-[var(--ink-primary)]"
                        >
                          <Pencil className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={(event) => handleOpenExportDeck(event, deck)}
                          aria-label={`Xuất file bộ ${deck.title}`}
                          title="Xuất file JSON / CSV"
                          className="kf-focus-ring kf-hover-subtle flex h-8 w-8 cursor-pointer items-center justify-center rounded-[8px] text-[var(--ink-muted)] transition-colors hover:text-[var(--accent)]"
                        >
                          <Download className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={(event) => handleOpenDeleteDeck(event, deck)}
                          aria-label={`Xóa bộ ${deck.title}`}
                          title="Xóa bộ từ"
                          className="kf-focus-ring flex h-8 w-8 cursor-pointer items-center justify-center rounded-[8px] text-[var(--ink-muted)] transition-colors hover:bg-[var(--danger-tint)] hover:text-[var(--danger)]"
                        >
                          <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                        </button>
                      </div>
                    </div>

                    {/* Nhãn trạng thái dịu nhẹ */}
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge variant="neutral" className="font-mono-num">
                        {cardCount} từ
                      </Badge>
                      {dueCount > 0 && (
                        <Badge variant="warning" className="font-mono-num">
                          <Clock className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
                          {dueCount} đến hạn
                        </Badge>
                      )}
                      {newCount > 0 && (
                        <Badge variant="primary" className="font-mono-num">
                          {newCount} mới
                        </Badge>
                      )}
                    </div>
                  </div>

                  {/* Thanh tiến độ mảnh sát đáy */}
                  <div className="space-y-2 border-t border-[var(--border-subtle)] pt-3.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[var(--ink-muted)]">
                        Đã thuộc{' '}
                        <span className="font-mono-num text-[var(--ink-secondary)]">
                          {masteredCount}/{cardCount}
                        </span>
                      </span>
                      <span className="font-mono-num inline-flex items-center gap-0.5 font-medium text-[var(--success)]">
                        {masteredPercent}%
                        <ChevronRight
                          className="h-3.5 w-3.5 text-[var(--ink-muted)] transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-[var(--ink-primary)]"
                          strokeWidth={1.75}
                          aria-hidden="true"
                        />
                      </span>
                    </div>
                    <div
                      className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]"
                      role="progressbar"
                      aria-valuenow={masteredPercent}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-label={`Tiến độ thuộc bộ ${deck.title}`}
                    >
                      <div
                        className="h-full rounded-full bg-[var(--success)] transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
                        style={{ width: `${masteredPercent}%` }}
                      />
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </section>

      {/* Modals */}
      <DeckFormModal
        isOpen={deckFormOpen}
        onClose={() => setDeckFormOpen(false)}
        initialDeck={editingDeck}
        onSubmit={handleSaveDeck}
      />

      <ImportModal
        isOpen={importModalOpen}
        onClose={() => setImportModalOpen(false)}
        decks={decks}
        onImported={(summary) => void handleImported(summary)}
      />

      <ExportModal
        isOpen={Boolean(exportingDeck)}
        onClose={() => setExportingDeck(null)}
        deck={exportingDeck}
      />

      <ConfirmDialog
        isOpen={Boolean(deletingDeck)}
        title="Xóa bộ từ vựng?"
        description={`Bạn có chắc muốn xóa bộ "${deletingDeck?.title ?? ''}" cùng toàn bộ ${deletingDeck?.cardCount ?? 0} thẻ bên trong? Hành động này không thể hoàn tác.`}
        confirmLabel="Xóa bộ từ"
        cancelLabel="Giữ lại"
        variant="danger"
        isLoading={isDeleting}
        onConfirm={() => void handleConfirmDeleteDeck()}
        onCancel={() => setDeletingDeck(null)}
      />
    </motion.div>
  );
}
