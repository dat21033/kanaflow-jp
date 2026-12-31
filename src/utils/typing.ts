import { isKatakana, toHiragana, toKatakana, toRomaji } from 'wanakana';
import type { Card } from '../types';
import { stripFurigana } from './furigana';

export type TargetScript = 'hiragana' | 'katakana';

export interface TypingEvaluationResult {
  isCorrect: boolean;
  normalizedInput: string;
  expectedKana: string;
  expectedKanji: string;
  targetScript: TargetScript;
}

export interface TypingHintResult {
  level: 0 | 1 | 2 | 3;
  maskedKana: string;
  romajiHint: string;
  isFullReveal: boolean;
}

const SCRIPT_IGNORE_PATTERN = /[\s\u3000ー\-・〜～。、.,!?！？()（）「」『』]+/g;
const ANSWER_STRIP_PATTERN = /[\s\u3000。、.,!?！？]+/g;
const STANDALONE_N_PATTERN = /[nNｎＮ](?=$|[^aeiouyAEIOUYａｅｉｏｕｙＡＥＩＯＵＹ])/g;
const KANJI_PATTERN = /[\u4E00-\u9FFF\u3400-\u4DBF\uF900-\uFAFF々]/;
const LATIN_OR_HYPHEN_PATTERN = /[A-Za-z-]/;

/**
 * Tự nhận diện bảng chữ cái đích (Hiragana hay Katakana) dựa trên `kana` của thẻ.
 */
export function detectTargetScript(kana: string): TargetScript {
  const cleaned = kana.replace(SCRIPT_IGNORE_PATTERN, '');
  if (!cleaned) {
    return 'hiragana';
  }
  return isKatakana(cleaned) ? 'katakana' : 'hiragana';
}

/**
 * Chuyển đổi đầu vào Romaji → Hiragana/Katakana theo thời gian thực với `IMEMode: true`.
 * Không can thiệp khi người dùng nhập chuỗi chứa Kanji mà không có ký tự Romaji (tránh phá IME gốc).
 */
export function convertTypingInput(
  value: string,
  targetScript: TargetScript,
): string {
  if (!value) {
    return '';
  }

  // Nếu chuỗi đã chứa Kanji và không có ký tự Latin/dấu gạch nối cần chuyển, giữ nguyên
  if (KANJI_PATTERN.test(value) && !LATIN_OR_HYPHEN_PATTERN.test(value)) {
    return value;
  }

  if (targetScript === 'katakana') {
    return toKatakana(value, { IMEMode: true });
  }
  return toHiragana(value, { IMEMode: true, convertLongVowelMark: false });
}

/**
 * Chuyển chữ `n` / `N` / `ｎ` đứng lẻ ở cuối chuỗi hoặc trước phụ âm sang `ん` hoặc `ン`.
 * Dùng trước khi chấm điểm khi người dùng nhấn Enter (VD: `にほn` → `にほん`).
 */
export function finalizePendingN(
  value: string,
  targetScript: TargetScript,
): string {
  if (!value) {
    return '';
  }
  const nKana = targetScript === 'katakana' ? 'ン' : 'ん';
  return value.trim().replace(STANDALONE_N_PATTERN, nKana);
}

/**
 * Chuẩn hóa đáp án tiếng Nhật trước khi so sánh:
 * - Xử lý `n` đơn cuối chuỗi/trước phụ âm thành `ん`/`ン`.
 * - Cắt khoảng trắng đầu cuối, loại bỏ khoảng trắng thường/toàn giác và dấu câu phụ.
 */
export function normalizeJapaneseAnswer(
  value: string,
  targetScript: TargetScript = 'hiragana',
): string {
  if (!value) {
    return '';
  }

  let processed = value.trim();
  if (LATIN_OR_HYPHEN_PATTERN.test(processed)) {
    processed = convertTypingInput(processed, targetScript);
  }
  const withFinalN = finalizePendingN(processed, targetScript);
  return withFinalN.replace(ANSWER_STRIP_PATTERN, '').trim();
}

/**
 * Quy đồng Katakana về Hiragana (giữ nguyên dấu trường âm `ー` và ký tự không phải Kana)
 * để chấm điểm chính xác các từ trộn Katakana + Hiragana (VD: `コンピューターしつ` ↔ `こんぴゅーたーしつ`).
 */
