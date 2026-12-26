import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Bell,
  Coins,
  CreditCard,
  Crown,
  Eye,
  EyeOff,
  Gamepad2,
  Gift,
  Plus,
  QrCode,
  Receipt,
  Send,
  Smartphone,
  Sparkles,
  TrendingUp,
  UserCheck,
  Wallet,
  Zap,
} from 'lucide-react';
import { formatCompactINR, formatINR, formatTimeAgo, THEMES } from '../lib/themes';
import type { AppBootstrap, AppTab, Contact, ScratchReward, Transaction } from '../types/app';
import { EmblemMark } from '../components/EmblemMark';
import { Emblem3D } from '../components/three/Emblem3D';
import { Card3D } from '../components/three/Card3D';

interface HomeTabProps {
  data: AppBootstrap;
  onToggleHide: () => void;
  onOpenScanner: () => void;
  onOpenSend: (contact?: Contact) => void;
  onOpenAddMoney: () => void;
  onOpenReward: (reward: ScratchReward) => void;
  onOpenReceipt: (tx: Transaction) => void;
  onOpenNotifications: () => void;
  onNavigate: (tab: AppTab, sub?: string) => void;
}

export function HomeTab({
  data,
  onToggleHide,
  onOpenScanner,
  onOpenSend,
  onOpenAddMoney,
  onOpenReward,
  onOpenReceipt,
  onOpenNotifications,
  onNavigate,
}: HomeTabProps) {
  const [balMode, setBalMode] = useState<'wallet' | 'bank'>('wallet');
  const { user, banks, card, contacts, transactions, rewards, studio, notifications } = data;
  const t = THEMES[studio.themeId] || THEMES['obsidian-gold'];

  const totalBank = banks.reduce((sum, b) => sum + b.balancePaise, 0);
  const shownBalance = balMode === 'wallet' ? user.walletPaise : totalBank;
  const unreadCount = notifications.filter((n) => !n.isRead).length;
  const unrevealedRewards = rewards.filter((r) => !r.claimed);

  const txIcon = (tx: Transaction) => {
    if (tx.category === 'gaming') return <Gamepad2 size={16} />;
    if (tx.category === 'recharge') return <Smartphone size={16} />;
    if (tx.category === 'bill') return <Receipt size={16} />;
    if (tx.category === 'gold') return <TrendingUp size={16} />;
    if (tx.category === 'cashback') return <Sparkles size={16} />;
    return tx.direction === 'credit' ? <ArrowDownLeft size={16} /> : <ArrowUpRight size={16} />;
  };

  return (
    <div className="space-y-4 pb-28">
      {/* Top sticky header */}
      <div className="sticky top-0 z-20 px-4 pt-3 pb-2.5 flex items-center justify-between backdrop-blur-xl bg-[#06070A]/75 border-b border-white/[0.04] safe-top">
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className="w-9 h-9 rounded-2xl flex items-center justify-center border border-white/10 shrink-0"
            style={{ background: `linear-gradient(135deg, ${t.primary}25, rgba(15,18,26,0.9))` }}
          >
            <EmblemMark themeId={studio.themeId} size={22} glow />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <p className="font-display font-bold text-sm text-white tracking-wider truncate">
                GUJJAR&apos;S PAY
              </p>
              {user.flexActive && (
                <span
                  className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider"
                  style={{ background: `${t.primary}26`, color: t.light }}
                >
                  <Crown size={9} /> Flex
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-400 truncate">Namaste, {user.name.split(' ')[0]}</p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <span className="hidden sm:inline-flex items-center gap-1 px-2 py-1 rounded-full text-[9px] font-bold tracking-wider uppercase bg-white/[0.05] border border-white/10 text-amber-300">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
            Sandbox
          </span>
          <button
            onClick={onOpenNotifications}
            aria-label="Notifications"
            className="relative p-2.5 rounded-2xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/8 text-slate-200 transition"
          >
            <Bell size={17} />
            {unreadCount > 0 && (
              <span
                className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full ring-2 ring-[#06070A]"
                style={{ background: t.primary }}
              />
            )}
          </button>
          <button
            onClick={onOpenScanner}
            aria-label="Quick Scan"
            className="p-2.5 rounded-2xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/8 text-slate-200 transition"
          >
            <QrCode size={17} />
          </button>
        </div>
      </div>

      <div className="px-4 space-y-4">
        {/* Hero Balance Card with Live 3D Emblem */}
        <motion.div
          initial={{ y: 14, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          className="relative overflow-hidden rounded-[28px] p-5 border"
          style={{
            background: `linear-gradient(145deg, ${t.primary}20 0%, rgba(14,17,24,0.96) 52%, rgba(8,10,14,0.98) 100%)`,
            borderColor: `${t.primary}38`,
            boxShadow: `0 24px 50px -22px ${t.glow}`,
          }}
        >
          {/* Top-right floating 3D emblem */}
          <div className="absolute -right-4 -top-2 opacity-90 pointer-events-auto">
            <Emblem3D themeId={studio.themeId} size={136} rings={false} enabled={studio.motion3d} />
          </div>

          <div className="relative z-10 pr-24">
            <div className="inline-flex p-0.5 rounded-full bg-black/45 border border-white/10 mb-3">
              <button
                onClick={() => setBalMode('wallet')}
                className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider transition ${
                  balMode === 'wallet' ? 'text-black' : 'text-slate-400 hover:text-white'
                }`}
                style={balMode === 'wallet' ? { background: t.primary, color: t.onPrimary } : undefined}
              >
                GP Wallet
              </button>
              <button
                onClick={() => setBalMode('bank')}
                className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider transition ${
                  balMode === 'bank' ? 'text-black' : 'text-slate-400 hover:text-white'
                }`}
                style={balMode === 'bank' ? { background: t.primary, color: t.onPrimary } : undefined}
              >
                Banks ({banks.length})
              </button>
            </div>

            <div className="flex items-center gap-2">
              <p className="font-display font-bold text-[32px] leading-none text-white tabular-nums tracking-tight">
                {studio.hideBalance ? '₹ ••••••' : formatINR(shownBalance)}
              </p>
              <button
                onClick={onToggleHide}
                aria-label={studio.hideBalance ? 'Show balance' : 'Hide balance'}
                className="p-1.5 rounded-xl bg-white/[0.06] text-slate-300 hover:text-white"
              >
                {studio.hideBalance ? <Eye size={15} /> : <EyeOff size={15} />}
              </button>
            </div>

            <p className="text-[11px] font-mono-num text-slate-400 mt-1.5 truncate">
              UPI: {user.upiId}
            </p>
          </div>

          <div className="relative z-10 mt-5 flex items-center justify-between gap-2.5">
            <button
              onClick={onOpenAddMoney}
              className="flex-1 py-2.5 px-3 rounded-2xl font-display font-bold text-xs inline-flex items-center justify-center gap-1.5 shadow-lg transition active:scale-[0.98]"
              style={{ background: t.primary, color: t.onPrimary }}
            >
              <Plus size={15} strokeWidth={2.5} /> Add Money
            </button>
            <button
              onClick={() => onNavigate('hub', 'studio')}
              className="py-2.5 px-3.5 rounded-2xl bg-white/[0.06] hover:bg-white/[0.11] border border-white/10 text-xs font-semibold text-white inline-flex items-center gap-1.5 transition"
            >
              <Coins size={14} style={{ color: t.light }} />
              <span className="font-mono-num">{user.coins.toLocaleString('en-IN')}</span>
            </button>
          </div>
        </motion.div>

        {/* 4 Core Action Tiles */}
        <div className="grid grid-cols-4 gap-2.5">
          {[
            { label: 'Scan QR', icon: <QrCode size={19} />, action: onOpenScanner, accent: true },
            { label: 'To Contact', icon: <UserCheck size={19} />, action: () => onOpenSend() },
            { label: 'To UPI ID', icon: <Send size={19} />, action: () => onOpenSend() },
            { label: 'Add Cash', icon: <Wallet size={19} />, action: onOpenAddMoney },
          ].map((item) => (
            <button
              key={item.label}
              onClick={item.action}
              className="flex flex-col items-center gap-2 py-3 px-1 rounded-2xl glass-panel hover:bg-white/[0.06] active:scale-95 transition"
            >
              <div
                className="w-11 h-11 rounded-2xl flex items-center justify-center border"
                style={
                  item.accent
                    ? {
                        background: t.primary,
                        color: t.onPrimary,
                        borderColor: t.light,
                        boxShadow: `0 8px 20px -6px ${t.glow}`,
                      }
                    : {
                        background: 'rgba(255,255,255,0.05)',
                        color: t.light,
                        borderColor: 'rgba(255,255,255,0.08)',
                      }
                }
              >
                {item.icon}
              </div>
              <span className="text-[11px] font-semibold text-slate-200 leading-none">{item.label}</span>
            </button>
          ))}
        </div>

        {/* Unrevealed Scratch Rewards Banner */}
        {unrevealedRewards.length > 0 && (
          <motion.button
            initial={{ scale: 0.97, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            onClick={() => onOpenReward(unrevealedRewards[0])}
            className="w-full p-3.5 rounded-2xl flex items-center justify-between border text-left transition active:scale-[0.99]"
            style={{
              background: `linear-gradient(120deg, ${t.primary}22, rgba(168,85,247,0.16))`,
              borderColor: `${t.primary}45`,
            }}
          >
            <div className="flex items-center gap-3">
              <div
                className="w-10 h-10 rounded-2xl flex items-center justify-center shrink-0"
                style={{ background: t.primary, color: t.onPrimary }}
              >
                <Gift size={19} />
              </div>
              <div>
                <p className="text-xs font-bold text-white">
                  {unrevealedRewards.length} Unrevealed Scratch Card{unrevealedRewards.length > 1 ? 's' : ''}
                </p>
                <p className="text-[11px] text-slate-300 mt-0.5">
                  Scratch &amp; claim instant cashback or G-Coins
                </p>
              </div>
            </div>
            <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-white/10 text-white">
              Open
            </span>
          </motion.button>
        )}

        {/* Quick Send People */}
        <div>
          <div className="flex items-center justify-between mb-2.5 px-0.5">
            <h2 className="font-display font-bold text-sm text-white">Quick Send</h2>
            <button onClick={() => onOpenSend()} className="text-[11px] font-semibold" style={{ color: t.light }}>
              See all
            </button>
          </div>
          <div className="flex gap-3 overflow-x-auto no-scrollbar pb-1">
            {contacts.slice(0, 7).map((c) => (
              <button
                key={c.id}
                onClick={() => onOpenSend(c)}
                className="flex flex-col items-center gap-1.5 shrink-0 w-14 group"
              >
                <div
                  className="w-12 h-12 rounded-2xl flex items-center justify-center font-display font-bold text-xs text-black ring-2 ring-transparent group-hover:ring-white/30 group-active:scale-95 transition shadow-md"
                  style={{ background: c.color }}
                >
                  {c.initials}
                </div>
                <span className="text-[10px] font-medium text-slate-300 truncate w-full text-center">
                  {c.name.split(' ')[0]}
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* 3D Numberless Card Teaser */}
        {card && (
          <div>
            <div className="flex items-center justify-between mb-2.5 px-0.5">
              <div className="flex items-center gap-1.5">
                <CreditCard size={14} style={{ color: t.primary }} />
                <h2 className="font-display font-bold text-sm text-white">Your GujjarX 3D Card</h2>
              </div>
              <button onClick={() => onNavigate('card')} className="text-[11px] font-semibold" style={{ color: t.light }}>
                Manage &amp; Flip →
              </button>
            </div>
            <div onClick={() => onNavigate('card')} className="cursor-pointer">
              <Card3D card={card} themeId={studio.themeId} compact />
            </div>
          </div>
        )}

        {/* Services Bento Shortcut */}
        <div className="grid grid-cols-3 gap-2.5">
          {[
            { label: 'Recharge', sub: '5G Plans', icon: <Zap size={17} />, onClick: () => onNavigate('hub', 'bills'), col: '#38BDF8' },
            { label: 'Gaming Codes', sub: 'BGMI · Play', icon: <Gamepad2 size={17} />, onClick: () => onNavigate('hub', 'bills'), col: '#A855F7' },
            { label: 'DigiGold', sub: '24K Vault', icon: <TrendingUp size={17} />, onClick: () => onNavigate('grow', 'gold'), col: '#F59E0B' },
          ].map((s) => (
            <button
              key={s.label}
              onClick={s.onClick}
              className="glass-panel rounded-2xl p-3 text-left hover:bg-white/[0.06] active:scale-[0.98] transition"
            >
              <div
                className="w-8 h-8 rounded-xl flex items-center justify-center mb-2"
                style={{ background: `${s.col}22`, color: s.col }}
              >
                {s.icon}
              </div>
              <p className="text-xs font-bold text-white leading-tight">{s.label}</p>
              <p className="text-[10px] text-slate-400 mt-0.5">{s.sub}</p>
            </button>
          ))}
        </div>

        {/* Recent Activity */}
        <div>
          <div className="flex items-center justify-between mb-2.5 px-0.5">
            <h2 className="font-display font-bold text-sm text-white">Recent Activity</h2>
            <button onClick={() => onNavigate('grow', 'insights')} className="text-[11px] font-semibold" style={{ color: t.light }}>
              Insights
            </button>
          </div>
          <div className="glass-panel rounded-[24px] divide-y divide-white/[0.06] overflow-hidden">
            {transactions.slice(0, 6).map((tx) => (
              <button
                key={tx.id}
                onClick={() => onOpenReceipt(tx)}
                className="w-full px-4 py-3 flex items-center gap-3 hover:bg-white/[0.04] transition text-left"
              >
                <div
                  className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
                    tx.direction === 'credit'
                      ? 'bg-emerald-500/15 text-emerald-400'
                      : 'bg-white/[0.06] text-slate-200'
                  }`}
                >
                  {txIcon(tx)}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-bold text-white truncate">{tx.title}</p>
                  <p className="text-[10px] text-slate-400 mt-0.5">
                    {formatTimeAgo(tx.createdAt)} · {tx.source}
                    {tx.cashbackPaise > 0 && (
                      <span className="text-emerald-400 ml-1">+{formatCompactINR(tx.cashbackPaise)} cb</span>
                    )}
                  </p>
                </div>
                <p
                  className={`font-mono-num text-xs font-bold shrink-0 ${
                    tx.direction === 'credit' ? 'text-emerald-400' : 'text-white'
                  }`}
                >
                  {tx.direction === 'credit' ? '+' : '−'}
                  {formatCompactINR(tx.amountPaise)}
                </p>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
