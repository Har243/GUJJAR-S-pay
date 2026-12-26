import { useState } from 'react';
import {
  Banknote,
  Globe,
  Lock,
  Palette,
  RotateCw,
  ShieldCheck,
  Unlock,
  Wifi,
} from 'lucide-react';
import { formatCompactINR, formatTimeAgo, THEME_LIST, THEMES } from '../lib/themes';
import type { AppBootstrap, ThemeId, Transaction } from '../types/app';
import { Card3D } from '../components/three/Card3D';

interface CardTabProps {
  data: AppBootstrap;
  onUpdateCard: (patch: {
    frozen?: boolean;
    onlineEnabled?: boolean;
    contactlessEnabled?: boolean;
    atmEnabled?: boolean;
    dailyLimitPaise?: number;
    cardStyle?: ThemeId;
  }) => Promise<void>;
  onToast: (msg: string) => void;
  onOpenReceipt: (tx: Transaction) => void;
}

export function CardTab({ data, onUpdateCard, onToast, onOpenReceipt }: CardTabProps) {
  const { card, transactions, studio } = data;
  const [flipped, setFlipped] = useState(false);
  const [dailyDraft, setDailyDraft] = useState<number | null>(null);
  const t = THEMES[studio.themeId] || THEMES['obsidian-gold'];

  if (!card) return null;
  const cardTxns = transactions.filter((x) => x.source === 'CARD');
  const currentDaily = dailyDraft ?? card.dailyLimitPaise;

  return (
    <div className="px-4 pt-4 pb-28 space-y-5 safe-top">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display font-bold text-xl text-white">GujjarX 3D Card</h1>
          <p className="text-xs text-slate-400">Numberless virtual card · Sandbox edition</p>
        </div>
        <button
          onClick={() => setFlipped((v) => !v)}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-2xl bg-white/[0.06] hover:bg-white/[0.11] border border-white/10 text-xs font-semibold text-white transition"
        >
          <RotateCw size={14} style={{ color: t.light }} />
          {flipped ? 'Show Front' : 'Flip Card'}
        </button>
      </div>

      {/* Full Interactive 3D Card */}
      <div className="space-y-2">
        <Card3D
          card={card}
          themeId={card.cardStyle || studio.themeId}
          flipped={flipped}
          onFlipChange={setFlipped}
          onCopy={(lbl) => onToast(`${lbl} copied!`)}
        />
        <p className="text-center text-[11px] text-slate-500">
          Drag/tilt card for 3D foil shine · Tap card to flip &amp; view demo CVV
        </p>
      </div>

      {/* Freeze / Unfreeze action */}
      <div className="grid grid-cols-2 gap-3">
        <button
          onClick={() => onUpdateCard({ frozen: !card.frozen })}
          className={`py-3.5 px-4 rounded-2xl border font-display font-bold text-sm inline-flex items-center justify-center gap-2 transition active:scale-[0.98] ${
            card.frozen
              ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-300'
              : 'bg-sky-500/15 border-sky-400/35 text-sky-200'
          }`}
        >
          {card.frozen ? <Unlock size={17} /> : <Lock size={17} />}
          {card.frozen ? 'Unfreeze Card' : 'Freeze Card'}
        </button>
        <button
          onClick={() => setFlipped(true)}
          className="py-3.5 px-4 rounded-2xl font-display font-bold text-sm inline-flex items-center justify-center gap-2 transition active:scale-[0.98]"
          style={{ background: t.primary, color: t.onPrimary }}
        >
          <ShieldCheck size={17} /> Card Details
        </button>
      </div>

      {/* Card Finish Switcher */}
      <div className="glass-panel rounded-[24px] p-4 space-y-3">
        <div className="flex items-center gap-2">
          <Palette size={15} style={{ color: t.primary }} />
          <h2 className="font-display font-bold text-sm text-white">Card Metallic Finish</h2>
        </div>
        <div className="grid grid-cols-4 gap-2">
          {THEME_LIST.map((th) => {
            const active = (card.cardStyle || studio.themeId) === th.id;
            return (
              <button
                key={th.id}
                onClick={() => onUpdateCard({ cardStyle: th.id })}
                className={`p-2 rounded-2xl border flex flex-col items-center gap-1.5 transition ${
                  active ? 'bg-white/[0.08]' : 'bg-white/[0.02] border-white/8 hover:bg-white/[0.05]'
                }`}
                style={active ? { borderColor: th.primary } : undefined}
              >
                <div className="w-full h-7 rounded-lg border border-white/10" style={{ background: th.cardGrad }}>
                  <div className="w-3 h-3 rounded-full m-1.5" style={{ background: th.primary }} />
                </div>
                <span className="text-[9px] font-semibold text-slate-300 truncate w-full text-center">
                  {th.name.split(' ')[1]}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Channel Toggles & Limits */}
      <div className="glass-panel rounded-[24px] p-4 space-y-4">
        <h2 className="font-display font-bold text-sm text-white">Security Controls</h2>
        {[
          {
            label: 'Online / E-commerce',
            sub: 'Gaming stores, shopping apps',
            icon: <Globe size={16} />,
            value: card.onlineEnabled,
            toggle: () => onUpdateCard({ onlineEnabled: !card.onlineEnabled }),
          },
          {
            label: 'Tap & Pay (NFC)',
            sub: 'Contactless terminal payments',
            icon: <Wifi size={16} className="rotate-90" />,
            value: card.contactlessEnabled,
            toggle: () => onUpdateCard({ contactlessEnabled: !card.contactlessEnabled }),
          },
          {
            label: 'ATM Withdrawals',
            sub: 'Disabled by default for safety',
            icon: <Banknote size={16} />,
            value: card.atmEnabled,
            toggle: () => onUpdateCard({ atmEnabled: !card.atmEnabled }),
          },
        ].map((ctrl) => (
          <div key={ctrl.label} className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-white/[0.06] flex items-center justify-center text-slate-200">
                {ctrl.icon}
              </div>
              <div>
                <p className="text-xs font-bold text-white">{ctrl.label}</p>
                <p className="text-[10px] text-slate-400">{ctrl.sub}</p>
              </div>
            </div>
            <button
              onClick={ctrl.toggle}
              role="switch"
              aria-checked={ctrl.value}
              aria-label={ctrl.label}
              className="w-11 h-6 rounded-full p-0.5 transition-colors relative shrink-0"
              style={{ background: ctrl.value ? t.primary : 'rgba(255,255,255,0.12)' }}
            >
              <span
                className={`block w-5 h-5 rounded-full bg-white shadow transition-transform ${
                  ctrl.value ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
        ))}

        {/* Daily spend slider */}
        <div className="pt-3 border-t border-white/[0.06] space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-400 font-medium">Daily Spend Limit</span>
            <span className="font-mono-num font-bold text-white">{formatCompactINR(currentDaily)}</span>
          </div>
          <input
            type="range"
            min={50000}
            max={10000000}
            step={50000}
            value={currentDaily}
            onChange={(e) => setDailyDraft(Number(e.target.value))}
            onPointerUp={() => {
              if (dailyDraft !== null) {
                onUpdateCard({ dailyLimitPaise: dailyDraft });
                setDailyDraft(null);
              }
            }}
            onTouchEnd={() => {
              if (dailyDraft !== null) {
                onUpdateCard({ dailyLimitPaise: dailyDraft });
                setDailyDraft(null);
              }
            }}
            className="w-full"
          />
          <div className="flex justify-between text-[10px] text-slate-500 font-mono-num">
            <span>₹500</span>
            <span>₹1,00,000</span>
          </div>
        </div>
      </div>

      {/* Card transactions */}
      <div>
        <h2 className="font-display font-bold text-sm text-white mb-2.5 px-0.5">Card Spends</h2>
        {cardTxns.length === 0 ? (
          <div className="glass-panel rounded-2xl p-5 text-center text-xs text-slate-400">
            No transactions via GujjarX Card yet. Select &ldquo;GujjarX&rdquo; while paying!
          </div>
        ) : (
          <div className="glass-panel rounded-[22px] divide-y divide-white/[0.06] overflow-hidden">
            {cardTxns.map((tx) => (
              <button
                key={tx.id}
                onClick={() => onOpenReceipt(tx)}
                className="w-full px-4 py-3 flex items-center justify-between hover:bg-white/[0.04] transition text-left"
              >
                <div>
                  <p className="text-xs font-bold text-white">{tx.title}</p>
                  <p className="text-[10px] text-slate-400 mt-0.5">{formatTimeAgo(tx.createdAt)}</p>
                </div>
                <p className="font-mono-num text-xs font-bold text-white">−{formatCompactINR(tx.amountPaise)}</p>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
