import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import {
  db,
  generateUtr,
  hashSecret,
  hashToken,
  initAndSeed,
  makeInitials,
  seedDefaultUserData,
  verifySecret,
  withTransaction,
} from './db.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
initAndSeed();

const app = express();
app.use(express.json({ limit: '512kb' }));

// CORS for Capacitor Android WebView & Vite dev server
app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (origin) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PATCH,DELETE,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});

// Simulated 24K DigiGold live price (paise per gram) with gentle deterministic drift
function currentGoldPricePerGramPaise() {
  const t = Date.now() / 60000;
  const base = 786400; // ₹7,864.00 / gram
  const wave = Math.sin(t * 0.14) * 3200 + Math.cos(t * 0.05) * 2100 + Math.sin(t * 0.43) * 850;
  return Math.round(base + wave);
}

function getGoldHistory() {
  const now = Date.now();
  const points = [];
  for (let i = 23; i >= 0; i--) {
    const t = (now - i * 3600000 * 6) / 60000;
    const base = 782000 + (23 - i) * 220;
    const wave = Math.sin(t * 0.14) * 3200 + Math.cos(t * 0.05) * 2100;
    points.push({
      label: i === 0 ? 'Now' : `${Math.round((i * 6) / 24)}d`,
      pricePaise: Math.round(base + wave),
      ts: now - i * 3600000 * 6,
    });
  }
  return points;
}

function createSession(userId) {
  const rawToken = crypto.randomBytes(32).toString('base64url');
  const now = Date.now();
  db.prepare(`
    INSERT INTO sessions (token_hash, user_id, created_at, expires_at)
    VALUES (?, ?, ?, ?)
  `).run(hashToken(rawToken), userId, now, now + 1000 * 60 * 60 * 24 * 30);
  return rawToken;
}

function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  if (!token) return res.status(401).json({ error: 'Authentication required' });
  const row = db
    .prepare(`SELECT user_id, expires_at FROM sessions WHERE token_hash = ?`)
    .get(hashToken(token));
  if (!row || row.expires_at < Date.now()) {
    return res.status(401).json({ error: 'Session expired. Please sign in again.' });
  }
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(row.user_id);
  if (!user) return res.status(401).json({ error: 'Account not found' });
  req.user = user;
  req.tokenHash = hashToken(token);
  next();
}

function sanitizeUser(u) {
  return {
    id: u.id,
    phone: u.phone,
    name: u.name,
    upiId: u.upi_id,
    avatarInitials: u.avatar_initials,
    kycStatus: u.kyc_status,
    walletPaise: u.wallet_paise,
    coins: u.coins,
    goldMg: u.gold_mg,
    goldInvestedPaise: u.gold_invested_paise,
    flexActive: Boolean(u.flex_active),
    createdAt: u.created_at,
  };
}