function toCanonicalKana(value: string): string {
  if (!value) {
    return '';
  }
  return toHiragana(value, {
    convertLongVowelMark: false,
    passRomaji: true,
  });
}

/**
 * Chấm điểm linh hoạt bài gõ tiếng Nhật:
 * Chấp nhận đúng khi khớp `card.kana`, `card.kanji` (nếu có) hoặc `stripFurigana(card.furigana)`
 * (không phân biệt Hiragana/Katakana để hỗ trợ từ ghép trộn bảng chữ cái).
 */
export function evaluateTypingAnswer(
  rawInput: string,
  card: Card,
): TypingEvaluationResult {
  const targetScript = detectTargetScript(card.kana);
  const normalizedInput = normalizeJapaneseAnswer(rawInput, targetScript);
  const expectedKana = normalizeJapaneseAnswer(card.kana, targetScript);
  const expectedKanji = card.kanji
    ? normalizeJapaneseAnswer(card.kanji, targetScript)
    : '';
  const expectedStrippedFurigana = card.furigana
    ? normalizeJapaneseAnswer(stripFurigana(card.furigana), targetScript)
    : '';

  const canonicalInput = toCanonicalKana(normalizedInput);
  const canonicalExpectedKana = toCanonicalKana(expectedKana);
  const canonicalExpectedKanji = expectedKanji
    ? toCanonicalKana(expectedKanji)
    : '';
  const canonicalExpectedStrippedFurigana = expectedStrippedFurigana
    ? toCanonicalKana(expectedStrippedFurigana)
    : '';

  const isCorrect =
    canonicalInput.length > 0 &&
    (canonicalInput === canonicalExpectedKana ||
      (canonicalExpectedKanji.length > 0 &&
        canonicalInput === canonicalExpectedKanji) ||
      (canonicalExpectedStrippedFurigana.length > 0 &&
        canonicalInput === canonicalExpectedStrippedFurigana));

  return {
    isCorrect,
    normalizedInput,
    expectedKana,
    expectedKanji,
    targetScript,
  };
}

/**
 * Sinh gợi ý (Hint) theo 3 nấc:
 * - Nấc 1: chữ cái Kana đầu tiên + số lượng ký tự còn lại (VD: `た _ _`).
 * - Nấc 2: nửa đầu từ (hoặc thêm ký tự tiếp theo) kèm Romaji.
 * - Nấc 3: hiện toàn bộ `kana` để người dùng tự gõ lại ghi nhớ mặt chữ.
 */
export function buildTypingHint(card: Card, rawLevel: number): TypingHintResult {
  const clampedLevel = Math.max(0, Math.min(3, Math.floor(rawLevel))) as
    | 0
    | 1
    | 2
    | 3;
  const trimmedKana = card.kana.trim();
  const chars = Array.from(trimmedKana);

  if (clampedLevel === 0 || chars.length === 0) {
    return {
      level: 0,
      maskedKana: '',
      romajiHint: '',
      isFullReveal: false,
    };
  }

  const romaji = card.romaji.trim() || toRomaji(trimmedKana);

  if (clampedLevel === 1) {
    if (chars.length === 1) {
      return {
        level: 1,
        maskedKana: chars[0],
        romajiHint: '',
        isFullReveal: true,
      };
    }

    const masked = [chars[0], ...Array<string>(chars.length - 1).fill('_')].join(
      ' ',
    );
    return {
      level: 1,
      maskedKana: masked,
      romajiHint: '',
      isFullReveal: false,
    };
  }

  if (clampedLevel === 2) {
    const revealCount =
      chars.length <= 2
        ? 1
        : Math.min(chars.length - 1, Math.max(2, Math.ceil(chars.length / 2)));

    const revealedPart = chars.slice(0, revealCount);
    const hiddenPart = Array<string>(chars.length - revealCount).fill('_');

    return {
      level: 2,
      maskedKana: [...revealedPart, ...hiddenPart].join(' '),
      romajiHint: romaji,
      isFullReveal: revealCount >= chars.length,
    };
  }

  return {
    level: 3,
    maskedKana: trimmedKana,
    romajiHint: romaji,
    isFullReveal: true,
  };
}
