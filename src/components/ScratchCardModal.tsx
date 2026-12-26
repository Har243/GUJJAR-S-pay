import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Coins, Sparkles, X } from 'lucide-react';
import { formatINR, THEMES } from '../lib/themes';
import type { ScratchReward, ThemeId } from '../types/app';
import { EmblemMark } from './EmblemMark';

interface ScratchCardModalProps {
  reward: ScratchReward | null;
  themeId: ThemeId;
  onClaim: (id: string) => Promise<void>;
  onClose: () => void;
}

export function ScratchCardModal({ reward, themeId, onClaim, onClose }: ScratchCardModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const [revealed, setRevealed] = useState(false);
  const [claiming, setClaiming] = useState(false);
  const t = THEMES[themeId] || THEMES['obsidian-gold'];

  useEffect(() => {
    if (!reward) return;
    setRevealed(reward.claimed);
    const canvas = canvasRef.current;
    if (!canvas || reward.claimed) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = 270;
    const h = 270;
    canvas.width = w;
    canvas.height = h;
    ctx.globalCompositeOperation = 'source-over';
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, t.light);
    grad.addColorStop(0.5, t.primary);
    grad.addColorStop(1, t.dark);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Subtle geometric scratch foil pattern
    ctx.strokeStyle = 'rgba(0,0,0,0.14)';
    ctx.lineWidth = 2;
    for (let i = -h; i < w + h; i += 22) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + h, h);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(0,0,0,0.72)';
    ctx.font = '700 13px "Space Grotesk", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SCRATCH TO REVEAL', w / 2, h / 2 + 54);
    ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = 'rgba(0,0,0,0.52)';
    ctx.fillText("GUJJAR'S PAY DROP", w / 2, h / 2 - 42);
  }, [reward, t]);

  const scratchAt = (clientX: number, clientY: number) => {
    if (revealed || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * canvas.width;
    const y = ((clientY - rect.top) / rect.height) * canvas.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.arc(x, y, 26, 0, Math.PI * 2);
    ctx.fill();

    // Sample cleared percentage
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    let cleared = 0;
    const total = canvas.width * canvas.height;
    for (let i = 3; i < data.length; i += 16) {
      if (data[i] < 40) cleared++;
    }
    if (cleared / (total / 4) > 0.36) {
      setRevealed(true);
    }
  };

  const handleClaim = async () => {
    if (!reward || claiming) return;
    setClaiming(true);
    try {
      await onClaim(reward.id);
      onClose();
    } finally {
      setClaiming(false);
    }
  };

  return (
    <AnimatePresence>
      {reward && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-5"
          onClick={onClose}
        >
          <motion.div
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.92, opacity: 0 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[330px] rounded-[28px] bg-[#0B0E14] border border-white/10 p-5 text-center relative shadow-2xl"
          >
            <button
              onClick={onClose}
              className="absolute top-4 right-4 p-2 rounded-full bg-white/5 text-slate-300 hover:bg-white/10"
              aria-label="Close reward"
            >
              <X size={16} />
            </button>
            <p className="text-[11px] font-bold uppercase tracking-[0.2em]" style={{ color: t.light }}>
              {reward.title}
            </p>
            <div className="relative mx-auto mt-4 w-[270px] h-[270px] rounded-3xl overflow-hidden border border-white/12 bg-gradient-to-br from-[#141923] to-[#080A0E] flex flex-col items-center justify-center">
              <EmblemMark themeId={themeId} size={62} glow />
              <div className="mt-3 flex items-center gap-1.5 text-emerald-400 text-xs font-semibold">
                {reward.rewardType === 'cashback' ? <Sparkles size={14} /> : <Coins size={14} />}
                {reward.rewardType === 'cashback' ? 'Instant Sandbox Cashback' : 'G-Coins Reward'}
              </div>
              <p className="font-display font-bold text-4xl text-white mt-1 tabular-nums">
                {reward.rewardType === 'cashback' ? formatINR(reward.valueInt, false) : `${reward.valueInt}`}
              </p>
              <p className="text-[11px] text-slate-400 mt-1">
                {reward.rewardType === 'cashback' ? 'Credits straight to GP Wallet' : 'Redeem in GujjarX Studio'}
              </p>

              {!revealed && (
                <canvas
                  ref={canvasRef}
                  onPointerDown={(e) => {
                    drawingRef.current = true;
                    e.currentTarget.setPointerCapture(e.pointerId);
                    scratchAt(e.clientX, e.clientY);
                  }}
                  onPointerMove={(e) => drawingRef.current && scratchAt(e.clientX, e.clientY)}
                  onPointerUp={() => (drawingRef.current = false)}
                  className="absolute inset-0 w-full h-full touch-none cursor-crosshair"
                />
              )}
            </div>

            {revealed ? (
              <button
                onClick={handleClaim}
                disabled={claiming || reward.claimed}
                className="w-full mt-5 py-3.5 rounded-2xl font-display font-bold text-sm transition"
                style={{ background: t.primary, color: t.onPrimary }}
              >
                {reward.claimed ? 'Already Claimed' : claiming ? 'Crediting...' : 'Claim to Wallet'}
              </button>
            ) : (
              <button
                onClick={() => setRevealed(true)}
                className="mt-4 text-xs text-slate-400 hover:text-white underline underline-offset-4"
              >
                Tap to reveal instantly
              </button>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