function buildBootstrap(userId) {
  const u = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
  const banks = db
    .prepare('SELECT * FROM bank_accounts WHERE user_id = ? ORDER BY is_primary DESC')
    .all(userId)
    .map((b) => ({
      id: b.id,
      bankName: b.bank_name,
      maskedNumber: b.masked_number,
      ifsc: b.ifsc,
      balancePaise: b.balance_paise,
      isPrimary: Boolean(b.is_primary),
      accent: b.accent,
    }));
  const c = db.prepare('SELECT * FROM cards WHERE user_id = ?').get(userId);
  const card = c
    ? {
        last4: c.last4,
        fullNumber: c.full_number,
        expiry: c.expiry,
        cvv: c.cvv,
        holderName: c.holder_name,
        frozen: Boolean(c.frozen),
        onlineEnabled: Boolean(c.online_enabled),
        contactlessEnabled: Boolean(c.contactless_enabled),
        atmEnabled: Boolean(c.atm_enabled),
        dailyLimitPaise: c.daily_limit_paise,
        monthlyLimitPaise: c.monthly_limit_paise,
        cardStyle: c.card_style,
      }
    : null;
  const contacts = db
    .prepare('SELECT * FROM contacts WHERE user_id = ? ORDER BY is_merchant ASC, name ASC')
    .all(userId)
    .map((x) => ({
      id: x.id,
      name: x.name,
      phone: x.phone,
      upiId: x.upi_id,
      initials: x.initials,
      color: x.color,
      isMerchant: Boolean(x.is_merchant),
    }));
  const transactions = db
    .prepare('SELECT * FROM transactions WHERE user_id = ? ORDER BY created_at DESC LIMIT 80')
    .all(userId)
    .map(mapTx);
  const goals = db
    .prepare('SELECT * FROM keeper_goals WHERE user_id = ? ORDER BY created_at DESC')
    .all(userId)
    .map((g) => ({
      id: g.id,
      title: g.title,
      category: g.category,
      targetPaise: g.target_paise,
      savedPaise: g.saved_paise,
      color: g.color,
      targetDate: g.target_date,
      createdAt: g.created_at,
    }));
  const rewards = db
    .prepare('SELECT * FROM scratch_rewards WHERE user_id = ? ORDER BY claimed ASC, created_at DESC LIMIT 20')
    .all(userId)
    .map((r) => ({
      id: r.id,
      title: r.title,
      rewardType: r.reward_type,
      valueInt: r.value_int,
      scratched: Boolean(r.scratched),
      claimed: Boolean(r.claimed),
      createdAt: r.created_at,
    }));
  const vouchers = db
    .prepare('SELECT * FROM voucher_orders WHERE user_id = ? ORDER BY created_at DESC LIMIT 30')
    .all(userId)
    .map((v) => ({
      id: v.id,
      brand: v.brand,
      packLabel: v.pack_label,
      amountPaise: v.amount_paise,
      code: v.code,
      pin: v.pin,
      createdAt: v.created_at,
    }));
  const p = db.prepare('SELECT * FROM studio_prefs WHERE user_id = ?').get(userId);
  const studio = p
    ? {
        themeId: p.theme_id,
        soundId: p.sound_id,
        motion3d: Boolean(p.motion_3d),
        hideBalance: Boolean(p.hide_balance),
      }
    : { themeId: 'obsidian-gold', soundId: 'royal-chime', motion3d: true, hideBalance: false };
  const notifications = db
    .prepare('SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 20')
    .all(userId)
    .map((n) => ({
      id: n.id,
      title: n.title,
      body: n.body,
      kind: n.kind,
      isRead: Boolean(n.is_read),
      createdAt: n.created_at,
    }));

  return {
    mode: 'api-db',
    user: sanitizeUser(u),
    banks,
    card,
    contacts,
    transactions,
    goals,
    rewards,
    vouchers,
    studio,
    notifications,
    goldPricePaise: currentGoldPricePerGramPaise(),
    goldHistory: getGoldHistory(),
  };
}

function mapTx(t) {
  return {
    id: t.id,
    type: t.type,
    direction: t.direction,
    category: t.category,
    title: t.title,
    counterparty: t.counterparty,
    counterpartyUpi: t.counterparty_upi,
    amountPaise: t.amount_paise,
    cashbackPaise: t.cashback_paise,
    coinsEarned: t.coins_earned,
    source: t.source,
    note: t.note,
    status: t.status,
    utr: t.utr,
    meta: t.meta_json ? JSON.parse(t.meta_json) : null,
    createdAt: t.created_at,
  };
}

function addNotification(userId, title, body, kind = 'info') {
  db.prepare(`
    INSERT INTO notifications (id, user_id, title, body, kind, is_read, created_at)
    VALUES (?, ?, ?, ?, ?, 0, ?)
  `).run(crypto.randomUUID(), userId, title, body, kind, Date.now());
}

function genVoucherCode(prefix) {
  const chunk = () => crypto.randomBytes(2).toString('hex').toUpperCase();
  return `${prefix}-${chunk()}-${chunk()}-${chunk()}`;
}

function parsePositivePaise(value, maxPaise = 10000000) {
  const n = Math.round(Number(value));
  if (!Number.isFinite(n) || n <= 0) return null;
  if (n > maxPaise) return null;
  return n;
}

// ── Health ─────────────────────────────────────────────────────────────────
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, mode: 'sandbox-sqlite', app: "GUJJAR'S PAY", ts: Date.now() });
});

// ── Auth ───────────────────────────────────────────────────────────────────
app.post('/api/auth/register', (req, res) => {
  const phone = String(req.body?.phone || '').replace(/\D/g, '').slice(-10);
  const name = String(req.body?.name || '').trim();
  const pin = String(req.body?.pin || '').replace(/\D/g, '');
  if (phone.length !== 10) return res.status(400).json({ error: 'Enter a valid 10-digit mobile number' });
  if (name.length < 2 || name.length > 40) return res.status(400).json({ error: 'Enter your name (2–40 chars)' });
  if (pin.length !== 4) return res.status(400).json({ error: 'Set a 4-digit MPIN' });

  const exists = db.prepare('SELECT id FROM users WHERE phone = ?').get(phone);
  if (exists) return res.status(409).json({ error: 'Mobile number already registered. Please sign in.' });

  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '.').replace(/^\.+|\.+$/g, '').slice(0, 18) || 'user';
  const upiId = `${slug}.${phone.slice(-4)}@gpaysandbox`;
  const id = crypto.randomUUID();
  const token = withTransaction(() => {
    db.prepare(`
      INSERT INTO users (id, phone, name, upi_id, pin_hash, avatar_initials, kyc_status, wallet_paise, coins, gold_mg, gold_invested_paise, flex_active, created_at)
      VALUES (?, ?, ?, ?, ?, ?, 'DEMO_VERIFIED', 1000000, 500, 0, 0, 0, ?)
    `).run(id, phone, name, upiId, hashSecret(pin), makeInitials(name), Date.now());
    seedDefaultUserData(id, name);
    return createSession(id);
  });
  res.status(201).json({ token, data: buildBootstrap(id) });
});

