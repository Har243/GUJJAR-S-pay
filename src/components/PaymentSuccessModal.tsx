import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, Coins, Copy, Gift, Share2, Sparkles, X } from 'lucide-react';
import { formatINR, THEMES } from '../lib/themes';
import type { ThemeId, Transaction } from '../types/app';
import { Emblem3D } from './three/Emblem3D';

interface PaymentSuccessModalProps {
  tx: Transaction | null;
  themeId: ThemeId;
  motion3d: boolean;
  hasReward?: boolean;
  onClose: () => void;
}

export function PaymentSuccessModal({
  tx,
  themeId,
  motion3d,
  hasReward = false,
  onClose,
}: PaymentSuccessModalProps) {
  const [copied, setCopied] = useState(false);
  const [spinTick, setSpinTick] = useState(0);
  const t = THEMES[themeId] || THEMES['obsidian-gold'];

  useEffect(() => {
    if (tx) setSpinTick((v) => v + 1);
  }, [tx]);

  const copyUtr = () => {
    if (!tx) return;
    navigator.clipboard?.writeText(tx.utr).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const shareReceipt = async () => {
    if (!tx) return;
    const text = `[SANDBOX TEST] GUJJAR'S PAY Receipt\nPaid: ${formatINR(tx.amountPaise)}\nTo: ${tx.counterparty} (${tx.counterpartyUpi || ''})\nRef: ${tx.utr}\n(Demo transaction — no real money transferred)`;
    if (navigator.share) {
      await navigator.share({ title: "GUJJAR'S PAY Sandbox Receipt", text }).catch(() => {});
    } else {
      navigator.clipboard?.writeText(text).catch(() => {});
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    }
  };

  return (
    <AnimatePresence>
      {tx && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-md p-4"
        >
          <motion.div
            initial={{ y: 60, scale: 0.94, opacity: 0 }}
            animate={{ y: 0, scale: 1, opacity: 1 }}
            exit={{ y: 40, scale: 0.95, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 280, damping: 26 }}
            className="relative w-full max-w-[390px] rounded-[28px] overflow-hidden border border-white/10 bg-[#0B0E14] shadow-2xl"
          >
            {/* Top celebration hero */}
            <div
              className="relative pt-6 pb-5 px-5 flex flex-col items-center text-center overflow-hidden"
              style={{
                background: `radial-gradient(circle at 50% 35%, ${t.primary}2F, transparent 72%)`,
              }}
            >
              <button
                onClick={onClose}
                className="absolute top-4 right-4 p-2 rounded-full bg-white/5 hover:bg-white/10 text-white/70"
                aria-label="Close receipt"
              >
                <X size={16} />
              </button>

              {/* Watermark stamp */}
              <span className="px-2.5 py-0.5 rounded-full text-[9px] font-bold tracking-[0.22em] uppercase border border-amber-400/35 bg-amber-500/10 text-amber-300 mb-2">
                Sandbox Test Receipt
              </span>

              {/* Expanding pulse rings + 3D emblem burst */}
              <div className="relative flex items-center justify-center my-1">
                <div
                  className="animate-pulse-ring absolute w-24 h-24 rounded-full border-2"
                  style={{ borderColor: t.primary }}
                />
                <Emblem3D themeId={themeId} size={118} spinBoost={spinTick} interactive={false} rings={false} enabled={motion3d} />
                <div className="absolute bottom-1 right-2 w-8 h-8 rounded-full bg-emerald-500 text-slate-950 flex items-center justify-center shadow-lg border-2 border-[#0B0E14]">
                  <Check size={17} strokeWidth={3} />
                </div>
              </div>

              <p className="text-xs uppercase tracking-[0.18em] text-emerald-400 font-semibold mt-1">
                {tx.direction === 'credit' ? 'Received Successfully' : 'Sandbox Payment Done'}
              </p>
              <p className="font-display font-bold text-4xl tracking-tight text-white tabular-nums mt-1">
                {formatINR(tx.amountPaise)}
              </p>
              <p className="text-sm text-slate-300 mt-1 font-medium">{tx.counterparty}</p>
              {tx.counterpartyUpi && (
                <p className="text-[11px] font-mono-num text-slate-500 mt-0.5">{tx.counterpartyUpi}</p>
              )}
            </div>

            {/* Rewards chips */}
            {(tx.cashbackPaise > 0 || tx.coinsEarned > 0 || hasReward) && (
              <div className="px-5 flex flex-wrap items-center justify-center gap-2 pb-3">
                {tx.cashbackPaise > 0 && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/25">
                    <Sparkles size={13} /> +{formatINR(tx.cashbackPaise, false)} Cashback
                  </span>
                )}
                {tx.coinsEarned > 0 && (
                  <span
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border"
                    style={{
                      background: `${t.primary}1F`,
                      color: t.light,
                      borderColor: `${t.primary}40`,
                    }}
                  >
                    <Coins size={13} /> +{tx.coinsEarned} G-Coins
                  </span>
                )}
                {hasReward && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-violet-500/15 text-violet-300 border border-violet-500/30">
                    <Gift size={13} /> 1 New Scratch Card!
                  </span>
                )}
              </div>
            )}

            {/* Receipt details */}
            <div className="mx-5 mb-4 p-3.5 rounded-2xl bg-white/[0.03] border border-white/8 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-400">Reference ID</span>
                <button onClick={copyUtr} className="inline-flex items-center gap-1.5 font-mono-num text-slate-200 hover:text-white">
                  {tx.utr} {copied ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}
                </button>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Paid via</span>
                <span className="text-slate-200 font-medium">{tx.source} (Demo)</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Time</span>
                <span className="text-slate-200">
                  {new Date(tx.createdAt).toLocaleString('en-IN', {
                    day: 'numeric',
                    month: 'short',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              </div>
              {tx.meta?.voucherCode && (
                <div className="pt-2 mt-2 border-t border-white/10">
                  <p className="text-[10px] uppercase tracking-wider text-slate-400 mb-1">Generated Voucher Code (Demo)</p>
                  <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-black/40 border border-amber-400/25">
                    <span className="font-mono-num text-amber-300 font-bold tracking-wider">{tx.meta.voucherCode}</span>
                    <button
                      onClick={() => {
                        navigator.clipboard?.writeText(tx.meta?.voucherCode || '').catch(() => {});
                        setCopied(true);
                        setTimeout(() => setCopied(false), 1400);
                      }}
                      className="text-amber-300"
                    >
                      <Copy size={13} />
                    </button>
                  </div>
                </div>
              )}
              {tx.note && (
                <div className="flex justify-between gap-4">
                  <span className="text-slate-400 shrink-0">Note</span>
                  <span className="text-slate-300 text-right truncate">{tx.note}</span>
                </div>
              )}
            </div>

            <div className="px-5 pb-5 flex gap-2.5">
              <button
                onClick={shareReceipt}
                className="flex-1 py-3 rounded-2xl border border-white/12 bg-white/5 hover:bg-white/10 text-sm font-semibold text-white inline-flex items-center justify-center gap-2 transition"
              >
                <Share2 size={15} /> Share
              </button>
              <button
                onClick={onClose}
                className="flex-1 py-3 rounded-2xl text-sm font-bold transition shadow-lg"
                style={{ background: t.primary, color: t.onPrimary }}
              >
                Done
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
