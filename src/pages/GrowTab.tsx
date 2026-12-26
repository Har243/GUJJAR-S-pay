import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowDownLeft,
  ArrowUpRight,
  PieChart,
  Plus,
  Sparkles,
  Target,
  TrendingUp,
  X,
} from 'lucide-react';
import { formatCompactINR, formatINR, THEMES } from '../lib/themes';
import type { AppBootstrap, KeeperGoal } from '../types/app';

interface GrowTabProps {
  data: AppBootstrap;
  initialSub?: string;
  onCreateGoal: (body: { title: string; category: string; targetPaise: number; color: string }) => Promise<void>;
  onFundGoal: (id: string, amountPaise: number) => Promise<void>;
  onWithdrawGoal: (id: string, amountPaise: number) => Promise<void>;
  onBuyGold: (amountPaise: number) => Promise<void>;
  onSellGold: (mg: number) => Promise<void>;
}

const CAT_COLORS: Record<string, string> = {
  food: '#FB923C',
  gaming: '#A855F7',
  recharge: '#38BDF8',
  bill: '#F43F5E',
  shopping: '#EC4899',
  gold: '#F59E0B',
  transfer: '#22C55E',
  keeper: '#14B8A6',
  transport: '#60A5FA',
  health: '#34D399',
};

export function GrowTab({
  data,
  initialSub,
  onCreateGoal,
  onFundGoal,
  onWithdrawGoal,
  onBuyGold,
  onSellGold,
}: GrowTabProps) {
  const [sub, setSub] = useState<'keeper' | 'gold' | 'insights'>(
    initialSub === 'gold' ? 'gold' : initialSub === 'insights' ? 'insights' : 'keeper'
  );
  const [showNewGoal, setShowNewGoal] = useState(false);
  const [goalTitle, setGoalTitle] = useState('');
  const [goalTarget, setGoalTarget] = useState('15000');
  const [goalCat, setGoalCat] = useState('Lifestyle');
  const [goalColor, setGoalColor] = useState('#F59E0B');
  const [activeGoal, setActiveGoal] = useState<KeeperGoal | null>(null);
  const [goalAmt, setGoalAmt] = useState('500');
  const [goldAmt, setGoldAmt] = useState('500');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (initialSub === 'gold' || initialSub === 'insights' || initialSub === 'keeper') {
      setSub(initialSub);
    }
  }, [initialSub]);

  const { user, goals, transactions, goldPricePaise, goldHistory, studio } = data;
  const t = THEMES[studio.themeId] || THEMES['obsidian-gold'];

  const totalSavedPaise = goals.reduce((s, g) => s + g.savedPaise, 0);
  const goldValuePaise = Math.round((user.goldMg / 1000) * goldPricePaise);
  const goldPnlPaise = goldValuePaise - user.goldInvestedPaise;
  const goldPnlPct = user.goldInvestedPaise > 0 ? (goldPnlPaise / user.goldInvestedPaise) * 100 : 0;

  // Build SVG area path for DigiGold chart
  const chartPath = useMemo(() => {
    const pts = goldHistory;
    if (!pts.length) return { line: '', area: '' };
    const w = 320;
    const h = 110;
    const min = Math.min(...pts.map((p) => p.pricePaise)) - 1500;
    const max = Math.max(...pts.map((p) => p.pricePaise)) + 1500;
    const coords = pts.map((p, i) => {
      const x = (i / Math.max(1, pts.length - 1)) * w;
      const y = h - ((p.pricePaise - min) / Math.max(1, max - min)) * (h - 14) - 7;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    });
    const line = `M ${coords.join(' L ')}`;
    const area = `${line} L ${w},${h} L 0,${h} Z`;
    return { line, area };
  }, [goldHistory]);

  // Insights aggregation
  const insights = useMemo(() => {
    let spent = 0;
    let received = 0;
    let cashback = 0;
    const byCat: Record<string, number> = {};
    for (const tx of transactions) {
      if (tx.direction === 'debit') {
        spent += tx.amountPaise;
        byCat[tx.category] = (byCat[tx.category] || 0) + tx.amountPaise;
      } else {
        received += tx.amountPaise;
        if (tx.category === 'cashback') cashback += tx.amountPaise;
      }
      cashback += tx.cashbackPaise;
    }
    const cats = Object.entries(byCat)
      .map(([cat, amount]) => ({ cat, amount, pct: spent > 0 ? (amount / spent) * 100 : 0 }))
      .sort((a, b) => b.amount - a.amount);
    return { spent, received, cashback, cats };
  }, [transactions]);

  const handleCreateGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    const paise = Math.round(Number(goalTarget || 0) * 100);
    if (!goalTitle.trim() || paise < 10000) return;
    setBusy(true);
    try {
      await onCreateGoal({ title: goalTitle.trim(), category: goalCat, targetPaise: paise, color: goalColor });
      setGoalTitle('');
      setShowNewGoal(false);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="px-4 pt-4 pb-28 space-y-4 safe-top">
      <div>
        <h1 className="font-display font-bold text-xl text-white">Grow &amp; Wealth</h1>
        <p className="text-xs text-slate-400">Keeper savings, 24K DigiGold &amp; spend insights</p>
      </div>

      {/* Segmented Switcher */}
      <div className="grid grid-cols-3 p-1 rounded-2xl glass-panel">
        {[
          { id: 'keeper', label: 'Keeper', icon: <Target size={14} /> },
          { id: 'gold', label: 'DigiGold', icon: <TrendingUp size={14} /> },
          { id: 'insights', label: 'Insights', icon: <PieChart size={14} /> },
        ].map((tab) => {
          const active = sub === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setSub(tab.id as 'keeper' | 'gold' | 'insights')}
              className={`relative py-2 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 transition ${
                active ? 'text-black' : 'text-slate-400 hover:text-white'
              }`}
              style={active ? { color: t.onPrimary } : undefined}
            >
              {active && (
                <motion.div
                  layoutId="growSubPill"
                  className="absolute inset-0 rounded-xl"
                  style={{ background: t.primary }}
                  transition={{ type: 'spring', stiffness: 360, damping: 30 }}
                />
              )}
              <span className="relative z-10 inline-flex items-center gap-1.5">
                {tab.icon} {tab.label}
              </span>
            </button>
          );
        })}
      </div>

      {/* ── KEEPER ── */}
      {sub === 'keeper' && (
        <div className="space-y-4">
          <div className="glass-accent rounded-[24px] p-5 flex items-center justify-between">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em]" style={{ color: t.light }}>
                Total Saved in Keeper
              </p>
              <p className="font-display font-bold text-3xl text-white tabular-nums mt-1">
                {formatINR(totalSavedPaise, false)}
              </p>
              <p className="text-[11px] text-slate-400 mt-1">{goals.length} active savings vaults</p>
            </div>
            <button
              onClick={() => setShowNewGoal(true)}
              className="px-3.5 py-2.5 rounded-2xl font-display font-bold text-xs inline-flex items-center gap-1.5 shadow-lg"
              style={{ background: t.primary, color: t.onPrimary }}
            >
              <Plus size={15} /> New Goal
            </button>
          </div>

          <div className="space-y-3">
            {goals.map((g) => {
              const pct = Math.min(100, Math.round((g.savedPaise / Math.max(1, g.targetPaise)) * 100));
              const r = 24;
              const circ = 2 * Math.PI * r;
              const dashOffset = circ - (pct / 100) * circ;
              return (
                <div key={g.id} className="glass-panel rounded-[22px] p-4 flex items-center gap-4">
                  <div className="relative w-14 h-14 shrink-0 flex items-center justify-center">
                    <svg className="w-14 h-14 -rotate-90" viewBox="0 0 60 60">
                      <circle cx="30" cy="30" r={r} stroke="rgba(255,255,255,0.08)" strokeWidth="5" fill="none" />
                      <circle
                        cx="30"
                        cy="30"
                        r={r}
                        stroke={g.color}
                        strokeWidth="5"
                        fill="none"
                        strokeLinecap="round"
                        strokeDasharray={circ}
                        strokeDashoffset={dashOffset}
                        className="transition-all duration-700"
                      />
                    </svg>
                    <span className="absolute text-[11px] font-mono-num font-bold text-white">{pct}%</span>
                  </div>

                  <div className="flex-1 min-w-0">
                    <p className="font-display font-bold text-sm text-white truncate">{g.title}</p>
                    <p className="text-[11px] text-slate-400 mt-0.5 font-mono-num">
                      {formatCompactINR(g.savedPaise)} / {formatCompactINR(g.targetPaise)}
                    </p>
                    <span className="inline-block mt-1 px-2 py-0.5 rounded-full text-[9px] font-semibold uppercase tracking-wider bg-white/[0.06] text-slate-300">
                      {g.category}
                    </span>
                  </div>

                  <button
                    onClick={() => {
                      setActiveGoal(g);
                      setGoalAmt('500');
                    }}
                    className="px-3 py-2 rounded-xl bg-white/[0.07] hover:bg-white/[0.13] border border-white/10 text-xs font-bold text-white shrink-0"
                  >
                    Manage
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ── DIGIGOLD ── */}
      {sub === 'gold' && (
        <div className="space-y-4">
          <div className="glass-accent rounded-[24px] p-5 space-y-3">
            <div className="flex items-start justify-between">
              <div>
                <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-[0.16em] text-amber-300">
                  <Sparkles size={11} /> 24K · 99.9% Simulated Vault
                </span>
                <p className="font-display font-bold text-3xl text-white tabular-nums mt-1">
                  {formatINR(goldValuePaise)}
                </p>
                <p className="text-xs font-mono-num text-slate-300 mt-0.5">
                  {(user.goldMg / 1000).toFixed(4)} grams held
                </p>
              </div>
              <div className="text-right">
                <p className="text-[10px] uppercase tracking-wider text-slate-400">Live Rate / g</p>
                <p className="font-mono-num font-bold text-sm text-amber-300 mt-0.5">
                  {formatINR(goldPricePaise)}
                </p>
                <p className={`text-[11px] font-mono-num font-semibold mt-0.5 ${goldPnlPaise >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                  {goldPnlPaise >= 0 ? '+' : ''}
                  {formatCompactINR(goldPnlPaise)} ({goldPnlPct.toFixed(1)}%)
                </p>
              </div>
            </div>

            {/* SVG Area Chart */}
            <svg viewBox="0 0 320 110" className="w-full h-28 overflow-visible">
              <defs>
                <linearGradient id="goldAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={t.primary} stopOpacity="0.42" />
                  <stop offset="100%" stopColor={t.primary} stopOpacity="0" />
                </linearGradient>
              </defs>
              <path d={chartPath.area} fill="url(#goldAreaGrad)" />
              <path d={chartPath.line} fill="none" stroke={t.light} strokeWidth="2.5" strokeLinecap="round" />
            </svg>
          </div>

          <div className="glass-panel rounded-[24px] p-4 space-y-3">
            <p className="font-display font-bold text-sm text-white">Buy or Sell 24K Gold (Demo)</p>
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 text-sm">₹</span>
                <input
                  type="number"
                  min="10"
                  value={goldAmt}
                  onChange={(e) => setGoldAmt(e.target.value)}
                  className="w-full pl-8 pr-3 py-3 rounded-2xl bg-white/[0.04] border border-white/10 font-mono-num text-white text-sm focus:outline-none focus:border-amber-400/60"
                />
              </div>
              <span className="text-[11px] font-mono-num text-slate-400 shrink-0">
                ≈ {((Math.max(0, Number(goldAmt || 0)) * 100) / Math.max(1, goldPricePaise)).toFixed(4)}g
              </span>
            </div>
            <div className="flex gap-2">
              {[100, 500, 1000, 2500].map((v) => (
                <button
                  key={v}
                  onClick={() => setGoldAmt(String(v))}
                  className="flex-1 py-1.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/8 text-xs font-mono-num text-slate-200"
                >
                  ₹{v}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                disabled={busy}
                onClick={async () => {
                  const paise = Math.round(Number(goldAmt || 0) * 100);
                  if (paise < 1000) return;
                  setBusy(true);
                  try {
                    await onBuyGold(paise);
                  } finally {
                    setBusy(false);
                  }
                }}
                className="py-3 rounded-2xl font-display font-bold text-sm disabled:opacity-50"
                style={{ background: t.primary, color: t.onPrimary }}
              >
                Buy Gold
              </button>
              <button
                disabled={busy || user.goldMg < 1}
                onClick={async () => {
                  const mg = Math.min(user.goldMg, Math.max(1, Math.round((Number(goldAmt || 0) * 100 / goldPricePaise) * 1000)));
                  setBusy(true);
                  try {
                    await onSellGold(mg);
                  } finally {
                    setBusy(false);
                  }
                }}
                className="py-3 rounded-2xl bg-white/[0.07] hover:bg-white/[0.12] border border-white/10 font-display font-bold text-sm text-white disabled:opacity-35"
              >
                Sell Gold
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── INSIGHTS ── */}
      {sub === 'insights' && (
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-2.5">
            <div className="glass-panel rounded-2xl p-3">
              <ArrowUpRight size={15} className="text-rose-400" />
              <p className="text-[10px] text-slate-400 mt-1.5">Total Spent</p>
              <p className="font-mono-num font-bold text-xs text-white mt-0.5">{formatCompactINR(insights.spent)}</p>
            </div>
            <div className="glass-panel rounded-2xl p-3">
              <ArrowDownLeft size={15} className="text-emerald-400" />
              <p className="text-[10px] text-slate-400 mt-1.5">Received</p>
              <p className="font-mono-num font-bold text-xs text-emerald-400 mt-0.5">{formatCompactINR(insights.received)}</p>
            </div>
            <div className="glass-panel rounded-2xl p-3">
              <Sparkles size={15} style={{ color: t.light }} />
              <p className="text-[10px] text-slate-400 mt-1.5">Cashback</p>
              <p className="font-mono-num font-bold text-xs mt-0.5" style={{ color: t.light }}>
                {formatCompactINR(insights.cashback)}
              </p>
            </div>
          </div>

          <div className="glass-panel rounded-[24px] p-4 space-y-3.5">
            <h2 className="font-display font-bold text-sm text-white">Spending by Category</h2>
            {insights.cats.length === 0 ? (
              <p className="text-xs text-slate-400 text-center py-4">No debits recorded yet.</p>
            ) : (
              insights.cats.map((c) => (
                <div key={c.cat} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="capitalize font-semibold text-slate-200">{c.cat}</span>
                    <span className="font-mono-num text-slate-300">
                      {formatCompactINR(c.amount)} ({c.pct.toFixed(0)}%)
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-white/[0.06] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-700"
                      style={{
                        width: `${Math.max(4, c.pct)}%`,
                        background: CAT_COLORS[c.cat] || t.primary,
                      }}
                    />
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* New Goal Modal */}
      {showNewGoal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-4" onClick={() => setShowNewGoal(false)}>
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleCreateGoal}
            className="w-full max-w-[390px] rounded-[28px] bg-[#0B0E14] border border-white/10 p-5 space-y-3.5"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-base text-white">Create Keeper Vault</h3>
              <button type="button" onClick={() => setShowNewGoal(false)} className="p-2 rounded-full bg-white/5 text-slate-300">
                <X size={16} />
              </button>
            </div>
            <input
              value={goalTitle}
              onChange={(e) => setGoalTitle(e.target.value)}
              placeholder="Goal name (e.g., iPhone 17, Bike Gear)"
              required
              className="w-full px-4 py-3 rounded-2xl bg-white/[0.04] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400/60"
            />
            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="number"
                min="100"
                value={goalTarget}
                onChange={(e) => setGoalTarget(e.target.value)}
                placeholder="Target ₹"
                required
                className="w-full px-4 py-3 rounded-2xl bg-white/[0.04] border border-white/10 font-mono-num text-sm text-white"
              />
              <select
                value={goalCat}
                onChange={(e) => setGoalCat(e.target.value)}
                className="w-full px-3 py-3 rounded-2xl bg-[#141923] border border-white/10 text-sm text-white"
              >
                <option value="Lifestyle">Lifestyle</option>
                <option value="Tech">Tech</option>
                <option value="Travel">Travel</option>
                <option value="Emergency">Emergency</option>
              </select>
            </div>
            <div className="flex gap-2">
              {['#F59E0B', '#38BDF8', '#22C55E', '#A855F7', '#EF4444'].map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setGoalColor(c)}
                  className={`w-8 h-8 rounded-full border-2 ${goalColor === c ? 'border-white scale-110' : 'border-transparent'}`}
                  style={{ background: c }}
                />
              ))}
            </div>
            <button
              type="submit"
              disabled={busy}
              className="w-full py-3.5 rounded-2xl font-display font-bold text-sm"
              style={{ background: t.primary, color: t.onPrimary }}
            >
              Create Vault
            </button>
          </form>
        </div>
      )}

      {/* Fund / Withdraw Goal Modal */}
      {activeGoal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-4" onClick={() => setActiveGoal(null)}>
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-[380px] rounded-[28px] bg-[#0B0E14] border border-white/10 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-display font-bold text-base text-white">{activeGoal.title}</h3>
                <p className="text-xs font-mono-num text-slate-400">
                  Saved: {formatCompactINR(activeGoal.savedPaise)} / {formatCompactINR(activeGoal.targetPaise)}
                </p>
              </div>
              <button onClick={() => setActiveGoal(null)} className="p-2 rounded-full bg-white/5 text-slate-300">
                <X size={16} />
              </button>
            </div>
            <input
              type="number"
              min="10"
              value={goalAmt}
              onChange={(e) => setGoalAmt(e.target.value)}
              className="w-full px-4 py-3 rounded-2xl bg-white/[0.04] border border-white/10 font-mono-num text-lg text-white text-center"
            />
            <div className="grid grid-cols-2 gap-2.5">
              <button
                disabled={busy}
                onClick={async () => {
                  const p = Math.round(Number(goalAmt || 0) * 100);
                  if (p <= 0) return;
                  setBusy(true);
                  try {
                    await onFundGoal(activeGoal.id, p);
                    setActiveGoal(null);
                  } finally {
                    setBusy(false);
                  }
                }}
                className="py-3 rounded-2xl font-display font-bold text-sm"
                style={{ background: t.primary, color: t.onPrimary }}
              >
                + Deposit
              </button>
              <button
                disabled={busy || activeGoal.savedPaise <= 0}
                onClick={async () => {
                  const p = Math.round(Number(goalAmt || 0) * 100);
                  if (p <= 0) return;
                  setBusy(true);
                  try {
                    await onWithdrawGoal(activeGoal.id, p);
                    setActiveGoal(null);
                  } finally {
                    setBusy(false);
                  }
                }}
                className="py-3 rounded-2xl bg-white/[0.08] border border-white/10 font-display font-bold text-sm text-white disabled:opacity-40"
              >
                Withdraw
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