app.post('/api/auth/login', (req, res) => {
  const phone = String(req.body?.phone || '').replace(/\D/g, '').slice(-10);
  const pin = String(req.body?.pin || '').replace(/\D/g, '');
  if (phone.length !== 10 || pin.length !== 4) {
    return res.status(400).json({ error: 'Enter 10-digit phone and 4-digit MPIN' });
  }
  const user = db.prepare('SELECT * FROM users WHERE phone = ?').get(phone);
  if (!user || !verifySecret(pin, user.pin_hash)) {
    return res.status(401).json({ error: 'Invalid mobile number or MPIN' });
  }
  const token = createSession(user.id);
  res.json({ token, data: buildBootstrap(user.id) });
});

app.post('/api/auth/logout', requireAuth, (req, res) => {
  db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(req.tokenHash);
  res.json({ ok: true });
});

app.post('/api/auth/change-pin', requireAuth, (req, res) => {
  const oldPin = String(req.body?.oldPin || '').replace(/\D/g, '');
  const newPin = String(req.body?.newPin || '').replace(/\D/g, '');
  if (!verifySecret(oldPin, req.user.pin_hash)) {
    return res.status(403).json({ error: 'Current MPIN is incorrect' });
  }
  if (newPin.length !== 4) return res.status(400).json({ error: 'New MPIN must be 4 digits' });
  db.prepare('UPDATE users SET pin_hash = ? WHERE id = ?').run(hashSecret(newPin), req.user.id);
  addNotification(req.user.id, 'MPIN Updated', 'Your 4-digit sandbox MPIN was changed successfully.', 'info');
  res.json({ ok: true });
});

app.get('/api/bootstrap', requireAuth, (req, res) => {
  res.json(buildBootstrap(req.user.id));
});

// ── Wallet Add Money ───────────────────────────────────────────────────────
app.post('/api/wallet/add', requireAuth, (req, res) => {
  const amountPaise = parsePositivePaise(req.body?.amountPaise, 5000000);
  const bankId = String(req.body?.bankId || '');
  if (!amountPaise) return res.status(400).json({ error: 'Enter a valid amount (₹1 – ₹50,000)' });

  try {
    const result = withTransaction(() => {
      const bank = bankId
        ? db.prepare('SELECT * FROM bank_accounts WHERE id = ? AND user_id = ?').get(bankId, req.user.id)
        : db.prepare('SELECT * FROM bank_accounts WHERE user_id = ? ORDER BY is_primary DESC LIMIT 1').get(req.user.id);
      if (!bank) throw new Error('BANK_NOT_FOUND');
      if (bank.balance_paise < amountPaise) throw new Error('INSUFFICIENT_BANK');

      db.prepare('UPDATE bank_accounts SET balance_paise = balance_paise - ? WHERE id = ?').run(amountPaise, bank.id);
      db.prepare('UPDATE users SET wallet_paise = wallet_paise + ? WHERE id = ?').run(amountPaise, req.user.id);

      const txId = crypto.randomUUID();
      const utr = generateUtr();
      db.prepare(`
        INSERT INTO transactions (id, user_id, type, direction, category, title, counterparty, counterparty_upi, amount_paise, source, note, status, utr, created_at)
        VALUES (?, ?, 'transfer', 'credit', 'topup', 'Wallet Top-up', ?, ?, ?, 'BANK', 'Added to sandbox wallet', 'SUCCESS', ?, ?)
      `).run(txId, req.user.id, bank.bank_name, `${bank.masked_number}@gpaysandbox`, amountPaise, utr, Date.now());
      return { txId };
    });
    res.json({ txId: result.txId, data: buildBootstrap(req.user.id) });
  } catch (e) {
    if (e.message === 'INSUFFICIENT_BANK') return res.status(400).json({ error: 'Insufficient demo bank balance' });
    return res.status(400).json({ error: 'Could not add money' });
  }
});

