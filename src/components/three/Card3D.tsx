import { useState } from 'react';
import { motion } from 'framer-motion';
import { Check, Copy, Eye, EyeOff, Lock, Wifi } from 'lucide-react';
import { THEMES } from '../../lib/themes';
import type { ThemeId, VirtualCard } from '../../types/app';
import { EmblemMark } from '../EmblemMark';

interface Card3DProps {
  card: VirtualCard;
  themeId?: ThemeId;
  compact?: boolean;
  flipped?: boolean;
  onFlipChange?: (flipped: boolean) => void;
  onCopy?: (label: string, val: string) => void;
}

export function Card3D({
  card,
  themeId,
  compact = false,
  flipped: controlledFlip,
  onFlipChange,
  onCopy,
}: Card3DProps) {
  const [innerFlip, setInnerFlip] = useState(false);
  const [revealDetails, setRevealDetails] = useState(false);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 35 });
  const [copiedField, setCopiedField] = useState<string | null>(null);

  const flipped = controlledFlip ?? innerFlip;
  const setFlipped = (next: boolean) => {
    setInnerFlip(next);
    onFlipChange?.(next);
  };

  const styleId = themeId || card.cardStyle || 'obsidian-gold';
  const t = THEMES[styleId] || THEMES['obsidian-gold'];

  const handleMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    setTilt({
      rx: (0.5 - py) * 18,
      ry: (px - 0.5) * 20,
      gx: px * 100,
      gy: py * 100,
    });
  };
  const resetTilt = () => setTilt({ rx: 0, ry: 0, gx: 50, gy: 35 });

  const copyVal = (e: React.MouseEvent, label: string, val: string) => {
    e.stopPropagation();
    navigator.clipboard?.writeText(val).catch(() => {});
    setCopiedField(label);
    onCopy?.(label, val);
    setTimeout(() => setCopiedField(null), 1600);
  };

  const heightClass = compact ? 'h-[168px]' : 'h-[214px]';

  return (
    <div
      className="w-full select-none"
      style={{ perspective: 1200 }}
      onPointerMove={handleMove}
      onPointerLeave={resetTilt}
    >
      <motion.div
        animate={{
          rotateX: tilt.rx,
          rotateY: (flipped ? 180 : 0) + tilt.ry,
        }}
        transition={{ type: 'spring', stiffness: 220, damping: 24, mass: 0.7 }}
        onClick={() => !compact && setFlipped(!flipped)}
        className={`relative w-full ${heightClass} preserve-3d ${!compact ? 'cursor-pointer' : ''}`}
      >
        {/* ── FRONT (Numberless) ── */}
        <div
          className="absolute inset-0 rounded-[24px] overflow-hidden backface-hidden border"
          style={{
            background: t.cardGrad,
            borderColor: card.frozen ? 'rgba(148,163,184,0.35)' : `${t.primary}55`,
            boxShadow: card.frozen
              ? '0 20px 50px rgba(0,0,0,0.65)'
              : `0 22px 48px -12px ${t.glow}, 0 0 0 1px rgba(255,255,255,0.06) inset`,
          }}
        >
          {/* Metallic geometric mesh pattern */}
          <svg
            className="absolute inset-0 w-full h-full opacity-[0.14] pointer-events-none"
            viewBox="0 0 360 214"
            fill="none"
          >
            <circle cx="295" cy="36" r="110" stroke={t.light} strokeWidth="0.7" />
            <circle cx="295" cy="36" r="78" stroke={t.primary} strokeWidth="0.6" />
            <path d="M-20 185 Q 110 85 240 165 T 400 120" stroke={t.light} strokeWidth="0.7" />
            <path d="M-20 205 Q 120 105 260 185 T 410 140" stroke={t.primary} strokeWidth="0.5" />
          </svg>

          {/* Interactive holographic foil glare */}
          <div
            className="absolute inset-0 pointer-events-none transition-opacity duration-300"
            style={{
              background: `radial-gradient(240px circle at ${tilt.gx}% ${tilt.gy}%, ${t.light}2B, transparent 62%)`,
            }}
          />

          {/* Shimmer sweep */}
          {!card.frozen && (
            <div className="absolute inset-0 overflow-hidden pointer-events-none">
              <div
                className="animate-shimmer absolute inset-y-0 w-24 opacity-[0.14]"
                style={{
                  background: `linear-gradient(90deg, transparent, ${t.light}, transparent)`,
                }}
              />
            </div>
          )}

          <div className="relative z-10 h-full p-5 flex flex-col justify-between">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-2.5">
                <EmblemMark themeId={styleId} size={compact ? 26 : 32} glow />
                <div>
                  <p className="font-display font-bold tracking-[0.14em] text-white leading-none" style={{ fontSize: compact ? 12 : 14 }}>
                    GUJJAR&apos;S PAY
                  </p>
                  <p className="text-[9px] uppercase tracking-[0.22em] mt-1 font-medium" style={{ color: t.light }}>
                    GujjarX · Sandbox
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5 text-white/70">
                <Wifi size={16} className="rotate-90" />
              </div>
            </div>

            {/* Embossed chip + centered watermark */}
            <div className="flex items-center justify-between">
              <div
                className="w-10 h-7 rounded-md border flex items-center justify-center relative overflow-hidden"
                style={{
                  background: `linear-gradient(135deg, ${t.light}90, ${t.primary}66 55%, ${t.dark}90)`,
                  borderColor: `${t.light}80`,
                }}
              >
                <div className="absolute inset-y-0 left-1/3 w-px bg-black/30" />
                <div className="absolute inset-y-0 right-1/3 w-px bg-black/30" />
                <div className="absolute inset-x-0 top-1/2 h-px bg-black/30" />
              </div>
              <span className="font-mono-num text-[11px] tracking-[0.22em] text-white/60">
                NUMBERLESS ••{card.last4}
              </span>
            </div>

            <div className="flex items-end justify-between">
              <div>
                <p className="text-[9px] uppercase tracking-[0.2em] text-white/45">Cardholder</p>
                <p className="font-display font-semibold tracking-wider text-white text-sm mt-0.5 truncate max-w-[180px]">
                  {card.holderName}
                </p>
              </div>
              <div className="text-right">
                <span className="font-display font-bold italic text-sm tracking-tight" style={{ color: t.light }}>
                  RuPay<span className="text-[9px] not-italic ml-1 text-white/45">DEMO</span>
                </span>
              </div>
            </div>
          </div>

          {card.frozen && (
            <div className="absolute inset-0 z-20 bg-slate-950/65 backdrop-blur-[5px] flex flex-col items-center justify-center gap-2 border border-sky-300/30 rounded-[24px]">
              <div className="w-11 h-11 rounded-full bg-sky-400/20 border border-sky-300/40 flex items-center justify-center text-sky-200">
                <Lock size={20} />
              </div>
              <p className="font-display font-bold tracking-[0.18em] text-xs text-sky-100 uppercase">
                Card Frozen
              </p>
              <p className="text-[11px] text-sky-200/70">Tap Unfreeze below to resume</p>
            </div>
          )}
        </div>

        {/* ── BACK (Details) ── */}
        <div
          className="absolute inset-0 rounded-[24px] overflow-hidden backface-hidden border"
          style={{
            transform: 'rotateY(180deg)',
            background: t.cardBackGrad,
            borderColor: `${t.primary}55`,
            boxShadow: `0 22px 48px -12px ${t.glow}`,
          }}
        >
          <div className="w-full h-9 bg-black/75 mt-5 border-y border-white/10" />
          <div className="p-5 pt-4 flex flex-col justify-between h-[calc(100%-56px)]">
            <div className="flex items-center justify-between gap-2">
              <div className="flex-1">
                <p className="text-[9px] uppercase tracking-[0.2em] text-white/45">Virtual Number (Demo)</p>
                <p className="font-mono-num text-[15px] font-semibold tracking-wider text-white mt-0.5">
                  {revealDetails ? card.fullNumber : `•••• •••• •••• ${card.last4}`}
                </p>
              </div>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setRevealDetails((v) => !v);
                }}
                className="p-2 rounded-xl bg-white/10 hover:bg-white/15 text-white/90"
                aria-label={revealDetails ? 'Hide card details' : 'Reveal card details'}
              >
                {revealDetails ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
              <button
                type="button"
                onClick={(e) => copyVal(e, 'Card Number', card.fullNumber.replace(/\s+/g, ''))}
                className="p-2 rounded-xl bg-white/10 hover:bg-white/15 text-white/90"
                aria-label="Copy card number"
              >
                {copiedField === 'Card Number' ? <Check size={15} className="text-emerald-400" /> : <Copy size={15} />}
              </button>
            </div>

            <div className="flex items-end justify-between mt-2">
              <div className="flex gap-6">
                <div>
                  <p className="text-[9px] uppercase tracking-[0.2em] text-white/45">Valid Thru</p>
                  <p className="font-mono-num text-sm font-semibold text-white mt-0.5">
                    {revealDetails ? card.expiry : '••/••'}
                  </p>
                </div>
                <div>
                  <p className="text-[9px] uppercase tracking-[0.2em] text-white/45">CVV</p>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <p className="font-mono-num text-sm font-semibold text-white">
                      {revealDetails ? card.cvv : '•••'}
                    </p>
                    <button
                      type="button"
                      onClick={(e) => copyVal(e, 'CVV', card.cvv)}
                      className="text-white/55 hover:text-white"
                      aria-label="Copy CVV"
                    >
                      {copiedField === 'CVV' ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}
                    </button>
                  </div>
                </div>
              </div>
              <div className="text-right">
                <p className="text-[9px] uppercase tracking-[0.16em] px-2 py-0.5 rounded-full border border-white/15 text-white/60">
                  Sandbox Test Card
                </p>
              </div>
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
