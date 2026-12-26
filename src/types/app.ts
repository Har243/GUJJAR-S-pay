export type ThemeId = 'obsidian-gold' | 'royal-crimson' | 'volt-cyber' | 'sapphire-ice';
export type SoundId = 'royal-chime' | 'classic-ping' | 'vault-drop' | 'silent';
export type AppTab = 'home' | 'card' | 'grow' | 'hub';

export interface UserProfile {
  id: string;
  phone: string;
  name: string;
  upiId: string;
  avatarInitials: string;
  kycStatus: string;
  walletPaise: number;
  coins: number;
  goldMg: number;
  goldInvestedPaise: number;
  flexActive: boolean;
  createdAt: number;
}

export interface BankAccount {
  id: string;
  bankName: string;
  maskedNumber: string;
  ifsc: string;
  balancePaise: number;
  isPrimary: boolean;
  accent: string;
}

export interface VirtualCard {
  last4: string;
  fullNumber: string;
  expiry: string;
  cvv: string;
  holderName: string;
  frozen: boolean;
  onlineEnabled: boolean;
  contactlessEnabled: boolean;
  atmEnabled: boolean;
  dailyLimitPaise: number;
  monthlyLimitPaise: number;
  cardStyle: ThemeId;
}

export interface Contact {
  id: string;
  name: string;
  phone: string;
  upiId: string;
  initials: string;
  color: string;
  isMerchant: boolean;
}

export interface Transaction {
  id: string;
  type: string;
  direction: 'credit' | 'debit';
  category: string;
  title: string;
  counterparty: string;
  counterpartyUpi?: string | null;
  amountPaise: number;
  cashbackPaise: number;
  coinsEarned: number;
  source: string;
  note?: string | null;
  status: string;
  utr: string;
  meta?: { voucherCode?: string; voucherPin?: string; demoOnly?: boolean } | null;
  createdAt: number;
}

export interface KeeperGoal {
  id: string;
  title: string;
  category: string;
  targetPaise: number;
  savedPaise: number;
  color: string;
  targetDate?: string | null;
  createdAt: number;
}

export interface ScratchReward {
  id: string;
  title: string;
  rewardType: 'cashback' | 'coins';
  valueInt: number;
  scratched: boolean;
  claimed: boolean;
  createdAt: number;
}

export interface VoucherOrder {
  id: string;
  brand: string;
  packLabel: string;
  amountPaise: number;
  code: string;
  pin?: string | null;
  createdAt: number;
}

export interface StudioPrefs {
  themeId: ThemeId;
  soundId: SoundId;
  motion3d: boolean;
  hideBalance: boolean;
}

export interface NotificationItem {
  id: string;
  title: string;
  body: string;
  kind: string;
  isRead: boolean;
  createdAt: number;
}

export interface GoldPoint {
  label: string;
  pricePaise: number;
  ts: number;
}

export interface AppBootstrap {
  mode: 'api-db' | 'local-demo';
  user: UserProfile;
  banks: BankAccount[];
  card: VirtualCard | null;
  contacts: Contact[];
  transactions: Transaction[];
  goals: KeeperGoal[];
  rewards: ScratchReward[];
  vouchers: VoucherOrder[];
  studio: StudioPrefs;
  notifications: NotificationItem[];
  goldPricePaise: number;
  goldHistory: GoldPoint[];
}