// ── Send Money / Scan & Pay ────────────────────────────────────────────────
app.post('/api/payments/send', requireAuth, (req, res) => {
  const amountPaise = parsePositivePaise(req.body?.amountPaise, 10000000);
  const recipientName = String(req.body?.recipientName || '').trim().slice(0, 60) || 'Merchant';
  const recipientUpi = String(req.body?.recipientUpi || '').trim().slice(0, 80);
  const source = req.body?.source === 'BANK' ? 'BANK' : req.body?.source === 'CARD' ? 'CARD' : 'WALLET';
  const category = String(req.body?.category || 'transfer').slice(0, 24);
  const note = String(req.body?.note || '').trim().slice(0, 120);
  const pin = String(req.body?.pin || '').replace(/\D/g, '');

  if (!amountPaise) return res.status(400).json({ error: 'Enter a valid amount (₹1 – ₹1,00,000)' });
  if (!recipientUpi) return res.status(400).json({ error: 'Recipient UPI ID or phone is required' });
  if (!verifySecret(pin, req.user.pin_hash)) return res.status(403).json({ error: 'Incorrect MPIN' });

  try {
    const out = withTransaction(() => {
      const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
      if (source === 'CARD') {
        const card = db.prepare('SELECT * FROM cards WHERE user_id = ?').get(req.user.id);
        if (!card || card.frozen) throw new Error('CARD_FROZEN');
        if (amountPaise > card.daily_limit_paise) throw new Error('CARD_LIMIT');
      }
      if (source === 'BANK') {
        const bank = db.prepare('SELECT * FROM bank_accounts WHERE user_id = ? ORDER BY is_primary DESC LIMIT 1').get(req.user.id);
        if (!bank || bank.balance_paise < amountPaise) throw new Error('INSUFFICIENT_FUNDS');
        db.prepare('UPDATE bank_accounts SET balance_paise = balance_paise - ? WHERE id = ?').run(amountPaise, bank.id);
      } else {
        if (user.wallet_paise < amountPaise) throw new Error('INSUFFICIENT_FUNDS');
        db.prepare('UPDATE users SET wallet_paise = wallet_paise - ? WHERE id = ?').run(amountPaise, req.user.id);
      }

      const multiplier = user.flex_active ? 2 : 1;
      const cashbackPaise = amountPaise >= 10000 ? Math.min(2500 * multiplier, Math.round(amountPaise * 0.015 * multiplier)) : 0;
      const coinsEarned = Math.max(5, Math.min(300, Math.round((amountPaise / 2000) * multiplier)));

      db.prepare('UPDATE users SET wallet_paise = wallet_paise + ?, coins = coins + ? WHERE id = ?').run(
        cashbackPaise,
        coinsEarned,
        req.user.id
      );

      const txId = crypto.randomUUID();
      const utr = generateUtr();
      const now = Date.now();
      db.prepare(`
        INSERT INTO transactions (id, user_id, type, direction, category, title, counterparty, counterparty_upi, amount_paise, cashback_paise, coins_earned, source, note, status, utr, created_at)
        VALUES (?, ?, 'transfer', 'debit', ?, ?, ?, ?, ?, ?, ?, ?, ?, 'SUCCESS', ?, ?)
      `).run(
        txId,
        req.user.id,
        category,
        `Paid to ${recipientName}`,
        recipientName,
        recipientUpi,
        amountPaise,
        cashbackPaise,
        coinsEarned,
        source,
        note || null,
        utr,
        now
      );

      let rewardId = null;
      if (amountPaise >= 10000) {
        rewardId = crypto.randomUUID();
        const isCash = crypto.randomInt(0, 2) === 0;
        const val = isCash ? crypto.randomInt(500, 3500) * multiplier : crypto.randomInt(40, 160) * multiplier;
        db.prepare(`
          INSERT INTO scratch_rewards (id, user_id, title, reward_type, value_int, scratched, claimed, created_at)
          VALUES (?, ?, ?, ?, ?, 0, 0, ?)
        `).run(rewardId, req.user.id, isCash ? 'Instant Cashback Drop' : 'G-Coins Bonus Card', isCash ? 'cashback' : 'coins', val, now);
      }

      const tx = mapTx(db.prepare('SELECT * FROM transactions WHERE id = ?').get(txId));
      return { tx, rewardId };
    });
    res.json({ ...out, data: buildBootstrap(req.user.id) });
  } catch (e) {
    if (e.message === 'INSUFFICIENT_FUNDS') return res.status(400).json({ error: 'Insufficient balance for this payment' });
    if (e.message === 'CARD_FROZEN') return res.status(400).json({ error: 'Your GujjarX card is frozen. Unfreeze it first.' });
    if (e.message === 'CARD_LIMIT') return res.status(400).json({ error: 'Amount exceeds your card daily spend limit.' });
    return res.status(400).json({ error: 'Payment failed' });
  }
});

