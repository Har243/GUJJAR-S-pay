import { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Crown,
  Download,
  Gamepad2,
  KeyRound,
  LogOut,
  Palette,
  Receipt,
  ShieldCheck,
  Smartphone,
  Sparkles,
  User,
  Volume2,
  X,
} from 'lucide-react';
import { playPaySound } from '../lib/sounds';
import {
  BILL_PRESETS,
  formatCompactINR,
  formatINR,
  RECHARGE_PLANS,
  SOUND_OPTIONS,
  THEME_LIST,
  THEMES,
  VOUCHER_CATALOG,
  type VoucherCatalogItem,
} from '../lib/themes';
import type { AppBootstrap, SoundId, ThemeId } from '../types/app';
import { Emblem3D } from '../components/three/Emblem3D';

interface HubTabProps {
  data: AppBootstrap;
  initialSub?: string;
  onOrderRecharge: (body: {
    amountPaise: number;
    title: string;
    provider: string;
    target: string;
    category: 'recharge' | 'bill';
  }) => Promise<void>;
  onOrderVoucher: (body: { brand: string; packLabel: string; amountPaise: number }) => Promise<void>;
  onUpdateStudio: (patch: { themeId?: ThemeId; soundId?: SoundId; motion3d?: boolean }) => Promise<void>;
  onToggleFlex: () => Promise<void>;
  onChangePin: (oldPin: string, newPin: string) => Promise<void>;
  onLogout: () => void;
  onToast: (msg: string) => void;
}

