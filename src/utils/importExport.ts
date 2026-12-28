import Papa from 'papaparse';
import type { UpdateCardInput } from '../services/storage.interface';
import type { Card, Deck, ImportCardInput, ImportDeckPayload } from '../types';

export const CSV_COLUMNS = [
  'kanji',
  'kana',
  'furigana',
  'romaji',
  'hanViet',
  'meaning',
  'partOfSpeech',
  'exampleJp',
  'exampleVi',
  'note',
] as const;

export type ImportFormat = 'json' | 'csv';

export interface ParseImportResult {
  deckTitle: string;
  description: string;
  cards: ImportCardInput[];
  errors: string[];
  warnings: string[];
  detectedFormat: ImportFormat;
}

export interface DuplicateMatch {
  incomingIndex: number;
  incoming: ImportCardInput;
  existing: Card;
}

export interface DuplicateDetectionResult {
  newCards: ImportCardInput[];
  duplicates: DuplicateMatch[];
  skippedInternalDuplicates: number;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function getTrimmedString(value: unknown): string {
  if (typeof value === 'string') return value.trim();
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  return '';
}

function getFieldInsensitive(
  record: Record<string, unknown>,
  fieldName: string,
): string {
  if (fieldName in record) {
    return getTrimmedString(record[fieldName]);
  }
  const lowerTarget = fieldName.toLowerCase();
  for (const [key, value] of Object.entries(record)) {
    if (key.trim().toLowerCase() === lowerTarget) {
      return getTrimmedString(value);
    }
  }
  return '';
}

/**
 * Bóc tách nội dung bên trong khối markdown code fence (```json ... ``` hoặc ```csv ... ```)
 * nếu người dùng sao chép trực tiếp từ câu trả lời của Gemini.
 */
export function stripCodeFence(raw: string): string {
  const withoutBom = raw.replace(/^\uFEFF/, '').trim();
  if (!withoutBom) return '';

  const fencedMatch = withoutBom.match(
    /```(?:[a-zA-Z0-9_-]+)?\s*\r?\n([\s\S]*?)```/,
  );
  if (fencedMatch && fencedMatch[1] !== undefined) {
    return fencedMatch[1].trim();
  }

  // Trường hợp code fence 1 dòng hoặc thiếu xuống dòng ngay sau ```
  const inlineFencedMatch = withoutBom.match(
    /^```(?:json|csv|txt)?\s*([\s\S]*?)```$/i,
  );
  if (inlineFencedMatch && inlineFencedMatch[1] !== undefined) {
    return inlineFencedMatch[1].trim();
  }

  return withoutBom;
}

export const cleanPastedText = stripCodeFence;

function validateAndNormalizeCardRecord(
  record: Record<string, unknown>,
  rowLabel: string,
): { card: ImportCardInput | null; error: string | null } {
  const kanji = getFieldInsensitive(record, 'kanji');
  const kana = getFieldInsensitive(record, 'kana');
  const rawFurigana = getFieldInsensitive(record, 'furigana');
  const romaji = getFieldInsensitive(record, 'romaji');
  const hanViet = getFieldInsensitive(record, 'hanViet').toUpperCase();
  const meaning = getFieldInsensitive(record, 'meaning');
  const partOfSpeech = getFieldInsensitive(record, 'partOfSpeech');
  const exampleJp = getFieldInsensitive(record, 'exampleJp');
  const exampleVi = getFieldInsensitive(record, 'exampleVi');
  const note = getFieldInsensitive(record, 'note');

  if (!kana || !meaning) {
    return {
      card: null,
      error: `${rowLabel} thiếu trường bắt buộc (kana hoặc meaning).`,
    };
  }

  const furigana = rawFurigana || kanji || kana;

  return {
    card: {
      kanji,
      kana,
      furigana,
      romaji,
      hanViet,
      meaning,
      partOfSpeech,
      exampleJp,
      exampleVi,
      note,
    },
    error: null,
  };
}

function parseJsonImport(cleaned: string): ParseImportResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const cards: ImportCardInput[] = [];
  let deckTitle = '';
  let description = '';

  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    return {
      deckTitle: '',
      description: '',
      cards: [],
      errors: [
        'Dữ liệu JSON không hợp lệ (lỗi cú pháp). Hãy kiểm tra lại dấu ngoặc, dấu phẩy hoặc sao chép lại toàn bộ khối JSON từ Gemini.',
      ],
      warnings: [],
      detectedFormat: 'json',
    };
  }

  let rawCards: unknown[];
  if (Array.isArray(parsed)) {
    rawCards = parsed;
  } else if (isRecord(parsed)) {
    deckTitle = getTrimmedString(parsed.deckTitle);
    description = getTrimmedString(parsed.description);
    if (!Array.isArray(parsed.cards)) {
      return {
        deckTitle,
        description,
        cards: [],
        errors: [
          'JSON hợp lệ nhưng thiếu mảng "cards" chứa danh sách từ vựng.',
        ],
        warnings: [],
        detectedFormat: 'json',
      };
    }
    rawCards = parsed.cards;
  } else {
    return {
      deckTitle: '',
      description: '',
      cards: [],
      errors: [
        'JSON cần có dạng đối tượng { deckTitle, description, cards: [...] } hoặc mảng [ { ... } ].',
      ],
      warnings: [],
      detectedFormat: 'json',
    };
  }

  if (rawCards.length === 0) {
    return {
      deckTitle,
      description,
      cards: [],
      errors: ['Danh sách "cards" đang trống, không có từ vựng nào để nhập.'],
      warnings: [],
      detectedFormat: 'json',
    };
  }

  rawCards.forEach((item, index) => {
    const rowLabel = `Mục #${index + 1}`;
    if (!isRecord(item)) {
      errors.push(`${rowLabel} không đúng định dạng đối tượng từ vựng.`);
      return;
    }

    const { card, error } = validateAndNormalizeCardRecord(item, rowLabel);
    if (error) {
      errors.push(error);
      return;
    }
    if (card) {
      cards.push(card);
    }
  });

  return {
    deckTitle,
    description,
    cards,
    errors,
    warnings,
    detectedFormat: 'json',
  };
}

