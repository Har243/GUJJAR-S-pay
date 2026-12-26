import type { AppBootstrap, SoundId, ThemeId } from '../types/app';

const TOKEN_KEY = 'gp_session_token_v1';
const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');

export function getToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setToken(token: string | null) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    // ignore storage failures
  }
}

async function req<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((init.headers as Record<string, string>) || {}),
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers,
  });

  const isJson = res.headers.get('content-type')?.includes('application/json');
  const payload = isJson ? await res.json() : null;
  if (!res.ok) {
    const err = new Error(payload?.error || `Request failed (${res.status})`) as Error & { status?: number };
    err.status = res.status;
    throw err;
  }
  return payload as T;
}

export const api = {
  health: () => req<{ ok: boolean; mode: string }>('/api/health'),
  login: (phone: string, pin: string) =>
    req<{ token: string; data: AppBootstrap }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ phone, pin }),
    }),
  register: (name: string, phone: string, pin: string) =>
    req<{ token: string; data: AppBootstrap }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name, phone, pin }),
    }),
  logout: () => req<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),
  changePin: (oldPin: string, newPin: string) =>
    req<{ ok: boolean }>('/api/auth/change-pin', {
      method: 'POST',
      body: JSON.stringify({ oldPin, newPin }),
    }),
  bootstrap: () => req<AppBootstrap>('/api/bootstrap'),
  addMoney: (amountPaise: number, bankId?: string) =>
    req<{ txId: string; data: AppBootstrap }>('/api/wallet/add', {
      method: 'POST',
      body: JSON.stringify({ amountPaise, bankId }),
    }),
  sendPayment: (body: {
    amountPaise: number;
    recipientName: string;
    recipientUpi: string;
    source: 'WALLET' | 'BANK' | 'CARD';
    category?: string;
    note?: string;
    pin: string;
  }) =>
    req<{ tx: AppBootstrap['transactions'][number]; rewardId: string | null; data: AppBootstrap }>('/api/payments/send', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  updateCard: (patch: {
    frozen?: boolean;
    onlineEnabled?: boolean;
    contactlessEnabled?: boolean;
    atmEnabled?: boolean;
    dailyLimitPaise?: number;
    monthlyLimitPaise?: number;
    cardStyle?: ThemeId;
  }) =>
    req<{ data: AppBootstrap }>('/api/card', {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),
  createGoal: (body: { title: string; category: string; targetPaise: number; color: string; targetDate?: string }) =>
    req<{ data: AppBootstrap }>('/api/goals', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  fundGoal: (id: string, amountPaise: number) =>
    req<{ data: AppBootstrap }>(`/api/goals/${id}/fund`, {
      method: 'POST',
      body: JSON.stringify({ amountPaise }),
    }),
  withdrawGoal: (id: string, amountPaise: number) =>
    req<{ data: AppBootstrap }>(`/api/goals/${id}/withdraw`, {
      method: 'POST',
      body: JSON.stringify({ amountPaise }),
    }),
  buyGold: (amountPaise: number) =>
    req<{ data: AppBootstrap }>('/api/gold/buy', {
      method: 'POST',
      body: JSON.stringify({ amountPaise }),
    }),
  sellGold: (mg: number) =>
    req<{ data: AppBootstrap }>('/api/gold/sell', {
      method: 'POST',
      body: JSON.stringify({ mg }),
    }),
  orderRecharge: (body: { amountPaise: number; title: string; provider: string; target: string; category: 'recharge' | 'bill' }) =>
    req<{ tx: AppBootstrap['transactions'][number]; data: AppBootstrap }>('/api/orders/recharge', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  orderVoucher: (body: { brand: string; packLabel: string; amountPaise: number }) =>
    req<{ voucher: AppBootstrap['vouchers'][number]; tx: AppBootstrap['transactions'][number]; data: AppBootstrap }>('/api/orders/voucher', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  claimReward: (id: string) =>
    req<{ data: AppBootstrap }>(`/api/rewards/${id}/claim`, {
      method: 'POST',
    }),
  updateStudio: (patch: { themeId?: ThemeId; soundId?: SoundId; motion3d?: boolean; hideBalance?: boolean }) =>
    req<{ data: AppBootstrap }>('/api/studio', {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),
  toggleFlex: () =>
    req<{ data: AppBootstrap }>('/api/flex/toggle', {
      method: 'POST',
    }),
  markAllRead: () =>
    req<{ data: AppBootstrap }>('/api/notifications/read-all', {
      method: 'POST',
    }),
};
