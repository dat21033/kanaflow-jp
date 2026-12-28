import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  BookOpen,
  ChevronRight,
  Clock,
  Flame,
  Info,
  Play,
  Plus,
  Target,
  X,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import type { Deck } from '../types';

interface SampleDeckItem extends Deck {
  dueCount: number;
}

const SAMPLE_DECKS: SampleDeckItem[] = [
  {
    id: 'sample-1',
    title: 'Minna no Nihongo — Bài 1',
    description: 'Chào hỏi, giới thiệu bản thân và nghề nghiệp cơ bản cho người mới bắt đầu.',
    cardCount: 25,
    masteredCount: 10,
    dueCount: 8,
    createdAt: 1735000000000,
    updatedAt: 1735000000000,
  },
  {
    id: 'sample-2',
    title: 'Động từ giao tiếp N5',
    description: 'Những động từ thông dụng nhất trong sinh hoạt và hội thoại hằng ngày.',
    cardCount: 30,
    masteredCount: 18,
    dueCount: 4,
    createdAt: 1735000000000,
    updatedAt: 1735000000000,
  },
];

const DAILY_GOAL = 20;
const TODAY_LEARNED = 0;
const CURRENT_STREAK = 0;
const TOTAL_DUE_TODAY = SAMPLE_DECKS.reduce((sum, deck) => sum + deck.dueCount, 0);

export function DashboardPage() {
  const navigate = useNavigate();
  const [showImportNotice, setShowImportNotice] = useState(false);

  useEffect(() => {
    if (!showImportNotice) return;
    const timer = window.setTimeout(() => {
      setShowImportNotice(false);
    }, 3500);
    return () => window.clearTimeout(timer);
  }, [showImportNotice]);

  const dailyProgressPercent = Math.min(
    100,
    Math.round((TODAY_LEARNED / DAILY_GOAL) * 100),
  );

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="space-y-6"
    >
      {/* Thanh thống kê Streak & Mục tiêu ngày */}
      <section aria-label="Thống kê học tập hôm nay" className="grid grid-cols-1 gap-4 sm:grid-cols-2">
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
                {CURRENT_STREAK} ngày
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
                {TODAY_LEARNED} / {DAILY_GOAL} từ
              </span>
            </div>
            <div
              className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700"
              role="progressbar"
              aria-valuenow={TODAY_LEARNED}
              aria-valuemin={0}
              aria-valuemax={DAILY_GOAL}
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
                {TOTAL_DUE_TODAY} từ đến hạn SRS
              </span>
              <h1 className="text-xl font-extrabold tracking-tight sm:text-2xl">
                Ôn tập đến hạn hôm nay
              </h1>
              <p className="max-w-xl text-sm text-indigo-100">
                Ôn đúng thời điểm giúp ghi nhớ dài hạn gấp nhiều lần. Hoàn thành nhanh phiên ôn hôm nay để bắt đầu chuỗi Streak mới!
              </p>
            </div>

            <div className="shrink-0">
              <Button
                variant="amber"
                size="lg"
                onClick={() => navigate('/study/sample-1?mode=srs')}
                className="w-full sm:w-auto"
              >
                <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                <span>Ôn tập ngay</span>
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* Thông báo nhanh khi bấm + Nhập từ vựng */}
      <AnimatePresence>
        {showImportNotice && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            role="status"
            aria-live="polite"
            className="flex items-center justify-between gap-3 rounded-2xl border border-indigo-200 bg-indigo-50 px-4 py-3 text-sm font-medium text-indigo-900 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-200"
          >
            <div className="flex items-center gap-2.5">
              <Info className="h-4 w-4 shrink-0 text-[#4F46E5] dark:text-indigo-400" aria-hidden="true" />
              <span>Tính năng mở ở Giai đoạn 3</span>
            </div>
            <button
              type="button"
              onClick={() => setShowImportNotice(false)}
              aria-label="Đóng thông báo"
              className="cursor-pointer rounded-lg p-1 text-indigo-600 transition-colors hover:bg-indigo-100 dark:text-indigo-300 dark:hover:bg-indigo-500/20"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Danh sách bộ từ vựng */}
      <section aria-label="Danh sách bộ từ vựng" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold text-[#0F172A] sm:text-xl dark:text-[#F8FAFC]">
              Bộ từ vựng của bạn
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Chọn một bộ từ để bắt đầu học theo lộ trình hoặc ôn tập nhanh
            </p>
          </div>

          <Button
            variant="primary"
            size="sm"
            onClick={() => setShowImportNotice(true)}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Nhập từ vựng</span>
          </Button>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {SAMPLE_DECKS.map((deck) => {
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
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    navigate(`/decks/${deck.id}`);
                  }
                }}
                className="flex flex-col justify-between gap-5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F46E5]"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-indigo-50 text-[#4F46E5] dark:bg-indigo-500/15 dark:text-indigo-400">
                      <BookOpen className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <div className="flex flex-wrap items-center justify-end gap-2">
                      <Badge variant="neutral">{deck.cardCount} từ</Badge>
                      <Badge variant="warning">{deck.dueCount} đến hạn</Badge>
                    </div>
                  </div>

                  <div>
                    <h3 className="text-base font-bold text-[#0F172A] sm:text-lg dark:text-[#F8FAFC]">
                      {deck.title}
                    </h3>
                    <p className="mt-1 line-clamp-2 text-sm text-slate-600 dark:text-slate-400">
                      {deck.description}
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
      </section>
    </motion.div>
  );
}
