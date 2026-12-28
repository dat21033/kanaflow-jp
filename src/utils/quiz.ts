import type { Card } from '../types';
import { stripFurigana } from './furigana';

export type QuizDirection = 'jp-to-vi' | 'vi-to-jp';

export interface QuizOption {
  id: string;
  cardId: string;
  isCorrect: boolean;
  /** Nghĩa tiếng Việt (jp-to-vi) hoặc chuỗi Furigana/Kanji/Kana (vi-to-jp) */
  label: string;
  /** Romaji phụ trợ (chỉ dùng cho chế độ vi-to-jp khi người dùng bật Romaji) */
  romaji: string;
}

export interface QuizQuestion {
  id: string;
  card: Card;
  direction: QuizDirection;
  options: QuizOption[];
}

/**
 * Xáo trộn mảng không làm thay đổi mảng gốc (Fisher–Yates shuffle).
 */
export function shuffleArray<T>(items: readonly T[]): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    const temp = result[i];
    result[i] = result[j];
    result[j] = temp;
  }
  return result;
}

function getMeaningKey(card: Card): string {
  return card.meaning.trim().toLowerCase().replace(/\s+/g, ' ');
}

function getVisibleJpKey(card: Card): string {
  return stripFurigana(card.furigana || card.kanji || card.kana)
    .trim()
    .toLowerCase();
}

function getKanaKey(card: Card): string {
  return card.kana.trim().toLowerCase();
}

function getOptionLabel(card: Card, direction: QuizDirection): string {
  if (direction === 'jp-to-vi') {
    return card.meaning.trim();
  }
  return (card.furigana || card.kanji || card.kana).trim();
}

function buildOption(
  questionCardId: string,
  optionCard: Card,
  direction: QuizDirection,
  isCorrect: boolean,
): QuizOption {
  return {
    id: `${questionCardId}::${optionCard.id}`,
    cardId: optionCard.id,
    isCorrect,
    label: getOptionLabel(optionCard, direction),
    romaji: optionCard.romaji.trim(),
  };
}

/**
 * Sinh danh sách câu hỏi trắc nghiệm từ danh sách thẻ học.
 * - `poolCards` (tùy chọn): toàn bộ thẻ trong bộ dùng làm nguồn đáp án nhiễu (hữu ích khi ôn lại 1–2 thẻ sai).
 * - An toàn khi bộ từ có ít hơn 4 thẻ: chỉ tạo đúng số phương án phân biệt hiện có, không trùng lặp và không crash.
 */
export function generateQuizQuestions(
  cards: readonly Card[],
  direction: QuizDirection,
  poolCards: readonly Card[] = cards,
  optionsCount = 4,
): QuizQuestion[] {
  if (cards.length === 0) {
    return [];
  }

  const maxDistractors = Math.max(0, optionsCount - 1);
  const shuffledTargets = shuffleArray(cards);

  return shuffledTargets.map((targetCard, index) => {
    const targetMeaningKey = getMeaningKey(targetCard);
    const targetVisibleJpKey = getVisibleJpKey(targetCard);
    const targetKanaKey = getKanaKey(targetCard);

    const seenMeanings = new Set<string>([targetMeaningKey]);
    const seenVisibleJp = new Set<string>([targetVisibleJpKey]);
    const seenKanas = new Set<string>([targetKanaKey]);

    const distractorCandidates = shuffleArray(
      poolCards.filter((candidate) => candidate.id !== targetCard.id),
    );

    const distractors: QuizOption[] = [];
    for (const candidate of distractorCandidates) {
      if (distractors.length >= maxDistractors) {
        break;
      }
      const candidateLabel = getOptionLabel(candidate, direction);
      if (!candidateLabel) {
        continue;
      }

      const candidateMeaningKey = getMeaningKey(candidate);
      const candidateVisibleJpKey = getVisibleJpKey(candidate);
      const candidateKanaKey = getKanaKey(candidate);

      if (direction === 'jp-to-vi') {
        // Không trùng nghĩa tiếng Việt giữa các nút, và không chọn từ có mặt chữ Nhật giống hệt đề bài
        if (seenMeanings.has(candidateMeaningKey)) {
          continue;
        }
        if (
          candidateVisibleJpKey === targetVisibleJpKey &&
          candidateKanaKey === targetKanaKey
        ) {
          continue;
        }
        seenMeanings.add(candidateMeaningKey);
      } else {
        // Không chọn đáp án nhiễu có cùng nghĩa tiếng Việt với đề bài,
        // và không để 2 nút đáp án hiển thị giống hệt nhau (kể cả khi tắt Furigana) hoặc trùng kana
        if (candidateMeaningKey === targetMeaningKey) {
          continue;
        }
        if (
          seenVisibleJp.has(candidateVisibleJpKey) ||
          seenKanas.has(candidateKanaKey)
        ) {
          continue;
        }
        seenVisibleJp.add(candidateVisibleJpKey);
        seenKanas.add(candidateKanaKey);
      }

      distractors.push(buildOption(targetCard.id, candidate, direction, false));
    }

    const correctOption = buildOption(targetCard.id, targetCard, direction, true);
    const options = shuffleArray([correctOption, ...distractors]);

    return {
      id: `quiz-${targetCard.id}-${index}`,
      card: targetCard,
      direction,
      options,
    };
  });
}

/**
 * Đồng bộ nội dung câu hỏi và các phương án khi người dùng Sửa nhanh thẻ ngay trong phiên Quiz.
 */
export function syncQuizQuestionsWithCard(
  questions: readonly QuizQuestion[],
  updatedCard: Card,
): QuizQuestion[] {
  return questions.map((question) => {
    const nextCard =
      question.card.id === updatedCard.id ? updatedCard : question.card;

    const nextOptions = question.options.map((option) => {
      if (option.cardId !== updatedCard.id) {
        return option;
      }
      return {
        ...option,
        label: getOptionLabel(updatedCard, question.direction),
        romaji: updatedCard.romaji.trim(),
      };
    });

    return {
      ...question,
      card: nextCard,
      options: nextOptions,
    };
  });
}