// ── Card Controls ──────────────────────────────────────────────────────────
app.patch('/api/card', requireAuth, (req, res) => {
  const card = db.prepare('SELECT * FROM cards WHERE user_id = ?').get(req.user.id);
  if (!card) return res.status(404).json({ error: 'Card not found' });
  const frozen = typeof req.body.frozen === 'boolean' ? (req.body.frozen ? 1 : 0) : card.frozen;
  const online = typeof req.body.onlineEnabled === 'boolean' ? (req.body.onlineEnabled ? 1 : 0) : card.online_enabled;
  const contactless =
    typeof req.body.contactlessEnabled === 'boolean' ? (req.body.contactlessEnabled ? 1 : 0) : card.contactless_enabled;
  const atm = typeof req.body.atmEnabled === 'boolean' ? (req.body.atmEnabled ? 1 : 0) : card.atm_enabled;
  const dailyLimit = req.body.dailyLimitPaise
    ? parsePositivePaise(req.body.dailyLimitPaise, 20000000) || card.daily_limit_paise
    : card.daily_limit_paise;
  const monthlyLimit = req.body.monthlyLimitPaise
    ? parsePositivePaise(req.body.monthlyLimitPaise, 50000000) || card.monthly_limit_paise
    : card.monthly_limit_paise;
  const allowedStyles = ['obsidian-gold', 'royal-crimson', 'volt-cyber', 'sapphire-ice'];
  const style = allowedStyles.includes(req.body.cardStyle) ? req.body.cardStyle : card.card_style;

  db.prepare(`
    UPDATE cards SET frozen=?, online_enabled=?, contactless_enabled=?, atm_enabled=?, daily_limit_paise=?, monthly_limit_paise=?, card_style=?
    WHERE user_id=?
  `).run(frozen, online, contactless, atm, dailyLimit, monthlyLimit, style, req.user.id);
  res.json({ data: buildBootstrap(req.user.id) });
});

// ── Keeper Savings Goals ───────────────────────────────────────────────────
app.post('/api/goals', requireAuth, (req, res) => {
  const title = String(req.body?.title || '').trim().slice(0, 40);
  const category = String(req.body?.category || 'Goal').trim().slice(0, 20);
  const targetPaise = parsePositivePaise(req.body?.targetPaise, 500000000);
  const color = /^#[0-9A-Fa-f]{6}$/.test(req.body?.color || '') ? req.body.color : '#F59E0B';
  const targetDate = String(req.body?.targetDate || '').slice(0, 16) || null;
  if (!title || !targetPaise) return res.status(400).json({ error: 'Provide goal title and target amount' });

  db.prepare(`
    INSERT INTO keeper_goals (id, user_id, title, category, target_paise, saved_paise, color, target_date, created_at)
    VALUES (?, ?, ?, ?, ?, 0, ?, ?, ?)
  `).run(crypto.randomUUID(), req.user.id, title, category, targetPaise, color, targetDate, Date.now());
  res.status(201).json({ data: buildBootstrap(req.user.id) });
});

app.post('/api/goals/:id/fund', requireAuth, (req, res) => {
  const amountPaise = parsePositivePaise(req.body?.amountPaise, 10000000);
  if (!amountPaise) return res.status(400).json({ error: 'Enter a valid amount' });
  try {
    withTransaction(() => {
      const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
      const goal = db.prepare('SELECT * FROM keeper_goals WHERE id = ? AND user_id = ?').get(req.params.id, req.user.id);
      if (!goal) throw new Error('NOT_FOUND');
      if (user.wallet_paise < amountPaise) throw new Error('INSUFFICIENT');
      db.prepare('UPDATE users SET wallet_paise = wallet_paise - ? WHERE id = ?').run(amountPaise, req.user.id);
      db.prepare('UPDATE keeper_goals SET saved_paise = saved_paise + ? WHERE id = ?').run(amountPaise, goal.id);
      db.prepare(`
        INSERT INTO transactions (id, user_id, type, direction, category, title, counterparty, counterparty_upi, amount_paise, source, note, status, utr, created_at)
        VALUES (?, ?, 'keeper', 'debit', 'keeper', ?, ?, 'keeper@gpaysandbox', ?, 'WALLET', 'Moved to Keeper vault', 'SUCCESS', ?, ?)
      `).run(crypto.randomUUID(), req.user.id, `Saved: ${goal.title}`, goal.title, amountPaise, generateUtr(), Date.now());
    });
    res.json({ data: buildBootstrap(req.user.id) });
  } catch (e) {
    return res.status(400).json({ error: e.message === 'INSUFFICIENT' ? 'Insufficient wallet balance' : 'Goal not found' });
  }
});

