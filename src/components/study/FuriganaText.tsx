import { useMemo } from 'react';
import { cn } from '../../utils/cn';
import { parseFurigana } from '../../utils/furigana';

export interface FuriganaTextProps {
  /** Chuỗi tiếng Nhật có hoặc không có ký hiệu Furigana dạng `Chữ[đọc]` */
  text: string;
  /** Bật/tắt hiển thị phần phiên âm <rt> mà không làm nhảy dòng */
  showFurigana: boolean;
  /** Thẻ bao ngoài mặc định là span */
  as?: 'span' | 'p' | 'div';
  className?: string;
  rtClassName?: string;
}

export function FuriganaText({
  text,
  showFurigana,
  as = 'span',
  className,
  rtClassName = 'font-normal',
}: FuriganaTextProps) {
  const segments = useMemo(() => parseFurigana(text), [text]);
  const Component = as;

  if (segments.length === 0) {
    return null;
  }

  return (
    <Component className={cn('font-jp leading-[1.95]', className)}>
      {segments.map((segment, index) => {
        if (!segment.reading) {
          return <span key={`${index}-${segment.text}`}>{segment.text}</span>;
        }

        return (
          <ruby key={`${index}-${segment.text}-${segment.reading}`}>
            {segment.text}
            <rt
              aria-hidden={!showFurigana}
              className={cn(
                'select-none tracking-normal transition-opacity duration-150',
                showFurigana ? 'opacity-100' : 'pointer-events-none opacity-0',
                rtClassName,
              )}
            >
              {segment.reading}
            </rt>
          </ruby>
        );
      })}
    </Component>
  );
}
