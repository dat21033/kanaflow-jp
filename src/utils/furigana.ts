export interface FuriganaSegment {
  text: string;
  reading?: string;
}

const KANJI_CLUSTER_END = /([\u4E00-\u9FFF\u3400-\u4DBF\uF900-\uFAFF々〆〇ヶヵ]+)$/;
const KATAKANA_CLUSTER_END = /([\u30A0-\u30FFー]+)$/;
const ALPHANUM_CLUSTER_END = /([A-Za-z0-9０-９Ａ-Ｚａ-ｚ]+)$/;
const HIRAGANA_CLUSTER_END = /([\u3040-\u309F]+)$/;

function appendPlainSegment(segments: FuriganaSegment[], text: string): void {
  if (!text) return;
  const last = segments[segments.length - 1];
  if (last && last.reading === undefined) {
    last.text += text;
  } else {
    segments.push({ text });
  }
}

function splitBaseBeforeReading(prefix: string): { leading: string; base: string } {
  if (!prefix) {
    return { leading: '', base: '' };
  }

  const patterns = [
    KANJI_CLUSTER_END,
    KATAKANA_CLUSTER_END,
    ALPHANUM_CLUSTER_END,
    HIRAGANA_CLUSTER_END,
  ];

  for (const pattern of patterns) {
    const match = pattern.exec(prefix);
    if (match && match[1]) {
      const base = match[1];
      return {
        leading: prefix.slice(0, prefix.length - base.length),
        base,
      };
    }
  }

  return {
    leading: prefix.slice(0, -1),
    base: prefix.slice(-1),
  };
}

/**
 * Chuyển chuỗi định dạng Furigana `Chữ[đọc]` thành danh sách đoạn văn bản/ruby.
 * An toàn với chuỗi rỗng, chuỗi thuần Kana và ngoặc lỗi (VD `食[]べる`, `食[た`).
 */
export function parseFurigana(input: string): FuriganaSegment[] {
  if (!input) {
    return [];
  }

  const segments: FuriganaSegment[] = [];
  let cursor = 0;

  while (cursor < input.length) {
    const openIndex = input.indexOf('[', cursor);
    if (openIndex === -1) {
      appendPlainSegment(segments, input.slice(cursor));
      break;
    }

    const closeIndex = input.indexOf(']', openIndex + 1);
    if (closeIndex === -1) {
      // Ngoặc mở nhưng không đóng: giữ nguyên phần còn lại làm văn bản thuần
      appendPlainSegment(segments, input.slice(cursor));
      break;
    }

    // Nếu trong đoạn [...] có chứa thêm '[' khác (VD "a[b[c]"), coi phần trước '[' thứ hai là văn bản thuần
    const nestedOpen = input.indexOf('[', openIndex + 1);
    if (nestedOpen !== -1 && nestedOpen < closeIndex) {
      appendPlainSegment(segments, input.slice(cursor, nestedOpen));
      cursor = nestedOpen;
      continue;
    }

    const prefix = input.slice(cursor, openIndex);
    const reading = input.slice(openIndex + 1, closeIndex).trim();

    if (!reading) {
      // Ngoặc rỗng kiểu `食[]べる`: giữ nguyên chữ gốc, bỏ cặp ngoặc rỗng
      appendPlainSegment(segments, prefix);
      cursor = closeIndex + 1;
      continue;
    }

    const { leading, base } = splitBaseBeforeReading(prefix);

    if (!base) {
      // Không có chữ đứng trước ngoặc (VD `[がく]`): fallback an toàn thành văn bản thuần
      appendPlainSegment(segments, input.slice(cursor, closeIndex + 1));
      cursor = closeIndex + 1;
      continue;
    }

    appendPlainSegment(segments, leading);
    segments.push({ text: base, reading });
    cursor = closeIndex + 1;
  }

  return segments;
}

/**
 * Loại bỏ phần `[đọc]` trong chuỗi Furigana để lấy văn bản tiếng Nhật thuần cho TTS.
 * VD: `私[わたし]は学[がく]生[せい]です。` → `私は学生です。`
 */
export function stripFurigana(input: string): string {
  if (!input) {
    return '';
  }

  return parseFurigana(input)
    .map((segment) => segment.text)
    .join('');
}
