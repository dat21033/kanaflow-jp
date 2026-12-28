import { useCallback, useEffect, useRef, useState } from 'react';
import {
  cancelSpeech,
  getBestJapaneseVoice,
  isSpeechSupported,
  speakJapanese,
  subscribeVoicesChanged,
  type SpeechRate,
} from '../utils/speech';

export interface UseSpeechResult {
  /** Trình duyệt có hỗ trợ Web Speech API hay không */
  isSupported: boolean;
  /** Đã tìm thấy ít nhất một giọng tiếng Nhật (ja-JP / ja) */
  hasJapaneseVoice: boolean;
  /** Trình duyệt đã tải xong danh sách giọng đọc hay chưa */
  voicesReady: boolean;
  /** Tên giọng tiếng Nhật đang được ưu tiên chọn */
  selectedVoiceName: string | null;
  /** Đang phát âm thanh */
  isSpeaking: boolean;
  /** Khóa định danh nguồn đang đọc (VD: word-1, example-0.75) */
  activeKey: string | null;
  /** Thông báo nhẹ khi thiết bị không hỗ trợ hoặc thiếu giọng tiếng Nhật */
  notice: string | null;
  /** Phát âm chuỗi tiếng Nhật ở tốc độ 1.0x hoặc 0.75x */
  speak: (text: string, rate?: SpeechRate, key?: string) => void;
  /** Hủy ngay âm thanh đang phát */
  cancel: () => void;
}

export function useSpeech(): UseSpeechResult {
  const isSupported = isSpeechSupported();
  const [voice, setVoice] = useState<SpeechSynthesisVoice | null>(null);
  const [voicesReady, setVoicesReady] = useState<boolean>(!isSupported);
  const [isSpeaking, setIsSpeaking] = useState<boolean>(false);
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const [runtimeNotice, setRuntimeNotice] = useState<string | null>(null);

  const voiceRef = useRef<SpeechSynthesisVoice | null>(null);
  const requestIdRef = useRef<number>(0);

  useEffect(() => {
    if (!isSupported) {
      return;
    }

    const unsubscribe = subscribeVoicesChanged((voices) => {
      const best = getBestJapaneseVoice(voices);
      voiceRef.current = best;
      setVoice(best);
      if (voices.length > 0) {
        setVoicesReady(true);
      }
    });

    // Fallback: một số trình duyệt không bắn `voiceschanged` nếu không có giọng nào
    const readyTimer = window.setTimeout(() => {
      setVoicesReady(true);
    }, 1200);

    return () => {
      window.clearTimeout(readyTimer);
      unsubscribe();
      requestIdRef.current += 1;
      cancelSpeech();
    };
  }, [isSupported]);

  const cancel = useCallback(() => {
    requestIdRef.current += 1;
    cancelSpeech();
    setIsSpeaking(false);
    setActiveKey(null);
  }, []);

  const speak = useCallback(
    (text: string, rate: SpeechRate = 1.0, key = 'default') => {
      if (!isSupported) {
        setRuntimeNotice(
          'Trình duyệt hiện tại chưa hỗ trợ phát âm tự động (Web Speech API).',
        );
        return;
      }

      const cleaned = text.trim();
      if (!cleaned) {
        return;
      }

      const currentId = requestIdRef.current + 1;
      requestIdRef.current = currentId;

      setRuntimeNotice(null);
      setIsSpeaking(true);
      setActiveKey(key);

      const started = speakJapanese(cleaned, {
        rate,
        voice: voiceRef.current,
        onStart: () => {
          if (requestIdRef.current !== currentId) return;
          setIsSpeaking(true);
          setActiveKey(key);
        },
        onEnd: () => {
          if (requestIdRef.current !== currentId) return;
          setIsSpeaking(false);
          setActiveKey(null);
        },
        onError: (errorCode) => {
          if (requestIdRef.current !== currentId) return;
          setIsSpeaking(false);
          setActiveKey(null);

          // Bỏ qua lỗi bị ngắt do chủ động hủy hoặc trình duyệt chặn autoplay lần đầu
          if (
            errorCode === 'canceled' ||
            errorCode === 'interrupted' ||
            errorCode === 'not-allowed'
          ) {
            return;
          }

          setRuntimeNotice(
            'Không thể phát âm tiếng Nhật lúc này. Hãy kiểm tra gói giọng ja-JP trên thiết bị.',
          );
        },
      });

      if (!started && requestIdRef.current === currentId) {
        setIsSpeaking(false);
        setActiveKey(null);
      }
    },
    [isSupported],
  );

  const hasJapaneseVoice = voice !== null;

  let notice = runtimeNotice;
  if (!notice && !isSupported) {
    notice = 'Trình duyệt không hỗ trợ phát âm (Web Speech API).';
  } else if (!notice && voicesReady && !hasJapaneseVoice) {
    notice =
      'Chưa phát hiện giọng tiếng Nhật (ja-JP) trên thiết bị — trình duyệt sẽ thử dùng giọng mặc định.';
  }

  return {
    isSupported,
    hasJapaneseVoice,
    voicesReady,
    selectedVoiceName: voice?.name ?? null,
    isSpeaking,
    activeKey,
    notice,
    speak,
    cancel,
  };
}
