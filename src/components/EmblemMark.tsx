import { useId } from 'react';
import { EMBLEM_PATH_D, EMBLEM_VIEWBOX } from '../assets/emblemPath';
import { THEMES } from '../lib/themes';
import type { ThemeId } from '../types/app';

interface EmblemMarkProps {
  themeId?: ThemeId;
  size?: number;
  className?: string;
  glow?: boolean;
  monochrome?: string;
}

export function EmblemMark({
  themeId = 'obsidian-gold',
  size = 32,
  className = '',
  glow = false,
  monochrome,
}: EmblemMarkProps) {
  const gradId = useId().replace(/:/g, '');
  const t = THEMES[themeId] || THEMES['obsidian-gold'];

  return (
    <svg
      width={size}
      height={size}
      viewBox={EMBLEM_VIEWBOX}
      fill="none"
      aria-label="GUJJAR'S PAY Emblem"
      className={className}
      style={
        glow
          ? { filter: `drop-shadow(0 0 ${Math.max(4, Math.round(size * 0.18))}px ${t.glow})` }
          : undefined
      }
    >
      {!monochrome && (
        <defs>
          <linearGradient id={gradId} x1="15%" y1="0%" x2="85%" y2="100%">
            <stop offset="0%" stopColor={t.light} />
            <stop offset="48%" stopColor={t.primary} />
            <stop offset="100%" stopColor={t.dark} />
          </linearGradient>
        </defs>
      )}
      <path d={EMBLEM_PATH_D} fill={monochrome || `url(#${gradId})`} />
    </svg>
  );
}
