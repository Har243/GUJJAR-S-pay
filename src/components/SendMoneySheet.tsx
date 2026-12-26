import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, CreditCard, Landmark, ShieldCheck, Wallet, X } from 'lucide-react';
import { playTapHaptic } from '../lib/sounds';
import { formatINR, THEMES } from '../lib/themes';
import type { BankAccount, Contact, ThemeId, VirtualCard } from '../types/app';
import { PinPad } from './PinPad';

export interface SendPrefill {
  name?: string;
  upiId?: string;
  amountPaise?: number;
  note?: string;
  category?: string;
}

interface SendMoneySheetProps {
  open: boolean;
  prefill: SendPrefill | null;
  contacts: Contact[];
  walletPaise: number;
  banks: BankAccount[];
  card: VirtualCard | null;
  themeId: ThemeId;
  onClose: () => void;
  onSubmit: (payload: {
    amountPaise: number;
    recipientName: string;
    recipientUpi: string;
    source: 'WALLET' | 'BANK' | 'CARD';
    category: string;
    note: string;
    pin: string;
  }) => Promise<void>;
}

export function SendMoneySheet({
  open,
  prefill,
  contacts,
  walletPaise,
  banks,
  card,
  themeId,
  onClose,
  onSubmit,
}: SendMoneySheetProps) {
  const [step, setStep] = useState<'recipient' | 'amount' | 'pin'>('recipient');
  const [recipientName, setRecipientName] = useState('');
  const [recipientUpi, setRecipientUpi] = useState('');
  const [category, setCategory] = useState('transfer');
  const [amountInput, setAmountInput] = useState('');
  const [note, setNote] = useState('');
  const [source, setSource] = useState<'WALLET' | 'BANK' | 'CARD'>('WALLET');
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const t = THEMES[themeId] || THEMES['obsidian-gold'];

  useEffect(() => {
    if (!open) return;
    setError(null);
    setPin('');
    setSubmitting(false);
    setSource('WALLET');
    if (prefill?.upiId) {
      setRecipientName(prefill.name || prefill.upiId.split('@')[0]);
      setRecipientUpi(prefill.upiId);
      setCategory(prefill.category || 'transfer');
      setAmountInput(prefill.amountPaise ? String(prefill.amountPaise / 100) : '');
      setNote(prefill.note || '');
      setStep('amount');
    } else {
      setRecipientName('');
      setRecipientUpi('');
      setCategory('transfer');
      setAmountInput('');
      setNote('');
      setStep('recipient');
    }
  }, [open, prefill]);

  const amountPaise = Math.round(Number(amountInput || 0) * 100);
  const primaryBank = banks.find((b) => b.isPrimary) || banks[0];

  const handleConfirmPin = async (enteredPin: string) => {
    setError(null);
    setSubmitting(true);
    try {
      await onSubmit({
        amountPaise,
        recipientName: recipientName.trim() || recipientUpi.split('@')[0],
        recipientUpi: recipientUpi.trim(),
        source,
        category,
        note: note.trim(),
        pin: enteredPin,
      });
    } catch (e) {
      setError((e as Error).message || 'Payment failed');
      setPin('');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center"
          onClick={onClose}
        >
          <motion.div
            initial={{ y: 90, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 90, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 290, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[430px] max-h-[92dvh] overflow-y-auto no-scrollbar rounded-t-[30px] sm:rounded-[30px] bg-[#0B0E14] border border-white/10 p-5 pb-7 shadow-2xl"
          >
            {/* Header */}
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                {step !== 'recipient' && (
                  <button
                    onClick={() => {
                      setError(null);
                      setStep(step === 'pin' ? 'amount' : 'recipient');
                    }}
                    className="p-2 rounded-full bg-white/5 hover:bg-white/10 text-slate-200"
                    aria-label="Back"
                  >
                    <ArrowLeft size={16} />
                  </button>
                )}
                <div>
                  <h2 className="font-display font-bold text-lg text-white leading-tight">
                    {step === 'recipient' ? 'Send Money' : step === 'amount' ? 'Enter Amount' : 'Confirm MPIN'}
                  </h2>
                  <p className="text-[11px] text-amber-300/80">Sandbox UPI Transfer · Demo MPIN: 1234</p>
                </div>
              </div>
              <button
                onClick={onClose}
                className="p-2 rounded-full bg-white/5 hover:bg-white/10 text-slate-300"
                aria-label="Close"
              >
                <X size={17} />
              </button>
            </div>

            {step === 'recipient' && (
              <div className="space-y-4">
                <div>
                  <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    UPI ID or 10-digit Mobile
                  </label>
                  <div className="mt-1.5 flex gap-2">
                    <input
                      value={recipientUpi}
                      onChange={(e) => setRecipientUpi(e.target.value)}
                      placeholder="name@gpaysandbox or 9876543210"
                      className="flex-1 px-4 py-3 rounded-2xl bg-white/[0.04] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400/60"
                    />
                    <button
                      disabled={!recipientUpi.trim()}
                      onClick={() => {
                        playTapHaptic();
                        const raw = recipientUpi.trim();
                        const cleanUpi = /^\d{10}$/.test(raw) ? `${raw}@gpaysandbox` : raw;
                        setRecipientUpi(cleanUpi);
                        setRecipientName(recipientName || cleanUpi.split('@')[0]);
                        setStep('amount');
                      }}
                      className="px-4 rounded-2xl font-bold text-sm disabled:opacity-35 transition"
                      style={{ background: t.primary, color: t.onPrimary }}
                    >
                      <ArrowRight size={18} />
                    </button>
                  </div>
                </div>

                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2.5">
                    Saved Contacts &amp; Merchants
                  </p>
                  <div className="space-y-1.5 max-h-[340px] overflow-y-auto no-scrollbar">
                    {contacts.map((c) => (
                      <button
                        key={c.id}
                        onClick={() => {
                          playTapHaptic();
                          setRecipientName(c.name);
                          setRecipientUpi(c.upiId);
                          setCategory(c.isMerchant ? 'food' : 'transfer');
                          setStep('amount');
                        }}
                        className="w-full flex items-center gap-3 p-3 rounded-2xl bg-white/[0.03] hover:bg-white/[0.07] border border-white/6 text-left transition"
                      >
                        <div
                          className="w-10 h-10 rounded-full flex items-center justify-center text-xs font-bold text-black shrink-0"
                          style={{ background: c.color }}
                        >
                          {c.initials}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold text-white truncate">{c.name}</p>
                          <p className="text-[11px] font-mono-num text-slate-400 truncate">{c.upiId}</p>
                        </div>
                        <span className="text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-full bg-white/5 text-slate-400">
                          {c.isMerchant ? 'Shop' : 'Peer'}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {step === 'amount' && (
              <div className="space-y-4">
                <div className="flex items-center gap-3 p-3 rounded-2xl bg-white/[0.04] border border-white/8">
                  <div
                    className="w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm shrink-0"
                    style={{ background: `${t.primary}28`, color: t.light }}
                  >
                    {(recipientName || 'U')[0].toUpperCase()}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-white truncate">{recipientName}</p>
                    <p className="text-[11px] font-mono-num text-slate-400 truncate">{recipientUpi}</p>
                  </div>
                  <ShieldCheck size={17} className="text-emerald-400 shrink-0" />
                </div>

                {/* Amount display */}
                <div className="text-center py-3">
                  <div className="inline-flex items-center justify-center gap-1 border-b-2 pb-1 px-3" style={{ borderColor: t.primary }}>
                    <span className="font-display font-bold text-3xl text-slate-400">₹</span>
                    <input
                      type="number"
                      inputMode="decimal"
                      min="1"
                      max="100000"
                      value={amountInput}
                      onChange={(e) => setAmountInput(e.target.value)}
                      placeholder="0"
                      autoFocus
                      className="w-40 bg-transparent text-center font-display font-bold text-4xl text-white tabular-nums focus:outline-none placeholder:text-slate-600"
                    />
                  </div>
                  <div className="flex items-center justify-center gap-2 mt-3 flex-wrap">
                    {[100, 250, 500, 1000, 2500].map((v) => (
                      <button
                        key={v}
                        onClick={() => {
                          playTapHaptic();
                          setAmountInput(String(v));
                        }}
                        className="px-3 py-1 rounded-full text-xs font-semibold bg-white/[0.06] hover:bg-white/[0.12] border border-white/8 text-slate-200"
                      >
                        ₹{v}
                      </button>
                    ))}
                  </div>
                </div>

                <input
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Add a note (optional)"
                  maxLength={80}
                  className="w-full px-4 py-2.5 rounded-2xl bg-white/[0.04] border border-white/8 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400/50"
                />

                {/* Payment source */}
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
                    Pay Using
                  </p>
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      onClick={() => setSource('WALLET')}
                      className={`p-2.5 rounded-2xl border text-left transition ${
                        source === 'WALLET' ? 'bg-white/[0.08]' : 'bg-white/[0.02] border-white/8'
                      }`}
                      style={source === 'WALLET' ? { borderColor: t.primary } : undefined}
                    >
                      <Wallet size={15} style={{ color: t.primary }} />
                      <p className="text-[11px] font-bold text-white mt-1">GP Wallet</p>
                      <p className="text-[10px] font-mono-num text-slate-400 truncate">{formatINR(walletPaise, false)}</p>
                    </button>
                    <button
                      onClick={() => setSource('BANK')}
                      className={`p-2.5 rounded-2xl border text-left transition ${
                        source === 'BANK' ? 'bg-white/[0.08]' : 'bg-white/[0.02] border-white/8'
                      }`}
                      style={source === 'BANK' ? { borderColor: t.primary } : undefined}
                    >
                      <Landmark size={15} className="text-sky-400" />
                      <p className="text-[11px] font-bold text-white mt-1">Bank UPI</p>
                      <p className="text-[10px] font-mono-num text-slate-400 truncate">
                        {primaryBank ? primaryBank.maskedNumber : 'Demo'}
                      </p>
                    </button>
                    <button
                      onClick={() => setSource('CARD')}
                      className={`p-2.5 rounded-2xl border text-left transition ${
                        source === 'CARD' ? 'bg-white/[0.08]' : 'bg-white/[0.02] border-white/8'
                      }`}
                      style={source === 'CARD' ? { borderColor: t.primary } : undefined}
                    >
                      <CreditCard size={15} className="text-violet-400" />
                      <p className="text-[11px] font-bold text-white mt-1">GujjarX</p>
                      <p className="text-[10px] font-mono-num text-slate-400 truncate">
                        {card?.frozen ? 'Frozen' : `••${card?.last4 || '0000'}`}
                      </p>
                    </button>
                  </div>
                </div>

                {error && <p className="text-xs text-rose-400 text-center">{error}</p>}

                <button
                  disabled={!amountPaise || amountPaise < 100}
                  onClick={() => {
                    playTapHaptic();
                    setError(null);
                    setStep('pin');
                  }}
                  className="w-full py-3.5 rounded-2xl font-display font-bold text-sm tracking-wide disabled:opacity-35 shadow-lg transition"
                  style={{ background: t.primary, color: t.onPrimary }}
                >
                  Proceed to Pay {amountPaise >= 100 ? formatINR(amountPaise) : ''}
                </button>
              </div>
            )}

            {step === 'pin' && (
              <div className="space-y-4">
                <div className="text-center">
                  <p className="text-xs text-slate-400">Paying {recipientName}</p>
                  <p className="font-display font-bold text-3xl text-white tabular-nums mt-0.5">
                    {formatINR(amountPaise)}
                  </p>
                </div>
                <PinPad
                  value={pin}
                  onChange={setPin}
                  onComplete={handleConfirmPin}
                  loading={submitting}
                  error={error}
                  themeId={themeId}
                />
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
