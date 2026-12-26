import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, 'data');
fs.mkdirSync(DATA_DIR, { recursive: true });
const DB_PATH = process.env.DB_PATH || path.join(DATA_DIR, 'gujjars-pay.db');

export const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

export function hashSecret(secret, saltHex = crypto.randomBytes(16).toString('hex')) {
  const derived = crypto.scryptSync(String(secret), saltHex, 32).toString('hex');
  return `${saltHex}:${derived}`;
}

export function verifySecret(secret, stored) {
  if (!stored || !stored.includes(':')) return false;
  const [saltHex, hashHex] = stored.split(':');
  const candidate = crypto.scryptSync(String(secret), saltHex, 32);
  const expected = Buffer.from(hashHex, 'hex');
  if (candidate.length !== expected.length) return false;
  return crypto.timingSafeEqual(candidate, expected);
}

export function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function withTransaction(fn) {
  db.exec('BEGIN IMMEDIATE;');
  try {
    const result = fn();
    db.exec('COMMIT;');
    return result;
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }
}

export function initSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      phone TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      upi_id TEXT UNIQUE NOT NULL,
      pin_hash TEXT NOT NULL,
      avatar_initials TEXT NOT NULL,
      kyc_status TEXT NOT NULL DEFAULT 'DEMO_VERIFIED',
      wallet_paise INTEGER NOT NULL DEFAULT 0,
      coins INTEGER NOT NULL DEFAULT 0,
      gold_mg INTEGER NOT NULL DEFAULT 0,
      gold_invested_paise INTEGER NOT NULL DEFAULT 0,
      flex_active INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      expires_at INTEGER NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS bank_accounts (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      bank_name TEXT NOT NULL,
      masked_number TEXT NOT NULL,
      ifsc TEXT NOT NULL,
      balance_paise INTEGER NOT NULL,
      is_primary INTEGER NOT NULL DEFAULT 0,
      accent TEXT NOT NULL DEFAULT '#F59E0B',
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS cards (
      user_id TEXT PRIMARY KEY,
      last4 TEXT NOT NULL,
      full_number TEXT NOT NULL,
      expiry TEXT NOT NULL,
      cvv TEXT NOT NULL,
      holder_name TEXT NOT NULL,
      frozen INTEGER NOT NULL DEFAULT 0,
      online_enabled INTEGER NOT NULL DEFAULT 1,
      contactless_enabled INTEGER NOT NULL DEFAULT 1,
      atm_enabled INTEGER NOT NULL DEFAULT 0,
      daily_limit_paise INTEGER NOT NULL DEFAULT 2500000,
      monthly_limit_paise INTEGER NOT NULL DEFAULT 10000000,
      card_style TEXT NOT NULL DEFAULT 'obsidian-gold',
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS contacts (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      name TEXT NOT NULL,
      phone TEXT NOT NULL,
      upi_id TEXT NOT NULL,
      initials TEXT NOT NULL,
      color TEXT NOT NULL,
      is_merchant INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS transactions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      type TEXT NOT NULL,
      direction TEXT NOT NULL,
      category TEXT NOT NULL,
      title TEXT NOT NULL,
      counterparty TEXT NOT NULL,
      counterparty_upi TEXT,
      amount_paise INTEGER NOT NULL,
      cashback_paise INTEGER NOT NULL DEFAULT 0,
      coins_earned INTEGER NOT NULL DEFAULT 0,
      source TEXT NOT NULL DEFAULT 'WALLET',
      note TEXT,
      status TEXT NOT NULL DEFAULT 'SUCCESS',
      utr TEXT NOT NULL,
      meta_json TEXT,
      created_at INTEGER NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS keeper_goals (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      target_paise INTEGER NOT NULL,
      saved_paise INTEGER NOT NULL DEFAULT 0,
      color TEXT NOT NULL DEFAULT '#F59E0B',
      target_date TEXT,
      created_at INTEGER NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS scratch_rewards (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      title TEXT NOT NULL,
      reward_type TEXT NOT NULL,
      value_int INTEGER NOT NULL,
      scratched INTEGER NOT NULL DEFAULT 0,
      claimed INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS voucher_orders (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      brand TEXT NOT NULL,
      pack_label TEXT NOT NULL,
      amount_paise INTEGER NOT NULL,
      code TEXT NOT NULL,
      pin TEXT,
      created_at INTEGER NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS studio_prefs (
      user_id TEXT PRIMARY KEY,
      theme_id TEXT NOT NULL DEFAULT 'obsidian-gold',
      sound_id TEXT NOT NULL DEFAULT 'royal-chime',
      motion_3d INTEGER NOT NULL DEFAULT 1,
      hide_balance INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      kind TEXT NOT NULL DEFAULT 'info',
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
  `);
}

export function generateUtr() {
  const num = crypto.randomInt(100000000000, 999999999999);
  return `GP${num}`;
}

export function makeInitials(name) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('') || 'GP';
}

export function generateDemoCard() {
  const g1 = '4532';
  const g2 = String(crypto.randomInt(1000, 9999));
  const g3 = String(crypto.randomInt(1000, 9999));
  const g4 = String(crypto.randomInt(1000, 9999));
  const cvv = String(crypto.randomInt(100, 999));
  return {
    full: `${g1} ${g2} ${g3} ${g4}`,
    last4: g4,
    expiry: '08/29',
    cvv,
  };
}

export function seedDefaultUserData(userId, name) {
  const now = Date.now();
  const banks = [
    [crypto.randomUUID(), userId, 'HDFC Bank (Demo)', '••4821', 'HDFC0001420', 14260000, 1, '#F59E0B'],
    [crypto.randomUUID(), userId, 'SBI Savings (Demo)', '••9034', 'SBIN0004812', 5840000, 0, '#38BDF8'],
  ];
  const insertBank = db.prepare(`
    INSERT INTO bank_accounts (id, user_id, bank_name, masked_number, ifsc, balance_paise, is_primary, accent)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const b of banks) insertBank.run(...b);

  const card = generateDemoCard();
  db.prepare(`
    INSERT INTO cards (user_id, last4, full_number, expiry, cvv, holder_name, card_style)
    VALUES (?, ?, ?, ?, ?, ?, 'obsidian-gold')
  `).run(userId, card.last4, card.full, card.expiry, card.cvv, name.toUpperCase());

  db.prepare(`INSERT INTO studio_prefs (user_id) VALUES (?)`).run(userId);

  const contacts = [
    ['Rohit Nagar', '9811223344', 'rohit.nagar@gpaysandbox', 'RN', '#F59E0B', 0],
    ['Vikram Bhati', '9899445566', 'vikram.bhati@gpaysandbox', 'VB', '#38BDF8', 0],
    ['Priya Dedha', '9822001199', 'priya.dedha@gpaysandbox', 'PD', '#A855F7', 0],
    ['Aman Kasana', '9871122990', 'aman.kasana@gpaysandbox', 'AK', '#22C55E', 0],
    ['Karan Awana', '9910099887', 'karan.awana@gpaysandbox', 'KA', '#EF4444', 0],
    ['Neha Tanwar', '9818776655', 'neha.tanwar@gpaysandbox', 'NT', '#F472B6', 0],
    ['Chai Kings Cafe', '9000011111', 'chaikings@gpaysandbox', 'CK', '#FB923C', 1],
    ['Apex Fuel Point', '9000022222', 'apexfuel@gpaysandbox', 'AF', '#14B8A6', 1],
  ];
  const insertContact = db.prepare(`
    INSERT INTO contacts (id, user_id, name, phone, upi_id, initials, color, is_merchant)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const c of contacts) insertContact.run(crypto.randomUUID(), userId, ...c);

  const goals = [
    ['Royal Enfield Gear', 'Lifestyle', 1800000, 1120000, '#F59E0B', '2027-03-15'],
    ['Gaming PC Build', 'Tech', 8500000, 3450000, '#38BDF8', '2027-08-01'],
    ['Manali Road Trip', 'Travel', 2500000, 1680000, '#22C55E', '2027-02-20'],
  ];
  const insertGoal = db.prepare(`
    INSERT INTO keeper_goals (id, user_id, title, category, target_paise, saved_paise, color, target_date, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const g of goals) insertGoal.run(crypto.randomUUID(), userId, ...g, now - 86400000 * 14);

  const txns = [
    ['transfer', 'credit', 'topup', 'Wallet Top-up', 'HDFC Bank (Demo)', 'hdfc.••4821@gpaysandbox', 1500000, 0, 0, 'BANK', 'Monthly pocket budget', 0.5],
    ['transfer', 'debit', 'food', 'Chai Kings Cafe', 'Chai Kings Cafe', 'chaikings@gpaysandbox', 28500, 1200, 15, 'WALLET', 'Cold coffee & bun maska', 1.2],
    ['voucher', 'debit', 'gaming', 'Google Play Code', 'BGMI / Play Store', 'vouchers@gpaysandbox', 38000, 1900, 45, 'CARD', 'Royal Pass UC pack', 2.4],
    ['transfer', 'credit', 'transfer', 'Received from Vikram', 'Vikram Bhati', 'vikram.bhati@gpaysandbox', 240000, 0, 0, 'UPI', 'Dinner split share', 3.1],
    ['recharge', 'debit', 'recharge', 'Jio Prepaid 5G', 'Jio Mobile', 'jio.bbps@gpaysandbox', 29900, 1500, 30, 'WALLET', '28 days · 2GB/day', 4.6],
    ['gold', 'debit', 'gold', 'DigiGold Buy (0.25g)', 'GP Gold Vault', 'gold@gpaysandbox', 196500, 0, 50, 'WALLET', '24K 99.9% vault (Demo)', 5.8],
    ['transfer', 'debit', 'shopping', 'Zudio Apparel', 'Zudio Store #14', 'zudio@gpaysandbox', 179900, 4500, 80, 'CARD', 'Hoodie & tees', 7.3],
    ['transfer', 'debit', 'transfer', 'Paid to Rohit Nagar', 'Rohit Nagar', 'rohit.nagar@gpaysandbox', 65000, 0, 20, 'UPI', 'Fuel share', 9.0],
    ['bill', 'debit', 'bill', 'Electricity Bill', 'DHBVN Power', 'dhbvn.bbps@gpaysandbox', 142000, 3500, 65, 'BANK', 'Monthly home bill', 12.2],
    ['cashback', 'credit', 'cashback', 'Instant Cashback', 'GUJJAR\'S PAY Rewards', 'rewards@gpaysandbox', 4500, 0, 0, 'WALLET', 'Flex weekend bonus', 12.21],
  ];
  const insertTx = db.prepare(`
    INSERT INTO transactions (id, user_id, type, direction, category, title, counterparty, counterparty_upi, amount_paise, cashback_paise, coins_earned, source, note, status, utr, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'SUCCESS', ?, ?)
  `);
  for (const [type, dir, cat, title, cp, upi, amt, cb, coins, src, note, daysAgo] of txns) {
    insertTx.run(
      crypto.randomUUID(),
      userId,
      type,
      dir,
      cat,
      title,
      cp,
      upi,
      amt,
      cb,
      coins,
      src,
      note,
      generateUtr(),
      Math.round(now - daysAgo * 86400000)
    );
  }

  const insertScratch = db.prepare(`
    INSERT INTO scratch_rewards (id, user_id, title, reward_type, value_int, scratched, claimed, created_at)
    VALUES (?, ?, ?, ?, ?, 0, 0, ?)
  `);
  insertScratch.run(crypto.randomUUID(), userId, 'Welcome Gold Drop', 'cashback', 7500, now - 3600000 * 6);
  insertScratch.run(crypto.randomUUID(), userId, 'Gamer Streak Bonus', 'coins', 250, now - 3600000 * 2);

  const insertNotif = db.prepare(`
    INSERT INTO notifications (id, user_id, title, body, kind, is_read, created_at)
    VALUES (?, ?, ?, ?, ?, 0, ?)
  `);
  insertNotif.run(crypto.randomUUID(), userId, '2 unrevealed Scratch Cards', 'Claim up to ₹75 cashback & 250 G-Coins inside Rewards.', 'reward', now - 3600000 * 2);
  insertNotif.run(crypto.randomUUID(), userId, 'Sandbox Mode Active', 'Balances, UPI IDs & cards run on your local SQLite DB for safe testing.', 'info', now - 3600000 * 8);
  insertNotif.run(crypto.randomUUID(), userId, 'GujjarX 3D Card Ready', 'Tap Card tab to tilt, flip, copy details, or freeze instantly.', 'card', now - 86400000);
}

export function initAndSeed() {
  initSchema();
  const existing = db.prepare('SELECT id FROM users WHERE phone = ?').get('9876543210');
  if (!existing) {
    withTransaction(() => {
      const id = 'user-demo-arjun';
      const now = Date.now();
      db.prepare(`
        INSERT INTO users (id, phone, name, upi_id, pin_hash, avatar_initials, kyc_status, wallet_paise, coins, gold_mg, gold_invested_paise, flex_active, created_at)
        VALUES (?, ?, ?, ?, ?, ?, 'DEMO_VERIFIED', 2485000, 1480, 1245, 920000, 1, ?)
      `).run(id, '9876543210', 'Arjun Gujjar', 'arjun.gujjar@gpaysandbox', hashSecret('1234'), 'AG', now);
      seedDefaultUserData(id, 'Arjun Gujjar');
    });
  }
}
