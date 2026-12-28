import { useState } from 'react';
import { motion } from 'framer-motion';
import { Check, Eye, RotateCcw, X } from 'lucide-react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import type { StudyMode } from '../types';

const MODE_LABELS: Record<StudyMode, string> = {
  guided: 'Học theo lộ trình',
  srs: 'Ôn tập SRS',
  flashcard: 'Flashcard',
  quiz: 'Trắc nghiệm',
  typing: 'Gõ từ',
};

function parseStudyMode(rawMode: string | null): StudyMode {
  if (
    rawMode === 'guided' ||
    rawMode === 'srs' ||
    rawMode === 'flashcard' ||
    rawMode === 'quiz' ||
    rawMode === 'typing'
  ) {
    return rawMode;
  }
  return 'guided';
}

export function StudyPage() {
  const { deckId } = useParams<{ deckId: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const resolvedDeckId = deckId ?? 'sample-1';
  const mode = parseStudyMode(searchParams.get('mode'));
  const [isRevealed, setIsRevealed] = useState(false);

  const progressPercent = 20;

  return (
    <div className="flex min-h-dvh flex-col bg-[#F8FAFC] text-[#0F172A] transition-colors duration-200 dark:bg-[#0F172A] dark:text-[#F8FAFC]">
      {/* Thanh đỉnh Distraction-free */}
      <header className="sticky top-0 z-20 border-b border-[#E2E8F0] bg-white/90 backdrop-blur-md dark:border-[#334155] dark:bg-[#0F172A]/90">
        <div className="mx-auto flex h-16 max-w-3xl items-center gap-3 px-4 sm:gap-4 sm:px-6">
          <button
            type="button"
            onClick={() => navigate(`/decks/${resolvedDeckId}`)}
            aria-label="Đóng phiên học và quay về bộ từ"
            className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-[#E2E8F0] bg-white text-slate-600 transition-colors hover:bg-slate-100 hover:text-[#0F172A] dark:border-[#334155] dark:bg-[#1E293B] dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-white"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>

          <div className="min-w-0 flex-1 space-y-1">
            <div
              className="h-3 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800"
              role="progressbar"
              aria-valuenow={progressPercent}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Tiến độ phiên học"
            >
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${progressPercent}%` }}
                transition={{ duration: 0.35 }}
                className="h-full rounded-full bg-[#4F46E5] dark:bg-indigo-400"
              />
            </div>
          </div>

          <Badge variant="primary" className="shrink-0">
            {MODE_LABELS[mode]}
          </Badge>
        </div>
      </header>

      {/* Vùng giữa: Thẻ mẫu cỡ lớn kiểm tra font .font-jp */}
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-center justify-center px-4 py-8 sm:px-6">
        <motion.div
          initial={{ opacity: 0, scale: 0.97 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.25 }}
          className="w-full"
        >
          <Card
            padding="lg"
            className="flex min-h-[320px] flex-col items-center justify-center text-center shadow-md sm:min-h-[380px]"
          >
            <Badge variant="neutral" className="mb-6">
              Thẻ mẫu 1 / 5 · Chế độ {MODE_LABELS[mode]}
            </Badge>

            <p className="font-jp text-5xl font-bold tracking-wider text-[#0F172A] sm:text-7xl dark:text-[#F8FAFC]">
              日本語
            </p>

            {isRevealed ? (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="mt-6 space-y-2 border-t border-[#E2E8F0] pt-5 dark:border-[#334155]"
              >
                <p className="font-jp text-xl font-medium text-slate-600 dark:text-slate-300">
                  にほんご
                </p>
                <p className="text-2xl font-extrabold text-[#4F46E5] dark:text-indigo-400">
                  Tiếng Nhật
                </p>
                <p className="text-xs font-semibold tracking-wider text-slate-400 uppercase">
                  NHẬT BẢN NGỮ · Danh từ
                </p>
              </motion.div>
            ) : (
              <p className="mt-6 text-sm text-slate-500 dark:text-slate-400">
                Bấm nút bên dưới để xem thử đáp án mẫu
              </p>
            )}
          </Card>
        </motion.div>
      </main>

      {/* Thanh điều khiển tối ưu 1 tay dưới đáy */}
      <footer className="sticky bottom-0 z-20 border-t border-[#E2E8F0] bg-white/95 backdrop-blur-md dark:border-[#334155] dark:bg-[#1E293B]/95">
        <div className="mx-auto flex max-w-2xl items-center gap-3 px-4 py-4 sm:px-6">
          {!isRevealed ? (
            <Button
              variant="primary"
              size="lg"
              fullWidth
              onClick={() => setIsRevealed(true)}
            >
              <Eye className="h-5 w-5" aria-hidden="true" />
              <span>Hiện đáp án</span>
            </Button>
          ) : (
            <div className="grid w-full grid-cols-2 gap-3">
              <Button
                variant="danger"
                size="lg"
                onClick={() => setIsRevealed(false)}
              >
                <RotateCcw className="h-5 w-5" aria-hidden="true" />
                <span>Chưa nhớ</span>
              </Button>
              <Button
                variant="success"
                size="lg"
                onClick={() => setIsRevealed(false)}
              >
                <Check className="h-5 w-5" aria-hidden="true" />
                <span>Đã nhớ</span>
              </Button>
            </div>
          )}
        </div>
      </footer>
    </div>
  );
}
