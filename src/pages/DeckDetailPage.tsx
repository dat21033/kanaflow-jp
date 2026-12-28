import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  BookMarked,
  CheckCircle2,
  Clock,
  Keyboard,
  Layers,
  ListChecks,
  Search,
  Sparkles,
} from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Badge, type BadgeVariant } from '../components/ui/Badge';
import { Card } from '../components/ui/Card';
import type { Card as VocabCard, CardStatus, StudyMode } from '../types';

interface SampleDeckMeta {
  title: string;
  description: string;
  cardCount: number;
  masteredCount: number;
  dueCount: number;
}

const SAMPLE_DECK_MAP: Record<string, SampleDeckMeta> = {
  'sample-1': {
    title: 'Minna no Nihongo — Bài 1',
    description:
      'Chào hỏi, giới thiệu bản thân và nghề nghiệp cơ bản cho người mới bắt đầu.',
    cardCount: 25,
    masteredCount: 10,
    dueCount: 8,
  },
  'sample-2': {
    title: 'Động từ giao tiếp N5',
    description:
      'Những động từ thông dụng nhất trong sinh hoạt và hội thoại hằng ngày.',
    cardCount: 30,
    masteredCount: 18,
    dueCount: 4,
  },
};

const SAMPLE_CARDS: VocabCard[] = [
  {
    id: 'card-1',
    kanji: '日本語',
    kana: 'にほんご',
    furigana: '日[に]本[ほん]語[ご]',
    romaji: 'nihongo',
    hanViet: 'NHẬT BẢN NGỮ',
    meaning: 'Tiếng Nhật',
    partOfSpeech: 'Danh từ',
    exampleJp: '毎日日本語を勉強します。',
    exampleVi: 'Mỗi ngày tôi đều học tiếng Nhật.',
    note: '',
    createdAt: 1735000000000,
    updatedAt: 1735000000000,
    srs: {
      status: 'mastered',
      easeFactor: 2.5,
      interval: 24,
      repetitions: 5,
      lapses: 0,
      nextReviewAt: null,
      lastReviewedAt: null,
    },
  },
  {
    id: 'card-2',
    kanji: '食べる',
    kana: 'たべる',
    furigana: '食[た]べる',
    romaji: 'taberu',
    hanViet: 'THỰC',
    meaning: 'Ăn',
    partOfSpeech: 'Động từ nhóm II',
    exampleJp: '朝ごはんを食べます。',
    exampleVi: 'Tôi ăn bữa sáng.',
    note: '',
    createdAt: 1735000000000,
    updatedAt: 1735000000000,
    srs: {
      status: 'review',
      easeFactor: 2.5,
      interval: 4,
      repetitions: 2,
      lapses: 0,
      nextReviewAt: null,
      lastReviewedAt: null,
    },
  },
  {
    id: 'card-3',
    kanji: '',
    kana: 'ありがとう',
    furigana: 'ありがとう',
    romaji: 'arigatou',
    hanViet: '',
    meaning: 'Cảm ơn',
    partOfSpeech: 'Thán từ',
    exampleJp: 'いつもありがとうございます。',
    exampleVi: 'Lúc nào cũng cảm ơn bạn rất nhiều.',
    note: '',
    createdAt: 1735000000000,
    updatedAt: 1735000000000,
    srs: {
      status: 'new',
      easeFactor: 2.5,
      interval: 0,
      repetitions: 0,
      lapses: 0,
      nextReviewAt: null,
      lastReviewedAt: null,
    },
  },
];

const STATUS_META: Record<CardStatus, { label: string; variant: BadgeVariant }> = {
  new: { label: 'Từ mới', variant: 'primary' },
  learning: { label: 'Đang học', variant: 'warning' },
  review: { label: 'Cần ôn', variant: 'warning' },
  mastered: { label: 'Đã thuộc', variant: 'success' },
};

const SECONDARY_MODES: Array<{
  mode: StudyMode;
  label: string;
  description: string;
  icon: typeof Clock;
}> = [
  {
    mode: 'srs',
    label: 'Ôn SRS',
    description: 'Ôn các từ đến hạn',
    icon: Clock,
  },
  {
    mode: 'flashcard',
    label: 'Flashcard',
    description: 'Lật thẻ ghi nhớ nhanh',
    icon: Layers,
  },
  {
    mode: 'quiz',
    label: 'Trắc nghiệm',
    description: 'Chọn đáp án đúng',
    icon: ListChecks,
  },
  {
    mode: 'typing',
    label: 'Gõ từ',
    description: 'Luyện gõ tiếng Nhật',
    icon: Keyboard,
  },
];

