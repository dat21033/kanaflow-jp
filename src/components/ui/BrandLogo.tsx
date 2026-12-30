import { cn } from '../../utils/cn';

export interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showWordmark?: boolean;
  className?: string;
}

const markSizes = {
  sm: 'h-8 w-8',
  md: 'h-9 w-9',
  lg: 'h-12 w-12',
};

const wordmarkSizes = {
  sm: 'text-[15px]',
  md: 'text-[17px]',
  lg: 'text-2xl',
};

export function BrandLogo({
  size = 'sm',
  showWordmark = true,
  className,
}: BrandLogoProps) {
  return (
    <span className={cn('inline-flex items-center gap-2.5 select-none', className)}>
      <svg
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className={cn(markSizes[size], 'shrink-0')}
      >
        {/* Warm stationery / tea-leaf silhouette */}
        <path
          d="M5 11C5 7.68629 7.68629 5 11 5H29C32.3137 5 35 7.68629 35 11V24C35 30.0751 30.0751 35 24 35H10C7.23858 35 5 32.7614 5 30V11Z"
          className="fill-[var(--accent)]"
        />
        {/* Subtle folded corner detail */}
        <path
          d="M27 5H29C32.3137 5 35 7.68629 35 11V13L27 5Z"
          className="fill-white/15 dark:fill-black/15"
        />
        {/* Crisp Hiragana 'あ' */}
        <text
          x="20"
          y="26.2"
          textAnchor="middle"
          className="fill-[var(--accent-ink)] font-jp"
          fontSize="17.5"
          fontWeight="500"
        >
          あ
        </text>
      </svg>

      {showWordmark && (
        <span
          className={cn(
            'font-display font-semibold tracking-[-0.03em] text-[var(--ink-primary)]',
            wordmarkSizes[size],
          )}
        >
          Kana<span className="font-medium text-[var(--accent)]">Flow</span>
        </span>
      )}
    </span>
  );
}