export function HubTab({
  data,
  initialSub,
  onOrderRecharge,
  onOrderVoucher,
  onUpdateStudio,
  onToggleFlex,
  onChangePin,
  onLogout,
  onToast,
}: HubTabProps) {
  const [sub, setSub] = useState<'bills' | 'studio' | 'flex' | 'profile'>(
    initialSub === 'studio' ? 'studio' : initialSub === 'flex' ? 'flex' : initialSub === 'profile' ? 'profile' : 'bills'
  );
  const [operator, setOperator] = useState('Jio');
  const [mobileNum, setMobileNum] = useState(data.user.phone);
  const [selectedVoucher, setSelectedVoucher] = useState<VoucherCatalogItem | null>(null);
  const [billModal, setBillModal] = useState<(typeof BILL_PRESETS)[number] | null>(null);
  const [billRef, setBillRef] = useState('');
  const [oldPin, setOldPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (initialSub === 'bills' || initialSub === 'studio' || initialSub === 'flex' || initialSub === 'profile') {
      setSub(initialSub);
    }
  }, [initialSub]);

  const { user, banks, vouchers, studio, transactions } = data;
  const t = THEMES[studio.themeId] || THEMES['obsidian-gold'];

  const exportCsv = () => {
    const header = 'Date,Title,Counterparty,UPI,Direction,Amount(INR),Source,UTR,Status\n';
    const rows = transactions
      .map((x) =>
        [
          new Date(x.createdAt).toISOString(),
          `"${x.title.replace(/"/g, '""')}"`,
          `"${x.counterparty.replace(/"/g, '""')}"`,
          x.counterpartyUpi || '',
          x.direction,
          (x.amountPaise / 100).toFixed(2),
          x.source,
          x.utr,
          x.status,
        ].join(',')
      )
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'gujjars-pay-sandbox-ledger.csv';
    a.click();
    URL.revokeObjectURL(url);
    onToast('Ledger CSV exported!');
  };

  return (
    <div className="px-4 pt-4 pb-28 space-y-4 safe-top">
      <div>
        <h1 className="font-display font-bold text-xl text-white">Explore &amp; Studio</h1>
        <p className="text-xs text-slate-400">Recharges, gaming drops, 3D themes &amp; Flex perks</p>
      </div>

      {/* Sub-navigation pills */}
      <div className="flex gap-2 overflow-x-auto no-scrollbar pb-0.5">
        {[
          { id: 'bills', label: 'Bills & Games', icon: <Gamepad2 size={14} /> },
          { id: 'studio', label: 'Studio', icon: <Palette size={14} /> },
          { id: 'flex', label: 'Flex', icon: <Crown size={14} /> },
          { id: 'profile', label: 'Profile', icon: <User size={14} /> },
        ].map((p) => {
          const active = sub === p.id;
          return (
            <button
              key={p.id}
              onClick={() => setSub(p.id as 'bills' | 'studio' | 'flex' | 'profile')}
              className={`px-3.5 py-2 rounded-2xl text-xs font-bold inline-flex items-center gap-1.5 shrink-0 border transition ${
                active ? 'border-transparent' : 'bg-white/[0.04] border-white/8 text-slate-300'
              }`}
              style={active ? { background: t.primary, color: t.onPrimary } : undefined}
            >
              {p.icon} {p.label}
            </button>
          );
        })}
      </div>

      {/* ── BILLS, RECHARGES & GAMING VOUCHERS ── */}
      {sub === 'bills' && (
        <div className="space-y-4">
          {/* Mobile Prepaid Recharge */}
          <div className="glass-panel rounded-[24px] p-4 space-y-3">
            <div className="flex items-center gap-2">
              <Smartphone size={16} style={{ color: t.primary }} />
              <h2 className="font-display font-bold text-sm text-white">Mobile Recharge (Sandbox)</h2>
            </div>
            <div className="flex gap-2">
              {['Jio', 'Airtel', 'Vi', 'BSNL'].map((op) => (
                <button
                  key={op}
                  onClick={() => setOperator(op)}
                  className={`flex-1 py-1.5 rounded-xl text-[11px] font-bold border transition ${
                    operator === op ? 'text-black' : 'bg-white/[0.04] border-white/8 text-slate-300'
                  }`}
                  style={operator === op ? { background: t.primary, color: t.onPrimary, borderColor: t.primary } : undefined}
                >
                  {op}
                </button>
              ))}
            </div>
            <input
              value={mobileNum}
              onChange={(e) => setMobileNum(e.target.value.replace(/\D/g, '').slice(0, 10))}
              placeholder="10-digit mobile number"
              inputMode="numeric"
              className="w-full px-4 py-2.5 rounded-2xl bg-white/[0.04] border border-white/10 font-mono-num text-sm text-white"
            />
            <div className="grid grid-cols-2 gap-2">
              {RECHARGE_PLANS.map((plan) => (
                <button
                  key={plan.id}
                  disabled={busy || mobileNum.length !== 10}
                  onClick={async () => {
                    setBusy(true);
                    try {
                      await onOrderRecharge({
                        amountPaise: plan.amountPaise,
                        title: `${operator} ${plan.label.split(' · ')[0]}`,
                        provider: operator,
                        target: mobileNum,
                        category: 'recharge',
                      });
                    } finally {
                      setBusy(false);
                    }
                  }}
                  className="p-2.5 rounded-2xl bg-white/[0.03] hover:bg-white/[0.08] border border-white/8 text-left transition disabled:opacity-40"
                >
                  <p className="text-[11px] font-bold text-white leading-snug">{plan.label}</p>
                  <p className="text-[10px] text-slate-400 mt-0.5">{plan.desc}</p>
                </button>
              ))}
            </div>
          </div>

          {/* Utility Bills */}
          <div className="glass-panel rounded-[24px] p-4 space-y-3">
            <div className="flex items-center gap-2">
              <Receipt size={16} className="text-sky-400" />
              <h2 className="font-display font-bold text-sm text-white">Utility Bills &amp; FASTag</h2>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {BILL_PRESETS.map((b) => (
                <button
                  key={b.id}
                  onClick={() => {
                    setBillModal(b);
                    setBillRef('');
                  }}
                  className="p-3 rounded-2xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/8 text-left transition"
                >
                  <p className="text-xs font-bold text-white">{b.title}</p>
                  <p className="text-[10px] text-slate-400 mt-0.5">{b.provider}</p>
                  <p className="text-[11px] font-mono-num font-bold mt-1" style={{ color: t.light }}>
                    Est. {formatCompactINR(b.amountPaise)}
                  </p>
                </button>
              ))}
            </div>
          </div>

          {/* Gaming & Brand Gift Cards */}
          <div>
            <h2 className="font-display font-bold text-sm text-white mb-2.5 px-0.5">
              Gaming Codes &amp; Gift Cards
            </h2>
            <div className="grid grid-cols-2 gap-2.5">
              {VOUCHER_CATALOG.map((v) => (
                <button
                  key={v.id}
                  onClick={() => setSelectedVoucher(v)}
                  className="glass-panel rounded-2xl p-3.5 text-left hover:bg-white/[0.06] active:scale-[0.98] transition relative overflow-hidden"
                >
                  <span
                    className="inline-block px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider mb-2"
                    style={{ background: `${v.color}26`, color: v.color }}
                  >
                    Up to {v.discountPct}% CB
                  </span>
                  <p className="font-display font-bold text-sm text-white">{v.brand}</p>
                  <p className="text-[10px] text-slate-400 mt-0.5 leading-snug">{v.tagline}</p>
                </button>
              ))}
            </div>
          </div>

          {/* Purchased Codes Vault */}
          {vouchers.length > 0 && (
            <div className="glass-panel rounded-[24px] p-4 space-y-2.5">
              <h2 className="font-display font-bold text-sm text-white">My Sandbox Voucher Codes</h2>
              {vouchers.slice(0, 6).map((v) => (
                <div key={v.id} className="flex items-center justify-between p-2.5 rounded-xl bg-black/35 border border-white/8">
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-white truncate">
                      {v.brand} · {v.packLabel}
                    </p>
                    <p className="font-mono-num text-[11px] text-amber-300 mt-0.5">{v.code}</p>
                  </div>
                  <button
                    onClick={() => {
                      navigator.clipboard?.writeText(v.code).catch(() => {});
                      setCopiedId(v.id);
                      onToast('Voucher code copied!');
                      setTimeout(() => setCopiedId(null), 1500);
                    }}
                    className="p-2 rounded-xl bg-white/[0.06] text-slate-200 hover:bg-white/[0.12] shrink-0"
                  >
                    {copiedId === v.id ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} />}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── GUJJAR'S STUDIO (LIVE 3D EMBLEM + THEME CUSTOMIZER) ── */}
      {sub === 'studio' && (
        <div className="space-y-4">
          <div className="glass-accent rounded-[28px] p-5 flex flex-col items-center text-center">
            <Emblem3D themeId={studio.themeId} size={168} interactive rings enabled={studio.motion3d} />
            <p className="font-display font-bold text-sm text-white mt-1">
              {THEMES[studio.themeId]?.name}
            </p>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Drag the 3D emblem above · Theme recolors the entire app &amp; 3D metal!
            </p>
          </div>

          <div className="glass-panel rounded-[24px] p-4 space-y-3">
            <h2 className="font-display font-bold text-sm text-white">App &amp; Emblem Color Theme</h2>
            <div className="grid grid-cols-2 gap-2.5">
              {THEME_LIST.map((th) => {
                const active = studio.themeId === th.id;
                return (
                  <button
                    key={th.id}
                    onClick={() => onUpdateStudio({ themeId: th.id })}
                    className={`p-3 rounded-2xl border text-left transition ${
                      active ? 'bg-white/[0.08]' : 'bg-white/[0.02] border-white/8 hover:bg-white/[0.05]'
                    }`}
                    style={active ? { borderColor: th.primary } : undefined}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex gap-1">
                        <span className="w-4 h-4 rounded-full" style={{ background: th.primary }} />
                        <span className="w-4 h-4 rounded-full" style={{ background: th.accent }} />
                      </div>
                      {active && <Check size={14} style={{ color: th.light }} />}
                    </div>
                    <p className="text-xs font-bold text-white">{th.name}</p>
                    <p className="text-[10px] text-slate-400 mt-0.5 leading-snug">{th.tagline}</p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="glass-panel rounded-[24px] p-4 space-y-3">
            <div className="flex items-center gap-2">
              <Volume2 size={15} style={{ color: t.primary }} />
              <h2 className="font-display font-bold text-sm text-white">Payment Success Chime</h2>
            </div>
            <div className="space-y-2">
              {SOUND_OPTIONS.map((s) => {
                const active = studio.soundId === s.id;
                return (
                  <button
                    key={s.id}
                    onClick={() => {
                      onUpdateStudio({ soundId: s.id });
                      playPaySound(s.id);
                    }}
                    className={`w-full p-3 rounded-2xl border flex items-center justify-between text-left transition ${
                      active ? 'bg-white/[0.08]' : 'bg-white/[0.02] border-white/8'
                    }`}
                    style={active ? { borderColor: t.primary } : undefined}
                  >
                    <div>
                      <p className="text-xs font-bold text-white">{s.name}</p>
                      <p className="text-[10px] text-slate-400">{s.desc}</p>
                    </div>
                    <span className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-white/[0.07] text-slate-200">
                      {active ? 'Active' : 'Test'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="glass-panel rounded-[24px] p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-bold text-white">3D WebGL Models &amp; Orbit Rings</p>
              <p className="text-[10px] text-slate-400 mt-0.5">Turn off to save battery on older phones</p>
            </div>
            <button
              onClick={() => onUpdateStudio({ motion3d: !studio.motion3d })}
              role="switch"
              aria-checked={studio.motion3d}
              className="w-11 h-6 rounded-full p-0.5 transition-colors"
              style={{ background: studio.motion3d ? t.primary : 'rgba(255,255,255,0.14)' }}
            >
              <span
                className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                  studio.motion3d ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
        </div>
      )}

      {/* ── GUJJARX FLEX MEMBERSHIP ── */}
      {sub === 'flex' && (
        <div className="space-y-4">
          <div
            className="relative overflow-hidden rounded-[28px] p-6 border"
            style={{
              background: `linear-gradient(135deg, ${t.primary}30 0%, #0E1117 55%, ${t.accent}20 100%)`,
              borderColor: `${t.primary}55`,
              boxShadow: `0 24px 50px -18px ${t.glow}`,
            }}
          >
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-[0.18em] bg-black/50 border border-white/15" style={{ color: t.light }}>
                <Crown size={12} /> GujjarX Flex
              </span>
              <span className="text-[10px] font-mono-num uppercase text-slate-300">
                {user.flexActive ? 'ACTIVE' : 'STANDARD'}
              </span>
            </div>
            <h2 className="font-display font-bold text-2xl text-white mt-4">
              2× Cashback &amp; Royal Studio Drops
            </h2>
            <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">
              Toggle Flex in Sandbox mode to test doubled cashback, doubled G-Coins &amp; exclusive Metallic Studio themes.
            </p>
            <button
              onClick={onToggleFlex}
              className="mt-5 w-full py-3.5 rounded-2xl font-display font-bold text-sm transition shadow-lg"
              style={{
                background: user.flexActive ? 'rgba(255,255,255,0.1)' : t.primary,
                color: user.flexActive ? '#FFFFFF' : t.onPrimary,
              }}
            >
              {user.flexActive ? 'Pause Flex Tier (Sandbox)' : 'Activate Flex Free (Sandbox)'}
            </button>
          </div>

          <div className="glass-panel rounded-[24px] p-4 space-y-3">
            {[
              ['2× Instant Cashback', 'Earn double cashback on UPI, bills & voucher orders'],
              ['2× G-Coins Multiplier', 'Every ₹20 paid yields twice the coins'],
              ['All 4 3D Metallic Themes', 'Gold, Crimson, Volt Cyber & Sapphire Ice unlocked'],
              ['Priority Scratch Drops', 'Bigger sandbox reward drops after payments'],
            ].map(([title, desc]) => (
              <div key={title} className="flex items-start gap-3">
                <div className="w-7 h-7 rounded-xl flex items-center justify-center shrink-0 mt-0.5" style={{ background: `${t.primary}22`, color: t.light }}>
                  <Sparkles size={13} />
                </div>
                <div>
                  <p className="text-xs font-bold text-white">{title}</p>
                  <p className="text-[11px] text-slate-400 mt-0.5">{desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── PROFILE & SECURITY ── */}
      {sub === 'profile' && (
        <div className="space-y-4">
          <div className="glass-panel rounded-[24px] p-4 flex items-center gap-3.5">
            <div
              className="w-14 h-14 rounded-2xl flex items-center justify-center font-display font-bold text-lg text-black shrink-0"
              style={{ background: t.primary, color: t.onPrimary }}
            >
              {user.avatarInitials}
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-display font-bold text-base text-white truncate">{user.name}</p>
              <p className="text-xs font-mono-num text-slate-400">+91 {user.phone}</p>
              <p className="text-[11px] font-mono-num truncate mt-0.5" style={{ color: t.light }}>
                {user.upiId}
              </p>
            </div>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[9px] font-bold uppercase tracking-wider bg-emerald-500/15 text-emerald-300 border border-emerald-500/25 shrink-0">
              <ShieldCheck size={11} /> Demo KYC
            </span>
          </div>

          <div className="glass-panel rounded-[24px] p-4 space-y-2.5">
            <h2 className="font-display font-bold text-sm text-white">Linked Bank Accounts (Demo)</h2>
            {banks.map((b) => (
              <div key={b.id} className="flex items-center justify-between p-3 rounded-2xl bg-white/[0.03] border border-white/6">
                <div>
                  <p className="text-xs font-bold text-white">{b.bankName}</p>
                  <p className="text-[10px] font-mono-num text-slate-400">{b.maskedNumber} · {b.ifsc}</p>
                </div>
                <p className="font-mono-num text-xs font-bold text-white">{formatINR(b.balancePaise, false)}</p>
              </div>
            ))}
          </div>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (oldPin.length !== 4 || newPin.length !== 4) return;
              setBusy(true);
              try {
                await onChangePin(oldPin, newPin);
                setOldPin('');
                setNewPin('');
              } finally {
                setBusy(false);
              }
            }}
            className="glass-panel rounded-[24px] p-4 space-y-3"
          >
            <div className="flex items-center gap-2">
              <KeyRound size={15} style={{ color: t.primary }} />
              <h2 className="font-display font-bold text-sm text-white">Change 4-Digit MPIN</h2>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="password"
                inputMode="numeric"
                value={oldPin}
                onChange={(e) => setOldPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                placeholder="Current PIN"
                className="px-3.5 py-2.5 rounded-2xl bg-white/[0.04] border border-white/10 font-mono-num text-sm text-white"
              />
              <input
                type="password"
                inputMode="numeric"
                value={newPin}
                onChange={(e) => setNewPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                placeholder="New PIN"
                className="px-3.5 py-2.5 rounded-2xl bg-white/[0.04] border border-white/10 font-mono-num text-sm text-white"
              />
            </div>
            <button
              type="submit"
              disabled={busy || oldPin.length !== 4 || newPin.length !== 4}
              className="w-full py-2.5 rounded-2xl font-display font-bold text-xs disabled:opacity-40"
              style={{ background: t.primary, color: t.onPrimary }}
            >
              Update MPIN
            </button>
          </form>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              onClick={exportCsv}
              className="py-3 rounded-2xl glass-panel hover:bg-white/[0.07] text-xs font-bold text-white inline-flex items-center justify-center gap-1.5"
            >
              <Download size={14} /> Export CSV
            </button>
            <button
              onClick={onLogout}
              className="py-3 rounded-2xl bg-rose-500/15 border border-rose-500/30 hover:bg-rose-500/25 text-xs font-bold text-rose-300 inline-flex items-center justify-center gap-1.5"
            >
              <LogOut size={14} /> Sign Out
            </button>
          </div>
        </div>
      )}

      {/* Voucher Purchase Modal */}
      {selectedVoucher && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-4" onClick={() => setSelectedVoucher(null)}>
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-[390px] rounded-[28px] bg-[#0B0E14] border border-white/10 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-display font-bold text-base text-white">{selectedVoucher.brand}</h3>
                <p className="text-xs text-slate-400">{selectedVoucher.tagline} (Sandbox code)</p>
              </div>
              <button onClick={() => setSelectedVoucher(null)} className="p-2 rounded-full bg-white/5 text-slate-300">
                <X size={16} />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {selectedVoucher.packs.map((pack) => (
                <button
                  key={pack.label}
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    try {
                      await onOrderVoucher({
                        brand: selectedVoucher.brand,
                        packLabel: pack.label,
                        amountPaise: pack.amountPaise,
                      });
                      setSelectedVoucher(null);
                    } finally {
                      setBusy(false);
                    }
                  }}
                  className="p-3.5 rounded-2xl bg-white/[0.04] hover:bg-white/[0.09] border border-white/10 text-left transition"
                >
                  <p className="text-xs font-bold text-white">{pack.label}</p>
                  <p className="text-sm font-mono-num font-bold mt-1" style={{ color: t.light }}>
                    {formatCompactINR(pack.amountPaise)}
                  </p>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Bill Payment Modal */}
      {billModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-4" onClick={() => setBillModal(null)}>
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={async (e) => {
              e.preventDefault();
              if (!billRef.trim()) return;
              setBusy(true);
              try {
                await onOrderRecharge({
                  amountPaise: billModal.amountPaise,
                  title: billModal.title,
                  provider: billModal.provider,
                  target: billRef.trim(),
                  category: 'bill',
                });
                setBillModal(null);
              } finally {
                setBusy(false);
              }
            }}
            className="w-full max-w-[380px] rounded-[28px] bg-[#0B0E14] border border-white/10 p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-display font-bold text-base text-white">{billModal.title}</h3>
                <p className="text-xs text-slate-400">{billModal.provider}</p>
              </div>
              <button type="button" onClick={() => setBillModal(null)} className="p-2 rounded-full bg-white/5 text-slate-300">
                <X size={16} />
              </button>
            </div>
            <input
              value={billRef}
              onChange={(e) => setBillRef(e.target.value)}
              placeholder={billModal.placeholder}
              required
              className="w-full px-4 py-3 rounded-2xl bg-white/[0.04] border border-white/10 text-sm text-white"
            />
            <button
              type="submit"
              disabled={busy}
              className="w-full py-3.5 rounded-2xl font-display font-bold text-sm"
              style={{ background: t.primary, color: t.onPrimary }}
            >
              Pay Bill {formatCompactINR(billModal.amountPaise)}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
