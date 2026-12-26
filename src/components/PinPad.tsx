import { motion } from 'framer-motion';
import { Delete, Loader2 } from 'lucide-react';
import { playTapHaptic } from '../lib/sounds';
import { THEMES } from '../lib/themes';
import type { ThemeId } from '../types/app';

interface PinPadProps {
  value: string;
  length?: number;
  onChange: (next: string) => void;
  onComplete?: (pin: string) => void;
  loading?: boolean;
  error?: string | null;
  themeId: ThemeId;
}

export function PinPad({
  value,
  length = 4,
  onChange,
  onComplete,
  loading = false,
  error = null,
  themeId,
}: PinPadProps) {
  const t = THEMES[themeId] || THEMES['obsidian-gold'];

  const press = (digit: string) => {
    if (loading || value.length >= length) return;
    playTapHaptic();
    const next = value + digit;
    onChange(next);
    if (next.length === length) {
      onComplete?.(next);
    }
  };

  const back = () => {
    if (loading || value.length === 0) return;
    playTapHaptic();
    onChange(value.slice(0, -1));
  };

  return (
    <div className="space-y-4">
      <motion.div
        key={error || 'ok'}
        animate={error ? { x: [0, -8, 8, -6, 6, 0] } : { x: 0 }}
        transition={{ duration: 0.32 }}
        className="flex items-center justify-center gap-4 py-2"
      >
        {Array.from({ length }).map((_, idx) => {
          const filled = idx < value.length;
          return (
            <div
              key={idx}
              className="w-4 h-4 rounded-full border-2 transition-all duration-150"
              style={{
                borderColor: filled ? t.primary : 'rgba(255,255,255,0.22)',
                background: filled ? t.primary : 'transparent',
                boxShadow: filled ? `0 0 12px ${t.glow}` : 'none',
                transform: filled ? 'scale(1.12)' : 'scale(1)',
              }}
            />
          );
        })}
      </motion.div>

      {error && <p className="text-center text-xs font-medium text-rose-400">{error}</p>}
      {loading && (
        <div className="flex items-center justify-center gap-2 text-xs text-slate-300">
          <Loader2 size={14} className="animate-spin" style={{ color: t.primary }} />
          Verifying with backend DB...
        </div>
      )}

      <div className="grid grid-cols-3 gap-2.5 max-w-[280px] mx-auto">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
          <button
            key={d}
            type="button"
            disabled={loading}
            onClick={() => press(d)}
            className="h-14 rounded-2xl bg-white/[0.05] hover:bg-white/[0.11] active:scale-95 border border-white/8 font-display font-bold text-xl text-white transition"
          >
            {d}
          </button>
        ))}
        <div />
        <button
          type="button"
          disabled={loading}
          onClick={() => press('0')}
          className="h-14 rounded-2xl bg-white/[0.05] hover:bg-white/[0.11] active:scale-95 border border-white/8 font-display font-bold text-xl text-white transition"
        >
          0
        </button>
        <button
          type="button"
          disabled={loading}
          onClick={back}
          aria-label="Backspace"
          className="h-14 rounded-2xl bg-white/[0.03] hover:bg-white/[0.09] active:scale-95 border border-white/6 flex items-center justify-center text-slate-300 transition"
        >
          <Delete size={20} />
        </button>
      </div>
    </div>
  );
}
