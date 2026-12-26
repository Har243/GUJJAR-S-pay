import type { SoundId, ThemeId } from '../types/app';

export interface ThemeDef {
  id: ThemeId;
  name: string;
  tagline: string;
  primary: string;
  light: string;
  dark: string;
  accent: string;
  onPrimary: string;
  glow: string;
  cardGrad: string;
  cardBackGrad: string;
  metalHex: number;
  rimHex: number;
}

export const THEMES: Record<ThemeId, ThemeDef> = {
  'obsidian-gold': {
    id: 'obsidian-gold',
    name: 'Obsidian Gold',
    tagline: 'Royal matte black & brushed 24K amber',
    primary: '#F59E0B',
    light: '#FDE68A',
    dark: '#B45309',
    accent: '#FBBF24',
    onPrimary: '#08090C',
    glow: 'rgba(245, 158, 11, 0.32)',
    cardGrad: 'linear-gradient(135deg, #1E1910 0%, #0D0E12 46%, #241908 100%)',
    cardBackGrad: 'linear-gradient(135deg, #0E0F14 0%, #1C160C 58%, #090A0D 100%)',
    metalHex: 0xf5a623,
    rimHex: 0xfde68a,
  },
  'royal-crimson': {
    id: 'royal-crimson',
    name: 'Royal Crimson',
    tagline: 'Stealth carbon forged with ruby & ember',
    primary: '#EF4444',
    light: '#FCA5A5',
    dark: '#991B1B',
    accent: '#F59E0B',
    onPrimary: '#FFFFFF',
    glow: 'rgba(239, 68, 68, 0.32)',
    cardGrad: 'linear-gradient(135deg, #250E11 0%, #0C0D12 46%, #2B1012 100%)',
    cardBackGrad: 'linear-gradient(135deg, #0C0D12 0%, #240D11 60%, #090A0D 100%)',
    metalHex: 0xef4444,
    rimHex: 0xfca5a5,
  },
  'volt-cyber': {
    id: 'volt-cyber',
    name: 'Volt Cyber',
    tagline: 'High-voltage lime pulse & electric cyan',
    primary: '#C4F82A',
    light: '#E7FF8C',
    dark: '#65A30D',
    accent: '#22D3EE',
    onPrimary: '#060805',
    glow: 'rgba(196, 248, 42, 0.28)',
    cardGrad: 'linear-gradient(135deg, #141E0B 0%, #0B0F12 48%, #0A1E24 100%)',
    cardBackGrad: 'linear-gradient(135deg, #0B0F12 0%, #151F0B 56%, #080A0D 100%)',
    metalHex: 0xbef264,
    rimHex: 0x22d3ee,
  },
  'sapphire-ice': {
    id: 'sapphire-ice',
    name: 'Sapphire Ice',
    tagline: 'Deep midnight slate & chrome sky metal',
    primary: '#38BDF8',
    light: '#BAE6FD',
    dark: '#0369A1',
    accent: '#818CF8',
    onPrimary: '#04090F',
    glow: 'rgba(56, 189, 248, 0.30)',
    cardGrad: 'linear-gradient(135deg, #0C1B2A 0%, #0B0D14 48%, #151836 100%)',
    cardBackGrad: 'linear-gradient(135deg, #0B0D14 0%, #0D1C2B 58%, #080A0F 100%)',
    metalHex: 0x38bdf8,
    rimHex: 0xa5b4fc,
  },
};

export const THEME_LIST: ThemeDef[] = Object.values(THEMES);

export function applyThemeVars(themeId: ThemeId) {
  const t = THEMES[themeId] || THEMES['obsidian-gold'];
  const root = document.documentElement;
  root.style.setProperty('--gp-primary', t.primary);
  root.style.setProperty('--gp-primary-light', t.light);
  root.style.setProperty('--gp-primary-dark', t.dark);
  root.style.setProperty('--gp-accent', t.accent);
  root.style.setProperty('--gp-on-primary', t.onPrimary);
  root.style.setProperty('--gp-glow', t.glow);
}

