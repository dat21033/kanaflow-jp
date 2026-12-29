import { useCallback, useEffect, useMemo, useState, type MouseEvent } from 'react';
import { motion } from 'framer-motion';
import {
  BarChart3,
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
  Sparkles,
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
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="space-y-6"
    >
      {/* Thanh thống kê Streak & Mục tiêu ngày */}
      <section
        aria-label="Thống kê học tập hôm nay"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2"
      >
        <Card padding="sm" className="flex items-center gap-4">
          <div
            className={cn(
              'flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl transition-colors',
              studiedToday
                ? 'bg-amber-100 text-[#F59E0B] dark:bg-amber-500/15'
                : 'bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500',
            )}
          >
            <Flame
              className={cn('h-6 w-6', studiedToday && 'fill-current')}
              aria-hidden="true"
            />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">
                Chuỗi Streak
              </p>
              {studiedToday && (
                <Badge variant="warning" className="py-0.5 text-[11px]">
                  Hôm nay đã học
                </Badge>
              )}
            </div>
            <div className="mt-0.5 flex items-baseline gap-1.5">
              <span className="text-2xl font-extrabold text-[#0F172A] dark:text-[#F8FAFC]">
                {currentStreak} ngày
              </span>
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                · Kỷ lục: {longestStreak} ngày
              </span>
            </div>
          </div>
        </Card>

        <Card padding="sm" className="flex items-center gap-4">
          <div
            className={cn(
              'flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl transition-colors',
              goalReached
                ? 'bg-emerald-100 text-[#22C55E] dark:bg-emerald-500/15'
                : 'bg-indigo-100 text-[#4F46E5] dark:bg-indigo-500/15 dark:text-indigo-400',
            )}
          >
            {goalReached ? (
              <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
            ) : (
              <Target className="h-6 w-6" aria-hidden="true" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">
                Mục tiêu ngày
              </p>
              <div className="flex items-center gap-1.5">
                {goalReached && (
                  <Badge variant="success" className="py-0.5 text-[11px]">
                    Đạt mục tiêu!
                  </Badge>
                )}
                <span
                  className={cn(
                    'text-sm font-extrabold tabular-nums',
                    goalReached
                      ? 'text-[#22C55E]'
                      : 'text-[#4F46E5] dark:text-indigo-400',
                  )}
                >
                  {todayTotal} / {dailyGoal} từ
                </span>
              </div>
            </div>
            <div
              className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700"
              role="progressbar"
              aria-valuenow={todayTotal}
              aria-valuemin={0}
              aria-valuemax={dailyGoal}
              aria-label="Tiến độ mục tiêu ngày"
            >
              <div
                className={cn(
                  'h-full rounded-full transition-all duration-300',
                  goalReached
                    ? 'bg-[#22C55E]'
                    : 'bg-[#4F46E5] dark:bg-indigo-400',
                )}
                style={{ width: `${dailyProgressPercent}%` }}
              />
            </div>
            <p className="mt-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Ôn tập: {todayReviewed} · Học mới: {todayLearned}
            </p>
          </div>
        </Card>
      </section>

      {/* Thẻ kêu gọi hành động: Ôn tập đến hạn hôm nay */}
      <section aria-label="Ôn tập đến hạn hôm nay">
        <div className="relative overflow-hidden rounded-2xl border border-indigo-200 bg-gradient-to-br from-[#4F46E5] to-indigo-700 p-6 text-white shadow-md sm:p-7 dark:border-indigo-500/30 dark:from-indigo-600 dark:to-indigo-900">
          <div className="relative z-10 flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-bold backdrop-blur-xs">
                  <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                  {totalDueCount > 0
                    ? `${totalDueCount} từ đến hạn ôn`
                    : 'Không có từ quá hạn'}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 text-xs font-semibold text-indigo-100">
                  {decks.length} bộ từ · {totalCardsCount} thẻ
                </span>
              </div>

              <h1 className="text-xl font-extrabold tracking-tight sm:text-2xl">
                {totalDueCount > 0
                  ? `Bạn có ${totalDueCount} từ đến hạn ôn tập hôm nay`
                  : 'Tuyệt vời! Đã hoàn thành hết từ đến hạn'}
              </h1>

              <p className="max-w-xl text-sm text-indigo-100">
                {totalDueCount > 0
                  ? 'Ôn đúng điểm rơi quên lãng giúp ghi nhớ sâu gấp nhiều lần. Bắt đầu phiên SRS tổng hợp ngay nhé!'
                  : firstDeckWithNew
                    ? `Không còn từ nào quá hạn. Bạn có thể học cụm từ mới tiếp theo trong bộ "${firstDeckWithNew.title}"!`
                    : 'Tất cả thẻ đều đã đúng lịch ôn. Hãy nhập thêm bộ từ mới hoặc luyện phản xạ nhanh bất kỳ lúc nào.'}
              </p>
            </div>

            <div className="shrink-0">
              {totalDueCount > 0 ? (
                <Button
                  variant="amber"
                  size="lg"
                  onClick={() => navigate('/study/all?mode=srs')}
                  className="w-full sm:w-auto"
                >
                  <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                  <span>Ôn tập ngay ({totalDueCount})</span>
                </Button>
              ) : firstDeckWithNew ? (
                <Button
                  variant="amber"
                  size="lg"
                  onClick={() =>
                    navigate(`/study/${firstDeckWithNew.id}?mode=guided`)
                  }
                  className="w-full sm:w-auto"
                >
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                  <span>Học bài mới ngay</span>
                </Button>
              ) : firstStudyableDeck ? (
                <Button
                  variant="amber"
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
                  variant="amber"
                  size="lg"
                  onClick={() => setImportModalOpen(true)}
                  className="w-full sm:w-auto"
                >
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                  <span>Nhập từ vựng ngay</span>
                </Button>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Biểu đồ hoạt động 7 ngày gần nhất */}
      <section aria-label="Hoạt động 7 ngày gần nhất">
        <Card padding="sm" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-50 text-[#4F46E5] dark:bg-indigo-500/15 dark:text-indigo-300">
                <BarChart3 className="h-4 w-4" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-sm font-extrabold text-[#0F172A] dark:text-[#F8FAFC]">
                  Hoạt động 7 ngày gần nhất
                </h2>
              </div>
            </div>
            <Badge variant={weeklyTotal > 0 ? 'primary' : 'neutral'}>
              {weeklyTotal} lượt trong 7 ngày
            </Badge>
          </div>

          <div className="grid grid-cols-7 gap-2 pt-1">
            {recentDays.map((day) => {
              const heightPercent =
                day.count > 0
                  ? Math.max(16, Math.round((day.count / maxDayCount) * 100))
                  : 6;

              return (
                <div
                  key={day.dateKey}
                  className="flex flex-col items-center gap-1.5"
                  title={`${day.dateKey}: ${day.count} lượt học`}
                >
                  <span className="text-[11px] font-bold tabular-nums text-slate-500 dark:text-slate-400">
                    {day.count > 0 ? day.count : '·'}
                  </span>
                  <div className="flex h-20 w-full max-w-[36px] items-end justify-center rounded-xl bg-slate-100 p-1 dark:bg-slate-800/80">
                    <div
                      className={cn(
                        'w-full rounded-lg transition-all duration-300',
                        day.count === 0
                          ? 'bg-slate-200 dark:bg-slate-700'
                          : day.isToday
                            ? day.count >= dailyGoal
                              ? 'bg-[#22C55E]'
                              : 'bg-[#4F46E5] dark:bg-indigo-400'
                            : 'bg-indigo-300 dark:bg-indigo-500/70',
                      )}
                      style={{ height: `${heightPercent}%` }}
                    />
                  </div>
                  <span
                    className={cn(
                      'text-[11px] font-bold',
                      day.isToday
                        ? 'text-[#4F46E5] dark:text-indigo-300'
                        : 'text-slate-500 dark:text-slate-400',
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

      {/* Danh sách bộ từ vựng */}
      <section aria-label="Danh sách bộ từ vựng" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold text-[#0F172A] sm:text-xl dark:text-[#F8FAFC]">
              Bộ từ vựng của bạn
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Chọn một bộ từ để học theo lộ trình, ôn SRS hoặc nhập thêm từ Gemini
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={handleOpenCreateDeck}
            >
              <FolderPlus className="h-4 w-4" aria-hidden="true" />
              <span>Tạo bộ trống</span>
            </Button>

            <Button
              variant="primary"
              size="sm"
              onClick={() => setImportModalOpen(true)}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Nhập từ vựng</span>
            </Button>
          </div>
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {[0, 1].map((skeleton) => (
              <Card
                key={skeleton}
                className="h-48 animate-pulse bg-slate-100/80 dark:bg-slate-800/60"
              />
            ))}
          </div>
        ) : decks.length === 0 ? (
          <Card padding="lg" className="space-y-4 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-50 text-[#4F46E5] dark:bg-indigo-500/15 dark:text-indigo-300">
              <BookOpen className="h-7 w-7" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <h3 className="text-lg font-extrabold text-[#0F172A] dark:text-[#F8FAFC]">
                Chưa có bộ từ vựng nào
              </h3>
              <p className="mx-auto max-w-md text-sm text-slate-500 dark:text-slate-400">
                Bắt đầu ngay bằng cách dán danh sách JSON/CSV từ Gemini hoặc tạo
                một bộ từ trống để tự thêm thẻ.
              </p>
            </div>
            <div className="flex flex-col justify-center gap-2.5 pt-1 sm:flex-row">
              <Button
                variant="primary"
                size="md"
                onClick={() => setImportModalOpen(true)}
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Nhập từ vựng từ Gemini / File</span>
              </Button>
              <Button
                variant="secondary"
                size="md"
                onClick={handleOpenCreateDeck}
              >
                <FolderPlus className="h-4 w-4" aria-hidden="true" />
                <span>Tạo bộ trống</span>
              </Button>
              {storageMode === 'cloud' && (
                <Button
                  variant="ghost"
                  size="md"
                  disabled={isSeedingSample}
                  onClick={() => void handleLoadSampleDeck()}
                >
                  <Sparkles className="h-4 w-4 text-[#F59E0B]" aria-hidden="true" />
                  <span>
                    {isSeedingSample ? 'Đang nạp...' : 'Nạp bộ 10 từ mẫu N5'}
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
                  className="flex flex-col justify-between gap-5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F46E5]"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-indigo-50 text-[#4F46E5] dark:bg-indigo-500/15 dark:text-indigo-400">
                          <BookOpen className="h-5 w-5" aria-hidden="true" />
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge variant="neutral">{cardCount} từ</Badge>
                          {dueCount > 0 && (
                            <Badge variant="warning">
                              <Clock className="h-3 w-3" aria-hidden="true" />
                              {dueCount} đến hạn
                            </Badge>
                          )}
                          {newCount > 0 && (
                            <Badge variant="primary">{newCount} từ mới</Badge>
                          )}
                        </div>
                      </div>

                      {/* Cụm nút thao tác nhanh */}
                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          onClick={(event) => handleOpenEditDeck(event, deck)}
                          aria-label={`Đổi tên hoặc sửa mô tả bộ ${deck.title}`}
                          title="Đổi tên / Sửa mô tả"
                          className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-slate-100 hover:text-[#4F46E5] dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-indigo-300"
                        >
                          <Pencil className="h-4 w-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={(event) => handleOpenExportDeck(event, deck)}
                          aria-label={`Xuất file bộ ${deck.title}`}
                          title="Xuất file JSON / CSV"
                          className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-slate-100 hover:text-[#22C55E] dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-green-400"
                        >
                          <Download className="h-4 w-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={(event) => handleOpenDeleteDeck(event, deck)}
                          aria-label={`Xóa bộ ${deck.title}`}
                          title="Xóa bộ từ"
                          className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-red-50 hover:text-[#EF4444] dark:text-slate-400 dark:hover:bg-red-500/15 dark:hover:text-red-400"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>

                    <div>
                      <h3 className="text-base font-bold text-[#0F172A] sm:text-lg dark:text-[#F8FAFC]">
                        {deck.title}
                      </h3>
                      <p className="mt-1 line-clamp-2 text-sm text-slate-600 dark:text-slate-400">
                        {deck.description || 'Chưa có mô tả cho bộ từ này.'}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-2 border-t border-[#E2E8F0] pt-4 dark:border-[#334155]">
                    <div className="flex items-center justify-between text-xs font-semibold">
                      <span className="text-slate-600 dark:text-slate-400">
                        Đã thuộc ({masteredCount}/{cardCount})
                      </span>
                      <span className="flex items-center gap-1 text-[#22C55E]">
                        {masteredPercent}% Đã thuộc
                        <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </span>
                    </div>
                    <div
                      className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700"
                      role="progressbar"
                      aria-valuenow={masteredPercent}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-label={`Tiến độ thuộc bộ ${deck.title}`}
                    >
                      <div
                        className="h-full rounded-full bg-[#22C55E] transition-all duration-300"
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
