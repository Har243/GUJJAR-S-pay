import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  CheckCircle2,
  Compass,
  CreditCard,
  Home,
  QrCode,
  TrendingUp,
  X,
} from 'lucide-react';
import { api, getToken, setToken } from './lib/api';
import { playPaySound, playTapHaptic } from './lib/sounds';
import { applyThemeVars, formatCompactINR, formatINR, formatTimeAgo, THEMES } from './lib/themes';
import type {
  AppBootstrap,
  AppTab,
  Contact,
  ScratchReward,
  SoundId,
  ThemeId,
  Transaction,
} from './types/app';
import { AuthScreen } from './pages/AuthScreen';
import { HomeTab } from './pages/HomeTab';
import { CardTab } from './pages/CardTab';
import { GrowTab } from './pages/GrowTab';
import { HubTab } from './pages/HubTab';
import { Emblem3D } from './components/three/Emblem3D';
import { QrScannerModal } from './components/QrScannerModal';
import { SendMoneySheet, type SendPrefill } from './components/SendMoneySheet';
import { PaymentSuccessModal } from './components/PaymentSuccessModal';
import { ScratchCardModal } from './components/ScratchCardModal';

export function App() {
  const [booting, setBooting] = useState(true);
  const [apiOnline, setApiOnline] = useState(false);
  const [data, setData] = useState<AppBootstrap | null>(null);
  const [activeTab, setActiveTab] = useState<AppTab>('home');
  const [subTarget, setSubTarget] = useState<string | undefined>(undefined);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [sendOpen, setSendOpen] = useState(false);
  const [sendPrefill, setSendPrefill] = useState<SendPrefill | null>(null);
  const [addMoneyOpen, setAddMoneyOpen] = useState(false);
  const [addAmt, setAddAmt] = useState('2000');
  const [notifOpen, setNotifOpen] = useState(false);
  const [receiptTx, setReceiptTx] = useState<Transaction | null>(null);
  const [receiptHasReward, setReceiptHasReward] = useState(false);
  const [activeReward, setActiveReward] = useState<ScratchReward | null>(null);
  const [toast, setToast] = useState<{ id: number; msg: string; err?: boolean } | null>(null);

  const activeTheme: ThemeId = data?.studio.themeId || 'obsidian-gold';
  const t = THEMES[activeTheme] || THEMES['obsidian-gold'];

  useEffect(() => {
    applyThemeVars(activeTheme);
  }, [activeTheme]);

  const showToast = useCallback((msg: string, err = false) => {
    const id = Date.now();
    setToast({ id, msg, err });
    setTimeout(() => {
      setToast((cur) => (cur?.id === id ? null : cur));
    }, 2800);
  }, []);

  // Initial health check + session restore
  useEffect(() => {
    const start = Date.now();
    (async () => {
      try {
        await api.health();
        setApiOnline(true);
      } catch {
        setApiOnline(false);
      }
      if (getToken()) {
        try {
          const boot = await api.bootstrap();
          setData(boot);
          setApiOnline(true);
        } catch {
          setToken(null);
        }
      }
      const elapsed = Date.now() - start;
      const wait = Math.max(0, 1200 - elapsed);
      setTimeout(() => setBooting(false), wait);
    })();
  }, []);

  const handleLogin = async (phone: string, pin: string) => {
    const res = await api.login(phone, pin);
    setToken(res.token);
    setData(res.data);
    setActiveTab('home');
    setApiOnline(true);
    playPaySound(res.data.studio.soundId);
  };

  const handleRegister = async (name: string, phone: string, pin: string) => {
    const res = await api.register(name, phone, pin);
    setToken(res.token);
    setData(res.data);
    setActiveTab('home');
    setApiOnline(true);
    playPaySound(res.data.studio.soundId);
  };

  const handleLogout = async () => {
    try {
      await api.logout();
    } catch {
      // ignore
    }
    setToken(null);
    setData(null);
    setActiveTab('home');
  };

  const openSend = (contact?: Contact) => {
    setSendPrefill(
      contact
        ? {
            name: contact.name,
            upiId: contact.upiId,
            category: contact.isMerchant ? 'food' : 'transfer',
          }
        : null
    );
    setSendOpen(true);
  };

  const handleQrScan = useCallback((payload: { name: string; upiId: string; amountPaise?: number; note?: string; category?: string }) => {
    setScannerOpen(false);
    setSendPrefill(payload);
    setSendOpen(true);
  }, []);

  const handleSendSubmit = async (payload: {
    amountPaise: number;
    recipientName: string;
    recipientUpi: string;
    source: 'WALLET' | 'BANK' | 'CARD';
    category: string;
    note: string;
    pin: string;
  }) => {
    const res = await api.sendPayment(payload);
    setData(res.data);
    setSendOpen(false);
    setReceiptHasReward(Boolean(res.rewardId));
    setReceiptTx(res.tx);
    playPaySound(res.data.studio.soundId);
  };

  const handleAddMoney = async () => {
    const paise = Math.round(Number(addAmt || 0) * 100);
    if (paise < 100) return showToast('Enter at least ₹1', true);
    try {
      const res = await api.addMoney(paise);
      setData(res.data);
      setAddMoneyOpen(false);
      playPaySound(res.data.studio.soundId);
      showToast(`Added ${formatCompactINR(paise)} to GP Wallet!`);
    } catch (e) {
      showToast((e as Error).message, true);
    }
  };

  const handleUpdateCard = async (patch: {
    frozen?: boolean;
    onlineEnabled?: boolean;
    contactlessEnabled?: boolean;
    atmEnabled?: boolean;
    dailyLimitPaise?: number;
    cardStyle?: ThemeId;
  }) => {
    try {
      const res = await api.updateCard(patch);
      setData(res.data);
      playTapHaptic();
      if (typeof patch.frozen === 'boolean') {
        showToast(patch.frozen ? 'Card frozen safely' : 'Card unfrozen & active');
      } else if (patch.cardStyle) {
        showToast('Card finish updated');
      }
    } catch (e) {
      showToast((e as Error).message, true);
    }
  };

  const handleUpdateStudio = async (patch: { themeId?: ThemeId; soundId?: SoundId; motion3d?: boolean; hideBalance?: boolean }) => {
    try {
      const res = await api.updateStudio(patch);
      setData(res.data);
      if (patch.themeId) showToast(`Theme: ${THEMES[patch.themeId].name}`);
    } catch (e) {
      showToast((e as Error).message, true);
    }
  };

  const handleNavigate = (tab: AppTab, sub?: string) => {
    playTapHaptic();
    setSubTarget(sub);
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-dvh desktop-stage-bg flex justify-center">
      {/* Centered mobile-first shell on desktop, full-bleed on phones/APK */}
      <div className="relative w-full max-w-[440px] min-h-dvh app-shell-bg sm:border-x sm:border-white/[0.06] sm:shadow-[0_0_90px_rgba(0,0,0,0.85)] overflow-x-hidden">
        {/* ── Splash Boot Curtain ── */}
        <AnimatePresence>
          {booting && (
            <motion.div
              initial={{ opacity: 1 }}
              exit={{ opacity: 0, scale: 1.04 }}
              transition={{ duration: 0.45 }}
              onClick={() => setBooting(false)}
              className="fixed inset-0 z-[80] bg-[#06070A] flex flex-col items-center justify-center cursor-pointer"
            >
              <div
                className="absolute w-56 h-56 rounded-full blur-3xl opacity-30"
                style={{ background: t.primary }}
              />
              <Emblem3D themeId={activeTheme} size={184} interactive={false} rings />
              <motion.p
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.25 }}
                className="font-display font-bold text-2xl tracking-[0.18em] text-white mt-2"
              >
                GUJJAR&apos;S PAY
              </motion.p>
              <motion.p
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.45 }}
                className="text-[10px] uppercase tracking-[0.28em] text-amber-300/75 mt-1.5"
              >
                Lightning Wallet · 3D Edition
              </motion.p>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ── Main Content ── */}
        {!data ? (
          <AuthScreen
            themeId={activeTheme}
            apiOnline={apiOnline}
            onLogin={handleLogin}
            onRegister={handleRegister}
          />
        ) : (
          <>
            <main className="min-h-dvh">
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeTab}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.2 }}
                >
                  {activeTab === 'home' && (
                    <HomeTab
                      data={data}
                      onToggleHide={() => handleUpdateStudio({ hideBalance: !data.studio.hideBalance })}
                      onOpenScanner={() => setScannerOpen(true)}
                      onOpenSend={openSend}
                      onOpenAddMoney={() => setAddMoneyOpen(true)}
                      onOpenReward={(r) => setActiveReward(r)}
                      onOpenReceipt={(tx) => {
                        setReceiptHasReward(false);
                        setReceiptTx(tx);
                      }}
                      onOpenNotifications={() => {
                        setNotifOpen(true);
                        if (data.notifications.some((n) => !n.isRead)) {
                          api.markAllRead().then((r) => setData(r.data)).catch(() => {});
                        }
                      }}
                      onNavigate={handleNavigate}
                    />
                  )}

                  {activeTab === 'card' && (
                    <CardTab
                      data={data}
                      onUpdateCard={handleUpdateCard}
                      onToast={showToast}
                      onOpenReceipt={(tx) => {
                        setReceiptHasReward(false);
                        setReceiptTx(tx);
                      }}
                    />
                  )}

                  {activeTab === 'grow' && (
                    <GrowTab
                      data={data}
                      initialSub={subTarget}
                      onCreateGoal={async (b) => {
                        try {
                          const r = await api.createGoal(b);
                          setData(r.data);
                          showToast('Keeper vault created!');
                        } catch (e) {
                          showToast((e as Error).message, true);
                        }
                      }}
                      onFundGoal={async (id, amt) => {
                        try {
                          const r = await api.fundGoal(id, amt);
                          setData(r.data);
                          playPaySound(r.data.studio.soundId);
                          showToast(`Added ${formatCompactINR(amt)} to Keeper!`);
                        } catch (e) {
                          showToast((e as Error).message, true);
                        }
                      }}
                      onWithdrawGoal={async (id, amt) => {
                        try {
                          const r = await api.withdrawGoal(id, amt);
                          setData(r.data);
                          showToast(`Withdrew ${formatCompactINR(amt)} to Wallet`);
                        } catch (e) {
                          showToast((e as Error).message, true);
                        }
                      }}
                      onBuyGold={async (amt) => {
                        try {
                          const r = await api.buyGold(amt);
                          setData(r.data);
                          playPaySound(r.data.studio.soundId);
                          showToast(`Bought ${formatCompactINR(amt)} of 24K DigiGold`);
                        } catch (e) {
                          showToast((e as Error).message, true);
                        }
                      }}
                      onSellGold={async (mg) => {
                        try {
                          const r = await api.sellGold(mg);
                          setData(r.data);
                          showToast(`Sold ${(mg / 1000).toFixed(3)}g DigiGold`);
                        } catch (e) {
                          showToast((e as Error).message, true);
                        }
                      }}
                    />
                  )}

                  {activeTab === 'hub' && (
                    <HubTab
                      data={data}
                      initialSub={subTarget}
                      onOrderRecharge={async (b) => {
                        try {
                          const r = await api.orderRecharge(b);
                          setData(r.data);
                          setReceiptHasReward(false);
                          setReceiptTx(r.tx);
                          playPaySound(r.data.studio.soundId);
                        } catch (e) {
                          showToast((e as Error).message, true);
                        }
                      }}
                      onOrderVoucher={async (b) => {
                        try {
                          const r = await api.orderVoucher(b);
                          setData(r.data);
                          setReceiptHasReward(false);
                          setReceiptTx(r.tx);
                          playPaySound(r.data.studio.soundId);
                        } catch (e) {
                          showToast((e as Error).message, true);
                        }
                      }}
                      onUpdateStudio={handleUpdateStudio}
                      onToggleFlex={async () => {
                        try {
                          const r = await api.toggleFlex();
                          setData(r.data);
                          showToast(r.data.user.flexActive ? 'GujjarX Flex Activated!' : 'Flex Paused');
                        } catch (e) {
                          showToast((e as Error).message, true);
                        }
                      }}
                      onChangePin={async (oldPin, newPin) => {
                        try {
                          await api.changePin(oldPin, newPin);
                          showToast('MPIN updated successfully!');
                        } catch (e) {
                          showToast((e as Error).message, true);
                        }
                      }}
                      onLogout={handleLogout}
                      onToast={showToast}
                    />
                  )}
                </motion.div>
              </AnimatePresence>
            </main>

            {/* ── Bottom Floating Navigation Dock with Elevated Scan FAB ── */}
            <nav
              aria-label="Primary Navigation"
              className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[440px] z-30 safe-bottom px-3 pt-2"
            >
              <div className="relative rounded-[28px] bg-[#0B0E14]/92 backdrop-blur-2xl border border-white/10 shadow-[0_-8px_36px_rgba(0,0,0,0.65)] grid grid-cols-5 items-center px-1.5 py-1.5">
                {[
                  { id: 'home', label: 'Home', icon: <Home size={19} /> },
                  { id: 'card', label: 'Card', icon: <CreditCard size={19} /> },
                ].map((item) => {
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => handleNavigate(item.id as AppTab)}
                      className="relative flex flex-col items-center justify-center gap-0.5 py-2 rounded-2xl transition"
                    >
                      {active && (
                        <motion.span
                          layoutId="navPill"
                          className="absolute inset-x-1.5 inset-y-0.5 rounded-2xl bg-white/[0.08]"
                          transition={{ type: 'spring', stiffness: 360, damping: 30 }}
                        />
                      )}
                      <span className="relative z-10" style={{ color: active ? t.light : '#94A3B8' }}>
                        {item.icon}
                      </span>
                      <span className={`relative z-10 text-[10px] font-semibold ${active ? 'text-white' : 'text-slate-400'}`}>
                        {item.label}
                      </span>
                    </button>
                  );
                })}

                {/* Center Elevated QR Scan FAB */}
                <div className="flex items-center justify-center">
                  <button
                    onClick={() => {
                      playTapHaptic();
                      setScannerOpen(true);
                    }}
                    aria-label="Scan and Pay"
                    className="-mt-7 w-14 h-14 rounded-full flex items-center justify-center border-4 border-[#06070A] shadow-2xl active:scale-95 transition"
                    style={{
                      background: `linear-gradient(135deg, ${t.light}, ${t.primary})`,
                      color: t.onPrimary,
                      boxShadow: `0 10px 26px -4px ${t.glow}`,
                    }}
                  >
                    <QrCode size={25} strokeWidth={2.4} />
                  </button>
                </div>

                {[
                  { id: 'grow', label: 'Grow', icon: <TrendingUp size={19} /> },
                  { id: 'hub', label: 'Explore', icon: <Compass size={19} /> },
                ].map((item) => {
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => handleNavigate(item.id as AppTab)}
                      className="relative flex flex-col items-center justify-center gap-0.5 py-2 rounded-2xl transition"
                    >
                      {active && (
                        <motion.span
                          layoutId="navPill"
                          className="absolute inset-x-1.5 inset-y-0.5 rounded-2xl bg-white/[0.08]"
                          transition={{ type: 'spring', stiffness: 360, damping: 30 }}
                        />
                      )}
                      <span className="relative z-10" style={{ color: active ? t.light : '#94A3B8' }}>
                        {item.icon}
                      </span>
                      <span className={`relative z-10 text-[10px] font-semibold ${active ? 'text-white' : 'text-slate-400'}`}>
                        {item.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </nav>

            {/* ── Modals & Sheets ── */}
            <QrScannerModal
              open={scannerOpen}
              themeId={activeTheme}
              onClose={() => setScannerOpen(false)}
              onScan={handleQrScan}
            />

            <SendMoneySheet
              open={sendOpen}
              prefill={sendPrefill}
              contacts={data.contacts}
              walletPaise={data.user.walletPaise}
              banks={data.banks}
              card={data.card}
              themeId={activeTheme}
              onClose={() => setSendOpen(false)}
              onSubmit={handleSendSubmit}
            />

            <PaymentSuccessModal
              tx={receiptTx}
              themeId={activeTheme}
              motion3d={data.studio.motion3d}
              hasReward={receiptHasReward}
              onClose={() => setReceiptTx(null)}
            />

            <ScratchCardModal
              reward={activeReward}
              themeId={activeTheme}
              onClaim={async (id) => {
                try {
                  const r = await api.claimReward(id);
                  setData(r.data);
                  playPaySound(r.data.studio.soundId);
                  showToast('Reward credited to your account!');
                } catch (e) {
                  showToast((e as Error).message, true);
                }
              }}
              onClose={() => setActiveReward(null)}
            />

            {/* Add Money Sheet */}
            <AnimatePresence>
              {addMoneyOpen && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  onClick={() => setAddMoneyOpen(false)}
                  className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-4"
                >
                  <motion.div
                    initial={{ y: 60, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    exit={{ y: 60, opacity: 0 }}
                    onClick={(e) => e.stopPropagation()}
                    className="w-full max-w-[390px] rounded-[28px] bg-[#0B0E14] border border-white/10 p-5 space-y-4"
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="font-display font-bold text-base text-white">Add Money to Wallet</h3>
                        <p className="text-[11px] text-slate-400">
                          From {data.banks[0]?.bankName || 'Demo Bank'} ({formatINR(data.banks[0]?.balancePaise || 0, false)})
                        </p>
                      </div>
                      <button onClick={() => setAddMoneyOpen(false)} className="p-2 rounded-full bg-white/5 text-slate-300">
                        <X size={16} />
                      </button>
                    </div>
                    <input
                      type="number"
                      min="1"
                      max="50000"
                      value={addAmt}
                      onChange={(e) => setAddAmt(e.target.value)}
                      className="w-full px-4 py-3.5 rounded-2xl bg-white/[0.04] border border-white/10 font-display font-bold text-2xl text-white text-center tabular-nums focus:outline-none focus:border-amber-400/60"
                    />
                    <div className="flex gap-2">
                      {['500', '1000', '2000', '5000'].map((v) => (
                        <button
                          key={v}
                          onClick={() => setAddAmt(v)}
                          className="flex-1 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.11] border border-white/8 text-xs font-mono-num text-slate-200"
                        >
                          +₹{v}
                        </button>
                      ))}
                    </div>
                    <button
                      onClick={handleAddMoney}
                      className="w-full py-3.5 rounded-2xl font-display font-bold text-sm"
                      style={{ background: t.primary, color: t.onPrimary }}
                    >
                      Add {Number(addAmt) > 0 ? formatCompactINR(Math.round(Number(addAmt) * 100)) : ''} (Sandbox)
                    </button>
                  </motion.div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Notifications Drawer */}
            <AnimatePresence>
              {notifOpen && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  onClick={() => setNotifOpen(false)}
                  className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-4"
                >
                  <motion.div
                    initial={{ y: 60, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    exit={{ y: 60, opacity: 0 }}
                    onClick={(e) => e.stopPropagation()}
                    className="w-full max-w-[390px] max-h-[70dvh] overflow-y-auto no-scrollbar rounded-[28px] bg-[#0B0E14] border border-white/10 p-5 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <h3 className="font-display font-bold text-base text-white">Notifications</h3>
                      <button onClick={() => setNotifOpen(false)} className="p-2 rounded-full bg-white/5 text-slate-300">
                        <X size={16} />
                      </button>
                    </div>
                    {data.notifications.map((n) => (
                      <div key={n.id} className="p-3.5 rounded-2xl bg-white/[0.04] border border-white/8">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-xs font-bold text-white">{n.title}</p>
                          <span className="text-[10px] text-slate-500 shrink-0">{formatTimeAgo(n.createdAt)}</span>
                        </div>
                        <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">{n.body}</p>
                      </div>
                    ))}
                  </motion.div>
                </motion.div>
              )}
            </AnimatePresence>
          </>
        )}

        {/* Toast Feedback */}
        <AnimatePresence>
          {toast && (
            <motion.div
              key={toast.id}
              initial={{ y: -24, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -20, opacity: 0 }}
              className="fixed top-4 left-1/2 -translate-x-1/2 z-[90] px-4 py-2.5 rounded-2xl border backdrop-blur-xl shadow-2xl flex items-center gap-2 text-xs font-semibold max-w-[90vw]"
              style={{
                background: toast.err ? 'rgba(69,10,10,0.92)' : 'rgba(15,23,42,0.92)',
                borderColor: toast.err ? 'rgba(248,113,113,0.4)' : `${t.primary}50`,
                color: toast.err ? '#FECACA' : '#F8FAFC',
              }}
            >
              <CheckCircle2 size={14} className={toast.err ? 'text-rose-400' : 'text-emerald-400'} />
              <span className="truncate">{toast.msg}</span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