function parseCsvImport(cleaned: string): ParseImportResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const cards: ImportCardInput[] = [];

  const result = Papa.parse<Record<string, unknown>>(cleaned, {
    header: true,
    skipEmptyLines: 'greedy',
    transformHeader: (header) => header.replace(/^\uFEFF/, '').trim(),
  });

  const fields = (result.meta.fields ?? []).map((field) => field.toLowerCase());
  const hasKanaCol = fields.includes('kana');
  const hasMeaningCol = fields.includes('meaning');

  if (!hasKanaCol || !hasMeaningCol) {
    return {
      deckTitle: '',
      description: '',
      cards: [],
      errors: [
        'Tệp CSV cần có dòng tiêu đề chứa tối thiểu 2 cột bắt buộc "kana" và "meaning" (khuyến nghị đủ 10 cột chuẩn).',
      ],
      warnings: [],
      detectedFormat: 'csv',
    };
  }

  if (result.errors.length > 0) {
    for (const parseError of result.errors) {
      const lineNum =
        typeof parseError.row === 'number' ? parseError.row + 2 : null;
      warnings.push(
        lineNum
          ? `Cảnh báo CSV tại dòng ${lineNum}: ${parseError.message}`
          : `Cảnh báo CSV: ${parseError.message}`,
      );
    }
  }

  result.data.forEach((row, index) => {
    if (!isRecord(row)) return;
    const lineNumber = index + 2;
    const { card, error } = validateAndNormalizeCardRecord(
      row,
      `Dòng ${lineNumber}`,
    );
    if (error) {
      errors.push(error);
      return;
    }
    if (card) {
      cards.push(card);
    }
  });

  if (cards.length === 0 && errors.length === 0) {
    errors.push('Không tìm thấy dòng từ vựng hợp lệ nào trong dữ liệu CSV.');
  }

  return {
    deckTitle: '',
    description: '',
    cards,
    errors,
    warnings,
    detectedFormat: 'csv',
  };
}

/**
 * Phân tích văn bản dán vào hoặc nội dung file (.json / .csv) thành danh sách thẻ đã chuẩn hóa.
 */
export function parseImportData(
  raw: string,
  formatHint?: ImportFormat,
): ParseImportResult {
  const cleaned = cleanPastedText(raw);
  if (!cleaned) {
    return {
      deckTitle: '',
      description: '',
      cards: [],
      errors: ['Nội dung nhập đang trống. Vui lòng dán dữ liệu JSON/CSV hoặc tải lên tệp.'],
      warnings: [],
      detectedFormat: formatHint ?? 'json',
    };
  }

  if (formatHint === 'json') {
    return parseJsonImport(cleaned);
  }
  if (formatHint === 'csv') {
    return parseCsvImport(cleaned);
  }

  const trimmedStart = cleaned.trimStart();
  if (trimmedStart.startsWith('{') || trimmedStart.startsWith('[')) {
    return parseJsonImport(cleaned);
  }

  return parseCsvImport(cleaned);
}

export const parseImportText = parseImportData;

function getPrimaryKey(card: { kanji: string; kana: string }): string {
  return (card.kanji.trim() || card.kana.trim());
}

function getKanaKey(card: { kana: string }): string {
  return card.kana.trim();
}

/**
 * Phát hiện thẻ trùng lặp giữa danh sách thẻ sắp nhập và danh sách thẻ hiện có trong bộ từ.
 * So khớp theo khóa chuẩn hóa `(kanji || kana).trim()` kết hợp kiểm tra trùng `kana.trim()`.
 */