app.post('/api/goals/:id/withdraw', requireAuth, (req, res) => {
  const amountPaise = parsePositivePaise(req.body?.amountPaise, 50000000);
  if (!amountPaise) return res.status(400).json({ error: 'Enter a valid amount' });
  try {
    withTransaction(() => {
      const goal = db.prepare('SELECT * FROM keeper_goals WHERE id = ? AND user_id = ?').get(req.params.id, req.user.id);
      if (!goal) throw new Error('NOT_FOUND');
      if (goal.saved_paise < amountPaise) throw new Error('INSUFFICIENT');
      db.prepare('UPDATE keeper_goals SET saved_paise = saved_paise - ? WHERE id = ?').run(amountPaise, goal.id);
      db.prepare('UPDATE users SET wallet_paise = wallet_paise + ? WHERE id = ?').run(amountPaise, req.user.id);
      db.prepare(`
        INSERT INTO transactions (id, user_id, type, direction, category, title, counterparty, counterparty_upi, amount_paise, source, note, status, utr, created_at)
        VALUES (?, ?, 'keeper', 'credit', 'keeper', ?, ?, 'keeper@gpaysandbox', ?, 'WALLET', 'Withdrawn from Keeper vault', 'SUCCESS', ?, ?)
      `).run(crypto.randomUUID(), req.user.id, `Withdrew: ${goal.title}`, goal.title, amountPaise, generateUtr(), Date.now());
    });
    res.json({ data: buildBootstrap(req.user.id) });
  } catch (e) {
    return res.status(400).json({ error: e.message === 'INSUFFICIENT' ? 'Amount exceeds saved vault balance' : 'Goal not found' });
  }
});

// ── DigiGold Buy/Sell ──────────────────────────────────────────────────────
app.post('/api/gold/buy', requireAuth, (req, res) => {
  const amountPaise = parsePositivePaise(req.body?.amountPaise, 10000000);
  if (!amountPaise || amountPaise < 1000) return res.status(400).json({ error: 'Minimum buy is ₹10' });
  const pricePerGram = currentGoldPricePerGramPaise();
  const mg = Math.max(1, Math.round((amountPaise / pricePerGram) * 1000));
  try {
    withTransaction(() => {
      const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
      if (user.wallet_paise < amountPaise) throw new Error('INSUFFICIENT');
      db.prepare('UPDATE users SET wallet_paise = wallet_paise - ?, gold_mg = gold_mg + ?, gold_invested_paise = gold_invested_paise + ? WHERE id = ?').run(
        amountPaise,
        mg,
        amountPaise,
        req.user.id
      );
      db.prepare(`
        INSERT INTO transactions (id, user_id, type, direction, category, title, counterparty, counterparty_upi, amount_paise, coins_earned, source, note, status, utr, created_at)
        VALUES (?, ?, 'gold', 'debit', 'gold', ?, 'GP Gold Vault', 'gold@gpaysandbox', ?, ?, 'WALLET', '24K 99.9% simulated gold', 'SUCCESS', ?, ?)
      `).run(crypto.randomUUID(), req.user.id, `DigiGold Buy (${(mg / 1000).toFixed(3)}g)`, amountPaise, Math.round(amountPaise / 4000), generateUtr(), Date.now());
    });
    res.json({ data: buildBootstrap(req.user.id) });
  } catch {
    return res.status(400).json({ error: 'Insufficient wallet balance' });
  }
});

app.post('/api/gold/sell', requireAuth, (req, res) => {
  const mg = Math.round(Number(req.body?.mg || 0));
  if (!Number.isFinite(mg) || mg <= 0) return res.status(400).json({ error: 'Enter valid grams to sell' });
  const pricePerGram = currentGoldPricePerGramPaise();
  const payoutPaise = Math.round((mg / 1000) * pricePerGram);
  try {
    withTransaction(() => {
      const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
      if (user.gold_mg < mg) throw new Error('INSUFFICIENT_GOLD');
      const costReduced = Math.round((mg / Math.max(1, user.gold_mg)) * user.gold_invested_paise);
      db.prepare('UPDATE users SET wallet_paise = wallet_paise + ?, gold_mg = gold_mg - ?, gold_invested_paise = MAX(0, gold_invested_paise - ?) WHERE id = ?').run(
        payoutPaise,
        mg,
        costReduced,
        req.user.id
      );
      db.prepare(`
        INSERT INTO transactions (id, user_id, type, direction, category, title, counterparty, counterparty_upi, amount_paise, source, note, status, utr, created_at)
        VALUES (?, ?, 'gold', 'credit', 'gold', ?, 'GP Gold Vault', 'gold@gpaysandbox', ?, 'WALLET', 'Sold 24K sandbox gold', 'SUCCESS', ?, ?)
      `).run(crypto.randomUUID(), req.user.id, `DigiGold Sell (${(mg / 1000).toFixed(3)}g)`, payoutPaise, generateUtr(), Date.now());
    });
    res.json({ data: buildBootstrap(req.user.id) });
  } catch {
    return res.status(400).json({ error: 'Not enough DigiGold balance' });
  }
});

