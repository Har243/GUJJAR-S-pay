import { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, Loader2, ShieldCheck, Sparkles, UserPlus } from 'lucide-react';
import { THEMES } from '../lib/themes';
import type { ThemeId } from '../types/app';
import { Emblem3D } from '../components/three/Emblem3D';

interface AuthScreenProps {
  themeId: ThemeId;
  apiOnline: boolean;
  onLogin: (phone: string, pin: string) => Promise<void>;
  onRegister: (name: string, phone: string, pin: string) => Promise<void>;
}

export function AuthScreen({ themeId, apiOnline, onLogin, onRegister }: AuthScreenProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('9876543210');
  const [pin, setPin] = useState('1234');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const t = THEMES[themeId] || THEMES['obsidian-gold'];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      if (mode === 'login') {
        await onLogin(phone, pin);
      } else {
        await onRegister(name, phone, pin);
      }
    } catch (err) {
      setError((err as Error).message || 'Authentication failed');
    } finally {
      setLoading(false);
    }
  };

  const quickDemo = async () => {
    setError(null);
    setPhone('9876543210');
    setPin('1234');
    setLoading(true);
    try {
      await onLogin('9876543210', '1234');
    } catch (err) {
      setError((err as Error).message || 'Could not sign in');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-dvh flex flex-col justify-between px-5 py-6 app-shell-bg">
      {/* Top status bar */}
      <div className="flex items-center justify-between safe-top">
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-bold tracking-[0.16em] uppercase bg-white/[0.06] border border-white/10 text-amber-300">
          <span className={`w-1.5 h-1.5 rounded-full ${apiOnline ? 'bg-emerald-400' : 'bg-amber-400'}`} />
          {apiOnline ? 'Sandbox · SQLite DB' : 'Sandbox · Offline'}
        </span>
        <span className="text-[11px] font-mono-num text-slate-400">v1.0</span>
      </div>

      {/* Hero 3D Emblem Showcase */}
      <div className="flex flex-col items-center text-center my-3">
        <div className="relative flex items-center justify-center">
          <div
            className="absolute w-44 h-44 rounded-full blur-3xl opacity-30 pointer-events-none"
            style={{ background: t.primary }}
          />
          <Emblem3D themeId={themeId} size={196} interactive rings />
        </div>
        <motion.div
          initial={{ y: 12, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ duration: 0.45 }}
          className="mt-1"
        >
          <h1
            className="font-display font-bold text-3xl tracking-[0.12em] uppercase"
            style={{
              background: `linear-gradient(120deg, #FFFFFF, ${t.light} 55%, ${t.primary})`,
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
            }}
          >
            GUJJAR&apos;S PAY
          </h1>
          <p className="text-xs text-slate-400 mt-1.5 max-w-[290px] mx-auto leading-relaxed">
            Lightning-fast UPI sandbox, 3D numberless card, savings Keeper, DigiGold &amp; gaming drops.
          </p>
        </motion.div>
      </div>

      {/* Auth card */}
      <motion.div
        initial={{ y: 20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.45, delay: 0.1 }}
        className="glass-panel rounded-[28px] p-5 space-y-4"
      >
        <div className="grid grid-cols-2 p-1 rounded-2xl bg-black/40 border border-white/8">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError(null);
            }}
            className={`py-2 rounded-xl text-xs font-bold transition ${
              mode === 'login' ? 'text-black shadow' : 'text-slate-400 hover:text-white'
            }`}
            style={mode === 'login' ? { background: t.primary, color: t.onPrimary } : undefined}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setPhone('');
              setPin('');
              setError(null);
            }}
            className={`py-2 rounded-xl text-xs font-bold transition ${
              mode === 'register' ? 'text-black shadow' : 'text-slate-400 hover:text-white'
            }`}
            style={mode === 'register' ? { background: t.primary, color: t.onPrimary } : undefined}
          >
            New Account
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          {mode === 'register' && (
            <div>
              <label className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Full Name</label>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                placeholder="e.g., Arjun Gujjar"
                className="w-full mt-1 px-4 py-3 rounded-2xl bg-white/[0.04] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400/60"
              />
            </div>
          )}

          <div>
            <label className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Mobile Number</label>
            <div className="relative mt-1">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-xs font-mono-num text-slate-400">+91</span>
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                inputMode="numeric"
                required
                placeholder="9876543210"
                className="w-full pl-12 pr-4 py-3 rounded-2xl bg-white/[0.04] border border-white/10 text-sm font-mono-num text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400/60"
              />
            </div>
          </div>

          <div>
            <label className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">4-Digit MPIN</label>
            <input
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
              type="password"
              inputMode="numeric"
              required
              placeholder="••••"
              className="w-full mt-1 px-4 py-3 rounded-2xl bg-white/[0.04] border border-white/10 text-sm font-mono-num tracking-[0.4em] text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400/60"
            />
          </div>

          {error && <p className="text-xs text-rose-400 text-center">{error}</p>}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3.5 rounded-2xl font-display font-bold text-sm tracking-wide flex items-center justify-center gap-2 shadow-lg transition disabled:opacity-60"
            style={{ background: t.primary, color: t.onPrimary }}
          >
            {loading ? (
              <Loader2 size={17} className="animate-spin" />
            ) : mode === 'login' ? (
              <>
                Enter GUJJAR&apos;S PAY <ArrowRight size={16} />
              </>
            ) : (
              <>
                Create Sandbox Wallet <UserPlus size={16} />
              </>
            )}
          </button>
        </form>

        {mode === 'login' && (
          <button
            type="button"
            onClick={quickDemo}
            disabled={loading}
            className="w-full py-2.5 rounded-2xl border border-white/10 bg-white/[0.03] hover:bg-white/[0.07] text-xs font-semibold text-slate-200 inline-flex items-center justify-center gap-1.5 transition"
          >
            <Sparkles size={13} style={{ color: t.primary }} /> Instant Demo Login (9876543210 · PIN 1234)
          </button>
        )}
      </motion.div>

      <div className="flex items-start gap-2 text-[10px] text-slate-500 px-2 mt-3 safe-bottom leading-relaxed">
        <ShieldCheck size={14} className="shrink-0 mt-0.5 text-amber-400/70" />
        <p>
          Demo / Sandbox edition backed by your local SQLite database. No real bank accounts, cards, or live NPCI UPI transfers occur.
        </p>
      </div>
    </div>
  );
}