export function DeckDetailPage() {
  const { deckId } = useParams<{ deckId: string }>();
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');

  const resolvedDeckId = deckId ?? 'sample-1';
  const deck = SAMPLE_DECK_MAP[resolvedDeckId] ?? {
    title: `Bộ từ mẫu (${resolvedDeckId})`,
    description: 'Bộ từ vựng tiếng Nhật mẫu dùng để kiểm tra giao diện Giai đoạn 1.',
    cardCount: 25,
    masteredCount: 10,
    dueCount: 8,
  };

  const filteredCards = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return SAMPLE_CARDS;
    return SAMPLE_CARDS.filter(
      (card) =>
        card.kanji.toLowerCase().includes(query) ||
        card.kana.toLowerCase().includes(query) ||
        card.meaning.toLowerCase().includes(query) ||
        card.romaji.toLowerCase().includes(query),
    );
  }, [searchQuery]);

  const goToStudy = (mode: StudyMode) => {
    navigate(`/study/${resolvedDeckId}?mode=${mode}`);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="space-y-6"
    >
      {/* Nút quay lại Trang chủ */}
      <div>
        <Link
          to="/"
          className="inline-flex items-center gap-2 rounded-xl px-2 py-1.5 text-sm font-semibold text-slate-600 transition-colors hover:bg-slate-200/70 hover:text-[#0F172A] dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-[#F8FAFC]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Quay lại Trang chủ</span>
        </Link>
      </div>

      {/* Header bộ từ */}
      <Card className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="primary">
                <BookMarked className="h-3.5 w-3.5" aria-hidden="true" />
                {deck.cardCount} từ vựng
              </Badge>
              <Badge variant="warning">{deck.dueCount} từ đến hạn</Badge>
              <Badge variant="success">
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                {deck.masteredCount} đã thuộc
              </Badge>
            </div>
            <h1 className="pt-1 text-2xl font-extrabold tracking-tight text-[#0F172A] sm:text-3xl dark:text-[#F8FAFC]">
              {deck.title}
            </h1>
            <p className="max-w-2xl text-sm text-slate-600 sm:text-base dark:text-slate-400">
              {deck.description}
            </p>
          </div>
        </div>

        {/* Cụm 5 nút chế độ học */}
        <div className="space-y-3 border-t border-[#E2E8F0] pt-5 dark:border-[#334155]">
          <button
            type="button"
            onClick={() => goToStudy('guided')}
            className="flex w-full cursor-pointer items-center justify-between gap-4 rounded-2xl border-b-4 border-[#3730A3] bg-[#4F46E5] px-5 py-4 text-left text-white transition-all duration-100 hover:bg-[#4338CA] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F46E5] active:mb-1 active:translate-y-1 active:border-b-0 sm:px-6 dark:border-[#312E81]"
          >
            <span className="flex items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/20">
                <Sparkles className="h-5 w-5" aria-hidden="true" />
              </span>
              <span>
                <span className="block text-base font-extrabold">
                  Học bài mới theo lộ trình
                </span>
                <span className="block text-xs font-medium text-indigo-100">
                  Flashcard → Trắc nghiệm → Gõ từ theo từng cụm 5–7 từ
                </span>
              </span>
            </span>
            <span className="hidden shrink-0 rounded-full bg-white/20 px-3 py-1 text-xs font-bold sm:inline-block">
              Khuyên dùng
            </span>
          </button>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {SECONDARY_MODES.map(({ mode, label, description, icon: Icon }) => (
              <button
                key={mode}
                type="button"
                onClick={() => goToStudy(mode)}
                className="flex cursor-pointer flex-col items-start justify-start gap-1.5 rounded-2xl border border-[#E2E8F0] border-b-4 border-b-slate-300 bg-white px-4 py-3.5 text-left transition-all duration-100 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F46E5] active:mb-[3px] active:translate-y-[3px] active:border-b dark:border-[#334155] dark:border-b-slate-950 dark:bg-[#1E293B] dark:hover:bg-slate-700/80"
              >
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-[#4F46E5] dark:bg-indigo-500/15 dark:text-indigo-400">
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
                <span className="text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                  {label}
                </span>
                <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
                  {description}
                </span>
              </button>
            ))}
          </div>
        </div>
      </Card>

      {/* Ô tìm kiếm & Danh sách 3 từ vựng mẫu */}
      <section aria-label="Danh sách từ vựng trong bộ" className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-lg font-extrabold text-[#0F172A] dark:text-[#F8FAFC]">
            Từ vựng mẫu ({filteredCards.length})
          </h2>

          <div className="relative w-full sm:max-w-xs">
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Tìm Kanji, Kana hoặc nghĩa..."
              aria-label="Tìm kiếm từ vựng"
              className="w-full rounded-xl border border-[#E2E8F0] bg-white py-2.5 pr-4 pl-10 text-sm text-[#0F172A] placeholder:text-slate-400 focus:border-[#4F46E5] focus:outline-none dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#F8FAFC] dark:placeholder:text-slate-500 dark:focus:border-indigo-400"
            />
          </div>
        </div>

        <div className="space-y-3">
          {filteredCards.length === 0 ? (
            <Card className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
              Không tìm thấy từ vựng phù hợp với từ khóa "{searchQuery}".
            </Card>
          ) : (
            filteredCards.map((card) => {
              const statusMeta = STATUS_META[card.srs.status];
              const primaryTerm = card.kanji || card.kana;

              return (
                <Card key={card.id} padding="sm" className="space-y-2.5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                      <span className="font-jp text-xl font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                        {primaryTerm}
                      </span>
                      {card.kanji && (
                        <span className="font-jp text-sm font-medium text-slate-500 dark:text-slate-400">
                          {card.kana}
                        </span>
                      )}
                      {card.hanViet && (
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-bold tracking-wide text-slate-600 dark:bg-slate-700/80 dark:text-slate-300">
                          {card.hanViet}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      {card.partOfSpeech && (
                        <Badge variant="neutral">{card.partOfSpeech}</Badge>
                      )}
                      <Badge variant={statusMeta.variant}>{statusMeta.label}</Badge>
                    </div>
                  </div>

                  <p className="text-base font-semibold text-[#4F46E5] dark:text-indigo-300">
                    {card.meaning}
                  </p>

                  {card.exampleJp && (
                    <div className="rounded-xl bg-slate-50 px-3.5 py-2.5 text-sm dark:bg-slate-800/70">
                      <p className="font-jp font-medium text-[#0F172A] dark:text-slate-100">
                        {card.exampleJp}
                      </p>
                      {card.exampleVi && (
                        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                          {card.exampleVi}
                        </p>
                      )}
                    </div>
                  )}
                </Card>
              );
            })
          )}
        </div>
      </section>
    </motion.div>
  );
}