// ── Recharges, Bills & Gaming Vouchers ─────────────────────────────────────
app.post('/api/orders/recharge', requireAuth, (req, res) => {
  const amountPaise = parsePositivePaise(req.body?.amountPaise, 2500000);
  const title = String(req.body?.title || 'Mobile Recharge').trim().slice(0, 60);
  const provider = String(req.body?.provider || 'Jio').trim().slice(0, 30);
  const target = String(req.body?.target || '').trim().slice(0, 40);
  const category = req.body?.category === 'bill' ? 'bill' : 'recharge';
  if (!amountPaise || !target) return res.status(400).json({ error: 'Enter target number/account and valid plan amount' });

  try {
    const out = withTransaction(() => {
      const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
      if (user.wallet_paise < amountPaise) throw new Error('INSUFFICIENT');
      const mult = user.flex_active ? 2 : 1;
      const cashbackPaise = Math.min(3500 * mult, Math.round(amountPaise * 0.02 * mult));
      const coinsEarned = Math.max(15, Math.round((amountPaise / 1000) * mult));
      db.prepare('UPDATE users SET wallet_paise = wallet_paise - ? + ?, coins = coins + ? WHERE id = ?').run(
        amountPaise,
        cashbackPaise,
        coinsEarned,
        req.user.id
      );
      const txId = crypto.randomUUID();
      db.prepare(`
        INSERT INTO transactions (id, user_id, type, direction, category, title, counterparty, counterparty_upi, amount_paise, cashback_paise, coins_earned, source, note, status, utr, created_at)
        VALUES (?, ?, ?, 'debit', ?, ?, ?, ?, ?, ?, ?, 'WALLET', ?, 'SUCCESS', ?, ?)
      `).run(
        txId,
        req.user.id,
        category,
        category,
        title,
        provider,
        `${provider.toLowerCase()}.bbps@gpaysandbox`,
        amountPaise,
        cashbackPaise,
        coinsEarned,
        `Ref: ${target}`,
        generateUtr(),
        Date.now()
      );
      return mapTx(db.prepare('SELECT * FROM transactions WHERE id = ?').get(txId));
    });
    res.json({ tx: out, data: buildBootstrap(req.user.id) });
  } catch {
    return res.status(400).json({ error: 'Insufficient wallet balance' });
  }
});

app.post('/api/orders/voucher', requireAuth, (req, res) => {
  const brand = String(req.body?.brand || '').trim().slice(0, 40);
  const packLabel = String(req.body?.packLabel || '').trim().slice(0, 50);
  const amountPaise = parsePositivePaise(req.body?.amountPaise, 2500000);
  if (!brand || !amountPaise) return res.status(400).json({ error: 'Invalid voucher pack' });

  try {
    const out = withTransaction(() => {
      const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
      if (user.wallet_paise < amountPaise) throw new Error('INSUFFICIENT');
      const mult = user.flex_active ? 2 : 1;
      const cashbackPaise = Math.min(6000 * mult, Math.round(amountPaise * 0.03 * mult));
      const coinsEarned = Math.max(25, Math.round((amountPaise / 800) * mult));
      const code = genVoucherCode(brand.replace(/[^A-Za-z]/g, '').slice(0, 4).toUpperCase() || 'GPAY');
      const pin = String(crypto.randomInt(100000, 999999));
      const now = Date.now();
      db.prepare('UPDATE users SET wallet_paise = wallet_paise - ? + ?, coins = coins + ? WHERE id = ?').run(
        amountPaise,
        cashbackPaise,
        coinsEarned,
        req.user.id
      );
      const vid = crypto.randomUUID();
      db.prepare(`
        INSERT INTO voucher_orders (id, user_id, brand, pack_label, amount_paise, code, pin, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `).run(vid, req.user.id, brand, packLabel || 'Gift Card', amountPaise, code, pin, now);

      const txId = crypto.randomUUID();
      db.prepare(`
        INSERT INTO transactions (id, user_id, type, direction, category, title, counterparty, counterparty_upi, amount_paise, cashback_paise, coins_earned, source, note, status, utr, meta_json, created_at)
        VALUES (?, ?, 'voucher', 'debit', 'gaming', ?, ?, 'vouchers@gpaysandbox', ?, ?, ?, 'WALLET', ?, 'SUCCESS', ?, ?, ?)
      `).run(
        txId,
        req.user.id,
        `${brand} ${packLabel}`.trim(),
        brand,
        amountPaise,
        cashbackPaise,
        coinsEarned,
        'Sandbox voucher code generated',
        generateUtr(),
        JSON.stringify({ voucherCode: code, voucherPin: pin, demoOnly: true }),
        now
      );
      return {
        voucher: { id: vid, brand, packLabel, amountPaise, code, pin, createdAt: now },
        tx: mapTx(db.prepare('SELECT * FROM transactions WHERE id = ?').get(txId)),
      };
    });
    res.json({ ...out, data: buildBootstrap(req.user.id) });
  } catch {
    return res.status(400).json({ error: 'Insufficient wallet balance' });
  }
});

