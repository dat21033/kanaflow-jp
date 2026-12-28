export type SpeechRate = 1.0 | 0.75;

export interface SpeakOptions {
  rate?: SpeechRate;
  voice?: SpeechSynthesisVoice | null;
  onStart?: () => void;
  onEnd?: () => void;
  onError?: (errorCode: string) => void;
}

/**
 * Kiểm tra môi trường trình duyệt có hỗ trợ Web Speech API hay không.
 */
export function isSpeechSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof SpeechSynthesisUtterance !== 'undefined'
  );
}

/**
 * Chấm điểm ưu tiên giọng tiếng Nhật tốt nhất trên thiết bị:
 * Google 日本語 → Microsoft Nanami / Haruka → Kyoko / O-Ren / Hattori → giọng ja-* khác.
 */
export function scoreJapaneseVoice(voice: SpeechSynthesisVoice): number {
  const lang = voice.lang.toLowerCase();
  if (!lang.startsWith('ja')) {
    return -1;
  }

  const name = voice.name.toLowerCase();
  const exactJpBonus = lang === 'ja-jp' || lang === 'ja_jp' ? 5 : 0;

  if (name.includes('google') && (name.includes('日本') || name.includes('japan'))) {
    return 100 + exactJpBonus;
  }
  if (name.includes('google')) {
    return 95 + exactJpBonus;
  }
  if (name.includes('nanami')) {
    return 90 + exactJpBonus;
  }
  if (name.includes('haruka')) {
    return 85 + exactJpBonus;
  }
  if (name.includes('microsoft')) {
    return 80 + exactJpBonus;
  }
  if (name.includes('kyoko')) {
    return 75 + exactJpBonus;
  }
  if (name.includes('o-ren') || name.includes('oren')) {
    return 72 + exactJpBonus;
  }
  if (name.includes('hattori')) {
    return 70 + exactJpBonus;
  }

  return 50 + exactJpBonus;
}

/**
 * Lấy danh sách toàn bộ giọng đọc hiện có trên trình duyệt.
 */
export function getAvailableVoices(): SpeechSynthesisVoice[] {
  if (!isSpeechSupported()) {
    return [];
  }
  try {
    return window.speechSynthesis.getVoices();
  } catch {
    return [];
  }
}

/**
 * Chọn ra giọng đọc tiếng Nhật chất lượng cao nhất hiện có.
 */
export function getBestJapaneseVoice(
  voices: SpeechSynthesisVoice[] = getAvailableVoices(),
): SpeechSynthesisVoice | null {
  let bestVoice: SpeechSynthesisVoice | null = null;
  let bestScore = -1;

  for (const voice of voices) {
    const score = scoreJapaneseVoice(voice);
    if (score > bestScore) {
      bestScore = score;
      bestVoice = voice;
    }
  }

  return bestVoice;
}

/**
 * Đăng ký lắng nghe sự kiện `voiceschanged` kết hợp trả kết quả tức thì từ `getVoices()`.
 */
export function subscribeVoicesChanged(
  listener: (voices: SpeechSynthesisVoice[]) => void,
): () => void {
  if (!isSpeechSupported()) {
    listener([]);
    return () => undefined;
  }

  const notify = () => {
    listener(getAvailableVoices());
  };

  notify();

  const synthesis = window.speechSynthesis;
  synthesis.addEventListener('voiceschanged', notify);

  return () => {
    synthesis.removeEventListener('voiceschanged', notify);
  };
}

/**
 * Hủy ngay mọi âm thanh đang đọc hoặc đang chờ trong hàng đợi.
 */
export function cancelSpeech(): void {
  if (!isSpeechSupported()) {
    return;
  }
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Bỏ qua lỗi từ trình duyệt không cho phép hủy
  }
}

/**
 * Phát âm một chuỗi tiếng Nhật bằng Web Speech API.
 * Luôn hủy âm thanh đang đọc trước khi phát chuỗi mới.
 */
export function speakJapanese(text: string, options: SpeakOptions = {}): boolean {
  if (!isSpeechSupported()) {
    options.onError?.('unsupported');
    return false;
  }

  const trimmed = text.trim();
  if (!trimmed) {
    return false;
  }

  cancelSpeech();

  try {
    const utterance = new SpeechSynthesisUtterance(trimmed);
    const voice = options.voice ?? getBestJapaneseVoice();

    utterance.lang = voice?.lang || 'ja-JP';
    utterance.rate = options.rate ?? 1.0;
    utterance.pitch = 1.0;

    if (voice) {
      utterance.voice = voice;
    }

    utterance.onstart = () => {
      options.onStart?.();
    };
    utterance.onend = () => {
      options.onEnd?.();
    };
    utterance.onerror = (event) => {
      options.onError?.(event.error || 'unknown');
    };

    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    options.onError?.('speak-failed');
    return false;
  }
}