export const SOUND_OPTIONS: { id: SoundId; name: string; desc: string }[] = [
  { id: 'royal-chime', name: 'Royal Chime', desc: 'Warm rising gold arpeggio' },
  { id: 'classic-ping', name: 'Classic Ping', desc: 'Crisp double-bell confirmation' },
  { id: 'vault-drop', name: 'Vault Drop', desc: 'Deep metallic lock-in tone' },
  { id: 'silent', name: 'Silent Mode', desc: 'Visual animation only' },
];

export function formatINR(paise: number, showDecimals = true): string {
  const rupees = paise / 100;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: showDecimals ? 2 : 0,
  }).format(rupees);
}

export function formatCompactINR(paise: number): string {
  const r = paise / 100;
  if (Math.abs(r - Math.round(r)) < 0.005) return formatINR(paise, false);
  return formatINR(paise, true);
}

export function formatTimeAgo(ts: number): string {
  const diff = Math.max(0, Date.now() - ts);
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(ts).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

export interface VoucherCatalogItem {
  id: string;
  brand: string;
  category: 'Gaming' | 'Shopping' | 'Food';
  tagline: string;
  color: string;
  discountPct: number;
  packs: { label: string; amountPaise: number }[];
}

export const VOUCHER_CATALOG: VoucherCatalogItem[] = [
  {
    id: 'google-play',
    brand: 'Google Play',
    category: 'Gaming',
    tagline: 'BGMI · Free Fire · COD Mobile',
    color: '#22C55E',
    discountPct: 3,
    packs: [
      { label: '₹100 Code', amountPaise: 10000 },
      { label: '₹380 Royal Pass', amountPaise: 38000 },
      { label: '₹750 Pro Pack', amountPaise: 75000 },
      { label: '₹1,500 Mega', amountPaise: 150000 },
    ],
  },
  {
    id: 'bgmi',
    brand: 'BGMI UC',
    category: 'Gaming',
    tagline: 'Instant sandbox top-up code',
    color: '#F59E0B',
    discountPct: 4,
    packs: [
      { label: '60 UC', amountPaise: 7500 },
      { label: '325 UC', amountPaise: 38000 },
      { label: '660 UC', amountPaise: 75000 },
      { label: '1800 UC', amountPaise: 190000 },
    ],
  },
  {
    id: 'freefire',
    brand: 'Free Fire MAX',
    category: 'Gaming',
    tagline: 'Diamonds redemption code',
    color: '#EF4444',
    discountPct: 3,
    packs: [
      { label: '100 Diamonds', amountPaise: 8000 },
      { label: '310 Diamonds', amountPaise: 24000 },
      { label: '520 Diamonds', amountPaise: 40000 },
    ],
  },
  {
    id: 'steam',
    brand: 'Steam Wallet',
    category: 'Gaming',
    tagline: 'PC games & DLC credits',
    color: '#38BDF8',
    discountPct: 2,
    packs: [
      { label: '₹250 Card', amountPaise: 25000 },
      { label: '₹500 Card', amountPaise: 50000 },
      { label: '₹1,000 Card', amountPaise: 100000 },
    ],
  },
  {
    id: 'valorant',
    brand: 'Valorant VP',
    category: 'Gaming',
    tagline: 'Riot Points India region',
    color: '#F43F5E',
    discountPct: 3,
    packs: [
      { label: '475 VP', amountPaise: 41000 },
      { label: '1000 VP', amountPaise: 82000 },
      { label: '2050 VP', amountPaise: 162000 },
    ],
  },
  {
    id: 'amazon',
    brand: 'Amazon Pay',
    category: 'Shopping',
    tagline: 'Shop anything on Amazon.in',
    color: '#FB923C',
    discountPct: 2,
    packs: [
      { label: '₹250 Gift', amountPaise: 25000 },
      { label: '₹500 Gift', amountPaise: 50000 },
      { label: '₹1,000 Gift', amountPaise: 100000 },
    ],
  },
  {
    id: 'zomato',
    brand: 'Zomato',
    category: 'Food',
    tagline: 'Food delivery & dining',
    color: '#E11D48',
    discountPct: 5,
    packs: [
      { label: '₹250 Voucher', amountPaise: 25000 },
      { label: '₹500 Voucher', amountPaise: 50000 },
    ],
  },
  {
    id: 'myntra',
    brand: 'Myntra',
    category: 'Shopping',
    tagline: 'Streetwear, kicks & fashion',
    color: '#EC4899',
    discountPct: 4,
    packs: [
      { label: '₹500 Card', amountPaise: 50000 },
      { label: '₹1,000 Card', amountPaise: 100000 },
    ],
  },
];

export const RECHARGE_PLANS = [
  { id: 'r1', label: '₹239 · 1.5GB/day · 28d', desc: 'Unlimited calls + 100 SMS/day', amountPaise: 23900 },
  { id: 'r2', label: '₹299 · 2GB/day · 28d', desc: 'Unlimited True 5G data pack', amountPaise: 29900 },
  { id: 'r3', label: '₹666 · 1.5GB/day · 84d', desc: 'Value quarterly saver', amountPaise: 66600 },
  { id: 'r4', label: '₹859 · 2GB/day · 84d', desc: 'Heavy 5G binge pack', amountPaise: 85900 },
];

export const BILL_PRESETS = [
  { id: 'b1', provider: 'DHBVN Power', title: 'Electricity Bill', category: 'bill' as const, amountPaise: 124000, placeholder: 'Consumer CA No.' },
  { id: 'b2', provider: 'JioFiber', title: 'Broadband Wi-Fi', category: 'bill' as const, amountPaise: 69900, placeholder: 'Fiber Account ID' },
  { id: 'b3', provider: 'NHAI FASTag', title: 'FASTag Recharge', category: 'bill' as const, amountPaise: 50000, placeholder: 'Vehicle Number (HR26...)' },
  { id: 'b4', provider: 'Tata Play', title: 'DTH Recharge', category: 'bill' as const, amountPaise: 35000, placeholder: 'Subscriber ID' },
];

export const DEMO_QR_MERCHANTS = [
  { name: 'Chai Kings Cafe', upiId: 'chaikings@gpaysandbox', amountPaise: 18500, category: 'food', note: 'Cutting chai & snacks' },
  { name: 'Apex Fuel Point', upiId: 'apexfuel@gpaysandbox', amountPaise: 50000, category: 'transport', note: 'Petrol refill' },
  { name: 'Royal Gym Studio', upiId: 'royalgym@gpaysandbox', amountPaise: 120000, category: 'health', note: 'Monthly pass' },
  { name: 'Rohit Nagar', upiId: 'rohit.nagar@gpaysandbox', amountPaise: 25000, category: 'transfer', note: 'Split bill' },
];

export function parseUpiQrString(raw: string): { name: string; upiId: string; amountPaise?: number; note?: string } | null {
  const s = raw.trim();
  if (s.toLowerCase().startsWith('upi://pay')) {
    try {
      const url = new URL(s);
      const pa = url.searchParams.get('pa');
      if (!pa) return null;
      const pn = url.searchParams.get('pn') || pa.split('@')[0];
      const am = url.searchParams.get('am');
      const tn = url.searchParams.get('tn') || undefined;
      return {
        upiId: pa,
        name: decodeURIComponent(pn.replace(/\+/g, ' ')),
        amountPaise: am && Number(am) > 0 ? Math.round(Number(am) * 100) : undefined,
        note: tn,
      };
    } catch {
      return null;
    }
  }
  if (/^[\w.\-]+@[\w]+$/i.test(s)) {
    return { upiId: s, name: s.split('@')[0] };
  }
  return null;
}