// ── Scratch Rewards ────────────────────────────────────────────────────────
app.post('/api/rewards/:id/claim', requireAuth, (req, res) => {
  try {
    withTransaction(() => {
      const r = db.prepare('SELECT * FROM scratch_rewards WHERE id = ? AND user_id = ?').get(req.params.id, req.user.id);
      if (!r) throw new Error('NOT_FOUND');
      if (r.claimed) throw new Error('CLAIMED');
      db.prepare('UPDATE scratch_rewards SET scratched = 1, claimed = 1 WHERE id = ?').run(r.id);
      if (r.reward_type === 'cashback') {
        db.prepare('UPDATE users SET wallet_paise = wallet_paise + ? WHERE id = ?').run(r.value_int, req.user.id);
        db.prepare(`
          INSERT INTO transactions (id, user_id, type, direction, category, title, counterparty, counterparty_upi, amount_paise, source, note, status, utr, created_at)
          VALUES (?, ?, 'cashback', 'credit', 'cashback', ?, ?, 'rewards@gpaysandbox', ?, 'WALLET', 'Scratch card reward claimed', 'SUCCESS', ?, ?)
        `).run(crypto.randomUUID(), req.user.id, r.title, "GUJJAR'S PAY Rewards", r.value_int, generateUtr(), Date.now());
      } else {
        db.prepare('UPDATE users SET coins = coins + ? WHERE id = ?').run(r.value_int, req.user.id);
      }
    });
    res.json({ data: buildBootstrap(req.user.id) });
  } catch (e) {
    return res.status(400).json({ error: e.message === 'CLAIMED' ? 'Already claimed' : 'Reward not found' });
  }
});

// ── Studio Customization, Flex & Notifications ─────────────────────────────
app.patch('/api/studio', requireAuth, (req, res) => {
  const cur = db.prepare('SELECT * FROM studio_prefs WHERE user_id = ?').get(req.user.id);
  const allowedThemes = ['obsidian-gold', 'royal-crimson', 'volt-cyber', 'sapphire-ice'];
  const allowedSounds = ['royal-chime', 'classic-ping', 'vault-drop', 'silent'];
  const themeId = allowedThemes.includes(req.body.themeId) ? req.body.themeId : cur.theme_id;
  const soundId = allowedSounds.includes(req.body.soundId) ? req.body.soundId : cur.sound_id;
  const motion3d = typeof req.body.motion3d === 'boolean' ? (req.body.motion3d ? 1 : 0) : cur.motion_3d;
  const hideBalance = typeof req.body.hideBalance === 'boolean' ? (req.body.hideBalance ? 1 : 0) : cur.hide_balance;
  db.prepare(`UPDATE studio_prefs SET theme_id=?, sound_id=?, motion_3d=?, hide_balance=? WHERE user_id=?`).run(
    themeId,
    soundId,
    motion3d,
    hideBalance,
    req.user.id
  );
  res.json({ data: buildBootstrap(req.user.id) });
});

app.post('/api/flex/toggle', requireAuth, (req, res) => {
  const user = db.prepare('SELECT flex_active FROM users WHERE id = ?').get(req.user.id);
  const next = user.flex_active ? 0 : 1;
  db.prepare('UPDATE users SET flex_active = ? WHERE id = ?').run(next, req.user.id);
  addNotification(
    req.user.id,
    next ? 'GujjarX Flex Activated!' : 'GujjarX Flex Paused',
    next ? 'You now earn 2× cashback & G-Coins across payments (Sandbox).' : 'Switched back to Standard tier perks.',
    'reward'
  );
  res.json({ data: buildBootstrap(req.user.id) });
});

app.post('/api/notifications/read-all', requireAuth, (req, res) => {
  db.prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ?').run(req.user.id);
  res.json({ data: buildBootstrap(req.user.id) });
});

// ── Serve Built Frontend in Production ─────────────────────────────────────
const distDir = path.join(__dirname, '..', 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('/{*splat}', (req, res, next) => {
    if (req.path.startsWith('/api/')) return next();
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

const PORT = Number(process.env.PORT || 4000);
app.listen(PORT, '0.0.0.0', () => {
  console.log(`GUJJAR'S PAY API + SQLite server listening on http://127.0.0.1:${PORT}`);
});
