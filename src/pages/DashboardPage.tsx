import { useCallback, useEffect, useState, type MouseEvent } from 'react';
import { motion } from 'framer-motion';
import {
  BookOpen,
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
import {
  DEFAULT_USER_SETTINGS,
  DEFAULT_USER_STATS,
  storageService,
} from '../services/storage';
import type { Deck, UserSettings, UserStats } from '../types';

export function DashboardPage() {
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [decks, setDecks] = useState<Deck[]>([]);
  const [settings, setSettings] = useState<UserSettings>(DEFAULT_USER_SETTINGS);
  const [stats, setStats] = useState<UserStats>(DEFAULT_USER_STATS);
  const [isLoading, setIsLoading] = useState(true);

  const [importModalOpen, setImportModalOpen] = useState(false);
  const [deckFormOpen, setDeckFormOpen] = useState(false);
  const [editingDeck, setEditingDeck] = useState<Deck | null>(null);
  const [exportingDeck, setExportingDeck] = useState<Deck | null>(null);
  const [deletingDeck, setDeletingDeck] = useState<Deck | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const loadDashboardData = useCallback(async () => {
    try {
      const [loadedDecks, loadedSettings, loadedStats] = await Promise.all([
        storageService.getDecks(),
        storageService.getSettings(),
        storageService.getStats(),
      ]);
      setDecks(loadedDecks);
      setSettings(loadedSettings);
      setStats(loadedStats);
    } catch {
      showToast('Không thể tải dữ liệu bộ từ vựng.', 'error');
    } finally {
      setIsLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    void loadDashboardData();
  }, [loadDashboardData]);

  const dailyGoal = settings.dailyGoal;
  const todayLearned = stats.todayLearnedCount;
  const currentStreak = stats.currentStreak;
  const totalCardsCount = decks.reduce((sum, deck) => sum + deck.cardCount, 0);
  const dailyProgressPercent = Math.min(
    100,
    Math.round((todayLearned / Math.max(1, dailyGoal)) * 100),
  );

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

  const firstStudyableDeck =
    decks.find((deck) => deck.cardCount > 0) ?? decks[0] ?? null;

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
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-amber-100 text-[#F59E0B] dark:bg-amber-500/15">
            <Flame className="h-6 w-6 fill-current" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">
              Chuỗi Streak
            </p>
            <div className="mt-0.5 flex items-baseline gap-1.5">
              <span className="text-2xl font-extrabold text-[#0F172A] dark:text-[#F8FAFC]">
                {currentStreak} ngày
              </span>
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                học liên tiếp
              </span>
            </div>
          </div>
        </Card>

        <Card padding="sm" className="flex items-center gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-indigo-100 text-[#4F46E5] dark:bg-indigo-500/15 dark:text-indigo-400">
            <Target className="h-6 w-6" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">
                Mục tiêu ngày
              </p>
              <span className="text-sm font-extrabold text-[#4F46E5] dark:text-indigo-400">
                {todayLearned} / {dailyGoal} từ
              </span>
            </div>
            <div
              className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700"
              role="progressbar"
              aria-valuenow={todayLearned}
              aria-valuemin={0}
              aria-valuemax={dailyGoal}
              aria-label="Tiến độ mục tiêu ngày"
            >
              <div
                className="h-full rounded-full bg-[#4F46E5] transition-all duration-300 dark:bg-indigo-400"
                style={{ width: `${dailyProgressPercent}%` }}
              />
            </div>
          </div>
        </Card>
      </section>

      {/* Thẻ kêu gọi hành động: Ôn tập đến hạn hôm nay */}
      <section aria-label="Ôn tập đến hạn hôm nay">
        <div className="relative overflow-hidden rounded-2xl border border-indigo-200 bg-gradient-to-br from-[#4F46E5] to-indigo-700 p-6 text-white shadow-md sm:p-7 dark:border-indigo-500/30 dark:from-indigo-600 dark:to-indigo-900">
          <div className="relative z-10 flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-bold backdrop-blur-xs">
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                {decks.length} bộ từ · {totalCardsCount} thẻ vựng
              </span>
              <h1 className="text-xl font-extrabold tracking-tight sm:text-2xl">
                Ôn tập đến hạn hôm nay
              </h1>
              <p className="max-w-xl text-sm text-indigo-100">
                Ôn đúng thời điểm giúp ghi nhớ dài hạn gấp nhiều lần. Mở ngay bộ từ để luyện Flashcard và xây dựng thói quen mỗi ngày!
              </p>
            </div>

            <div className="shrink-0">
              {firstStudyableDeck ? (
                <Button
                  variant="amber"
                  size="lg"
                  onClick={() =>
                    navigate(`/study/${firstStudyableDeck.id}?mode=flashcard`)
                  }
                  className="w-full sm:w-auto"
                >
                  <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                  <span>Học ngay</span>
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

      {/* Danh sách bộ từ vựng */}
      <section aria-label="Danh sách bộ từ vựng" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold text-[#0F172A] sm:text-xl dark:text-[#F8FAFC]">
              Bộ từ vựng của bạn
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Chọn một bộ từ để học Flashcard, quản lý thẻ hoặc nhập thêm từ Gemini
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
              <Card key={skeleton} className="h-44 animate-pulse bg-slate-100/80 dark:bg-slate-800/60" />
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
                Bắt đầu ngay bằng cách dán danh sách JSON/CSV từ Gemini hoặc tạo một bộ từ trống để tự thêm thẻ.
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
            </div>
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {decks.map((deck) => {
              const masteredPercent =
                deck.cardCount > 0
                  ? Math.round((deck.masteredCount / deck.cardCount) * 100)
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
                      <div className="flex items-center gap-2.5">
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-indigo-50 text-[#4F46E5] dark:bg-indigo-500/15 dark:text-indigo-400">
                          <BookOpen className="h-5 w-5" aria-hidden="true" />
                        </div>
                        <Badge variant="neutral">{deck.cardCount} từ</Badge>
                      </div>

                      {/* Cụm nút thao tác nhanh */}
                      <div className="flex items-center gap-1">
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
                        Đã thuộc ({deck.masteredCount}/{deck.cardCount})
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