export function detectDuplicates(
  existingCards: Card[],
  incomingCards: ImportCardInput[],
): DuplicateDetectionResult {
  const existingByPrimary = new Map<string, Card>();
  const existingByKana = new Map<string, Card>();

  for (const card of existingCards) {
    const primaryKey = getPrimaryKey(card);
    const kanaKey = getKanaKey(card);
    if (primaryKey && !existingByPrimary.has(primaryKey)) {
      existingByPrimary.set(primaryKey, card);
    }
    if (kanaKey && !existingByKana.has(kanaKey)) {
      existingByKana.set(kanaKey, card);
    }
  }

  const newCards: ImportCardInput[] = [];
  const duplicates: DuplicateMatch[] = [];
  const seenIncomingPrimary = new Set<string>();
  const seenIncomingKana = new Set<string>();
  let skippedInternalDuplicates = 0;

  incomingCards.forEach((incoming, incomingIndex) => {
    const primaryKey = getPrimaryKey(incoming);
    const kanaKey = getKanaKey(incoming);

    const matchedExisting =
      (primaryKey ? existingByPrimary.get(primaryKey) : undefined) ??
      (kanaKey ? existingByKana.get(kanaKey) : undefined);

    if (matchedExisting) {
      duplicates.push({
        incomingIndex,
        incoming,
        existing: matchedExisting,
      });
      return;
    }

    if (
      (primaryKey && seenIncomingPrimary.has(primaryKey)) ||
      (kanaKey && seenIncomingKana.has(kanaKey))
    ) {
      skippedInternalDuplicates += 1;
      return;
    }

    if (primaryKey) seenIncomingPrimary.add(primaryKey);
    if (kanaKey) seenIncomingKana.add(kanaKey);
    newCards.push(incoming);
  });

  return {
    newCards,
    duplicates,
    skippedInternalDuplicates,
  };
}

/**
 * Quy tắc bất biến khi Ghi đè (Overwrite):
 * Chỉ cập nhật 10 trường nội dung từ vựng; tuyệt đối giữ nguyên id, createdAt và srs hiện có.
 */
export function buildOverwriteCardUpdate(
  incoming: ImportCardInput,
): UpdateCardInput {
  const kanji = incoming.kanji.trim();
  const kana = incoming.kana.trim();

  return {
    kanji,
    kana,
    furigana: incoming.furigana.trim() || kanji || kana,
    romaji: incoming.romaji.trim(),
    hanViet: incoming.hanViet.trim().toUpperCase(),
    meaning: incoming.meaning.trim(),
    partOfSpeech: incoming.partOfSpeech.trim(),
    exampleJp: incoming.exampleJp.trim(),
    exampleVi: incoming.exampleVi.trim(),
    note: incoming.note.trim(),
  };
}

function toImportCardInput(card: Card): ImportCardInput {
  return {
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
  };
}

/**
 * Xuất bộ từ sang chuỗi JSON đẹp.
 * Nếu includeSrs === false, xuất đúng định dạng ImportDeckPayload sạch để dễ chia sẻ/nhập lại.
 */
export function exportDeckToJson(
  deck: Deck,
  cards: Card[],
  includeSrs: boolean,
): string {
  if (!includeSrs) {
    const cleanPayload: ImportDeckPayload = {
      deckTitle: deck.title,
      description: deck.description,
      cards: cards.map(toImportCardInput),
    };
    return JSON.stringify(cleanPayload, null, 2);
  }

  const fullPayload = {
    deckTitle: deck.title,
    description: deck.description,
    exportedAt: Date.now(),
    includeSrs: true,
    cards,
  };
  return JSON.stringify(fullPayload, null, 2);
}

/**
 * Xuất danh sách thẻ sang CSV với đúng 10 cột chuẩn và UTF-8 BOM (\uFEFF) đầu chuỗi
 * để mở trên Microsoft Excel không bị lỗi font tiếng Việt & tiếng Nhật.
 */
export function exportDeckToCsv(cards: Card[]): string {
  const rows = cards.map((card) => [
    card.kanji,
    card.kana,
    card.furigana,
    card.romaji,
    card.hanViet,
    card.meaning,
    card.partOfSpeech,
    card.exampleJp,
    card.exampleVi,
    card.note,
  ]);

  const csvBody = Papa.unparse({
    fields: [...CSV_COLUMNS],
    data: rows,
  });

  return `\uFEFF${csvBody}`;
}

export function sanitizeFilename(name: string): string {
  const normalized = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .replace(/[^a-zA-Z0-9-_]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .toLowerCase();

  return normalized || 'kanaflow-deck';
}

export function downloadTextFile(
  content: string,
  filename: string,
  mimeType: string,
): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}
